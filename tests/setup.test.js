import test from "node:test";
import assert from "node:assert/strict";
import {rolesOf,mergeResume,finishProfile} from "../src/lib/setup.js";
import {parseAutofillResume,readResume} from "../src/lib/autofillParser.js";
test("role order, categories and custom roles survive normalization",()=>{
 const roles=rolesOf(" Product Manager,Software Engineer,product   manager,Developer Advocate");
 assert.deepEqual(roles.map(r=>r.category),["Product Management","Software Engineering","Other"]);
 assert.equal(finishProfile({preferredJobTitles:"AI Researcher",custom:123}).custom,123);
});
test("repeated imports preserve edits and separate employment periods",()=>{
 const row={company:"Example",jobTitle:"Designer",startDate:"2024"};
 const user={email:"first@example.test",experience:[row],education:[{school:"Demo"}]};
 const next=mergeResume(user,{email:"second@example.test",experience:[row,{...row,startDate:"2026"}],education:[{school:" demo "}]});
 assert.equal(next.email,user.email);
 assert.equal(next.experience.length,2);
 assert.equal(next.education.length,1);
});
test("TXT résumé extracts labeled sections locally",async()=>{
 const text=await readResume({name:"test.txt",size:200,text:async()=>"Casey Example\ncasey@example.test\nAddress: 123 Test Ave\nPortfolio: https://example.test\nLanguages\nSpanish\nAwards\nDesign prize"});
 const data=await parseAutofillResume(text);
 assert.equal(data.languages,"Spanish");
 assert.equal(data.awards,"Design prize");
 assert.equal(data.addressLine1,"123 Test Ave");
});

import {recommendCareer} from "../src/offerly-extension/careers.js";
test("job title outranks other preferences, ties stay manual",()=>{
 const profiles=[{roles:"Software Engineer"},{roles:"Product Manager"}];
 const job={role:"Product Manager",description:"Works with a Software Engineer"};
 assert.equal(recommendCareer(profiles,job).profile,profiles[1]);
 assert.equal(recommendCareer([...profiles,profiles[1]],job),null);
 assert.equal(recommendCareer(profiles,{role:"Editor"}),null);
});
import {setupDraft,resumeSetup} from "../src/lib/setup.js";
test("resuming a draft preserves newer shared edits and unrelated draft answers",()=>{
 const base={firstName:"Example",skills:"SQL",careerProfiles:[{id:"1"}]};
 const draft=setupDraft(base,{...base,firstName:"Draft",regions:"West"},4);
 assert.deepEqual(Object.keys(draft.changes),["firstName","regions"]);
 const resumed=resumeSetup({...base,firstName:"Updated",skills:"Java",setupDraft:JSON.parse(JSON.stringify(draft))});
 assert.equal(resumed.firstName,"Updated");
 assert.equal(resumed.skills,"Java");
 assert.equal(resumed.regions,"West");
});
