import {links} from "./connectPanel.js";
import {recruiterFilters} from "./recruiters.js";

export function mountManual(root,job){
  const box=document.createElement("details");
  box.className="oc-panel";
  const add=(tag,text="")=>{
    const node=document.createElement(tag);
    node.textContent=text;
    box.append(node);
    return node;
  };
  add("summary","Find a recruiter & draft an email");
  add("p",job.role+" · "+job.company);
  add("p","In Apollo People, set Company to "+job.company+". Try these job titles individually.");
  add("p",recruiterFilters(job).join(" · "));
  const link=add("a","Open Apollo People ↗");
  link.href="https://app.apollo.io/#/people";
  link.target="_blank";
  link.rel="noopener noreferrer";
  add("small","Verify the employer and reveal manually. Only enter details you have permission to use. This draft stays in this tab.");
  function field(label,tag="input"){
    const wrapper=add("label",label);
    wrapper.style.display="block";
    const input=document.createElement(tag);
    input.maxLength=tag==="textarea"?600:150;
    wrapper.append(input);
    return input;
  }
  const name=field("Recruiter’s first name");
  const email=field("Work email (optional)");
  email.type="email";
  const focus=field("What they recruit for (optional)");
  focus.placeholder="e.g. early-career engineering";
  const fact=field("One relevant accomplishment in your own words","textarea");
  const sender=field("Your name");
  const make=add("button","Create introduction");
  make.type="button";
  const subject=field("Subject");
  const message=field("Editable email","textarea");
  message.rows=9;
  message.maxLength=5000;
  const actions=add("div");
  actions.className="oc-tools";
  const note=add("small");
  note.setAttribute("role","status");
  function update(){
    actions.replaceChildren();
    if(!message.value.trim())return;
    const copy=document.createElement("button");
    copy.type="button";
    copy.textContent="Copy email text";
    copy.onclick=async()=>{
      try{await navigator.clipboard.writeText(message.value);note.textContent="Copied.";}
      catch{message.select();note.textContent="Use your keyboard to copy the selected text.";}
    };
    actions.append(copy);
    for(const [title,url] of links(email.value.trim(),subject.value,message.value)){
      const a=document.createElement("a");
      a.href=url;a.textContent=title+" ↗";a.target="_blank";a.rel="noopener noreferrer";
      actions.append(a);
    }
    note.textContent="Check the recipient and all facts. Opening a composer does not send or record outreach.";
  }
  make.onclick=()=>{
    if(!name.value.trim()){name.focus();note.textContent="Enter the recruiter's first name.";return;}
    if(message.value.trim()&&!window.confirm("Replace your edited introduction?"))return;
    subject.value=job.role+" at "+job.company;
    const verb=job.status==="Applied"?"I recently applied for":"I’m interested in";
    message.value=["Hi "+name.value.trim()+",",verb+" the "+job.role+" position at "+job.company+".",
      focus.value.trim()?"I’m reaching out because of your work in "+focus.value.trim()+".":"",
      fact.value.trim(),"Would you be open to sharing what the team looks for in candidates for this role? If someone else handles recruiting for it, I’d appreciate a pointer in the right direction.",
      "Thank you for your time,"+(sender.value.trim()?"\n"+sender.value.trim():"")].filter(Boolean).join("\n\n");
    update();
  };
  email.oninput=subject.oninput=message.oninput=update;
  root.replaceChildren(box);
  return ()=>box.remove();
}
