import PolicyLinks from "../components/PolicyLinks";
import {useState} from "react";
import {useNavigate, useSearchParams} from "react-router-dom";
import {FcGoogle} from "react-icons/fc";
import {AuthFrame, PasswordField} from "../components/AuthFrame";
import {supabase} from "../lib/supabaseClient";

const copy={
  login:["Welcome back","Log in to your Offerly workspace."],
  signup:["Create your account","Keep your applications and contacts together."],
  forgot:["Reset your password","Enter your email to get a password reset link."]
};

export default function Auth(){
  const navigate=useNavigate();
  const [params,setParams]=useSearchParams();
  const invite=import.meta.env.VITE_REFERRALS==="true" && params.get("invite");
  const mode=params.get("mode") || (invite?"signup":"login");
  const signup=mode==="signup";
  const forgot=mode==="forgot";
  const [title,subtitle]=copy[signup?"signup":forgot?"forgot":"login"];
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");

  function switchMode(next){
    setPassword("");
    setError("");
    setNotice("");
    setParams(previous=>{
      const query=new URLSearchParams(previous);
      query.set("mode",next);
      return query;
    },{replace:true});
  }

  async function submit(event,google=false){
    event.preventDefault();
    if(loading)return;
    setLoading(true);
    setNotice("");
    setError("");
    try{
      const credentials={email:email.trim(),password};
      let response;
      if(google){
        response=await supabase.auth.signInWithOAuth({
          provider:"google",options:{scopes:"openid email profile",redirectTo:window.location.origin}
        });
      }else if(forgot){
        response=await supabase.auth.resetPasswordForEmail(credentials.email,{
          redirectTo:window.location.origin+"/reset-password"
        });
      }else if(signup){
        response=await supabase.auth.signUp({...credentials,
          options:{data:{offerly_setup:1,...(invite?{offerly_invite:invite}:{})}}
        });
      }else{
        response=await supabase.auth.signInWithPassword(credentials);
      }
      if(response.error){
        setError(response.error.message);
      }else if(!google){
        if(forgot)setNotice("If your email matches an account, check your inbox for a reset link.");
        else if(signup && !response.data?.session){
          switchMode("login");
          setNotice("Check your inbox for a confirmation link before logging in.");
        }else navigate("/dashboard",{replace:true});
      }
    }catch{
      setError("Couldn’t connect to Offerly. Please try again.");
    }finally{
      setLoading(false);
    }
  }

  return <AuthFrame title={title} subtitle={subtitle}>
    <form onSubmit={submit} aria-busy={loading}>
      <fieldset disabled={loading}>
        <div>
          <label htmlFor="email">Email address</label>
          <input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com"
            value={email} onChange={e=>setEmail(e.target.value)} required/>
        </div>
        {!forgot && <PasswordField key={mode} current={!signup} value={password} onChange={setPassword}/>}
        {!forgot && !signup && <button className="auth-forgot" type="button" onClick={()=>switchMode("forgot")}>Forgot password?</button>}
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        <button className="auth-button" type="submit">
          {loading?"Please wait…":forgot?"Send reset link":signup?"Create account":"Log in"}
        </button>
        {!forgot && <>
          <div className="auth-divider">or</div>
          <button className="auth-google" type="button" onClick={event=>submit(event,true)}>
            <FcGoogle size={20} aria-hidden="true"/>Continue with Google
          </button>
        </>}
      </fieldset>
    </form>
    {!forgot && <div style={{textAlign:"center",fontSize:13,lineHeight:1.7}}>
      {signup && <p>By creating an account, you agree to the Terms and acknowledge the Privacy Policy.</p>}
      <PolicyLinks/>
    </div>}
    <p className="auth-switch">
      {forgot?"":signup?"Already have an account? ":"New to Offerly? "}
      <button disabled={loading} onClick={()=>switchMode(signup||forgot?"login":"signup")}>
        {forgot?"Back to login":signup?"Log in":"Sign up"}
      </button>
    </p>
  </AuthFrame>;
}
