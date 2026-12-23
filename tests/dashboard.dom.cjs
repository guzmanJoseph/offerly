const {test}=require("node:test");
const assert=require("node:assert/strict");
const {JSDOM}=require("jsdom");

test("dashboard renders filtered cohort, preserves failed move and commits successful move",async()=>{
  const {build}=await import("vite");
  const result=await build({
    envFile:false,publicDir:false,logLevel:"error",
    plugins:[{
      name:"fixture",enforce:"pre",
      resolveId(id){
        if(id.endsWith("supabaseClient")) return "\0fixture";
        if(id.endsWith("fixture.jsx")) return process.cwd()+"/tests/fixture.jsx";
      },
      load(id){
        if(id==="\0fixture") return "export const supabase=window.fixture";
        if(id.endsWith("/tests/fixture.jsx")) return `
          import {createRoot} from "react-dom/client";
          import {MemoryRouter} from "react-router-dom";
          import Dashboard from "../src/pages/Dashboard.jsx";
          createRoot(document.body).render(<MemoryRouter><Dashboard completed/></MemoryRouter>);
        `;
      }
    }],
    build:{write:false,minify:false,lib:{entry:"fixture.jsx",formats:["iife"],name:"Fixture"}}
  });
  const {window}=new JSDOM("<body></body>",{runScripts:"outside-only",url:"https://example.test/"});
  window.process={env:{NODE_ENV:"production"}}; window.TextEncoder=TextEncoder;
  window.TextDecoder=TextDecoder;
  window.fixture={
    auth:{getUser:async()=>({data:{user:{id:"demo"}}})},
    from(table){
      assert.equal(table,"applications");
      return {
        select(){return this;},eq(){return this;},order(){return this;},
        range:async()=>({data:rows}),update(values){this.values=values;return this;},
        maybeSingle(){return failed?{error:new Error("Test conflict")}:{data:{...rows[0],...this.values}};}
      };
    }
  };
  let failed=true;
  const rows=["Applied","Offer","Saved"].map((status,id)=>({id:id+1,company:"Example",role:"Designer",status,date_applied:"2026-01-01",source:id?"Manual":"CSV"}));
  const {document}=window;
  const find=s=>document.querySelector(s);
  const counts=()=>[...document.querySelectorAll(".lanes header strong")].map(n=>n.textContent);
  const wait=async condition=>{
    for(let i=0;i<100;i++){
      if(condition()) return;
      await new Promise(resolve=>setTimeout(resolve,20));
    }
    assert.fail(document.body.textContent.slice(0,400));
  };
  function dragToInterview(){
    const transfer=new Map();
    for(const [target,type] of [[find("article"),"dragstart"],[find(".lanes section:nth-child(3)"),"drop"]]){
      const event=new window.Event(type,{bubbles:true,cancelable:true});
      event.dataTransfer={setData:(k,v)=>transfer.set(k,v),getData:k=>transfer.get(k)};
      target.dispatchEvent(event);
    }
  }
  function change(selector,value){
    const select=find(selector);
    select.value=value;
    select.dispatchEvent(new window.Event("change",{bubbles:true}));
  }
  try {
    const bundle=[result].flat()[0].output.find(o=>o.type==="chunk");
    window.eval(bundle.code);
    await wait(()=>find("h1 small")?.textContent==="2");
    assert.deepEqual(counts(),["1","0","0","1","0"]);
    dragToInterview();
    await wait(()=>find("[role=alert]"));
    assert.deepEqual(counts(),["1","0","0","1","0"]);
    failed=false;
    dragToInterview();
    await wait(()=>counts()[2]==="1");
    change("select[aria-label=Source]","CSV");
    await wait(()=>find("h1 small").textContent==="1");
    assert.deepEqual(counts(),["0","0","1","0","0"]);
    assert.equal(document.querySelectorAll(".ribbons path").length,1);
  } finally {window.close();}
});
