import {useState} from "react";
import {Link} from "react-router-dom";
import {FiArrowLeft,FiEye,FiEyeOff} from "react-icons/fi";
import "../styles/auth.css";

export function AuthFrame({title,subtitle,children}){
  return <main className="auth-page">
    <nav aria-label="Offerly"><Link to="/"><FiArrowLeft aria-hidden="true"/> Back to home</Link></nav>
    <section className="auth-card" aria-labelledby="auth-title">
      <Link to="/" className="auth-brand"><img src="/offerly.svg" width="34" height="34" alt=""/>Offerly</Link>
      <h1 id="auth-title">{title}</h1>
      <p className="auth-subtitle">{subtitle}</p>
      {children}
    </section>
  </main>;
}

export function PasswordField({id="password",label="Password",value,onChange,current=false,minLength}){
  const [show,setShow]=useState(false);
  return <div>
    <label htmlFor={id}>{label}</label>
    <div className="auth-password">
      <input id={id} name={id} type={show?"text":"password"} value={value} required
        autoComplete={current?"current-password":"new-password"} minLength={minLength}
        onChange={e=>onChange(e.target.value)}/>
      <button type="button" aria-label={(show?"Hide ":"Show ")+label.toLowerCase()}
        onClick={()=>setShow(!show)}>{show?<FiEyeOff/>:<FiEye/>}</button>
    </div>
  </div>;
}
