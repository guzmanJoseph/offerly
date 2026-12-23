// The single Cloudflare rule matches jobs@domain and preserves the +tag.
export function forwardingAddress(token, domain) {
  return "jobs+" + token.replaceAll("-", "") + "@" + domain;
}

export function recipientToken(recipient, domain) {
  if (!domain || typeof recipient !== "string") return null;
  const [local, host, extra] = recipient.toLowerCase().split("@");
  if (extra !== undefined || host !== domain.toLowerCase()) return null;
  // Keep previously provisioned literal addresses working.
  return /^(?:jobs\+)?([a-f0-9]{32})$/.exec(local)?.[1] ?? null;
}
