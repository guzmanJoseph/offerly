import {useState} from "react";
import {Link} from "react-router-dom";
import {FiArrowRight,FiArrowUpRight,FiCheck,FiChrome,FiCalendar,FiUsers,FiLayers,FiPlayCircle} from "react-icons/fi";
import "../styles/home.css";

const store="https://chromewebstore.google.com/detail/fphkldkkmkhefaknadkfekeappojnoji";
const sample=[
  {company:"Orbit",role:"Software Engineer",place:"Austin, TX",color:"#2676df",stage:"Applied",detail:"Application submitted",next:"Check for a reply",date:"May 6"},
  {company:"Forma",role:"Product Designer",place:"Remote",color:"#7954cc",stage:"Assessment",detail:"Design exercise received",next:"Finish the design exercise",date:"May 8"},
  {company:"Summit",role:"Platform Engineer",place:"Boston, MA",color:"#008276",stage:"Interview",detail:"Interview scheduled",next:"Prepare for the technical interview",date:"May 10"}
];

function Preview(){
  const [index,setIndex]=useState(0);
  const job=sample[index];
  return <section className="landing-demo" aria-label="Interactive example with fictional applications">
    <div className="demo-heading"><strong>Applications</strong><span>Interactive example</span></div>
    <div className="demo-grid">
      <div className="demo-list" role="group" aria-label="Choose an example application">
        {sample.map((item,i)=><button key={item.company} aria-pressed={index===i} onClick={()=>setIndex(i)}>
          <b style={{background:item.color}}>{item.company[0]}</b>
          <span><strong>{item.company}</strong><small>{item.role}</small></span>
          <em style={{"--stage":item.color}}>{item.stage}</em>
        </button>)}
      </div>
      <div className="demo-detail" aria-live="polite">
        <small>{job.company} · {job.place}</small>
        <h2>{job.role}</h2>
        <div><FiCheck/>{job.detail}</div>
        <div><FiCalendar/><span>{job.next}<small>{job.date}</small></span></div>
      </div>
    </div>
  </section>;
}

export default function Home(){
  return <div className="home">
    <nav aria-label="Main">
      <Link to="/" className="landing-brand"><img src="/offerly.svg" width="34" height="34" alt=""/>Offerly</Link>
      <div><a href="#features">Features</a><a href="#extension">Extension</a><a href="#tutorial">Tutorial</a></div>
      <Link to="/auth" className="landing-login">Log in <FiArrowRight/></Link>
    </nav>
    <main>
      <section className="landing-hero">
        <h1>Your job search,<br/><span>all in one place.</span></h1>
        <p>Fill out applications with your saved profile, track each role, and know who to follow up with next.</p>
        <div className="landing-actions">
          <Link to="/auth?mode=signup" className="landing-primary">Start for free <FiArrowRight/></Link>
          <a href={store} target="_blank" rel="noreferrer"><FiChrome/> Add to Chrome</a>
        </div>
      </section>
      <Preview/>
      <section id="features">
        <h2>From application to interview.</h2>
        <div className="landing-features">
          <article><FiLayers/><h3>Track every role</h3><p>Import your spreadsheet or save jobs as you browse. See which applications have moved forward.</p></article>
          <article><FiUsers/><h3>Find a connection</h3><p>Look for recruiters and alumni in your contacts. Draft a personal introduction and review it before you send.</p></article>
          <article><FiCalendar/><h3>Plan your next step</h3><p>Keep interviews, deadlines and follow-up reminders together on your calendar.</p></article>
        </div>
      </section>
      <section id="extension">
        <div><FiChrome/><h2>Apply right in Chrome.</h2><p>Save a job, fill supported fields and check your answers on the employer’s site. You decide when to submit.</p>
          <a className="landing-primary" href={store} target="_blank" rel="noreferrer">Get the extension <FiArrowUpRight/></a>
        </div>
        <div id="tutorial"><h3><FiPlayCircle/> See Offerly in action</h3>
          <iframe loading="lazy" src="https://www.youtube-nocookie.com/embed/7RCoGj-yLs0" title="How to use Offerly" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/>
        </div>
      </section>
      <section className="landing-end"><h2>Ready to get organized?</h2><p>Application tracking and manual networking are free.</p>
        <Link to="/auth?mode=signup" className="landing-primary">Create your account <FiArrowRight/></Link>
      </section>
    </main>
    <footer><strong>© 2026 Offerly</strong><Link to="/privacy">Privacy</Link>
      <a href="mailto:jguzmannn05@gmail.com">Support</a>
      <a href="mailto:jguzmannn05@gmail.com?subject=University%20pilot">University pilots</a>
      <a href="mailto:jguzmannn05@gmail.com?subject=Offerly%20Pro%20interest">Pro interest</a>
    </footer>
  </div>;
}
