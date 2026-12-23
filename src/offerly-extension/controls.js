// Runs in the isolated document. No network access or navigation.
globalThis.offerlyControls=(()=>{
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const norm=v=>String(v??"").normalize("NFKC").trim().toLowerCase().replace(/\s+/g," ");
  const visible=node=>node?.isConnected && node.getClientRects().length && !node.closest('[hidden],[inert],[aria-hidden=true],[aria-disabled=true]') && !node.matches(":disabled");
  const workday=/(?:^|\.)(myworkdayjobs|myworkdaysite)\.com$/.test(location.hostname);
  const ids={country:"country",countryRegion:"state",school:"school",degree:"degreeType",fieldOfStudy:"major"};
  function keyFor(node,fieldKey){
    const text=[node.getAttribute("aria-label"),node.closest("fieldset")?.querySelector("legend")?.textContent,
      ...[...(node.labels||[])].map(l=>l.textContent)].join(" ");
    if(/citizen|nationality|birth|authoriz|disability|veteran|sponsor|ethnic|racial|gender|passport|visa|eligible|consent/i.test(text))return null;
    const key=fieldKey(node);
    if(key)return key;
    if(!workday||text.trim())return null;
    const id=node.getAttribute("data-automation-id");
    return Object.hasOwn(ids,id)?ids[id]:null;
  }
  const events=node=>{
    for(const type of ["input","change"])node.dispatchEvent(new Event(type,{bubbles:true,composed:true}));
  };
  const greenhouse=/(^|\.)greenhouse\.io$/.test(location.hostname);
  function label(node){
    if(workday){
      const scope=node.closest('[data-automation-id^="formField"],fieldset');
      const nearby=scope?.querySelector('label,legend,[data-automation-id="formLabel"]');
      const labels=[...Array.from(node.labels||[],l=>l.textContent),
        ...(node.getAttribute("aria-labelledby")||"").split(/\s+/).map(id=>document.getElementById(id)?.textContent),
        nearby?.textContent,node.getAttribute("aria-label")];
      const prompt=labels.find(t=>/^\s*(are you|did you)\b/i.test(t||""));
      if(prompt)return prompt.replace(/\s+/g," ").replace(/\s*\*$/,"").trim();
    }
    return [...Array.from(node.labels||[],l=>l.textContent),
      ...(node.getAttribute("aria-labelledby")||"").split(/\s+/).map(id=>document.getElementById(id)?.textContent),
      node.getAttribute("aria-label")].find(t=>t?.trim())?.replace(/\s+/g," ").replace(/\s*\*$/,"").trim()||"";
  }
  function question(node){
    if(workday && node.matches('select,input[role=combobox],button[type=button][aria-haspopup=listbox],button[type=button][data-automation-id="selectWidget"],button[type=button][name]')){
      const text=label(node);
      const supported=[
        /^are you currently enrolled in a degree[- ]seeking program\??$/i,
        /^are you a citizen of the united states\??$/i,
        /^did you previously work for .{1,180} in any capacity\??$/i,
        /^are you a (current|former) u\.s\. federal government civilian or military \(active duty or reserves\) employee\??$/i,
        /^are you a current or former employee of .{1,100} independent auditor, .{1,100}\?$/i
      ];
      return supported.some(pattern=>pattern.test(text))?text:"";
    }
    if(!greenhouse || !node.matches("select,input[role=combobox]"))return "";
    const text=label(node);
    return /^(are you (legally )?authorized to work in the united states|will you now or in the future require sponsorship for employment visa status( \(e\.g\.,? h-1b\))?)\??$/i.test(text)?text:"";
  }
  const countryName=value=>{
    const name=norm(value).replace(/[🇦-🇿]/gu,"").replace(/\(?\s*\+\d{1,4}\s*\)?/g,"").trim();
    if(/^(usa|u\.s\.a\.|united states of america|u\.s\.)$/.test(name))return "united states";
    if(name==="uk")return "united kingdom";
    return /^[a-z]{2}$/.test(name)?norm(new Intl.DisplayNames(["en"],{type:"region",fallback:"none"}).of(name.toUpperCase())):name;
  };
  function selected(node){
    if(workday && node.tagName==="BUTTON"){
      const value=node.textContent.trim();
      return /^select (one|an option)$/i.test(value)?"":value;
    }
    if(node.tagName==="SELECT")return node.value?node.selectedOptions[0]?.label:"";
    const box=node.closest('[class*="__control"],[class*="-control"]')||node.parentElement?.parentElement;
    return node.value || box?.querySelector('[class*="single-value"],[class*="singleValue"]')?.textContent || "";
  }
  async function choose(node,value,blocked,phone=false){
    const target=phone?countryName(value):norm(value);
    const title=label(node);
    const safe=()=>visible(node)&&!blocked()&&title===label(node)&&!node.multiple&&!node.disabled;
    if(!target||!safe()||selected(node))return false;
    const native=node.tagName==="SELECT";
    const matches=text=>phone?countryName(text)===target:norm(text)===target;
    const openMenus=()=>[...document.querySelectorAll('[role=listbox]')].filter(visible);
    const previous=workday?openMenus():[];
    if(!native){
      node.focus();
      if(node.getAttribute("aria-expanded")!=="true"){
        node.dispatchEvent(new MouseEvent("mousedown",{bubbles:true,cancelable:true,button:0}));
        if(node.getAttribute("aria-expanded")!=="true")node.click();
      }
    }
    for(let i=0;i<14;i++){
      if(!safe()||selected(node))return false;
      const linked=node.getAttribute("aria-controls")||node.getAttribute("aria-owns");
      let menu=native?node:document.getElementById(linked||"");
      if(workday&&!native&&!linked&&node.getAttribute("aria-expanded")==="true"){
        const opened=openMenus().filter(m=>!previous.includes(m));
        if(opened.length===1)menu=opened[0];
      }
      if(visible(menu)&&(native||menu.matches('[role=listbox]'))&&menu.getAttribute("aria-multiselectable")!=="true"){
        const options=native?[...node.options].filter(o=>o.value&&!o.matches(":disabled")):
          [...menu.querySelectorAll('[role=option]')].filter(visible);
        if(options.some(o=>o.getAttribute("aria-selected")==="true" && !/^select one$/i.test(o.textContent.trim())))return false;
        const found=options.filter(o=>matches(o.label||o.getAttribute("aria-label")||o.textContent));
        if(found.length>1)return false;
        if(found.length===1){
          const option=found[0];
          if(native){node.value=option.value;events(node);}
          else {
            if(option.closest("a,button,input")||option.querySelector("a,button,input"))return false;
            option.click();
          }
          await wait(300);
          const final=node.isConnected?node:node.id&&document.getElementById(node.id);
          if(!visible(final)||blocked()||label(final)!==title||final.getAttribute("aria-expanded")==="true")return false;
          const result=selected(final);
          const code=phone&&option.textContent.match(/\+\d{1,4}/)?.[0];
          return (matches(result)||(code&&norm(result)===code))?final:false;
        }
      }
      await wait(90);
    }
    return false;
  }
  async function fill(values,fieldKey,blocked,overwrite=false){
    const changed=[],attempted=new Set();
    const deadline=Date.now()+6000;
    const keys=["country","state","school","degreeType","major"];
    const selector='select,input[role=combobox],button[type=button][aria-haspopup=listbox],[role=combobox]';
    const phoneMenus=greenhouse?[...document.querySelectorAll("select,input[role=combobox]")].filter(node=>{
      if(!visible(node)||!/^country( code)?$/i.test(label(node)))return false;
      const next=[...(node.form||document).querySelectorAll("input:not([type=hidden]),select,textarea")].filter(visible);
      const phone=next[next.indexOf(node)+1];
      return phone&&fieldKey(phone)==="phone"&&keyFor(node,fieldKey)==="country";
    }):[];
    if(phoneMenus.length===1){
      const node=phoneMenus[0];
      if(!selected(node)){
        attempted.add(node);
        const final=await choose(node,values.phoneCountry||values.country,blocked,true);
        if(final)changed.push({input:final,key:"phoneCountry",value:selected(final),manualUndo:true});
      }
    }
    for(const key of keys){
      if(!norm(values[key]))continue;
      const controls=[...document.querySelectorAll(selector)].filter(n=>!phoneMenus.includes(n)&&visible(n)&&keyFor(n,fieldKey)===key);
      if(controls.length!==1)continue;
      const node=controls[0];
      if(blocked()||Date.now()>=deadline)break;
      const native=node.tagName==="SELECT";
      const normalizeValue=value=>key==="country"?countryName(value):norm(value);
      const read=el=>el.value || (el.tagName==="INPUT"||native?"":el.textContent.trim());
      if(node.multiple || node.readOnly || node.getAttribute("aria-multiselectable")==="true" ||
        (!overwrite||node===document.activeElement||normalizeValue(selected(node))===normalizeValue(values[key])) && read(node) && (native||node.tagName==="INPUT"||!/^select (one|an option)$/i.test(read(node))))continue;
      attempted.add(node);
      const target=normalizeValue(values[key]);
      const initial=read(node);
      let expected;
      if(native){
        for(let i=0;i<6;i++){
          const matches=[...node.options].filter(o=>o.value&&!o.matches(":disabled")&&[o.label,o.value].some(v=>normalizeValue(v)===target));
          if(matches.length>1)break;
          if(matches.length===1){expected=matches[0].value;break;}
          await wait(100);
        }
        if(!expected||!visible(node)||node.value!==initial||expected===initial||blocked())continue;
        node.value=expected;
        events(node);
      } else {
        if(node.closest('a,button:not([type=button])')||(node.tagName==="INPUT" && !["text","search"].includes(node.type)))continue;
        const previousMenus=[...document.querySelectorAll('[role=listbox]')].filter(visible);
        if(node.getAttribute("aria-expanded")!=="true")node.click();
        for(let i=0;i<8;i++){
          if(!visible(node)||blocked()||read(node)!==initial)break;
          const linked=node.getAttribute("aria-controls")||node.getAttribute("aria-owns");
          let menu=document.getElementById(linked||"");
          if(workday&&!linked&&node.getAttribute("aria-expanded")==="true"){
            const opened=[...document.querySelectorAll('[role=listbox]')].filter(m=>visible(m)&&!previousMenus.includes(m));
            if(opened.length===1)menu=opened[0];
          }
          if(visible(menu)&&menu.matches('[role=listbox]')&&menu.getAttribute("aria-multiselectable")!=="true"){
            const options=[...menu.querySelectorAll('[role=option]')].filter(visible);
            if(!overwrite&&options.some(o=>o.getAttribute("aria-selected")==="true"))break;
            const matches=options.filter(o=>normalizeValue(o.getAttribute("aria-label")||o.textContent)===target);
            if(matches.length>1)break;
            if(matches.length===1){
              const option=matches[0];
              if(option.closest("a,button,input")||option.querySelector("a,button,input"))break;
              option.click();
              expected=values[key];
              break;
            }
          }
          await wait(90);
        }
        if(!expected)continue;
      }
      await wait(220);
      const final=node.isConnected?node:node.id&&document.getElementById(node.id);
      if(!visible(final)||keyFor(final,fieldKey)!==key||blocked())continue;
      if((native?read(final)!==expected:normalizeValue(read(final))!==target)||(!native&&final.getAttribute("aria-expanded")==="true"))continue;
      changed.push({input:final,key,previous:initial,value:read(final),manualUndo:!native});
    }
    return {changed,attempted};
  }
  return {fill,question,choose,selected};
})();
