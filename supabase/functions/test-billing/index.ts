import Stripe from "npm:stripe@17.7.0";
import {createClient} from "https://esm.sh/@supabase/supabase-js@2";
import {expiry,reconcile} from "./state.ts";

Deno.serve(async req=>{
  const env=(name:string)=>Deno.env.get(name)||"";
  const origin=env("BILLING_TEST_ORIGIN");
  const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"};
  const reply=(status:number,body:object={})=>Response.json(body,{status,headers});
  if (req.method==="OPTIONS") return reply(200);
  if (req.method!=="POST") return reply(405);
  const key=env("STRIPE_TEST_SECRET"),price=env("STRIPE_TEST_PRICE"),secret=env("STRIPE_TEST_WEBHOOK");
  if(env("ENABLE_TEST_BILLING")!=="true" || !/^http:\/\/(localhost|127\.0\.0\.1|kong|host\.docker\.internal):\d+$/.test(env("SUPABASE_URL")) || !key.startsWith("sk_test_") || !price.startsWith("price_") ||
    !secret.startsWith("whsec_") || !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) return reply(503);
  const stripe=new Stripe(key,{apiVersion:"2025-02-24.acacia",timeout:10000,maxNetworkRetries:1});
  const admin=createClient(env("SUPABASE_URL"),env("SUPABASE_SERVICE_ROLE_KEY"),{auth:{persistSession:false}});
  try {
    const signature=req.headers.get("stripe-signature");
    if(signature!==null) {
      let event;
      try {
        event=await stripe.webhooks.constructEventAsync(await req.text(),signature,secret,300,Stripe.createSubtleCryptoProvider());
      } catch { return reply(400); }
      if(event.livemode) return reply(400);
      if(!/^(customer\.subscription\.(created|updated|deleted)|invoice\.(paid|payment_failed)|checkout\.session\.completed)$/.test(event.type)) return reply(200);
      const customer=(event.data.object as {customer?:string}).customer;
      if(typeof customer!=="string") return reply(400);
      const success=await reconcile(async()=>{
        const {data,error}=await admin.from("offerly_test_customers").select("revision").eq("customer",customer).single();
        if(error) throw error;
        return data.revision;
      },async()=>{
        const list=await stripe.subscriptions.list({customer,status:"active",limit:100});
        if(list.has_more) throw new Error("Incomplete snapshot");
        return expiry(list.data,price);
      },async(revision,until)=>{
        const {data,error}=await admin.rpc("offerly_apply_test_event",{p_customer:customer,p_revision:revision,p_event:event.id,p_expiry:until});
        if(error) throw error;
        return data===true;
      });
      return reply(success?200:503);
    }
    if(req.headers.get("origin")!==origin) return reply(403);
    const jwt=req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
    if(!jwt) return reply(401);
    const {data:{user},error}=await admin.auth.getUser(jwt);
    if(error||!user?.email_confirmed_at) return reply(401);
    const {action}=await req.json();
    if(!["checkout","portal"].includes(action)) return reply(400);
    const existing=await admin.from("offerly_test_customers").select("customer").eq("user_id",user.id).maybeSingle();
    if(existing.error) throw existing.error;
    let customer=existing.data?.customer;
    if(!customer) {
      if(action==="portal") return reply(409);
      customer=(await stripe.customers.create({description:"Offerly test customer"},{idempotencyKey:"customer-"+user.id})).id;
      const {error}=await admin.from("offerly_test_customers").insert({user_id:user.id,customer});
      if(error) throw error;
    }
    const back=origin+"/settings";
    if(action==="portal") {
      const portal=await stripe.billingPortal.sessions.create({customer,return_url:back});
      return reply(200,{url:portal.url});
    }
    const list=await stripe.subscriptions.list({customer,status:"all",limit:100});
    if(list.has_more || list.data.some(s=>!["canceled","incomplete_expired"].includes(s.status))) return reply(409);
    const checkout=await stripe.checkout.sessions.create({customer,mode:"subscription",line_items:[{price,quantity:1}],
      success_url:back,cancel_url:back},{idempotencyKey:"checkout-"+customer+"-"+price+"-"+Math.floor(Date.now()/1800000)});
    return reply(200,{url:checkout.url});
  } catch {return reply(503);}
});
