(() => {
  const theme=document.getElementById("panelTheme");
  if(!theme)return;
  function apply(value){
    theme.value=["light","dark"].includes(value)?value:"system";
    document.documentElement.dataset.appearance=theme.value;
  }
  chrome.storage.local.get("panelTheme").then(({panelTheme})=>apply(panelTheme));
  theme.onchange=()=>{
    apply(theme.value);
    void chrome.storage.local.set({panelTheme:theme.value});
  };
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area==="local" && changes.panelTheme)apply(changes.panelTheme.newValue);
  });
})();
