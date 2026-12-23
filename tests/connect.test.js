import test from "node:test";
import assert from "node:assert/strict";
import {recommend,searches,introduction,prompts} from "../src/lib/connect.js";

const job = {company:"Sample & Co",role:"Software engineer",location:"Boston"};
test("exact employer only, archived excluded, prior relationship first", () => {
  const contacts = [
    {company:job.company,role:"Software recruiter"},
    {company:" sample & co ",status:"Connected",last_contacted:"2026-01-01"},
    {company:job.company,status:"Archived"},
    {company:job.company+" Labs"}
  ];
  const results = recommend(contacts,job);
  assert.deepEqual(results.map(r => r.contact),[contacts[1],contacts[0]]);
  assert.ok(results[0].reasons.includes("Last contacted 2026-01-01"));
  assert.deepEqual(recommend([{}],{}),[]);
});
test("guided searches encode terms and exclude private fields", () => {
  const links = searches({...job,notes:"secret"},"Demo U & College");
  assert.equal(links.length,8);
  for (const {href} of links) {
    const url = new URL(href);
    assert.ok(["www.google.com","www.linkedin.com"].includes(url.hostname));
    assert.equal(url.searchParams.size,1);
    assert.ok(!href.includes("secret"));
  }
  assert.equal(searches(job).length,7);
  assert.deepEqual(searches(null),[]);
});
test("all message templates use only selected context", () => {
  for (const type of Object.keys(prompts)) {
    const draft = introduction(job,{name:"Example",notes:"secret"},type,"Friendly","I study design.");
    assert.match(draft,/Hi Example/);
    assert.ok(draft.includes(job.role) && draft.includes(job.company));
    assert.doesNotMatch(draft,/secret|undefined/);
  }
});

import {recruiterMatches,followUpDate} from "../src/lib/connect.js";
test("local recruiter ranking, suppression, duplicate and weekend",()=>{
  const people = ["Engineer","Recruiter","Campus recruiter","Recruiter"].map((role,id)=>({role,id,company:job.company,email:id===3?"1":String(id)}));
  assert.deepEqual(recruiterMatches(people,{...job,role:"Intern"}).map(m=>m.contact.id),[2,1,0]);
  assert.deepEqual(recruiterMatches([{...people[0],opt_out:true}],job),[]);
  assert.equal(followUpDate(new Date(2026,11,18)),"2026-12-25");
});
test("the actual job changes specialist ranking at the same employer",()=>{
  const people=["University technical recruiter","Product recruiter","Media recruiter","Recruiter"].map((role,id)=>({role,id,company:job.company}));
  for(const [role,id] of [["Software Engineering Intern",0],["Product Manager",1],["Journalism Associate",2]]){
    const matches=recruiterMatches(people,{...job,role});
    assert.equal(matches.length,3);
    assert.equal(matches[0].contact.id,id);
  }
  for(const status of ["Saved","Applied"]){
    const message=introduction({...job,status},{name:"Example"},"After applying","Friendly","");
    assert.equal(message.includes("recently applied"),status==="Applied");
  }
});
