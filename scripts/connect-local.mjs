// Stage an unpacked test copy without touching the published extension sources.
import {cpSync,mkdtempSync,readFileSync,readdirSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const key=process.env.VITE_SUPABASE_ANON_KEY||"";
const url=process.env.VITE_SUPABASE_URL||"http://127.0.0.1:54321";
if(!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(url))throw Error("Use local Supabase only.");
if(!/^sb_publishable_[\w-]+$/.test(key)&&!(key.split(".").length===3&&/^[\w.-]+$/.test(key)&&
 JSON.parse(Buffer.from(key.split(".")[1],"base64url")).role==="anon"))throw Error("Supply a local public anon key.");
const out=mkdtempSync(join(tmpdir(),"offerly-connect-"));
cpSync("src/offerly-extension",out,{recursive:true});
for(const file of readdirSync(out).filter(f=>f.endsWith(".js"))){
 const path=join(out,file);
 const code=readFileSync(path,"utf8")
  .replaceAll(/https:\/\/[a-z0-9]+\.supabase\.co/g,url)
  .replaceAll(/sb_publishable_[\w-]+/g,key)
  .replaceAll("https://offerlyjob.com/","http://localhost:5173/")
  .replace("const connectEnabled=false;","const connectEnabled=true;");
 writeFileSync(path,code);
}
const path=join(out,"manifest.json");
const manifest=JSON.parse(readFileSync(path,"utf8"));
manifest.name="Offerly Connect · Local only";
manifest.host_permissions.push(new URL(url).protocol+"//"+new URL(url).hostname+"/*");
writeFileSync(path,JSON.stringify(manifest,null,2));
console.log(out);
