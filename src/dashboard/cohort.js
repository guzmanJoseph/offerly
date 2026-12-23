export const stages = ["Applied","Assessment","Interview","Offer","Rejected"];
export const colors = {Applied:"#3988fa",Assessment:"#9161ec",Interview:"#0caaa3",Offer:"#23b865",Rejected:"#f45b68"};
export const sourceOf = row => row.source || (row.gmail_event_at ? "Gmail update" : "Unknown");

export function cohort(records,since="",source="") {
  const unique = new Map();
  for (const row of records) {
    if (row.id == null || unique.has(row.id) || !row.status || ["Saved","Draft"].includes(row.status)) continue;
    if (since && (!row.date_applied || row.date_applied.slice(0,10)<since)) continue;
    if (source && sourceOf(row)!==source) continue;
    unique.set(row.id,row);
  }
  const rows = [...unique.values()];
  const columns = [...new Set([...stages,...rows.map(r=>r.status)])].map(name=>{
    const items = rows.filter(r=>r.status===name);
    return {name,items,percent:(100*items.length/(rows.length||1)).toFixed(1)};
  });
  return {rows,columns};
}

// Group by step index as well as status so repeated interviews never form cycles.
export function journey(rows,events=null) {
  const history = new Map();
  for (const event of events || []) {
    const key = String(event.application_id);
    if (!history.has(key)) history.set(key,[]);
    history.get(key).push(event.stage);
  }
  const columns = [];
  for (const row of rows) {
    const recorded = history.get(String(row.id)) || [];
    const steps = events
      ? [...(recorded[0]==="Applied" ? [] : ["Incomplete history"]),...recorded,
        ...(recorded.at(-1)===row.status ? [] : [row.status])]
      : [row.status];
    let previous;
    ["Submitted",...steps].forEach((stage,i)=>{
      const column = columns[i] ??= new Map();
      if (!column.has(stage)) column.set(stage,{stage,count:0,links:new Map(),ids:[]});
      const node = column.get(stage);
      node.count++;
      node.ids.push(row.id);
      if (previous) previous.links.set(node,(previous.links.get(node)||0)+1);
      previous=node;
    });
  }
  const height = 176 + Math.max(1,...columns.map(c=>c.size))*32;
  const unit = 176/(rows.length||1);
  const nodes=[],edges=[];
  columns.forEach((column,i)=>{
    let y=(height-[...column.values()].reduce((sum,n)=>sum+n.count*unit,0)-(column.size-1)*32)/2;
    for (const node of column.values()) {
      Object.assign(node,{x:10+i*(columns.length===2?740:340),y,h:unit*node.count,step:i,incoming:y});
      nodes.push(node);
      y+=node.h+32;
    }
  });
  for (const from of nodes) {
    let offset=from.y;
    for (const [to,count] of from.links) {
      const width=count*unit;
      const mid=(from.x+to.x)/2;
      const start=offset+width/2,end=to.incoming+width/2;
      edges.push({stage:to.stage,width,d:"M"+from.x+" "+start+" C"+mid+" "+start+" "+mid+" "+end+" "+to.x+" "+end});
      to.incoming+=width;
      offset+=width;
    }
  }
  return {height,width:columns.length===2?1000:Math.max(1,columns.length)*340,nodes,edges};
}

export function responseGroups(rows,activity) {
  const contacted=new Set(activity.filter(a=>a.contacted_at).map(a=>String(a.application_id)));
  const replies=new Set(activity.filter(a=>a.replied_at).map(a=>String(a.application_id)));
  return [true,false].map(outreach=>{
    const sample=rows.filter(r=>contacted.has(String(r.id))===outreach);
    const responses=sample.filter(r=>replies.has(String(r.id)) || ["Assessment","Interview","Offer","Rejected"].includes(r.status));
    return {outreach,total:sample.length,responses:responses.length,
      percent:sample.length?(100*responses.length/sample.length).toFixed(1):null};
  });
}
