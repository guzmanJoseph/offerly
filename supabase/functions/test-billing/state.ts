type Subscription = {
  status:string;
  current_period_end:number;
  items:{data:{price:{id:string}}[]};
};

// Always use a fresh customer snapshot, independent of event arrival order.
export function expiry(subscriptions:Subscription[],price:string) {
  const paid=subscriptions.filter(s=>s.status==="active" &&
    s.items.data.some(item=>item.price.id===price) && Number.isSafeInteger(s.current_period_end));
  return new Date(1000*Math.max(0,...paid.map(s=>s.current_period_end))).toISOString();
}

export async function reconcile(readRevision:()=>Promise<number>,readExpiry:()=>Promise<string>,
  commit:(revision:number,until:string)=>Promise<boolean>) {
  for(let attempt=0;attempt<3;attempt++) {
    const revision=await readRevision();
    const until=await readExpiry();
    if(await commit(revision,until)) return true;
  }
  return false;
}
