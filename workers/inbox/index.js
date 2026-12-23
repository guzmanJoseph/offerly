import { recipientToken } from "./address.js";
import PostalMime from "postal-mime";

export default {
  async email(message, env) {
    const token = recipientToken(message.to, env.INBOX_DOMAIN);
    if (!token) return message.setReject("Unknown inbox");
    if (message.rawSize > 5_000_000) return message.setReject("Forward without large attachments");
    if (!env.INBOX_SECRET) throw Error("Inbox configuration missing");
    const mail = await new PostalMime().parse(message.raw);
    const body = mail.text || (mail.html || "").replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,"")
      .replace(/<[^>]+>/g," ").replace(/&nbsp;/gi," ").replace(/\s+/g," ");
    const response = await fetch(env.INBOX_URL, {
      method:"POST", redirect:"manual",
      headers:{"Content-Type":"application/json","Authorization":"Bearer "+env.INBOX_SECRET},
      body:JSON.stringify({token, subject:(mail.subject || "").slice(0,240),
        body:body.slice(0,8000), messageId:(mail.messageId || "").slice(0,300)})
    });
    if (response.status === 404) return message.setReject("Inactive inbox");
    if (!response.ok) throw Error("Inbox delivery failed (HTTP " + response.status + ")");
  }
};
