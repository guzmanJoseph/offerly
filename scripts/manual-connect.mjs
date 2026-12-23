import {readFileSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {mkdtempSync} from "node:fs";
const read=file=>readFileSync(new URL("../src/offerly-extension/"+file,import.meta.url),"utf8");
const code=["recruiters.js","connectPanel.js","manualConnect.js"].map(file=>read(file).replace(/^import .*$/gm,"").replaceAll("export function","function")).join("\n");
const path=join(mkdtempSync(join(tmpdir(),"offerly-")),"connect.html");
writeFileSync(path,`<!doctype html><meta charset="utf-8"><title>Offerly Connect</title>
<style>:root{color-scheme:light dark}body{font:16px system-ui;max-width:540px;margin:4vh auto;padding:16px}input,button{padding:9px;border-radius:10px;max-width:90%}${read("connect.css")}</style>
<h1>Offerly Connect</h1><p>Check the employer and title on the <a href="https://job-boards.greenhouse.io/tastylive/jobs/6303684004" target="_blank" rel="noreferrer">job posting</a>. These example values are editable.</p>
<label>Company <input id="company" value="tastylive"></label><p><label>Role <input id="role" value="Junior Software Engineer"></label></p>
<button id="reset">Update job and reset draft</button><main></main><script>
${code}
function render(){
const value=id=>document.getElementById(id).value.trim();
mountManual(document.querySelector("main"),{company:value("company"),role:value("role")});
document.querySelector("details").open=true;
}
document.getElementById("reset").onclick=()=>{if(confirm("Reset this draft?"))render();};
render();
</script>`);
console.log(path);
