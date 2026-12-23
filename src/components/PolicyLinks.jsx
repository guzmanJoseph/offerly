import { Link } from "react-router-dom";

export default function PolicyLinks() {
  return <nav className="policy-actions" aria-label="Legal information">
    <Link to="/privacy">Privacy</Link>
    <Link to="/terms">Terms</Link>
    <Link to="/refunds">Refunds</Link>
  </nav>;
}
