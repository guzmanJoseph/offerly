import test from "node:test";
import assert from "node:assert/strict";
import {cohort,stages,journey} from "../src/dashboard/cohort.js";
test("one cohort for every snapshot value",()=>{
  const rows = [178,5,1,3,66].flatMap((n,i)=>Array.from({length:n},(_,k)=>({id:i+"-"+k,status:stages[i]})));
  const result=cohort([...rows,rows[0],{id:1,status:"Saved"}]);
  assert.equal(result.rows.length,253);
  assert.deepEqual(result.columns.map(c=>c.percent),["70.4","2.0","0.4","1.2","26.1"]);
  assert.equal(cohort([]).columns[0].percent,"0.0");
  assert.equal(journey(result.rows).edges.reduce((n,e)=>n+e.width,0).toFixed(1),"176.0");
});
test("filters, extra stages and incomplete history",()=>{
  const row={id:0,status:"Withdrawn",date_applied:"2026-10-01",source:"Extension"};
  assert.equal(cohort([row],"2026-10-01","Extension").columns.at(-1).items.length,1);
  assert.equal(cohort([row],"2026-10-02").rows.length,0);
  assert.deepEqual(journey([row],[]).nodes.map(n=>n.stage),["Submitted","Incomplete history","Withdrawn"]);
  const events=["Applied","Interview","Assessment","Interview"].map(stage=>({stage,application_id:"0"}));
  assert.equal(journey([row],events).nodes.filter(n=>n.stage==="Interview").length,2);
});

import {responseGroups} from "../src/dashboard/cohort.js";
test("responses and contacts count unique jobs, missing samples stay unknown",()=>{
  const groups=responseGroups([{id:1,status:"Interview"},{id:2,status:"Applied"}],
    [{application_id:"1",contacted_at:"today",replied_at:"today"},{application_id:"1",contacted_at:"today"}]);
  assert.deepEqual(groups.map(g=>[g.total,g.responses]),[[1,1],[1,0]]);
  assert.equal(responseGroups([],[])[0].percent,null);
});
