// Shared by the extension and the signed-in application detail view.
// All provider content is rendered as text, never HTML.
export function links(email,subject,message){
 if(!/^[\w.+-]+@[a-z0-9.-]+$/i.test(email)||/[\r\n]/.test(subject))return [];
 const to=encodeURIComponent(email),s=encodeURIComponent(subject),body=encodeURIComponent(message);
 return [
  ["Gmail","https://mail.google.com/mail/?view=cm&fs=1&to="+to+"&su="+s+"&body="+body],
  ["Outlook","https://outlook.office.com/mail/deeplink/compose?to="+to+"&subject="+s+"&body="+body],
  ["Mail app","mailto:"+email+"?subject="+s+"&body="+body]
 ];
}
export function mountConnect(root,call,followUpDate=()=>"",changed=()=>{},automatic=false){
 let resumes=0,disposed=false,timer,busy=false,polls=0;
 const el=(tag,text="")=>{const node=document.createElement(tag);node.textContent=text;return node;};
 const action=(title,fn)=>{
   const b=el("button",title);b.type="button";b.onclick=async()=>{
     try{await fn();}catch{status.textContent="Action unavailable. Check your connection and retry.";}
   };return b;
 };
 const link=(text,url)=>{
   const a=el("a",text);a.href=url;a.target="_blank";a.rel="noopener noreferrer";return a;
 };
 const status=el("p","Checking for recruiter matches…");
 status.setAttribute("role","status");
 const content=el("fieldset");
 root.replaceChildren(el("h3","Find a recruiter"),status,content);
 root.classList.add("oc-panel");
 const edits=new Map();
 async function request(type,body={},note="",receive=null){
   if(disposed||busy)return;
   busy=true;content.disabled=true;status.textContent="Working…";
   try{
     const data=await call({action:type,...body});
     if(disposed)return;
     if(data.error)throw Error(data.error);
     if(receive)receive(data);
     else render(data,body.person);
     const reservation=/Limit reached or request already reserved/i.test(data.notice||"");
     status.textContent=note||(reservation?"Search unavailable. Your account may have reached a limit or this search may already be reserved. No additional call was made.":
       data.notice||(data.matches?.length?"Recruiter matches are suggestions.":""));
     status.className=reservation?"oc-status-warning":"";
     if(["prepare","contacted","reply","interview","saveContact","reminder","reveal"].includes(type))changed();
   }catch(error){
     if(type==="reveal"&&/Lookup pending|Lookup interrupted/.test(error.message))content.replaceChildren(action("Refresh lookup status",()=>request("read")));
     status.textContent=error.message||"Connect unavailable.";
     if(!content.children.length)content.append(action("Retry",()=>request("run")));
   }finally{busy=false;content.disabled=false;}
 }
 function render(data,active){
   content.replaceChildren();
   const balance=data.balance;
   if(balance){
     content.append(el("strong",balance.unlimited?"Unlimited lookups":
       balance.remaining+(balance.pro?" Pro lookups left this month":" free lookups left")));
     content.append(el("small","Free credits count confirmed email addresses. Pending requests hold a credit."));
   }
   clearTimeout(timer);
   if(["pending","working"].includes(data.state)){
     content.append(el("p","Finding recruiters and preparing drafts…"));
     if(++polls<24)timer=setTimeout(()=>request("read"),3000);
     else content.append(action("Refresh",()=>request("read")));
     return;
   }
   if(!data.matches.length){
     const reserved=/Limit reached or request already reserved/i.test(data.notice||"");
     content.append(el("p",reserved?"You can search LinkedIn while the lookup is unavailable.":
       data.state==="skipped"?"Find a recruiter for this application.":"No recruiter match found yet."),
       data.source==="FullEnrich"&&data.readyForLookup
         ?action(reserved?"Try search again":data.ai?"Find recruiter & draft · 1 lookup + 1 AI draft":"Find recruiter · 1 lookup",()=>request("prepare"))
         :action("Find recruiters",()=>request("discover")));
     if(data.search)content.append(link("Search LinkedIn ↗","https://www.linkedin.com/search/results/people/?keywords="+encodeURIComponent(data.search)));
     return;
   }
   const pending=data.matches.find(r=>r.pendingLookup);
   if(pending&&resumes<14){
     const check=()=>{
       if(disposed)return;
       if(busy||(content.contains(document.activeElement)&&document.activeElement.matches("input,textarea,select"))){timer=setTimeout(check,1500);return;}
       resumes++;
       void request("resume",{person:pending.person_key});
     };
     timer=setTimeout(check,1500);
   }
   content.append(el("small",data.focus+" · "+data.level));
   for(const row of data.matches){
     const p=row.person,person=row.person_key;
     const card=el("details");card.open=active?active===person:row.position===1;
     const summary=el("summary",p.name);
     summary.append(el("small",p.role+" · "+p.company));
     card.append(summary,el("p",p.source+" · "+p.reasons.join(" · ")));
     if(row.previous)card.append(el("strong","Already contacted for another application."));
     if(/^https:\/\/(www\.)?linkedin\.com\/in\/[\w%-]+\/?$/i.test(p.linkedin))card.append(link("LinkedIn profile ↗",p.linkedin));
     const buttons=el("div");buttons.className="oc-tools";
     card.append(el("p",[p.email,p.verification].filter(Boolean).join(" · ")),buttons);
     if(data.external&&p.canReveal)buttons.append(action(row.pendingLookup?"Check lookup result":p.source==="FullEnrich"?(data.ai&&!row.drafts.Introduction?"Reveal & draft · 1 lookup + 1 AI draft":"Reveal work email · 1 lookup"):"Reveal work email",()=>{
       if(row.pendingLookup)return request("resume",{person});
       if(p.source==="FullEnrich")return request("reveal",{person,introduction:data.ai&&!edits.get(person)?.Introduction});
       if(window.confirm("Use up to one Apollo credit for this person?"))return request("reveal",{person});
     }));
     if(p.email)buttons.append(action("Copy email",async()=>{await navigator.clipboard.writeText(p.email);status.textContent="Email copied.";}));
     if(!row.contact_id&&!p.masked)buttons.append(action("Save to Networking",()=>request("saveContact",{person},"Contact saved.")));
     if(p.masked)card.append(el("p","Full identity unavailable. Confirm the match before saving."));
     const kind=el("select");kind.setAttribute("aria-label","Outreach type");
     for(const k of ["Introduction","LinkedIn","Referral","Follow-up","Thank-you"])kind.append(new Option(k,k));
     const subject=el("input");subject.placeholder="Subject";subject.maxLength=160;subject.setAttribute("aria-label","Subject");
     const message=el("textarea");message.rows=7;message.maxLength=5000;message.placeholder="Write your message";message.setAttribute("aria-label","Message");
     const tools=el("div"),compose=el("div");tools.className=compose.className="oc-tools";
     const counter=el("small");
     const prior=edits.get(person);
     if(row.drafts.Introduction&&prior&&!prior.Introduction&&!prior.IntroductionSubject){
       prior.Introduction=row.drafts.Introduction;
       prior.IntroductionSubject=row.drafts.subject;
     }
     const edit=edits.get(person)||{...row.drafts,kind:"Introduction"};
     edits.set(person,edit);kind.value=edit.kind;
     subject.onkeydown=e=>{if(e.key==="Enter")e.preventDefault();};
     function update(){
       edit[kind.value+"Subject"]=subject.value;edit[kind.value]=message.value;
       compose.replaceChildren();
       counter.textContent=message.value.trim().split(/\s+/).filter(Boolean).length+" words · "+message.value.length+" characters";
       if(kind.value!=="LinkedIn"&&message.value.trim()){
         for(const [name,url] of links(p.email,subject.value,message.value))compose.append(link(name+" ↗",url));
       }
     }
     function select(){
       edit.kind=kind.value;
       subject.hidden=kind.value==="LinkedIn";
       subject.value=edit[kind.value+"Subject"]??(kind.value==="Introduction"?edit.subject||"":"");
       message.value=edit[kind.value]||"";
       update();
     }
     kind.onchange=select;subject.oninput=message.oninput=update;select();
     if(data.ai)tools.append(action("Generate / regenerate",()=>{
       if(message.value.trim()&&!window.confirm("Replace the current text and subject?"))return;
       return request("generate",{person,kind:kind.value},"Review the generated text before sending.",result=>{
         edit[kind.value]=result.draft[kind.value];
         if(kind.value!=="LinkedIn")edit[kind.value+"Subject"]=result.draft.subject;
         select();
       });
     }));
     tools.append(action("Save draft",()=>request("saveDraft",{person,kind:kind.value,subject:subject.value,message:message.value,version:row.updated_at},"Draft saved.")),
       action("Copy message",async()=>{await navigator.clipboard.writeText(message.value);status.textContent="Message copied.";}));
     card.append(kind,subject,message,counter,tools,compose,el("small","Review all facts. Opening a composer never records a send."));
     if(row.contact_id||(!p.masked&&p.email)){
       const state=row.outreach||{};
       const date=el("input");date.type="date";date.value=state.remind_on||followUpDate();date.setAttribute("aria-label","Follow-up date");
       const actions=el("div");actions.className="oc-tools";
       if(!state.stopped&&!state.replied_at)card.append(el("small","Follow up on"),date);
       if(!state.contacted_at&&!state.stopped)actions.append(action(row.contact_id?"Mark as contacted":"I sent it · Save to Networking",()=>{
         if(!date.value){status.textContent="Choose a follow-up date.";return;}
         if(window.confirm("Have you sent this message to "+p.name+"?"))return request("contacted",{person,date:date.value,confirmed:true},"Contact recorded and follow-up scheduled.");
       }));
       else if(!state.stopped){
         if(!state.replied_at)actions.append(action("Schedule follow-up",()=>request("reminder",{person,date:date.value},"Reminder updated.")),action("Record response",()=>request("reply",{person})));
         if(!state.interviewed_at)actions.append(action("Record interview",()=>request("interview",{person})));
       }
       card.append(actions);
       for(const event of row.history||[])card.append(el("small",new Date(event.occurred_at).toLocaleDateString()+" · "+event.event));
     }
     content.append(card);
   }
 }
 void request("run",automatic?{guided:true}:{});
 return ()=>{disposed=true;clearTimeout(timer);root.replaceChildren();};
}
