import PolicyLinks from "../components/PolicyLinks";
import {useRef, useState} from "react";
import {Link} from "react-router-dom";
import {FiArrowRight,FiArrowUpRight,FiCheck,FiChrome,FiCalendar,FiUsers,FiLayers,FiPlay,FiX,FiMousePointer} from "react-icons/fi";
import "../styles/home.css";

const store="https://chromewebstore.google.com/detail/fphkldkkmkhefaknadkfekeappojnoji";
const steps = [
  {title:"Find a job you like", text:"Browse Discover and save a role, or add a job you found elsewhere.", stage:"Discover", action:"Save this example job", detail:"A role worth keeping", next:"Save it to your tracker"},
  {title:"Keep your applications together", text:"Apply on the employer’s site, then mark the job as Applied in Offerly.", stage:"Saved", action:"Mark example as applied", detail:"Saved to your tracker", next:"Apply on the employer’s website"},
  {title:"Follow every update", text:"Set up email forwarding in Inbox. Clear matches update automatically. Uncertain messages stay available for review.", stage:"Applied", action:"Simulate an interview email", detail:"Application submitted", next:"Wait for the employer’s reply"},
];
function Preview(){
  const [index,setIndex]=useState(0);
  const [received,setReceived]=useState(false);
  const step=steps[index];
  return <section id="how-it-works" className="landing-demo" aria-label="Interactive walkthrough with a fictional job">
    <div className="demo-heading"><strong>Try it before you sign up</strong><span>Fictional example · No account needed</span></div>
    <div className="demo-grid">
      <div className="demo-list" role="group" aria-label="Walkthrough steps">
        {steps.map((item,i)=><button key={item.title} aria-pressed={index===i} onClick={()=>{setIndex(i);setReceived(false);}}>
          <b style={{background:index===i?"#2676df":"#64748b"}}>{i+1}</b>
          <span><strong>{item.title}</strong><small>{item.text}</small></span>
        </button>)}
      </div>
      <div className="demo-detail" aria-live="polite">
        <small>Orbit · Example company</small>
        <h2>Software Engineer</h2>
        <span className="walkthrough-stage">{received?"Interview":step.stage}</span>
        <div><FiCheck/>{received?"Interview email matched to this application":step.detail}</div>
        <div><FiCalendar/><span>{received?"Your tracker now shows Interview":step.next}</span></div>
        <button className="walkthrough-action" onClick={()=>{if(index<2)setIndex(index+1);else if(!received)setReceived(true);else{setIndex(0);setReceived(false);}}}>
          {received?"Try again":step.action} <FiArrowRight/>
        </button>
        <small className="walkthrough-note">This demo does not submit applications or send email.</small>
      </div>
    </div>
  </section>;
}

function ProductTour() {
  const dialog = useRef(null);
  const player = useRef(null);
  const [failed, setFailed] = useState(false);

  function watch() {
    dialog.current.showModal();
    player.current.play().catch(error => {
      if (error.name === "NotSupportedError") setFailed(true);
    });
  }

  return <div className="tour-preview">
    <button className="tour-cover" type="button" onClick={watch} aria-haspopup="dialog"
      aria-label="Watch the Offerly video, 1 minute 6 seconds">
      <img src="/tour/cover.webp" width="648" height="1152" alt=""/>
      <span><FiPlay fill="currentColor" aria-hidden="true"/> Watch video <time dateTime="PT1M6S">1:06</time></span>
    </button>
    <dialog className="tour-player" ref={dialog} aria-label="Offerly product tour"
      onClick={event => {
        if (event.target === dialog.current) dialog.current.close();
      }}
      onClose={() => player.current.pause()}>
      <button type="button" aria-label="Close video" onClick={() => dialog.current.close()}><FiX/></button>
      <video ref={player} controls playsInline preload="none" aria-label="How Offerly works"
        poster="/tour/cover.webp" src="/tour/offerly.mp4" onError={() => setFailed(true)}>
        <track kind="captions" src="/tour/captions.vtt" srcLang="en" label="English"/>
      </video>
      {failed && <a href="/tour/offerly.mp4">Open video directly <FiArrowUpRight/></a>}
    </dialog>
  </div>;
}

export default function Home(){
  return <div className="home">
    <nav aria-label="Main">
      <Link to="/" className="landing-brand"><img src="/offerly.svg" width="34" height="34" alt=""/>Offerly</Link>
      <div><a href="#how-it-works">How it works</a><a href="#features">Features</a><a href="#plans">Plans</a><a href="#extension">Extension</a></div>
      <Link to="/auth" className="landing-login">Log in <FiArrowRight/></Link>
    </nav>
    <main>
      <section className="landing-hero">
        <div>
          <h1>Your job search,<br/><span>all in one place.</span></h1>
          <p>Find opportunities, save your applications, and track recruiting updates from one simple dashboard.</p>
          <div className="landing-actions">
            <Link to="/auth?mode=signup" className="landing-primary">Start for free <FiArrowRight/></Link>
            <a href="#how-it-works"><FiMousePointer/> Try the interactive demo</a>
          </div>
        </div>
        <ProductTour/>
      </section>
      <Preview/>
      <section className="landing-questions" aria-label="Common questions">
        <details><summary>What should I do first?</summary><p>Create your free account, open Discover and save one job. You can also add a role you found on another website.</p></details>
        <details><summary>Do I need the Chrome extension?</summary><p>You can use the tracker without it. Add the extension when you want to save jobs while browsing and fill supported application fields with your profile.</p></details>
        <details><summary>How do email updates work?</summary><p>Inbox gives you a private forwarding address. Follow the setup guide to forward recruiting emails. Clear application matches update automatically. You can review anything uncertain.</p></details>
        <details><summary>Is tracking free?</summary><p>Application tracking is free. You can start organizing your search without a payment card.</p></details>
      </section>
      <section id="features">
        <h2>From application to interview.</h2>
        <div className="landing-features">
          <article><FiLayers/><h3>Track every role</h3><p>Import your spreadsheet or save jobs as you browse. See which applications have moved forward.</p></article>
          <article><FiUsers/><h3>Find a connection</h3><p>Look for recruiters and alumni in your contacts. Draft a personal introduction and review it before you send.</p></article>
          <article><FiCalendar/><h3>Plan your next step</h3><p>Keep interviews, deadlines and follow-up reminders together on your calendar.</p></article>
        </div>
      </section>
      <section id="plans" className="landing-plans">
        <span className="discover-kicker">SIMPLE, CLEAR PRICING</span>
        <h2>Start free. Get more help when you need it.</h2>
        <p className="plans-intro">Keep your job search organized for free. Upgrade to Pro whenever you want more recruiter lookups.</p>
        <div className="plans-grid">
          <article className="landing-plan">
            <span className="plan-eyebrow">FREE · AVAILABLE NOW</span>
            <h3>Application tracking</h3><p className="landing-plan-price">$0 <small>forever</small></p>
            <ul><li>Track applications and recruiting stages</li><li>Discover and save jobs</li><li>Calendar and email updates</li><li>Up to 10 free recruiter contacts per account</li></ul>
            <Link className="landing-primary" to="/auth?mode=signup">Start for free <FiArrowRight/></Link>
          </article>
          <article className="landing-plan pro-plan">
            <span className="plan-eyebrow">OFFERLY PRO · AVAILABLE NOW</span>
            <h3>Find useful connections</h3><p>Recruiter and alumni discovery to help you build relevant connections.</p><p className="landing-plan-price">$9.99 <small>per month</small></p>
            <ul><li>Search for recruiters and alumni</li><li>Continue recruiter discovery after your free credits</li><li>100 recruiter lookup attempts per month</li><li>Draft outreach for you to review</li></ul>
            <Link className="landing-primary" to="/settings#plans">Upgrade to Pro <FiArrowRight/></Link>
          </article>
        </div>
        <p className="plan-footnote">Cancel anytime in billing settings. Free recruiter searches are subject to monthly limits.</p>
      </section>
      <section id="extension">
        <div><FiChrome/><h2>Apply right in Chrome.</h2><p>Save a job, fill supported fields and check your answers on the employer’s site. You decide when to submit.</p>
          <a className="landing-primary" href={store} target="_blank" rel="noreferrer">Get the extension <FiArrowUpRight/></a>
        </div>
      </section>
      <section className="landing-end"><h2>Ready to get organized?</h2><p>Application tracking and manual networking are free.</p>
        <Link to="/auth?mode=signup" className="landing-primary">Create your account <FiArrowRight/></Link>
      </section>
    </main>
    <footer><strong>© 2026 Offerly</strong><PolicyLinks/>
      <a href="mailto:jguzmannn05@gmail.com">Support</a>
      <a href="mailto:jguzmannn05@gmail.com?subject=University%20pilot">University pilots</a>
      <a href="mailto:jguzmannn05@gmail.com?subject=Offerly%20Pro%20interest">Pro interest</a>
    </footer>
  </div>;
}
