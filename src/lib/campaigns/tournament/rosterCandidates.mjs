// Offline source-candidate resolver. No creature mutations or runtime authority.
function assignProfiles(members,levels,pool){
  if(members.length!==levels.length||new Set(members.map(m=>m.memberId)).size!==members.length)throw Error("Invalid roster request");
  const choices=members.map((m,i)=>{
    const row=pool[String(levels[i])]??{};
    return [...new Map(m.acceptedSourceRoles.flatMap((role,rank)=>(row[role]??[]).map((sourceId,order)=>({sourceId,role,cost:rank*100+order}))).reverse().map(x=>[x.sourceId,x])).values()].sort((a,b)=>a.cost-b.cost);
  });
  let best=null;
  function visit(i,used,picks,count,cost){
    if(i===members.length){if(!best||count>best.count||count===best.count&&cost<best.cost)best={picks:[...picks],count,cost};return;}
    for(const pick of choices[i])if(!used.has(pick.sourceId)){used.add(pick.sourceId);visit(i+1,used,[...picks,pick],count+1,cost+pick.cost);used.delete(pick.sourceId);}
    visit(i+1,used,[...picks,null],count,cost);
  }
  visit(0,new Set(),[],0,0);
  return members.map((m,i)=>({memberId:m.memberId,level:levels[i],sourceId:best.picks[i]?.sourceId??null,matchedRole:best.picks[i]?.role??null,status:best.picks[i]?"published-npc-proxy-unreviewed":"custom-profile-required",reason:best.picks[i]?null:choices[i].length?"distinct-role-source-exhausted":"no-exact-level-role-source"}));
}

export function resolveTeamRoster(catalog,teamId,slots){
  const team=catalog.teams.find(t=>t.teamId===teamId);
  if(!team||slots.length!==4||slots.some(s=>!Number.isSafeInteger(s.level)))throw Error("Unknown team or invalid four-seat request");
  if(slots.some(s=>s.sourceId))throw Error("Do not replace an authored published source");
  const named=slots.some(s=>s.rivalId);
  if(named&&slots.some(s=>!s.rivalId))throw Error("Mixed named and unnamed team slots");
  const members=named?slots.map(s=>team.members.find(m=>m.memberId===s.rivalId)):team.members;
  if(members.some(m=>!m))throw Error("Named seat belongs to another team");
  const result=assignProfiles(members,slots.map(s=>s.level),catalog.rolePool);
  return {teamId,status:"draft-not-legal-class-build",slots:slots.map((s,i)=>({...s,rosterCandidate:result[i]})),completeSourceProxy:result.every(s=>s.sourceId!==null)};
}
