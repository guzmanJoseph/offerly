type Subscription = {
  status:string;
  current_period_end?:number;
  items:{data:{price:{id:string};current_period_end?:number}[]};
};

// Always use a fresh customer snapshot, independent of event arrival order.
export function expiry(subscriptions:Subscription[],price:string) {
  // Basil moved billing periods onto individual subscription items.
  let end = 0;
  for (const subscription of subscriptions) {
    if (subscription.status !== "active") continue;
    for (const item of subscription.items.data) {
      if (item.price.id !== price) continue;
      const until = item.current_period_end ?? subscription.current_period_end;
      if (until !== undefined && Number.isSafeInteger(until)) end = Math.max(end, until);
    }
  }
  return new Date(1000 * end).toISOString();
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
