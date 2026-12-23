const {test}=require("node:test");
const assert=require("node:assert/strict");
const {JSDOM}=require("jsdom");

test("auth modes, password visibility, sign-in error, Google and reset routing",async()=>{
 const {build}=await import("vite");
 const result=await build({
   envFile:false,publicDir:false,logLevel:"error",
   plugins:[{name:"auth-fixture",enforce:"pre",resolveId(id){
     if(id.endsWith("supabaseClient"))return "\0client";
     if(id.endsWith("auth-fixture.jsx"))return process.cwd()+"/tests/auth-fixture.jsx";
   },load(id){
     if(id==="\0client")return "export const supabase=window.fixture";
     if(id.endsWith("/tests/auth-fixture.jsx"))return `
       import {createRoot} from "react-dom/client";
       import {MemoryRouter} from "react-router-dom";
       import Auth from "../src/pages/Auth.jsx";
       createRoot(document.body).render(<MemoryRouter initialEntries={["/auth?mode=signup"]}><Auth/></MemoryRouter>);
     `;
   }}],
   build:{write:false,minify:false,lib:{entry:"auth-fixture.jsx",formats:["iife"],name:"AuthTest"}}
 });
 const {window:w}=new JSDOM("<body></body>",{runScripts:"outside-only",url:"https://example.test/auth"});
 w.process={env:{NODE_ENV:"production"}};
 const calls=[];
 w.fixture={auth:{
   signInWithOAuth:async opts=>{calls.push(opts.provider);return {};},
   signInWithPassword:async()=>({error:{message:"Incorrect credentials"}}),
   signUp:async opts=>{calls.push(opts.options.data.offerly_setup);return {data:{session:null}};},
   resetPasswordForEmail:async(_,opts)=>{calls.push(opts.redirectTo);return {};}
 }};
 const find=s=>w.document.querySelector(s);
 const click=text=>[...w.document.querySelectorAll("button")].find(b=>b.textContent.trim()===text).click();
 const type=(id,value)=>{
   const el=find(id);
   Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,"value").set.call(el,value);
   el.dispatchEvent(new w.Event("input",{bubbles:true}));
 };
 const wait=async fn=>{
   for(let i=0;i<80;i++){if(fn())return;await new Promise(resolve=>setTimeout(resolve,10));}
   assert.fail(w.document.body.textContent);
 };
 try{
   w.eval([result].flat()[0].output.find(o=>o.type==="chunk").code);
   await wait(()=>find("#password"));
   assert.equal(find("#password").autocomplete,"new-password");
   click("Continue with Google");
   await wait(()=>calls.length===1&&!find("fieldset").disabled);
   type("#email","user@example.test");
   type("#password","fixture-only");
   await wait(()=>find(".auth-button").textContent==="Create account");
   click("Create account");
   await wait(()=>find('[role="status"]'));
   assert.equal(find("#password").value,"");
   type("#password","fixture-only");
   find(".auth-password button").click();
   await wait(()=>find("#password").type==="text");
   click("Log in");
   await wait(()=>find('[role="alert"]'));
   click("Forgot password?");
   await wait(()=>!find("#password"));
   click("Send reset link");
   await wait(()=>find('[role="status"]'));
   assert.deepEqual(calls,["google",1,"https://example.test/reset-password"]);
 }finally{w.close();}
});
