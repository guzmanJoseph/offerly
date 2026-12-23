import {test} from "node:test";
import assert from "node:assert/strict";
import {expiry,reconcile} from "../supabase/functions/test-billing/state.ts";
const plan={status:"active",current_period_end:1900000000,items:{data:[{price:{id:"pro"}}]}};
test("renewal, wrong price, cancellation and delinquency",()=>{
  const zero=new Date(0).toISOString();
  assert.equal(expiry([plan],"other"),zero);
  for(const status of ["canceled","past_due","unpaid"]) assert.equal(expiry([{...plan,status}],"pro"),zero);
  assert.equal(expiry([plan,{...plan,current_period_end:2000000000}],"pro"),new Date(2000000000000).toISOString());
});
test("concurrent webhook refresh re-reads current subscription, retry count bounded",async()=>{
  let reads=0,access="";
  assert.ok(await reconcile(async()=>reads,async()=>expiry(reads++?[]:[plan],"pro"),async(revision,until)=>{
    if(!revision) return false;
    access=until;return true;
  }));
  assert.equal(access,new Date(0).toISOString());
  let calls=0;
  assert.equal(await reconcile(async()=>0,async()=>access,async()=>{calls++;return false;}),false);
  assert.equal(calls,3);
});
test("Basil renewal uses the matching item's period",()=>{
  const items={data:[{price:{id:"other"},current_period_end:2100000000},
    {price:{id:"pro"},current_period_end:1900000000}]};
  assert.equal(expiry([{status:"active",items}],"pro"),new Date(1900000000000).toISOString());
});
