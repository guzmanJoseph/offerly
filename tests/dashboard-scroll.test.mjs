import {test} from "node:test";
import assert from "node:assert/strict";
import {JSDOM} from "jsdom";
import {createServer} from "vite";
import {createElement,act} from "react";
import {createRoot} from "react-dom/client";

test("back to top restores heading focus and respects reduced motion",async t=>{
  const dom=new JSDOM('<h1 tabindex="-1">Applications</h1><main></main>');
  const {window}=dom;
  Object.assign(globalThis,{window,document:window.document,IS_REACT_ACT_ENVIRONMENT:true});
  const server=await createServer({configFile:false,envDir:false,optimizeDeps:{noDiscovery:true},appType:"custom",
    server:{middlewareMode:true,hmr:false,watch:null}});
  const root=createRoot(document.querySelector("main"));
  t.after(async()=>{
    await act(()=>root.unmount());
    await server.close();
    window.close();
    for(const key of ["window","document","IS_REACT_ACT_ENVIRONMENT"])delete globalThis[key];
  });
  const {default:Button}=await server.ssrLoadModule("/src/dashboard/BackToTop.jsx");
  const heading={current:document.querySelector("h1")};
  await act(()=>root.render(createElement(Button,{heading})));
  const scroll=y=>act(()=>{window.scrollY=y;window.dispatchEvent(new window.Event("scroll"));});
  assert.equal(document.querySelector("button"),null);
  await scroll(500);
  window.matchMedia=()=>({matches:true});
  let options;
  window.scrollTo=value=>{options=value;};
  await act(()=>document.querySelector("button").click());
  assert.deepEqual(options,{top:0,behavior:"instant"});
  assert.equal(document.activeElement,heading.current);
  await scroll(0);
  assert.equal(document.querySelector("button"),null);
});
