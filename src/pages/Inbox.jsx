import ForwardingInbox from "../components/ForwardingInbox";
import "../styles/importGmail.css";

export default function Inbox({userId,completed}) {
  return <section className="gmail-page offerly-inbox">
    <header className="gmail-page-heading">
      <div>
        <h1>Inbox</h1>
        <p>Forward a job email. Offerly automatically updates clear matches. Review anything uncertain here.</p>
      </div>
    </header>
    <ForwardingInbox completed={completed} userId={userId}/>
  </section>;
}
