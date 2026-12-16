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
