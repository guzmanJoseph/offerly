(() => {
  globalThis.offerlyStopWatching?.();
  let timer;
  let pending = false;
  let retries = 0;
  let stopped = false;
  const observer = new MutationObserver(() => {
    if(!timer&&!pending&&!stopped)timer=setTimeout(check,80);
  });
  const stop = () => { stopped=true; observer.disconnect(); clearTimeout(timer); };
  globalThis.offerlyStopWatching = stop;
  async function check() {
    timer=null;
    if (stopped || pending || !globalThis.offerlySubmission.confirmed(document)) return;
    pending = true;
    try {
      const result = await chrome.runtime.sendMessage({type:"OFFERLY_SUBMISSION_CONFIRMED"});
      if (result?.ok || retries>=3) stop();
      else if (!stopped) {
        clearTimeout(timer);
        timer=setTimeout(check,1000*2**retries++);
      }
    } catch { stop(); }
    finally { pending = false; }
  }
  observer.observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:["hidden","aria-hidden","class","style"]});
  check();
})();
