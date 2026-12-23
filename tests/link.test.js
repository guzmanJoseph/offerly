import {test} from "node:test";
import assert from "node:assert/strict";
import "../src/offerly-extension/link.js";
const {callback,extensionId}=globalThis.offerlyLink;
const good="https://"+extensionId+".chromiumapp.org/offerly?state=once&code=test";
test("extension callback requires registered origin, path, fresh state and one code",()=>{
 assert.equal(callback(good,"once",Date.now()),"test");
 for(const value of [good+"&code=second",good+"#fragment",good.replace("once","other"),good.replace(".org/",".org.invalid/"),good.replace("/offerly?","/other?"),good+"&error=denied"])assert.throws(()=>callback(value,"once",Date.now()));
 assert.throws(()=>callback(good,"once",Date.now()-301000));
});
