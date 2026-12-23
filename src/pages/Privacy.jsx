import PolicyLinks from "../components/PolicyLinks";
import "../styles/privacy.css";
import { Link } from "react-router-dom";

export default function Privacy() {
  return (
    <div className="privacy-page">
      <div className="privacy-container">
        <Link to="/" className="privacy-home">
          ← Back to Home
        </Link>

        <h1 className="privacy-title">Offerly Privacy Policy</h1>

        <p className="privacy-updated">Last Updated • December 23, 2026</p>

        <p>
          Offerly helps users organize their job search by saving job postings,
          tracking applications, organizing networking contacts, and monitoring
          recruiting progress. This policy explains what information Offerly
          collects, how it is used, and how you can manage or delete it.
        </p>

        <h2>Information We Collect</h2>

        <ul>
          <li>
            Account information, such as the email address and account
            identifiers used to create and manage your Offerly account.
          </li>
          <li>
            Information you choose to save in Offerly, including job postings,
            application details, notes, and networking contacts.
          </li>
          <li>
            Technical and diagnostic information needed to operate and secure
            Offerly.
          </li>
          <li>
            Messages you choose to forward to your private Offerly address.
          </li>
        </ul>

        <h2>Forwarded email</h2>
        <p>
          Offerly Inbox works without mailbox access. You choose which messages
          to forward, individually or through a filter in your email provider.
          Cloudflare processes incoming mail and discards attachments. Offerly
          processes the subject and up to 8,000 characters of message text to
          automatically update uniquely matched applications. Uncertain matches stay in Inbox for review.
        </p>

        <h2>How We Use Information</h2>

        <p>
          We use information to provide and maintain Offerly’s features,
          including saving job postings, managing applications and networking
          contacts, and reviewing recruiting updates you forward.
        </p>

        <p>
          We use Google user data only to provide the Offerly features described
          in this policy. We do not sell Google user data, use it for
          advertising, or use it to train generalized artificial intelligence
          or machine-learning models.
        </p>

        <h2>Chrome Extension</h2>

        <p>
          The extension has broad HTTPS site access to support job sites. Its content scripts can run on HTTPS pages except mail.google.com to detect supported application workflows. It uses browser storage and can use the Chrome debugger permission to interact with form controls. The extension reads the active job page and can save a posting
          from its structured data. If you request AI suggestions, Offerly
          receives the posting URL, title, heading and page text. On recognized
          Greenhouse, Ashby and Workday pages, the extension checks visible
          confirmations before updating saved jobs. No employer form is
          submitted by Offerly. Check the status in Applications.
        </p>
        <p>
          Drafting sends the question, job description, existing answer and
          selected professional profile information to OpenAI through Offerly.
          Review a suggestion before inserting it. Once inserted, the site can
          read the answer. Autofill may also attach your selected default résumé.
        </p>

        <h2>Offerly Connect</h2>
        <p>
          Opening a search shares the search terms with LinkedIn or Google.
          Terms can include the employer, job title, location or university.
          Creating a template runs in your browser. Choosing AI editing sends
          the visible draft, tone and message type to OpenAI through Offerly.
          Remove private information before requesting edits. You decide
          whether to send the result outside Offerly.
        </p>

        <p>When external discovery is enabled, searches may run after a confirmed submission or at your request. We send employer names, domains and role criteria to FullEnrich or Apollo. To find a work email we may share the professional’s name, company and profile URL. Offerly stores matches, lookup usage and outreach history. Use Networking to manage discovery preferences.</p>
        <h2>Billing and product usage</h2>
        <p>Stripe hosts checkout and the billing portal. It collects payment details and processes subscriptions. Offerly stores customer references, billing event identifiers and subscription dates. We use account, application and lookup records to calculate aggregate signup, usage and subscription counts.</p>
        <p>We use browser storage for sign-in and preferences. The tutorial video loads from YouTube’s privacy-enhanced player, which receives technical information such as your IP address. External job links open sites with their own privacy policies.</p>
        <h2>AI Processing</h2>

        <p>
          Offerly uses local rules to suggest a status. If you choose Suggest with AI,
          Offerly sends the forwarded subject and preview to OpenAI. When you request
          AI extraction of a job posting, Offerly sends posting information to
          OpenAI for that purpose.
        </p>

        <p>
          OpenAI states that API data is not used to train or improve its models
          by default. OpenAI may retain API content in abuse-monitoring logs for
          up to 30 days by default, subject to its stated exceptions. Offerly
          does not opt in to using Google user data to train generalized models.
        </p>

        <h2>Data Sharing</h2>

        <p>We do not sell your personal information or Google user data.</p>

        <p>
          We share information with service providers only as needed to operate
          Offerly. These providers include Supabase for database, authentication,
          and backend infrastructure, and OpenAI when Offerly uses its API to
          process recruiting messages or job postings. They process information
          to provide services to Offerly under their applicable terms and
          policies.
        </p>

        <h2>Forwarded email retention and deletion</h2>
        <p>
          Offerly stores the subject, a preview of up to 600 characters or a
          forwarding code, a suggested status, a timestamp and a duplicate
          identifier until you delete the message or apply the update.
          Automatic updates replace the email with the company, role and status change until you remove it. Deleting the preview leaves the original in your mailbox.
        </p>
        <p>
          Remove forwarding filters in your email provider and disable your
          Offerly address to stop new deliveries. Existing previews and saved
          applications remain until you remove them.
        </p>

        <p>
          If you request deletion of your Offerly account, we will delete your
          account information and associated application data from active
          systems within 30 days. Protected backup copies may remain until they
          are overwritten in the normal backup cycle. We may retain information
          longer where required by law or for security purposes.
        </p>

        <p>
          You can also revoke Offerly’s access in your Google Account security
          settings. Revoking access prevents future Gmail access but does not
          delete information already stored in Offerly.
        </p>

        <h2>Data Security</h2>

        <p>
          We use reasonable safeguards designed to protect information from
          unauthorized access, use, or disclosure. Data is transmitted over
          HTTPS, and access to stored information is limited to what is needed
          to operate and secure Offerly.
        </p>

        <h2>Your Choices and Requests</h2>

        <p>
          You can stop forwarding at any time
          and request deletion of your information or Offerly account. To make a
          privacy or deletion request, contact us using the email below.
        </p>

        <h2>Google API Services Limited Use</h2>

        <p>
          Offerly’s use and transfer of information received from Google APIs
          will adhere to the Google API Services User Data Policy, including its
          Limited Use requirements.
        </p>

        <h2>Changes to This Policy</h2>

        <p>
          We may update this policy as Offerly’s features or data practices
          change. We will update the date above when we make changes. If a
          change affects how Offerly accesses or uses Google user data, we will
          provide notice and request consent where required.
        </p>

        <PolicyLinks/>
        <h2>Contact</h2>

        <div className="contact-card">
          <p>Questions, privacy requests, or account deletion requests?</p>

          <p>
            Email us at{" "}
            <a href="mailto:jguzmannn05@gmail.com">jguzmannn05@gmail.com</a>
          </p>
        </div>
      </div>
    </div>
  );
}