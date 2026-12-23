import {test} from "node:test";
import assert from "node:assert/strict";
import {JSDOM} from "jsdom";
import {createServer} from "vite";
import {createElement,act} from "react";
import {createRoot} from "react-dom/client";

test("guided setup and foreground refresh retain a pending manual status",async t=>{
  const dom=new JSDOM('<main></main>',{pretendToBeVisual:true});
  Object.assign(globalThis,{window:dom.window,document:dom.window.document,IS_REACT_ACT_ENVIRONMENT:true});
  const opened=[],copied=[];
  const {window}=dom;
  window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  window.HTMLDialogElement.prototype.close=function(){this.open=false;};
  const order=[];
  window.ClipboardItem=class {constructor(items){this.items=items;}};
  window.open=()=>{
    order.push("open");
    return {close(){},location:{replace:url=>opened.push(url)}};
  };
  window.navigator.clipboard={
    async write([item]){
      order.push("write");
      copied.push(await (await item.items["text/plain"]).text());
    },
    writeText:async value=>copied.push(value)
  };
  const records={
    inbox_aliases:null,
    inbox_messages:[],
    applications:[{id:"job",company:"Example",role:"Designer",status:"Applied"}]
  };
  let completed=false;
  globalThis.fixtureDB={auth:{updateUser:async ({data})=>{
    completed=data.forwardingGuideComplete;
    return {error:null};
  }},from(table){
    return {insert(values){
      assert.equal(table,"inbox_aliases");
      assert.deepEqual(values,{user_id:"owner"});
      records.inbox_aliases={token:"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"};
      return this;
    },select(){return this;},eq(key,id){
      assert.equal(key,"user_id");assert.equal(id,"owner");return this;
    },order(){return this;},limit(){return this;},maybeSingle(){return this;},range(){return this;},
    then(resolve){resolve({data:table==="inbox_aliases"?records[table]:[...records[table]]});}};
  }};
  const server=await createServer({configFile:false,envDir:false,optimizeDeps:{noDiscovery:true},appType:"custom",
    server:{middlewareMode:true,hmr:false,watch:null},
    define:{"import.meta.env.VITE_INBOX_DOMAIN":JSON.stringify("inbox.example.test")},
    plugins:[{name:"synthetic-db",enforce:"pre",resolveId(id){
      if(id==="../lib/supabaseClient")return "\0fixture";
    },load(id){if(id==="\0fixture")return "export const supabase=globalThis.fixtureDB";}}]});
  const root=createRoot(document.querySelector("main"));
  t.after(async()=>{
    await act(()=>root.unmount());
    await server.close();dom.window.close();
    for(const key of ["fixtureDB","window","document","IS_REACT_ACT_ENVIRONMENT"])delete globalThis[key];
  });
  const {default:Inbox}=await server.ssrLoadModule("/src/pages/Inbox.jsx");
  await act(()=>root.render(createElement(Inbox,{userId:"owner"})));
  const refresh=()=>act(async()=>{window.dispatchEvent(new window.Event("focus"));});
  await refresh();
  const click=label=>act(async()=>Array.from(document.querySelectorAll("dialog button")).find(b=>b.textContent.includes(label)).click());
  assert.ok(document.querySelector("dialog").open);
  assert.doesNotMatch(document.body.textContent,/sync now|connect gmail/i);
  await click("Set up with Gmail");
  assert.deepEqual(order,["write","open"]);
  assert.equal(copied[0],"jobs+"+"a".repeat(32)+"@inbox.example.test");
  assert.deepEqual(opened,["https://mail.google.com/mail/u/0/#settings/fwdandpop"]);
  assert.equal(document.querySelector("dialog input").value,copied[0]);
  records.inbox_messages.push({id:"code",subject:"Forwarding confirmation",preview:"Confirmation code 123456",received_at:new Date().toISOString()});
  await refresh();
  assert.match(document.querySelector("dialog").textContent,/123456/);
  await click("Copy code");
  assert.equal(copied[1],"123456");
  await click("I verified");
  await click("Forward one email");
  assert.equal(document.querySelectorAll("details label select").length,0);
  records.inbox_messages.unshift({id:"new",subject:"Example Designer",preview:"Interview invitation",suggestion:"Interview",received_at:new Date().toISOString()});
  await refresh();
  await click("Finish setup");
  assert.equal(completed,true);
  assert.equal(document.querySelector("dialog"),null);
  const [job,status]=document.querySelectorAll("details label select");
  assert.equal(job.value,"job");
  assert.equal(status.value,"Interview");
  await act(()=>{status.value="Assessment";status.dispatchEvent(new window.Event("change",{bubbles:true}));});
  await refresh();
  assert.equal(document.querySelectorAll("details label select")[1].value,"Assessment");
  await act(()=>document.querySelector(".setup-resume").click());
  window.navigator.clipboard.write=async()=>{throw Error("denied");};
  await click("Set up with Gmail");
  assert.equal(opened.length,1);
  assert.match(document.querySelector("dialog").textContent,/Copy the address above/);
  assert.equal(document.querySelector("dialog input").value,copied[0]);
});
