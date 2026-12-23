import {useEffect, useEffectEvent} from "react";

// Refresh immediately on return, without polling a background tab.
export function useVisiblePoll(callback, delay) {
  const refresh = useEffectEvent(callback);
  useEffect(()=>{
    if (!delay) return;
    let stopped=false, running=false, timer;
    async function tick(){
      clearTimeout(timer);
      if (stopped || running || document.hidden) return;
      running=true;
      try { await refresh(); }
      finally {
        running=false;
        if (!stopped && !document.hidden) timer=setTimeout(tick, delay);
      }
    }
    timer=setTimeout(tick,0);
    document.addEventListener("visibilitychange",tick);
    window.addEventListener("focus",tick);
    return ()=>{
      stopped=true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange",tick);
      window.removeEventListener("focus",tick);
    };
  },[delay]);
}
