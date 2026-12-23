const {test}=require("node:test");
const assert=require("node:assert/strict");
const {JSDOM}=require("jsdom");
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));

test("homepage example, recruiter deep link, editable outreach and confirmed reminder",async()=>{
 const {build}=await import("vite");
 const result=await build({
   envFile:false,publicDir:false,logLevel:"error",
   define:{"import.meta.env.VITE_OUTREACH":JSON.stringify("false")},
   plugins:[{name:"launch-fixture",enforce:"pre",resolveId(id){
     if(id.endsWith("supabaseClient"))return "\0client";
     if(id.endsWith("launch-fixture.jsx"))return process.cwd()+"/tests/launch-fixture.jsx";
   },load(id){
     if(id==="\0client")return "export const supabase=window.fixture";
     if(id.endsWith("/tests/launch-fixture.jsx"))return `
       import {createRoot} from "react-dom/client";
       import {MemoryRouter} from "react-router-dom";
       import Home from "../src/pages/Home.jsx";
       import Discovery from "../src/networking/Discovery.jsx";
       createRoot(document.body).render(<MemoryRouter initialEntries={["/networking?application=42&contact=7"]}>
         <Home/><Discovery contacts={[{id:7,company:"Example",name:"Sample",role:"Product recruiter"}]} onRefresh={()=>{}}/>
       </MemoryRouter>);
     `;
   }}],
   build:{write:false,minify:false,lib:{entry:"launch-fixture.jsx",formats:["iife"],name:"Launch"}}
 });
 const {window:w}=new JSDOM("<body></body>",{runScripts:"outside-only",url:"https://example.test/"});
 w.process={env:{NODE_ENV:"production"}};
 const writes=[];
 w.fixture={auth:{getUser:async()=>({data:{user:{id:"owner"}}})},from(table){
   return {select(){return this;},eq(){return this;},is(){return this;},
    order:async()=>({data:[{id:42,company:"Example",role:"Product Manager",status:"Applied"}]}),
    update(row){writes.push({table,row});return this;},single:async()=>({error:null})};
 }};
 const doc=w.document;
 const byText=text=>[...doc.querySelectorAll("button")].find(el=>el.textContent.includes(text));
 async function wait(fn){
   for(let i=0;i<60;i++){if(fn())return;await delay(10);}
   assert.fail(doc.body.textContent.slice(-280));
 }
 try{
   w.eval([result].flat()[0].output.find(o=>o.type==="chunk").code);
   await wait(()=>byText("Create draft"));
   assert.equal(doc.querySelector(".landing-primary").getAttribute("href"),"/auth?mode=signup");
   for(const label of ["Save this example job","Mark example as applied","Simulate an interview email"]){
     await wait(()=>byText(label));
     byText(label).click();
   }
   await wait(()=>doc.body.textContent.includes("Your tracker now shows Interview"));
   byText("Create draft").click();
   await wait(()=>byText("Schedule follow-up"));
   assert.match(doc.querySelector('[aria-label="Editable introduction"]').value,/recently applied for the Product Manager/);
   w.confirm=()=>false;
   byText("Schedule follow-up").click();
   assert.equal(writes.length,0);
   w.confirm=()=>true;
   byText("Schedule follow-up").click();
   await wait(()=>doc.body.textContent.includes("Follow-up saved"));
   assert.equal(writes.length,1);
   assert.equal(writes[0].table,"contacts");
   assert.ok(writes[0].row.next_follow_up>writes[0].row.last_contacted);
 }finally{w.close();}
});
