import {useState} from "react";
import {supabase} from "../lib/supabaseClient";

export default function TestBilling() {
  const [message,setMessage]=useState("");
  async function open(action) {
    setMessage("Opening Stripe test mode…");
    try {
      const {data,error}=await supabase.functions.invoke("test-billing",{body:{action}});
      if(error || !["https://checkout.stripe.com","https://billing.stripe.com"].includes(new URL(data.url).origin)) throw new Error();
      window.location.assign(data.url);
    } catch {setMessage("Test billing unavailable. Check your account or use the portal for an existing subscription.");}
  }
  return <section className="settings-card">
    <h2>Test billing</h2>
    <button type="button" onClick={()=>open("checkout")}>Test checkout</button>
    <button type="button" onClick={()=>open("portal")}>Test portal</button>
    <p role="status">{message}</p>
  </section>;
}
