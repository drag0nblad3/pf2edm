/** Programs of the spells whose compiled entry grants only timed defenses and
 * healing. The entry read the linked Foundry effect; this states the same grants
 * as primitive steps. A grant with a modifier in it stays on the timed effect
 * the spell carries itself (`compiledSpells.ts`), so each spell has one route. */
export function compiledBenefitRows(entries,sources,fingerprint,checkProgram){
 return entries.flatMap(entry=>{
  const effect=entry.actions?.[0]?.effects[0];
  if(effect?.type!=='spell.timed-benefit')return [];
  const {target,rangeFt,only,ranks}=effect.data,grants=ranks.flatMap(r=>r.grants);
  // The healing step refuses a target it cannot heal; nothing else limits a recipient here.
  if(grants.some(g=>g.kind==='modifier')||only&&!grants.some(g=>g.kind==='fast-healing'&&g.heals===only))return [];
  const s=sources.get(entry.sourceId),sys=s.system,traits=sys.traits.value,profiles={};
  for(const {rank,seconds,grants} of ranks){
   const duration={value:seconds/6,unit:'round'},defenses=grants.filter(g=>g.kind==='damage-defense').map(({kind:_,...defense})=>defense);
   const steps=[...grants.filter(g=>g.kind==='fast-healing').map(g=>({primitive:'effect.recurring-healing',input:{recipient:'recipient',amount:g.value,eligibility:g.heals,duration}})),
    ...(defenses.length?[{primitive:'effect.damage-defense',input:{recipient:'recipient',defenses,duration}}]:[])];
   checkProgram(steps,entry.sourceId,rank);profiles[String(rank)]=steps;
  }
  const followups=[...entry.unresolvedClauses.filter(c=>c.startsWith('Not played: ')).map(c=>c.slice(12)),...(traits.includes('morph')?['Conflicts with other morph effects are not checked.']:[])];
  return [{sourceId:s.id,sourceFingerprint:fingerprint(s),name:s.name,publication:s.publication.title,baseRank:sys.level.value,cost:entry.actions[0].costs[0].amount,rangeFt,cantrip:false,focus:traits.includes('focus'),traits,traditions:sys.traits.traditions,
   target:target==='self'?'self':'ally',targetText:sys.target.value,profiles,...(target==='self'?{rangeText:''}:sys.range.value==='touch'?{rangeText:'touch'}:{}),...(followups.length?{manualFollowups:followups}:{})}];
 });
}
