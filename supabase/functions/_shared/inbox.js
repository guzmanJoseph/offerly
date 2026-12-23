export const statuses = ["Applied", "Assessment", "Interview", "Offer", "Rejected"];

export function isConfirmation(mail) {
  return /forwarding confirmation|confirmation of forwarding/i.test(mail.subject)
    || /^Confirmation code \d{5,12}$/.test(mail.preview);
}

export const classificationSchema = {
  type: "object", additionalProperties: false,
  required: ["status", "evidence"],
  properties: {
    status: { type: "string", enum: [...statuses, "Unknown"] },
    evidence: { type: "string" }
  }
};

export function supportedSuggestion(result, mail) {
  const evidence = result?.evidence;
  if (!statuses.includes(result?.status) || typeof evidence !== "string" ||
      evidence.trim().length < 10 || evidence.length > 200 ||
      ![mail.subject, mail.preview].some(field => field.includes(evidence))) return null;
  return {status: result.status, evidence};
}
