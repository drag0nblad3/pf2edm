import {createCampaignState} from '../src/data/campaigns/factory';
import {initializeCombatants} from '../src/lib/combatEngine';
import {strikeWeaponEffectIssue,strikeWeaponTraitIssue} from '../src/lib/rules/integration/strikeWeaponCapability';
import {criticalSpecializationSupported} from '../src/lib/rules/integration/criticalSpecialization';
import {normalizeTraits} from '../src/lib/rules/traits/traitRegistry';
const st=createCampaignState();const eff=new Map<string,Set<string>>(),trait=new Map<string,Set<string>>(),crit=new Map<string,Set<string>>();
const add=(m:Map<string,Set<string>>,k:string,v:string)=>{if(!m.has(k))m.set(k,new Set());m.get(k)!.add(v);};
for(const s of st.sessions)for(const n of Object.values(s.nodes) as any[]){
 if(n.type!=='combat')continue;const enc=n.encounter;
 let cs:any[]=[];try{cs=initializeCombatants([],enc,[]).filter(c=>c.side==='enemy');}catch(e){continue;}
 for(const a of cs)for(const w of a.weapons){
  const tag='S'+s.sessionNumber+':'+a.sourceEnemyId;
  const e=strikeWeaponEffectIssue(a,w);if(e)for(const x of (w.attackEffects?.length?w.attackEffects:['(mixed maneuver)']))add(eff,x,tag);
  if(!criticalSpecializationSupported(a,w))add(crit,(w.group??'?'),tag);
  const t=strikeWeaponTraitIssue(a,w,enc,true);if(t){const ins=normalizeTraits(w.traits,'weapon').inputs.map(i=>i.id+(i.status!=='recognized'?'?':''));add(trait,t+' :: '+ins.join(','),tag);}
 }
}
const show=(name:string,m:Map<string,Set<string>>)=>{console.log('== '+name);[...m].sort((a,b)=>b[1].size-a[1].size).slice(0,40).forEach(([k,v])=>console.log(v.size,k,[...v].slice(0,3).join(' ')));};
show('attack effects',eff);show('crit spec',crit);show('traits',trait);
