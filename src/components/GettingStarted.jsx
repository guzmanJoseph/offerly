import { Link } from "react-router-dom";
import "../styles/gettingStarted.css";

export default function GettingStarted({hasJobs,onAdd}) {
  return <details className="getting-started" open={!hasJobs || undefined}>
    <summary>{hasJobs ? "Your Offerly quick guide" : "Start with your first job"}</summary>
    <p>{hasJobs ? "Keep your tracker up to date with these three steps." : "Already applied somewhere? Add it here, or start with Discover below."}</p>
    {!hasJobs && <button type="button" className="primary" style={{marginBottom:16}} onClick={onAdd}>Add my first job</button>}
    <div className="getting-started-grid">
      <Link to="/discover"><span>01</span><strong>Find and save a job</strong><small>Browse Discover and select Save job.</small></Link>
      <Link to="/applications"><span>02</span><strong>Track your application</strong><small>Apply on the employer’s site, then mark it Applied here.</small></Link>
      <Link to="/inbox"><span>03</span><strong>Connect email updates</strong><small>Follow the forwarding guide when you’re ready.</small></Link>
    </div>
  </details>;
}
