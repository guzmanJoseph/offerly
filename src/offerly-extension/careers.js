const normalize=text=>String(text||"").toLowerCase().replace(/[^a-z0-9+#]+/g," ").trim();
export function recommendCareer(profiles,job){
  const title=normalize(job.role),description=normalize(job.description);
  const ranked=profiles.map(profile=>{
    let score=0,reason="";
    for(const role of String(profile.roles||"").split(/[,;\n]/).map(normalize).filter(Boolean)){
      const matches=(source)=>(" "+source+" ").includes(" "+role+" ");
      const weight=role===title?4:matches(title)?3:role.length>=5 && matches(description)?2:0;
      if(weight>score){score=weight;reason="Matched “"+role+"” in the job "+(weight>2?"title":"description");}
    }
    return {profile,score,reason};
  }).sort((a,b)=>b.score-a.score);
  return ranked[0]?.score && ranked[0].score!==ranked[1]?.score ? ranked[0] : null;
}
