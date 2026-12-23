import {test} from "node:test";
import assert from "node:assert/strict";
import {needsSetupCheck,initialContact} from "../src/lib/onboarding.js";
test("new email and first Google logins qualify, returning accounts bypass",()=>{
  const user={id:"sample",email:"a@example.test",created_at:"2026-12-01T10:00:00Z",last_sign_in_at:"2026-12-12T11:00:00Z"};
  assert.equal(needsSetupCheck(user),false);
  assert.equal(needsSetupCheck({...user,user_metadata:{offerly_setup:1}}),true);
  assert.equal(needsSetupCheck({...user,last_sign_in_at:user.created_at}),true);
  assert.equal(initialContact(user).email,user.email);
});
