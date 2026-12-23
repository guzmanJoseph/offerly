import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import {AuthFrame, PasswordField} from "../components/AuthFrame";

export default function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage("");
    setError("");

    if (password.length < 6) {
      setError("Your password must be at least 6 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setSaving(true);
    try {
      const {error} = await supabase.auth.updateUser({password});
      if(error) return setError(error.message);
      setMessage("Your password has been updated.");
      setTimeout(() => navigate("/auth",{replace:true}),1500);
    } catch {
      setError("Couldn’t update your password. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return <AuthFrame title="Choose a new password" subtitle="Use at least six characters.">
    <form onSubmit={handleSubmit}>
      <fieldset disabled={saving || Boolean(message)}>
        <PasswordField label="New password" value={password} onChange={setPassword} minLength={6}/>
        <PasswordField id="confirm" label="Confirm new password" value={confirmPassword} onChange={setConfirmPassword} minLength={6}/>
        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        <button className="auth-button" type="submit">{saving?"Updating…":"Update password"}</button>
      </fieldset>
    </form>
    <Link to="/auth" className="auth-switch">Back to login</Link>
  </AuthFrame>;
}
