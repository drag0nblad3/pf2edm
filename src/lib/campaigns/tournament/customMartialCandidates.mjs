// Offline supplemental roster overlay; not activation or legal class construction.
export function addCustomMartialCandidates(catalog,custom,resolved){
 const team=catalog.teams.find(t=>t.teamId===resolved.teamId);
 if(!team||resolved.slots.length!==4)throw Error("Invalid roster overlay");
 const used=new Set();
 return {...resolved,slots:resolved.slots.map(s=>{
  const c=s.rosterCandidate;
  if(c.sourceId)return s;
  const member=team.members.find(m=>m.memberId===c.memberId);
  if(!member||c.level!==s.level)throw Error("Invalid unresolved seat");
  // Require primary tactical role: never fill a caster gap with a generic fighter.
  const p=custom.profiles.find(p=>p.level===c.level&&p.role===member.acceptedSourceRoles[0]&&!used.has(p.id)&&p.status==="authored-npc-baseline-not-runtime-bound");
  if(!p)return s;
  used.add(p.id);
  return {...s,customRosterCandidate:{profileId:p.id,memberId:c.memberId,level:c.level,role:p.role,status:"original-npc-proxy-unreviewed"}};
 })};
}
