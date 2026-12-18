import type {Combatant,CombatEncounterData,EnemyAbility,GridTile} from '../../../types/pf2e';
import {applyCombatDamage} from './combatDamage';
import {boneArmorTemplate,planBoneArmor} from './ruggedTravel';
import {hasReviewedOrcFerocity} from '../imports/monsterSaveModifiers';
import {getConditionValue} from '../combat/conditionState';
import {footprintWidth} from '../combat/gridGeometry';
import {finishStrikeDamage} from './atomicStrike';
import type {ActionInstance} from '../core/contracts';

const noRoll=()=>{throw Error('Unexpected damage settlement die');};
/** Verify actual shared damage settlement, including its native Strike
 * bridge. Probe fixtures vary only trigger conditions and placement;
 * no ability effect or reaction debit is injected by the census. */
export function damageReactionGreenlightIssues(actor:Combatant,ability:EnemyAbility,_encounter:CombatEncounterData):string[]{
 const ferocity=ability.name==='Ferocity';
 if(ability.type!=='manual'||ability.actions!=='reaction'||(!ferocity&&ability.name!=='Bone Armor')||
    actor.abilities?.filter(v=>v.name===ability.name&&v.description===ability.description&&v.actions===ability.actions&&v.type===ability.type).length!==1)return ['Exact damage reaction occurrence unavailable'];
 if(ferocity&&!hasReviewedOrcFerocity(actor))return ['Exact Ferocity root unavailable'];
 const delta=boneArmorTemplate(actor);
 if(!ferocity&&delta===undefined)return ['Exact Bone Armor root unavailable'];
 const a={...actor,x:3,y:3,zFt:0,conditions:[],actionsRemaining:2,attacksThisTurn:1,reactionAvailable:true,tempHp:0,currentHp:actor.maxHp} as Combatant;
 const t={id:'damage-reaction-probe',name:'Damage reaction probe',side:'pc',x:a.x+footprintWidth(a),y:a.y,zFt:0,size:'Small',level:a.level,
  actionsRemaining:2,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],attacksThisTurn:1,sneakAttackDice:0,
  reactionAvailable:false,defeated:false,heroPoints:0,ac:20,speedFt:25,vision:'normal',initiative:1,
  saves:{fortitude:0,reflex:0,will:0},skills:{},immunities:[],resistances:[],weaknesses:[]} as unknown as Combatant;
 const tiles=new Map<string,GridTile>(),issues=new Set<string>();
 const get=(state:readonly Combatant[],id=a.id)=>state.find(c=>c.id===id)!;
 const input=(amount:number,damageType:string)=>({targetId:a.id,rawDamage:amount,damageType,extra:{attackerId:t.id,physicalAttack:true,strike:true,damageSource:{magical:false,ghostTouch:false,materials:[]}}});
 try{
  if(ferocity){
   const injured={...a,currentHp:2};
   const hit=(target:Combatant,amount:number)=>applyCombatDamage([target,t],input(amount,'bludgeoning'),t.id,noRoll).state;
   const nonlethal=get(hit(injured,1));
   if(nonlethal.currentHp!==1||!nonlethal.reactionAvailable||getConditionValue(nonlethal,'Wounded'))issues.add('Ferocity triggered above zero HP');
   for(const wounded of [0,1,2]){
    const target={...injured,conditions:wounded?[{name:'Wounded' as const,value:wounded}]:[]};
    const result=get(hit(target,2));
    if(result.defeated||result.currentHp!==1||result.reactionAvailable||getConditionValue(result,'Wounded')!==wounded+1||result.actionsRemaining!==target.actionsRemaining||result.attacksThisTurn!==target.attacksThisTurn)issues.add('Ferocity survival/debit differs at Wounded '+wounded);
    const second=get(hit(result,1));
    if(!second.defeated||second.currentHp!==0)issues.add('Ferocity reused spent reaction');
   }
   for(const [name,target,damage] of [
    ['unavailable reaction',{...injured,reactionAvailable:false},2],
    ['Wounded 3',{...injured,conditions:[{name:'Wounded' as const,value:3}]},2],
    ['massive damage',injured,2*a.maxHp],
    ['unowned',{...injured,hasFerocity:false,abilities:injured.abilities?.filter(v=>v.name!=='Ferocity')},2],
   ] as const){
    const result=get(hit(target as Combatant,damage));
    if(result.currentHp!==0||!result.defeated)issues.add('Ferocity incorrectly prevented defeat: '+name);
   }
  }else{
   const dc=16+delta!,base=6+delta!;
   const instance:ActionInstance={id:'armor-probe',rootId:'armor-probe',actionId:'basic:strike',actorId:t.id,mode:'ordinary'};
   for(const [degree,natural,amount] of [['criticalFailure',1,base*2],['failure',10,base],['success',11,Math.floor(base/2)],['criticalSuccess',20,0]] as const){
    const enemy={...t,id:'armor-ally',side:'enemy' as const,x:a.x,y:a.y+1,saves:{...t.saves,reflex:dc-11}};
    const outside={...t,id:'armor-outside',x:a.x+3,y:a.y};
    const victim={...t,saves:{...t.saves,reflex:dc-11}};
    const state=[a,victim,enemy,outside],armor=planBoneArmor(a,state,tiles);
    if(!armor||armor.targets.length!==2||armor.targets.some(v=>v.cover!==0)){issues.add('Bone Armor adjacency plan differs');continue;}
    const tape=[0.5,0.5,(natural-0.5)/20,(natural-0.5)/20];
    const done=finishStrikeDamage(state,instance,{targetId:a.id,attackerId:t.id,turnOwnerId:t.id,damageType:'bludgeoning',packets:[{type:'bludgeoning',amount:1}],persistent:[],critical:false,boneArmor:armor,damageSource:{magical:false,ghostTouch:false,materials:[]}},{next:()=>{const n=tape.shift();if(n===undefined)throw Error('Unexpected Bone Armor roll');return n;}});
    const after=get(done.state);
    if(after.currentHp!==a.currentHp-1||after.reactionAvailable||after.actionsRemaining!==a.actionsRemaining||tape.length)issues.add('Bone Armor trigger or reaction debit differs');
    for(const v of [victim,enemy]){
     if(v.currentHp-get(done.state,v.id).currentHp!==amount)issues.add('Bone Armor damage differs: '+degree);
     if(!done.events.some(e=>e.actorId===a.id&&e.actionId==='creature:bone-armor'&&e.type==='check.degree'&&e.targetIds[0]===v.id&&e.data.degree===degree))issues.add('Bone Armor save receipt differs');
    }
    if(get(done.state,outside.id).currentHp!==outside.currentHp)issues.add('Bone Armor damaged nonadjacent creature');
   }
   // The same common damage primitive must reject exhausted, wrong-type,
   // fully mitigated and lethal triggers without rolling retaliation dice.
   for(const [name,target,amount,type] of [
    ['spent reaction',{...a,reactionAvailable:false},1,'bludgeoning'],
    ['piercing',a,1,'piercing'],
    ['zero damage',a,0,'bludgeoning'],
    ['mitigated',{...a,immunities:[...(a.immunities??[]),'bludgeoning']},1,'bludgeoning'],
    ['lethal',{...a,currentHp:1},1,'bludgeoning'],
   ] as const){
    const state=[target as Combatant,t],armor=planBoneArmor(target as Combatant,state,tiles);
    const result=applyCombatDamage(state,{...input(amount,type),extra:{...input(amount,type).extra,boneArmor:armor}},t.id,noRoll);
    if(result.boneArmor||get(result.state,t.id).currentHp!==t.currentHp)issues.add('Bone Armor incorrectly triggered: '+name);
   }
   // Known routing coverage is narrower than the published trigger; never
   // infer all damage entry points are wired merely from the Strike bridge.
   issues.add('Native Strike, save, compiled spell and Heft Crate damage paths regression-covered; other incoming bludgeoning routes not verified');
  }
 }catch(e){issues.add('Damage reaction probe threw: '+(e instanceof Error?e.message:String(e)).slice(0,120));}
 return [...issues];
}
