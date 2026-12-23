import {useEffect, useState} from "react";
import {FiArrowUp} from "react-icons/fi";

export default function BackToTop({heading,side="left"}) {
  const [visible,setVisible]=useState(false);
  useEffect(()=>{
    const update=()=>setVisible(window.scrollY>400);
    update();
    window.addEventListener("scroll",update,{passive:true});
    return ()=>window.removeEventListener("scroll",update);
  },[]);
  if(!visible) return null;
  function scrollUp(){
    heading.current?.focus({preventScroll:true});
    const reduced=window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({top:0,behavior:reduced?"instant":"smooth"});
  }
  return <button type="button" className={`back-to-top back-to-top-${side}`} onClick={scrollUp}>
    <FiArrowUp aria-hidden="true" size={18}/> Back to top
  </button>;
}
