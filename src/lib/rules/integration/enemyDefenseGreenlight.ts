import type {Combatant,ConditionInstance,EnemyStatblock} from '../../../types/pf2e';
import {applyCombatDamage} from './combatDamage';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {resolveCombatDamageMitigation} from './combatDamageMitigation';
import {materialTokens,hasReviewedMonsterDamageDefense,type DamageSourceContext} from '../imports/monsterDamageDefenses';
import {archivedResistances} from '../imports/archivedResistances';
import {creatureSourceFacts} from '../../../data/compendium/creature-facts';
import {planStrikeDamage} from './strikeDamage';

const types=['acid','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void','bleed'] as const;
const physical=['bludgeoning','piercing','slashing'];
type Evidence={occurrence:string;type:string;value?:number;published?:true;conditionalRow?:{type:string;value:number;exceptions:string[];doubleVs?:string[]}};

/** Authored simple numeric defenses have no external archive exceptions.
 * Require the actual spawned row and exercise the shared damage/HP owner,
 * not a separate rules implementation. Published conditional defenses remain
 * on their archive review path. A blocked or masked row earns no evidence. */
export function authoredDefenseGreenlight(authored:EnemyStatblock,actor:Combatant|undefined):Evidence[]{
 if(!actor||actor.sourceEnemyId!==authored.id||actor.defeated||actor.currentHp<=0)return [];
 // A published root's rows are the spawned placement's projected rows;
 // the census matches them by type and value rather than by occurrence.
 if(authored.compendiumId){
  return [...defenseEvidence({...authored,immunities:actor.immunities,resistances:actor.resistances,weaknesses:actor.weaknesses},actor),...conditionalResistanceEvidence(authored,actor)].map(e=>({...e,published:true}));
 }
 return defenseEvidence(authored,actor);
}
/** Prove the existing reviewed conditional resistance owner against the
 * exact archived row, including each exception and the doubled source case. */
function conditionalResistanceEvidence(authored:EnemyStatblock,actor:Combatant):Evidence[]{
 const root=actor.monsterSaveRoot;
 if(!root||root.parentId!==authored.compendiumId||root.resistanceSuppressed||!hasReviewedMonsterDamageDefense(root.parentId)&&!archivedResistances(root.parentId).length)return [];
 const rows=creatureSourceFacts[root.parentId]?.sourceDefenses.resistances??[];
 if(rows.length!==1)return [];
 const raw=rows[0] as {type?:unknown;value?:unknown;exceptions?:unknown;doubleVs?:unknown};
 const {type,value}=raw;
 if((type!=='physical'&&type!=='all-damage')||typeof value!=='number'||!Number.isSafeInteger(value)||value<=0||
    !Array.isArray(raw.exceptions)||!raw.exceptions.every(v=>typeof v==='string')||raw.doubleVs!==undefined&&(!Array.isArray(raw.doubleVs)||!raw.doubleVs.every(v=>v==='non-magical'))||Object.keys(raw).some(k=>!['type','value','exceptions','doubleVs'].includes(k)))return [];
 const exceptions=raw.exceptions as string[],doubleVs=(raw.doubleVs??[]) as string[];
 const controlled={...actor,monsterSaveRoot:{...root,resistanceSuppressed:true as const}};
 const normal:DamageSourceContext={magical:true,ghostTouch:false,materials:[]};
 const sample=physical.find(t=>!exceptions.includes(t));
 if(!sample)return [];
 const cases:{type:string;context:DamageSourceContext;delta:number}[]=[{type:sample,context:normal,delta:value},
  {type:sample,context:{...normal,magical:false},delta:doubleVs.includes('non-magical')?value*2:value}];
 if(type==='physical')cases.push({type:'fire',context:normal,delta:0});
 for(const e of exceptions){
  if(materialTokens.has(e))cases.push({type:'piercing',context:{...normal,materials:[e]},delta:0});
  else if(e==='ghost-touch')cases.push({type:'piercing',context:{...normal,ghostTouch:true},delta:0});
  else if(types.includes(e as typeof types[number]))cases.push({type:e,context:normal,delta:0});
  else return [];
 }
 try{
  for(const c of cases){
   const hit=(a:Combatant)=>resolveCombatDamageMitigation([a],a,{targetId:a.id,rawDamage:Math.max(20,value*2+1),damageType:c.type,extra:{damageSource:c.context}});
   const actual=hit(actor),control=hit(controlled);
   if(control.total-actual.total!==c.delta||c.delta>0&&!actual.resistances.some(r=>(r.type===type||r.type===type+' (except '+exceptions.join(', ')+')')&&r.value===c.delta))return [];
  }
  return [{occurrence:'archive:resistances:0',type,value,conditionalRow:{type,value,exceptions,...(raw.doubleVs===undefined?{}:{doubleVs})}}];
 }catch{return [];}
}
function defenseEvidence(authored:EnemyStatblock,actor:Combatant):Evidence[]{
 const evidence:Evidence[]=[];
 for(const kind of ['resistances','weaknesses'] as const){
  const rows=authored[kind]??[],live=actor[kind]??[];
  for(const [i,row] of rows.entries()){
   const {type,value}=row;
   if(Object.keys(row).some(k=>k!=='type'&&k!=='value')||!Number.isSafeInteger(value)||value<=0||
      live.filter(r=>r.type===type&&r.value===value).length!==1||
      rows.filter(r=>r.type===type).length!==1)continue;
   // Material weaknesses are properties of the damage source, not a
   // damage type. Compare a physical hit with/without the material and
   // an unrelated energy packet, which must never inherit weapon material.
   if(kind==='weaknesses'&&materialTokens.has(type)){
    const hp=Math.max(actor.maxHp,100),original={...actor,tempHp:0,conditions:[],maxHp:hp,currentHp:hp};
    const control={...original,weaknesses:live.filter(r=>r.type!==type||r.value!==value)};
    const hit=(a:Combatant,t:string,materials:string[])=>applyCombatDamage([structuredClone(a)],{targetId:a.id,rawDamage:10,damageType:t,extra:{damageSource:{magical:false,ghostTouch:false,materials}}},a.id,()=>1);
    try{
     const affected=hit(original,'piercing',[type]),plain=hit(original,'piercing',[]),other=hit(original,'fire',[type]);
     if(affected.damage-hit(control,'piercing',[type]).damage===value&&affected.mitigation?.weaknesses.some(w=>w.type===type&&w.value===value)&&
       plain.damage===hit(control,'piercing',[]).damage&&other.damage===hit(control,'fire',[type]).damage&&
       affected.state[0].currentHp===hp-affected.damage)evidence.push({occurrence:kind+':'+i,type,value});
    }catch{/* missing material proof */}
    continue;
   }
   if(kind==='weaknesses'&&(type==='area-damage'||type==='splash-damage')){
    const hp=Math.max(actor.maxHp,100),original={...actor,tempHp:0,conditions:[],maxHp:hp,currentHp:hp};
    const control={...original,weaknesses:live.filter(r=>r.type!==type)};
    const source:DamageSourceContext=type==='area-damage'?{areaDamage:true}:{splashDamage:true};
    const hit=(a:Combatant,damageSource?:DamageSourceContext)=>applyCombatDamage([structuredClone(a)],{targetId:a.id,rawDamage:10,damageType:'fire',extra:{damageSource}},a.id,()=>1);
    try{
     const affected=hit(original,source),unaffected=hit(control,source);
     if(affected.damage-unaffected.damage===value&&affected.state[0].currentHp===hp-affected.damage&&affected.mitigation?.weaknesses.some(w=>w.type===type&&w.value===value)&&hit(original).damage===hit(control).damage)evidence.push({occurrence:kind+':'+i,type,value});
    }catch{/* no proof */}
    continue;
   }
   const matching=type==='physical'?physical:types.includes(type as typeof types[number])?[type]:[];
   if(!matching.length)continue;
   const unrelated=types.find(t=>!matching.includes(t))!;
   const raw=Math.max(6,value+1);
   const hp=Math.max(actor.maxHp,100),original={...actor,tempHp:0,conditions:[],maxHp:hp,currentHp:hp};
   const control={...original,[kind]:live.filter(r=>r.type!==type||r.value!==value)};
   const hit=(a:Combatant,t:string)=>applyCombatDamage([structuredClone(a)],{targetId:a.id,rawDamage:raw,damageType:t},a.id,()=>1);
   try{
    const passes=[...matching,unrelated].every(t=>{
     const withDefense=hit(original,t),without=hit(control,t),affected=matching.includes(t);
     const expected=affected?(kind==='weaknesses'?value:-value):0;
     return withDefense.damage-without.damage===expected&&
      withDefense.state[0].currentHp===original.currentHp-withDefense.damage&&
      without.state[0].currentHp===original.currentHp-without.damage&&
      (!affected||withDefense.mitigation?.[kind].some(r=>r.type===type&&r.value===value));
    });
    if(passes)evidence.push({occurrence:kind+':'+i,type,value});
   }catch{/* No proof for an unsupported damage or lifecycle context. */}
  }
 }
 return [...evidence,...authoredImmunityEvidence(authored,actor)];
}

const traitImmunities:Record<string,string>={mental:'mental',poison:'poison',disease:'disease','death-effects':'death',sleep:'sleep',fear:'fear',visual:'visual'};
const conditionImmunities=['blinded','clumsy','confused','controlled','dazzled','deafened','doomed','drained','enfeebled','fascinated','fatigued','fleeing','frightened','grabbed','immobilized','off-guard','paralyzed','petrified','prone','restrained','sickened','slowed','stunned','stupefied','unconscious'];
const valued=new Set(['clumsy','doomed','drained','enfeebled','frightened','sickened','slowed','stunned','stupefied']);
const conditionName=(id:string)=>id.split('-').map(w=>w[0].toUpperCase()+w.slice(1)).join('-');

/** Authored plain-string immunities. Every facet a name covers (damage type,
 * persistent damage of that type, condition, whole-effect trait) must be
 * blocked by the shared owner while a control actor without the row is
 * affected; a name with no supported facet earns no evidence. */
function authoredImmunityEvidence(authored:EnemyStatblock,actor:Combatant):Evidence[]{
 const rows=authored.immunities??[],live=actor.immunities??[],evidence:Evidence[]=[];
 for(const [i,row] of rows.entries()){
  if(typeof row!=='string')continue;
  const type=row.trim().toLowerCase();
  if(rows.filter(r=>typeof r==='string'&&r.trim().toLowerCase()===type).length!==1||live.filter(r=>r.trim().toLowerCase()===type).length!==1)continue;
  const hp=Math.max(actor.maxHp,100),original={...actor,tempHp:0,conditions:[],maxHp:hp,currentHp:hp};
  const control={...original,immunities:live.filter(r=>r.trim().toLowerCase()!==type),...(type==='precision'?{hasPrecisionImmunity:false}:{})};
  const checks:((a:Combatant)=>boolean)[]=[];
  if(types.includes(type as typeof types[number])){
   checks.push(a=>applyCombatDamage([structuredClone(a)],{targetId:a.id,rawDamage:6,damageType:type},a.id,()=>1).state[0].currentHp<a.currentHp);
   checks.push(a=>settleCombatConditionGrants([structuredClone(a)],a.id,[{name:'Persistent Damage',damageType:type,damageFormula:'1d6',sourceId:'immunity-probe'}])[0].conditions.some(c=>c.name==='Persistent Damage'));
  }
  if(conditionImmunities.includes(type)){
   const name=conditionName(type) as ConditionInstance['name'];
   checks.push(a=>settleCombatConditionGrants([structuredClone(a)],a.id,[{name,...(valued.has(type)?{value:1}:{}),sourceId:'immunity-probe'}])[0].conditions.some(c=>c.name===name));
  }
  if(traitImmunities[type])checks.push(a=>{
   // A printed mental immunity and the mindless trait independently block
   // the same effect. Isolate the printed row for its own proof; retain
   // the real actor's traits in every production check and HP probe.
   const isolated=type==='mental'?{...a,traits:a.traits?.filter(t=>t.trim().toLowerCase()!=='mindless')}:a;
   return !explicitEffectTraitImmunities(isolated,[traitImmunities[type]]).length;
  });
  if(type==='precision')checks.push(a=>resolveCombatDamageMitigation([a],a,{targetId:a.id,rawDamage:100,damageType:'piercing',extra:{packets:[{type:'piercing',amount:100,precision:100}]}}).total>0);
  if(type==='critical-hits'){
   const w=actor.weapons.find(v=>!v.isRanged);
   if(w)checks.push(a=>{
    const target={...a,id:'critical-immunity-probe',side:'pc' as const,x:actor.x+1};
    const damage=(critical:boolean)=>planStrikeDamage(actor,target,w,[actor,target],1,critical,false,false,{tileMap:new Map()},()=>1);
    const critical=damage(true),normal=damage(false);
    if(critical.criticalImmune){if(critical.baseDmg!==normal.baseDmg)throw Error('Critical immunity did not suppress doubled damage');return false;}
    return critical.baseDmg>normal.baseDmg;
   });
  }
  if(!checks.length)continue;
  try{
   // affected(control) && !affected(immune) for every facet.
   if(checks.every(affected=>affected(control)&&!affected(original)))evidence.push({occurrence:'immunities:'+i,type:row});
  }catch{/* No proof for an unsupported lifecycle context. */}
 }
 return evidence;
}
