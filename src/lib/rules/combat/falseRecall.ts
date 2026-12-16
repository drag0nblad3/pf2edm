import type {Combatant,EnemyAbility,RecallQuestionKey,SaveKey,WeaponAttack} from '../../../types/pf2e';
import type {CreatureRecord} from '../../bestiary';
import raw from '../../../data/compendium/creatures.json';

type Attack=Pick<WeaponAttack,'name'|'damageType'|'isRanged'|'rangeIncrementFt'|'reachFt'>;
type Ability=Pick<EnemyAbility,'name'|'actions'|'description'>;
export type RecallSubject=Pick<Combatant,'name'|'level'|'saves'|'ac'|'speedFt'|'vision'|'traits'|'weaknesses'|'resistances'|'immunities'|'hasReactiveStrike'|'tactics'|'recallCreatureId'>&{
 id?:string;weapons:readonly Attack[];abilities?:readonly Ability[];
};
export interface FalseRecallFact {text:string;donorId:string;donorLevel:number}
const catalog=raw as unknown as readonly CreatureRecord[];
const byId=new Map(catalog.map(c=>[c.id,c]));
const keys:readonly SaveKey[]=['fortitude','reflex','will'];
const label=(s:string)=>s.charAt(0).toUpperCase()+s.slice(1);
const norm=(s:string)=>s.trim().toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const identity=(s:string)=>norm(s).replace(/^(weak|elite) /,'').replace(/ (weak|elite)$/,'');
const same=(a:string,b:string)=>norm(a)===norm(b);
const mod=(n:number)=>n>=0?'+'+n:String(n);
const hash=(s:string)=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0;};
const reactive=(c:CreatureRecord)=>c.abilities.some(a=>a.action==='reaction'&&/^(reactive strike|attack of opportunity)( |$)/.test(norm(a.name)));
/** Raw compendium reference is read-only; never instantiate a combatant or execute a donor's ability. */
export function publishedRecallSubject(id:string):RecallSubject|undefined{
 const c=byId.get(id);if(!c)return;
 return project(c);
}
function project(c:CreatureRecord):RecallSubject{
 return {name:c.name,recallCreatureId:c.id,level:c.level,saves:c.saves,ac:c.ac,speedFt:c.speed,traits:c.traits,
  vision:c.senses.some(s=>s.type.includes('darkvision'))?'darkvision':c.senses.some(s=>s.type==='low-light-vision')?'low-light':'normal',
  weaknesses:c.weaknesses,resistances:c.resistances,immunities:c.immunities,hasReactiveStrike:reactive(c),weapons:c.strikes,
  abilities:[...c.abilities.map(a=>({name:a.name,actions:(a.actions===1||a.actions===2||a.actions===3?a.actions:a.action==='reaction'?'reaction':'free') as Ability['actions'],description:a.text})),
   ...c.spells.map(s=>({name:s.name,actions:'free' as const,description:'Published spell, rank '+(s.rank??'unknown')+'.'}))],
  tactics:c.strikes.length&&c.strikes.every(w=>w.isRanged)?'ranged_skirmisher':'melee_flanker'};
}
type Candidate={text:string;quality:number};
const fact=(text:string,quality=2):Candidate=>({text,quality});
const names=(a:RecallSubject)=>new Set([...(a.abilities??[]).map(b=>norm(b.name)),...(a.hasReactiveStrike?['reactive strike','attack of opportunity']:[])]);
const vision=(a:RecallSubject)=>a.vision==='darkvision'?'Darkvision':a.vision==='low-light'?'Low-Light Vision':'Normal Vision';
const weaponKey=(w:Attack)=>[norm(w.name),norm(w.damageType),w.isRanged?'ranged':'melee',w.isRanged?w.rangeIncrementFt??30:w.reachFt].join('|');
const weaponText=(w:Attack)=>w.name+' ('+w.damageType+', '+(w.isRanged?(w.rangeIncrementFt??30)+' ft ranged':w.reachFt+' ft melee')+')';
function abilityText(a:Ability,donorName:string){
 // Prefer usable rules text; unresolved Foundry references are not exposed as
 // fabricated rules. The actual published ability name/cost remains valid.
 const clean=a.description.replaceAll('@UUID[','@REF[').replace(/@REF\[[^\]]+\]\{([^}]+)\}/g,'$1')
  .replace(/@REF\[[^\]]+\.Item\.([^\]]+)\]/g,'$1')
  .replace(/@Damage\[([^\[\]]+)\[([^\]]+)\][^\]]*\]/g,'$1 $2')
  .replace(/@Check\[([^|\]]+)\|dc:(\d+)([^\]]*)\]/g,(_all:string,save:string,dc:string,flags:string)=>(flags.includes('|basic')?'basic ':'')+label(save)+' DC '+dc)
  .replace(/\[\[\/act [^\]]+\]\]\{([^}]+)\}/g,'$1')
  .split('\n').join(' ').trim();
 const subject=donorName.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const description=clean&&!/[@\[\]{}]/.test(clean)?clean.replace(new RegExp(subject,'gi'),'the creature'):undefined;
 const cost=typeof a.actions==='number'?a.actions+'◆':a.actions;
 return a.name+' ('+cost+')'+(description?': '+description.replace(/[.]+$/,''):'')+'.';
}
/** Every returned claim must be contradicted by the target in the requested
 * category. A changed textual rendering alone does not count. */
function contradictory(target:RecallSubject,donor:RecallSubject,q:RecallQuestionKey):Candidate|undefined{
 switch(q){
  case 'lowest_save':case 'highest_save':{
   if(!keys.every(k=>Number.isFinite(target.saves?.[k])&&Number.isFinite(donor.saves?.[k])))return;
   const extreme=q==='lowest_save'?Math.min:Math.max,word=q==='lowest_save'?'weakest':'strongest';
   const d=extreme(...keys.map(k=>donor.saves[k])),t=extreme(...keys.map(k=>target.saves[k]));
   const ds=keys.filter(k=>donor.saves[k]===d);
   const wrong=ds.find(k=>target.saves[k]!==t);
   if(wrong)return fact('Its '+word+' saving throw is '+label(wrong)+'.',3);
   const numeric=ds.find(k=>target.saves[k]!==donor.saves[k]);
   if(numeric)return fact('Its '+word+' saving throw is '+label(numeric)+' ('+mod(donor.saves[numeric])+').',1);
   return;
  }
  case 'weaknesses':{
   const wrong=donor.weaknesses?.find(w=>!(target.weaknesses??[]).some(t=>same(t.type,w.type)&&t.value===w.value));
   if(wrong)return fact('Weak to '+wrong.type+' '+wrong.value+'.',!(target.weaknesses??[]).some(t=>same(t.type,wrong.type))?3:2);
   if(!donor.weaknesses?.length&&target.weaknesses?.length)return fact('It has no notable damage weaknesses.',1);
   return;
  }
  case 'resistances_immunities':{
   const immune=donor.immunities?.find(i=>!(target.immunities??[]).some(t=>same(t,i)));
   const resist=donor.resistances?.find(r=>!(target.resistances??[]).some(t=>same(t.type,r.type)&&t.value===r.value));
   if(immune||resist)return fact([resist?'Resists '+resist.type+' '+resist.value:'',immune?'Immune to '+immune:''].filter(Boolean).join('; ')+'.',3);
   if(!donor.resistances?.length&&!donor.immunities?.length&&(target.resistances?.length||target.immunities?.length))return fact('It has no notable damage resistances or special immunities.',1);
   return;
  }
  case 'special_abilities':{
   const actual=names(target),published=target.recallCreatureId?publishedRecallSubject(target.recallCreatureId):undefined;
   if(published)for(const n of names(published))actual.add(n);
   const wrong=(donor.abilities??[]).find(a=>!actual.has(norm(a.name))&&(!/^(reactive strike|attack of opportunity)( |$)/.test(norm(a.name))||!target.hasReactiveStrike&&!published?.hasReactiveStrike));
   if(wrong)return fact(abilityText(wrong,donor.name),3);
   if(donor.hasReactiveStrike&&!target.hasReactiveStrike&&!published?.hasReactiveStrike)return fact('Reactive Strike (punishes movement or manipulate actions in reach).',2);
   if(!donor.abilities?.length&&!donor.hasReactiveStrike&&actual.size)return fact('No unusual supernatural abilities or Reactive Strike — relies on standard martial Strikes.',1);
   return;
  }
  case 'defenses_ac':{
   if(!Number.isFinite(donor.ac)||!Number.isFinite(target.ac)||donor.ac===target.ac)return;
   const tier=donor.ac>=19?'heavily armored':donor.ac>=16?'moderately armored':'lightly armored';
   if(Math.abs(donor.ac-target.ac)>1)return fact('It is '+tier+' (Base AC around '+(donor.ac-1)+'–'+(donor.ac+1)+').',3);
   return fact('Its Base AC is '+donor.ac+'.',1);
  }
  case 'attacks_tactics':{
   const published=target.recallCreatureId?publishedRecallSubject(target.recallCreatureId):undefined;
   const actual=new Set([...(target.weapons??[]),...(published?.weapons??[])].map(weaponKey));
   const wrong=donor.weapons.find(w=>!actual.has(weaponKey(w)));
   if(wrong)return fact('Armed with '+weaponText(wrong)+'.',3);
   return;
  }
  case 'speed_senses':{
   const speedWrong=Number.isFinite(target.speedFt)&&Number.isFinite(donor.speedFt)&&target.speedFt!==donor.speedFt;
   const visionWrong=!!target.vision&&donor.vision!==target.vision;
   if(speedWrong||visionWrong)return fact([speedWrong?'Speed '+donor.speedFt+' ft':'',visionWrong?vision(donor):''].filter(Boolean).join(' · ')+'.',3);
   const trait=donor.traits?.find(t=>!(target.traits??[]).some(a=>same(a,t)));
   if(trait)return fact('Creature trait: '+trait+'.',2);
   return;
  }
 }
}
/** Pick an actual different, similar-level source. Prefer wrong substantive
 * facts over denial, then level proximity and taxonomy. Stable tie breaking
 * makes replays deterministic and prevents rerolling misinformation. */
export function borrowFalseCreatureFact(target:RecallSubject,question:RecallQuestionKey,sources:readonly CreatureRecord[]=catalog):FalseRecallFact|undefined{
 if(!Number.isInteger(target.level))return;
 const targetSource=target.recallCreatureId?byId.get(target.recallCreatureId):undefined;
 const excluded=new Set([identity(target.name),...(targetSource?[identity(targetSource.name)]:[])]);
 const traits=new Set((target.traits??[]).map(norm));
 const ranked:{candidate:Candidate;source:CreatureRecord;distance:number;overlap:number;tie:number}[]=[];
 for(const c of sources){
  const distance=Math.abs(c.level-target.level);
  if(distance>2||!Number.isFinite(distance)||!c.id||c.id===target.recallCreatureId||excluded.has(identity(c.name)))continue;
  const candidate=contradictory(target,project(c),question);if(!candidate)continue;
  ranked.push({candidate,source:c,distance,overlap:c.traits.filter(t=>traits.has(norm(t))).length,tie:hash((target.recallCreatureId??target.id??target.name)+'|'+question+'|'+c.id)});
 }
 ranked.sort((a,b)=>b.candidate.quality-a.candidate.quality||a.distance-b.distance||b.overlap-a.overlap||a.tie-b.tie||a.source.id.localeCompare(b.source.id));
 const best=ranked[0];return best?{text:best.candidate.text,donorId:best.source.id,donorLevel:best.source.level}:undefined;
}
