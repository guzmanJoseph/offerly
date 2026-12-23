import test from "node:test";
import assert from "node:assert/strict";
import "../src/offerly-extension/submission.js";
const {identity,confirmed} = globalThis.offerlySubmission;
test("same posting across steps, different accounts and jobs isolated", () => {
  const url = "https://job-boards.greenhouse.io/example/jobs/123";
  assert.ok(identity(url));
  assert.equal(identity(url),identity(url+"/confirmation?source=test"));
  assert.notEqual(identity(url),identity(url+"4"));
  assert.notEqual(identity(url),identity(url.replace("example","another")));
  assert.equal(identity(url.replace(".io",".io.example.org")),null);
  assert.equal(identity(url.replace("https","http")),null);
  assert.ok(identity("https://jobs.ashbyhq.com/example/11111111-2222-3333-4444-555555555555/application"));
});
test("only visible confirmation text counts", () => {
  const check = (innerText,visible=true) => confirmed({querySelectorAll:selector=>selector.includes("alert") ? [{innerText,checkVisibility:()=>visible}] : []});
  assert.ok(check("Your application has been submitted!"));
  assert.ok(check("We have received your application."));
  assert.equal(check("Application submitted",false),false);
  assert.equal(check("Click submit"),false);
  assert.equal(check("How do I know if we have received your application?"),false);
});

test("Workday requisition stays scoped through synthetic steps", () => {
  const url = "https://demo.wd5.myworkdayjobs.com/en-US/Careers/job/Boston/Engineer_R-123";
  const key = identity(url);
  assert.ok(key);
  for (const title of ["Sign in","Verification code","Import resume","Contact details","Eligibility","Review","Application submitted"]) {
    const root = {querySelectorAll: selector => selector.startsWith("input") ? [] :
      [{innerText:title,getClientRects:()=>[1],checkVisibility:()=>true}]};
    assert.equal(identity(url+"/apply/"+encodeURIComponent(title)),key);
    assert.equal(globalThis.offerlySubmission.signingIn(root),["Sign in","Verification code"].includes(title));
    assert.equal(confirmed(root),title==="Application submitted");
  }
  assert.notEqual(identity(url+"4"),key);
  assert.equal(identity(url.replace(".com/",".com.invalid/")),null);
});

test("canonical job links preserve distinct requisitions, parse explicit job data",()=>{
  const {canonical,posting}=globalThis.offerlySubmission;
  const url="https://demo.wd5.myworkdayjobs.com/en-US/External/job/NY/Designer_R-123";
  assert.equal(canonical(url+"/apply/step1?source=test"),url);
  assert.notEqual(canonical(url),canonical(url+"4"));
  assert.equal(canonical("https://example.org/jobs?id=1&utm_campaign=two"),"https://example.org/jobs?id=1");
  const root={querySelectorAll:()=>[{textContent:"not JSON"},{textContent:JSON.stringify({
    "@type":"JobPosting",title:"Engineer",hiringOrganization:{name:"Example"}
  })}]};
  assert.deepEqual(posting(root),{company:"Example",role:"Engineer",location:""});
});
test("tenant named apply is not stripped from a job URL",()=>{
  const base="https://boards.greenhouse.io/apply/jobs/42";
  assert.equal(globalThis.offerlySubmission.canonical(base+"/apply"),base);
});
test("automation requires saved opt-in on the current account",async()=>{
 const {enabled}=globalThis.offerlySubmission;
 const prefs=["Automatically track submitted applications"];
 const read=async()=>[{user_id:"one",preferences:prefs}];
 assert.equal(await enabled(read,"one"),true);
 assert.equal(await enabled(read,"two"),false);
 assert.equal(await enabled(read,"one","Find relevant recruiters"),false);
 assert.equal(await enabled(async()=>{throw Error()},"one"),false);
 prefs.length=0;
 assert.equal(await enabled(read,"one"),false);
});
test("Oracle and Lever keep the same identity across steps and isolate employers",()=>{
  const {canonical}=globalThis.offerlySubmission;
  const oracle="https://example.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/job/123";
  const lever="https://jobs.lever.co/demo/11111111-2222-3333-4444-555555555555";
  for(const [url,end] of [[oracle,"/apply/section/3/?ref=test"],[lever,"/thanks?source=test"]]){
    assert.ok(identity(url));
    assert.equal(identity(url+end),identity(url));
    assert.equal(canonical(url+end),url);
    assert.notEqual(identity(url),identity(url.replace(/.$/,"7")));
    assert.notEqual(identity(url),identity(url.replace("CX_1","CX_2").replace("demo","other")));
  }
  assert.equal(identity("https://jobs.lever.co/demo/thanks"),null);
});

test("candidate home redirects match the original Workday tenant",()=>{
 const source="https://visa.wd5.myworkdayjobs.com/en-US/Visa_Early_Careers/job/Singapore/Engineer_R-123";
 const job=identity(source);
 assert.ok(globalThis.offerlySubmission.candidateHome("https://visa.wd5.myworkdayjobs.com/en-US/Visa_Early_Careers/userHome",job));
 assert.equal(globalThis.offerlySubmission.candidateHome("https://other.wd5.myworkdayjobs.com/en-US/Visa_Early_Careers/userHome",job),false);
 assert.equal(globalThis.offerlySubmission.candidateHome("https://visa.wd5.myworkdayjobs.com/en-US/Other/userHome",job),false);
 assert.equal(globalThis.offerlySubmission.candidateHome("https://visa.wd5.myworkdayjobs.com/en-US/Visa_Early_Careers/job/Singapore/Other_R-999",job),false);
});

test("Workday company codes are removed only when the tenant confirms the employer",()=>{
 const {companyName}=globalThis.offerlySubmission;
 assert.equal(companyName("100 Trimble Inc.","https://trimble.wd1.myworkdayjobs.com/en-US/TrimbleCareers/job/x"),"Trimble Inc.");
 assert.equal(companyName("450 Visa Worldwide Pte. Limited","https://visa.wd5.myworkdayjobs.com/en-US/Careers/job/x"),"Visa Worldwide Pte. Limited");
 assert.equal(companyName("7 Eleven Inc.","https://7-eleven.wd1.myworkdayjobs.com/en-US/Careers/job/x"),"7 Eleven Inc.");
 assert.equal(companyName("100 Other Inc.","https://trimble.wd1.myworkdayjobs.com/en-US/Careers/job/x"),"100 Other Inc.");
 assert.equal(companyName("100 Trimble Inc.","https://example.com/job/x"),"100 Trimble Inc.");
});
