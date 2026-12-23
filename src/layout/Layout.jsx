import {useRef} from "react";
import BackToTop from "../dashboard/BackToTop";
import Sidebar from "./Sidebar";

export default function Layout({ children }) {
  const main=useRef(null);
  return (
    <div className="app-shell">
      <Sidebar />

      <main ref={main} tabIndex={-1} className="main-content">
        {children}
      </main>
      <BackToTop heading={main}/>
    </div>
  );
}