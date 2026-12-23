import { Link } from "react-router-dom";
import PolicyLinks from "../components/PolicyLinks";
import "../styles/privacy.css";

export default function Policies({refunds = false}) {
  return <main className="privacy-page">
    <article className="privacy-container">
      <Link className="privacy-home" to="/">← Back to Offerly</Link>
      <h1 className="privacy-title">{refunds ? "Cancellations and refunds" : "Terms of service"}</h1>
      <p className="privacy-updated">Effective December 23, 2026</p>
      {refunds ? <>
        <h2>Free accounts and beta testing</h2>
        <p>Tracking is free. Sandbox checkouts simulate payments and do not charge you or activate a paid plan. Never enter real payment details in a test checkout.</p>
        <h2>Cancel a paid subscription</h2>
        <p>When paid plans are available, open <Link to="/settings#plans">Settings → Plans</Link> and choose Manage billing. Complete cancellation in the billing portal and check the end date on your confirmation. If the portal is unavailable, contact us below. Cancel before renewal to avoid the next charge. Cancel before deleting your account or removing the extension.</p>
        <h2>Request a refund</h2>
        <p>Cancellation stops future renewals. It does not automatically refund past payments. For a duplicate, unexpected charge or a service issue, contact us with your account email, payment date and receipt reference. Never send card numbers or passwords.</p>
        <p>We review requests individually. If your receipt identifies another seller, follow its refund instructions or contact us for help. Approved refunds go back to the original payment method. Bank processing times vary. This policy does not limit your rights under applicable law.</p>
      </> : <>
        <p>By creating an account or using Offerly, you agree to these terms. Use Offerly only if you can legally enter this agreement. Keep your login private and contact us if you suspect unauthorized use.</p>
        <h2>Your job search</h2>
        <p>Offerly organizes opportunities, applications and contacts. Employers control hiring and job availability. Listings, matches, automated status changes and AI drafts can be inaccurate. Check all information before you apply or send a message. We cannot guarantee an interview, an offer or a reply.</p>
        <h2>Your information and responsibilities</h2>
        <p>You retain your content and allow us to process it to provide the features you use. Share only information you have permission to use. Review our <Link to="/privacy">Privacy Policy</Link> before forwarding mail or connecting the extension.</p>
        <p>Use contact information only for relevant professional outreach. Respect opt-outs and third-party site rules. Do not spam, harass, resell contacts, scrape the service, bypass limits or create extra accounts to obtain credits. We may restrict access to protect users or prevent abuse.</p>
        <h2>Plans and availability</h2>
        <p>Free includes up to 10 distinct recruiter contacts per account. Pending requests reserve a credit. Unsuccessful matches release it. Search and provider limits can delay access. Pro includes 100 lookup attempts per UTC calendar month. Attempts count even when no email is found. Monthly allowances reset without rollover.</p>
        <p>Where available, paid subscriptions renew monthly at the price shown at checkout until canceled. Review the total and any taxes before subscribing. See <Link to="/refunds">cancellations and refunds</Link> for help. Free tracking does not require a subscription.</p>
        <h2>Changes and account closure</h2>
        <p>Beta features can change or become unavailable. We will post revised terms here and provide notice of material changes. You can export your data and delete your account in Settings. Cancel paid subscriptions first.</p>
      </>}
      <div className="contact-card"><p>Need help? <a href="mailto:jguzmannn05@gmail.com">jguzmannn05@gmail.com</a></p><PolicyLinks/></div>
    </article>
  </main>;
}
