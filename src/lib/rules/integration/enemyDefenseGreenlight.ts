import type {Combatant,EnemyStatblock} from '../../../types/pf2e';
import {applyCombatDamage} from './combatDamage';

const types=['acid','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void','bleed'] as const;
const physical=['bludgeoning','piercing','slashing'];
type Evidence={occurrence:string;type:string;value:number};

/** Authored simple numeric defenses have no external archive exceptions.
 * Require the actual spawned row and exercise the shared damage/HP owner,
 * not a separate rules implementation. Published conditional defenses remain
 * on their archive review path. A blocked or masked row earns no evidence. */
export function authoredDefenseGreenlight(authored:EnemyStatblock,actor:Combatant|undefined):Evidence[]{
 if(!actor||authored.compendiumId||actor.sourceEnemyId!==authored.id||actor.defeated||actor.currentHp<=0)return [];
 const evidence:Evidence[]=[];
 for(const kind of ['resistances','weaknesses'] as const){
  const rows=authored[kind]??[],live=actor[kind]??[];
  for(const [i,row] of rows.entries()){
   const {type,value}=row;
   if(Object.keys(row).some(k=>k!=='type'&&k!=='value')||!Number.isSafeInteger(value)||value<=0||
      live.filter(r=>r.type===type&&r.value===value).length!==1||
      rows.filter(r=>r.type===type).length!==1)continue;
   const matching=type==='physical'?physical:types.includes(type as typeof types[number])?[type]:[];
   if(!matching.length)continue;
   const unrelated=types.find(t=>!matching.includes(t))!;
   const raw=Math.max(6,value+1);
   const original={...actor,tempHp:0,conditions:[],currentHp:actor.maxHp};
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
 return evidence;
}

import type {CombatEncounterData} from '../../../types/pf2e';
import {getTargetVisibilityState} from '../combat/visibility';
import {publishedMotionSenseRange} from './publishedSenseSource';
import {resolveCombatDamageMitigation} from './combatDamageMitigation';
import {explicitConditionImmunity,explicitEffectTraitImmunities} from './creatureImmunity';
import {planStrikeDamage} from './strikeDamage';

/** Exercise only defenses present on this spawn, with a removal control. */
export function publishedEnemyEvidence(e:EnemyStatblock,a:Combatant|undefined,enc:CombatEncounterData){
 const immunities:string[]=[],secondary:string[]=[];
 let sense='',range=0;
 if(!a||!e.compendiumId||a.monsterSaveRoot?.parentId!==e.compendiumId||a.sourceEnemyId!==e.id)return {immunities,secondary,sense,range};
 const actor={...a,x:0,y:0,zFt:0,conditions:[]};
 const target:Combatant={...actor,id:'probe',side:'pc',monsterSaveRoot:undefined,sourceEnemyId:undefined,x:1,size:'Medium',immunities:[],abilities:[],traits:[],resistances:[],weaknesses:[]};
 const plan=(t:Combatant,w:Combatant['weapons'][number],crit=false)=>planStrikeDamage(actor,t,w,[actor,t],1,crit,false,false,{tileMap:new Map()},()=>1);
 for(const type of a.immunities??[]){
  const control={...actor,immunities:a.immunities?.filter(v=>v!==type)};
  const immune=(c:Combatant)=>{
   if(type==='visual'||type==='mental'||type==='poison'||type==='sleep'||type==='disease')return explicitEffectTraitImmunities(c,[type]).includes(type);
   if(type==='unconscious')return explicitConditionImmunity(c,{name:'Unconscious',value:1})===type;
   if(type==='critical-hits'){
    const w=a.weapons.find(v=>!v.isRanged);
    if(!w)return false;
    const hit=plan({...c,id:'defender'},w,true);
    return hit.criticalImmune&&hit.baseDmg>0&&hit.baseDmg===plan({...c,id:'defender'},w).baseDmg;
   }
   if(type!=='precision'&&!types.includes(type as typeof types[number]))return false;
   const packet=type==='precision'?{type:'piercing',amount:5,precision:5}:{type,amount:5};
   const result=resolveCombatDamageMitigation([c],c,{targetId:c.id,rawDamage:5,damageType:packet.type,extra:{packets:[packet]}});
   return result.total===0&&result.immunities.includes(type);
  };
  if(immune(actor)&&!immune(control))immunities.push(type);
 }
 for(const w of actor.weapons){
  const parts=w.damageComponents;
  if(parts?.length!==2||parts.some(p=>p.category)||w.attackEffects?.length||!/^1d\d+$/.test(parts[1].formula))continue;
  if(plan(target,w).extraPackets.some(p=>p.type===parts[1].type&&p.amount===1))secondary.push(w.id);
 }
 const motion=publishedMotionSenseRange(actor);
 const visible=(x:number)=>getTargetVisibilityState(actor,{...target,x},{...enc,ambientLight:'dark'},new Map(),[],[]).state==='observed';
 if(motion&&visible(motion/5)&&!visible(motion/5+1)){sense='motion-sense';range=motion;}
 else if(actor.vision==='darkvision'&&visible(2)&&getTargetVisibilityState({...actor,vision:'normal'},{...target,x:2},{...enc,ambientLight:'dark'},new Map(),[],[]).state!=='observed')sense='darkvision';
 return {immunities,secondary,sense,range};
}
