import test from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";

function resume({domain="raytheon.com",status="DELIVERABLE",employer="rtx.com",
  title="Campus Recruiter", active=true, name="Alex Example"}={}) {
  const row={
    input:{first_name:"Alex",last_name:"Example"},
    profile:{full_name:name,employment:{current:{company:{domain:employer},title,is_current:active}}},
    contact_info:{work_emails:[{email:"fixture@"+domain,status}]}
  };
  const code=`
    process.argv.push("test","00000000-0000-0000-0000-000000000000");
    global.fetch=async(url,options)=>{
      if(options.method!=="GET")throw Error();
      return Response.json({status:"FINISHED",data:[${JSON.stringify(row)}]});
    };
    await import("./scripts/rtx-email.mjs");
  `;
  const result=spawnSync(process.execPath,["--input-type=module","-e",code],
    {encoding:"utf8",env:{FULLENRICH_API_KEY:"fake"}});
  assert.equal(result.status,0,result.stderr);
  return result.stdout;
}

test("resume displays direct RTX and deliverable Raytheon recruiter results",()=>{
  for(const domain of ["rtx.com","raytheon.com"])
    assert.ok(resume({domain}).includes("Work email fixture@"+domain));
});
test("resume withholds unrelated, unverified and mismatched results",()=>{
  for(const options of [{domain:"other.example"},{domain:"fake.raytheon.com"},{status:"UNKNOWN"},
    {employer:"other.example"},{title:"Engineer"},{active:false},{name:"Other Example"},{name:""}]){
    const output=resume(options);
    assert.match(output,/Address withheld/);
    assert.doesNotMatch(output,/fixture@/);
  }
});
