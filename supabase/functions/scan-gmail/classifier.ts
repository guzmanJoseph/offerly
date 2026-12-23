import type { ClassificationResult, GmailEmail } from "./types.ts";
import { currentMessage, normalize } from "./filter.ts";

const events = ["Assessment", "Interview", "Offer", "Rejected", "Unrelated"];
export function validateClassification(value: unknown): ClassificationResult {
  const v = value as ClassificationResult;
  if (!v || !events.includes(v.eventType) || typeof v.ambiguous !== "boolean"
    || !Number.isFinite(v.confidence) || v.confidence < 0 || v.confidence > 1
    || ![v.company, v.role, v.interviewDate, v.reason, v.evidence].every(x => typeof x === "string")) {
    throw new Error("Invalid classifier response; retry required");
  }
  if (v.interviewDate && !Number.isFinite(Date.parse(v.interviewDate))) v.interviewDate = "";
  return v;
}

export function canAutoUpdate(result: ClassificationResult, email: GmailEmail): boolean {
  const evidence = normalize(result.evidence);
  return result.eventType !== "Unrelated" && !result.ambiguous && result.confidence >= 0.9
    && evidence.length >= 15
    && normalize(`${email.subject} ${currentMessage(email.body)}`).includes(evidence);
}

// Local suggestions are deliberately review-only. Do not infer employer or role.
export function classifyLocally(email: Pick<GmailEmail,"subject"|"body">): ClassificationResult {
  const text = email.subject+" "+currentMessage(email.body);
  const patterns = [
    ["Interview",/invite you to (?:an )?interview|schedule (?:your|an) interview/i],
    ["Assessment",/complete (?:your|the|an) (?:online )?assessment/i],
    ["Rejected",/pursue other candidates|will not be moving forward/i],
    ["Offer",/pleased to offer you (?:the|a) position/i],
  ] as const;
  const hits = patterns.filter(([,pattern])=>pattern.test(text));
  const receipt = !hits.length && /thank you for your application|received your application/i.test(text);
  return {
    eventType:hits.length===1 ? hits[0][0] : "Unrelated",
    company:"",role:"",interviewDate:"",confidence:0,ambiguous:true,
    reason:receipt ? "Application receipt" : "Verify the original message and application",
    evidence:hits.length===1 ? text.match(hits[0][1])?.[0] || "" : ""
  };
}
