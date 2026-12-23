export function needsSetupCheck(user) {
  if (!user?.id) return false;
  if (user.user_metadata?.offerly_setup === 1) return true;
  // OAuth signups don't go through the email signup form.
  const elapsed = Date.parse(user.last_sign_in_at) - Date.parse(user.created_at);
  return elapsed >= 0 && elapsed < 5 * 60 * 1000;
}

export function initialContact(user) {
  return {
    email:user.email || "",
    firstName:user.user_metadata?.given_name || "",
    lastName:user.user_metadata?.family_name || "",
  };
}
