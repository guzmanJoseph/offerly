import { createClient } from "npm:@supabase/supabase-js@2.110.0";
import { classifyLocally } from "../scan-gmail/classifier.ts";

Deno.serve(async req => {
  const secret = Deno.env.get("INBOX_SECRET");
  const reply = (status:number) => new Response(null,{status});
  if (req.method !== "POST" || !secret || secret.length < 32 ||
      req.headers.get("authorization") !== "Bearer "+secret) return reply(403);

  const data = await req.json().catch(()=>null);
  if (!data || ![data.token,data.subject,data.body,data.messageId].every(x=>typeof x==="string")
      || !/^[a-f0-9]{32}$/.test(data.token) || data.body.length>8000 ||
      data.subject.length>240 || data.messageId.length>300) return reply(400);
  const db = createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const {data:alias,error} = await db.from("inbox_aliases").select("user_id").eq("token",data.token).maybeSingle();
  if(error) return reply(503);
  if(!alias) return reply(404);

  const subject = data.subject.replace(/\0/g,"");
  const body = data.body.replace(/\0/g,"").replace(/^[\s\S]{0,500}?-{3,}\s*Forwarded message\s*-{3,}\s*/i,"");
  const result = classifyLocally({subject,body});
  const code = /forwarding confirmation|confirmation of forwarding/i.test(subject)
    && body.match(/confirmation code\s*:?\s*(\d{5,12})\b/i)?.[1];
  const digest = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(data.messageId || JSON.stringify([subject,body])));
  const fingerprint = Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,"0")).join("");
  const saved = await db.from("inbox_messages").insert({
    user_id:alias.user_id, fingerprint, subject:subject || "(No subject)",
    preview:code ? "Confirmation code "+code : body.trim().slice(0,600),
    suggestion:code ? "" : result.reason==="Application receipt" ? "Applied" :
      result.eventType==="Unrelated" ? "" : result.eventType
  });
  return reply(saved.error && saved.error.code!=="23505" ? 503 : 204);
});
