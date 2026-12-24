import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";

export default function Billing() {
  const [info, setInfo] = useState();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    supabase.functions.invoke("billing", { body: { action: "status" } })
      .then(({ data, error }) => {
        if (active) setInfo(error ? null : data);
      }).catch(() => { if (active) setInfo(null); });
    return () => { active = false; };
  }, [attempt]);

  async function open(action) {
    setBusy(true);
    setMessage("");
    try {
      const { data, error } = await supabase.functions.invoke("billing", { body: { action } });
      const host = action === "portal" ? "billing" : "checkout";
      if (error || new URL(data.url).origin !== "https://" + host + ".stripe.com") throw new Error();
      window.location.assign(data.url);
    } catch {
      setBusy(false);
      setMessage(action === "portal" ? "No billing portal available for this account." :
        "Couldn’t open checkout. If you already subscribed, try Manage billing.");
    }
  }
  const sandbox = info?.mode === "sandbox";
  const pro = info?.balance.pro;
  const unlimited = info?.balance.unlimited;
  const left = info?.balance.remaining;
  return <section id="plans" className="settings-card plan-card" aria-labelledby="plan-title">
    <div className="plan-heading">
      <h2 id="plan-title">Plans</h2>
      {info && <span>{unlimited ? "Unlimited lookups" : pro ? left + " Pro lookups left this month" : left + " of 10 free contacts left"}</span>}
    </div>
    <div className="plan-comparison">
      <article className="plan-option">
        <h3>Free {info && !pro && <span className="plan-current">Current plan</span>}</h3>
        <p className="plan-price">$0 <span>forever</span></p>
        <ul><li>Track applications and save jobs</li><li>Get calendar and inbox updates</li><li>Up to 10 recruiter contacts total</li></ul>
        <p className="plan-note">Only confirmed addresses count. Up to 3 searches per month, subject to shared capacity.</p>
      </article>
      <article className="plan-option plan-pro">
        <h3>Offerly Pro {pro && <span className="plan-current">Current plan</span>}</h3>
        {info ? <p className="plan-price">${(info.amount / 100).toFixed(2)} <span>USD / month</span></p>
          : <div className="plan-status" role="status">
              {info === undefined ? "Checking pricing…" : <>
                Pricing unavailable.
                <button type="button" onClick={() => {
                  setInfo(undefined);
                  setAttempt(value => value + 1);
                }}>Try again</button>
              </>}
            </div>}
        <ul><li>Everything in Free</li><li>100 recruiter lookup attempts per calendar month (UTC)</li><li>Draft personalized outreach</li></ul>
        {info && <>
          <div className="billing-actions" aria-busy={busy}>
            {(sandbox || !pro) && <button className="plan-upgrade" disabled={busy} type="button" onClick={() => open("checkout")}>{sandbox ? "Test checkout" : "Upgrade to Pro"}</button>}
            <button disabled={busy} type="button" onClick={() => open("portal")}>Manage billing</button>
          </div>
          <p className="plan-note">{sandbox ? "Sandbox · No charges or live Pro access" : "Renews monthly until canceled."}</p>
        </>}
        {message && <p className="billing-error" role="status">{message}</p>}
      </article>
    </div>
  </section>;
}
