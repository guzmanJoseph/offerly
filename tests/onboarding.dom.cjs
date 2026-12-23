const {test}=require("node:test");
const assert=require("node:assert/strict");
const {JSDOM}=require("jsdom");

test("first-run setup preserves input on failure and skips saved profiles",async()=>{
  const {build}=await import("vite");
  const result=await build({
    envFile:false,publicDir:false,logLevel:"error",
    plugins:[{
      name:"setup-fixture",enforce:"pre",
      resolveId(id){
        if(id.endsWith("supabaseClient")) return "\0client";
        if(id.endsWith("ResumeManager")) return "\0manager";
        if(id.endsWith("autofillParser")) return "\0parser";
        if(id.endsWith("setup.jsx")) return process.cwd()+"/tests/setup.jsx";
      },
      load(id){
        if(id==="\0client") return "export const supabase=window.fixture";
        if(id==="\0manager") return "export default function Manager(){return null}";
        if(id==="\0parser") return "export function readResume(){} export function parseAutofillResume(){}";
        if(id.endsWith("/tests/setup.jsx")) return `
          import {createRoot} from "react-dom/client";
          import {MemoryRouter} from "react-router-dom";
          import FirstRun from "../src/pages/FirstRun.jsx";
          createRoot(document.body).render(<MemoryRouter><FirstRun user={window.user}><main>Dashboard</main></FirstRun></MemoryRouter>);
        `;
      }
    }],
    build:{write:false,minify:false,lib:{entry:"setup.jsx",formats:["iife"],name:"Setup"}}
  });
  let draft;
  for(const existing of [false,true,"resume"]){
    const {window}=new JSDOM("<body></body>",{runScripts:"outside-only",url:"https://example.test/"});
    window.process={env:{NODE_ENV:"production"}};
    window.user={id:"demo",email:"sample@example.test",user_metadata:{offerly_setup:1}};
    let saved,fail=false;
    window.fixture={auth:{getUser:async()=>({data:{user:window.user}})},from:()=>({
      select(){return this;},eq(){return this;},maybeSingle:()=>({data:existing==="resume"?draft:existing?{profile_data:{}}:null}),
      update(row){saved=row;return this;},insert(row){saved=row;return this;},single:()=>fail?{error:{message:"Test failure"}}:{data:{updated_at:"now"}}
    })};
    const find=s=>window.document.querySelector(s);
    const wait=async s=>{
      for(let i=0;i<80;i++){
        if(find(s))return find(s);
        await new Promise(resolve=>setTimeout(resolve,10));
      }
      assert.fail(s);
    };
    try{
      window.eval([result].flat()[0].output.find(o=>o.type==="chunk").code);
      if(!existing){
        await wait(".setup-primary");
        for(let i=0;i<7;i++){
          if(i===1) {
            find(".setup-options button").click();
            await wait('[aria-pressed="true"]');
          }
          if(i===2) assert.match(window.document.body.textContent,/University/);
          if(i===5) assert.equal(find('input[type="email"]').value,window.user.email);
          find(".setup-primary").click();
          await wait('progress[value="'+(i+2)+'"]');
        }
        assert.equal(saved.profile_data.setupDraft.step,7);
        assert.equal(saved.profile_data.careerStage,undefined);
        draft=JSON.parse(JSON.stringify(saved));
        fail=true;
        find(".setup-primary").click();
        await wait("[role=alert]");
        assert.match(window.document.body.textContent,/College student/);
        fail=false;
        find(".setup-primary").click();
      }
      if(existing==="resume"){
        await wait('progress[value="8"]');
        assert.match(window.document.body.textContent,/College student/);
        assert.equal(saved,undefined);
        continue;
      }
      await wait("main");
      if(existing) assert.equal(saved,undefined);
      else {
        assert.equal(saved.profile_data.setupComplete,true);
        assert.equal(saved.profile_data.careerStage,"College student");
        assert.equal(saved.profile_data.setupDraft,undefined);
      }
    }finally{window.close();}
  }
});
