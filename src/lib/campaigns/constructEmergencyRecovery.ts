import type {CharacterSheet} from '../../types/pf2e';
import {ownedPrototype} from '../rules/integration/constructCompanion';
import {stabilizeSparkingVitality} from '../rules/integration/constructVitality';
import {resolveRecovery,type Vitality} from '../rules/effects/vitality';
import {resolveCheck,checkedDie,evaluateCheckDegree,type DieRoller} from '../rules/resolution/checks';
import {companionVitalityEntry,constructVitalityValid,agedConstructVitality,type CompanionHpByOwner,type ConstructCompanionVitality} from './companionVitality';
import {canAssist,emergencyFirstAidToolkit} from './emergencyRecovery';
import {challengeModifier} from './challengeChecks';
export type ConstructAid={actorId:string;ownerId:string;companionId:string};
export function sparkingConstructs(party:readonly CharacterSheet[],entries:CompanionHpByOwner|undefined){
 return party.flatMap(owner=>(owner.companions??[]).flatMap(comp=>{
  const entry=entries?.[owner.id]?.[comp.id]??companionVitalityEntry(comp);
  return ownedPrototype(owner,comp)&&constructVitalityValid(entry,comp.maxHp)&&entry.breakage.sparking>0?[{owner,comp,entry}]:[];
 }));
}
export function constructEmergencyOptions(party:readonly CharacterSheet[],entries:CompanionHpByOwner|undefined){
 return party.filter(actor=>canAssist(actor)&&emergencyFirstAidToolkit(actor)&&!!actor.skills?.crafting).flatMap(actor=>sparkingConstructs(party,entries).map(({owner,comp})=>({action:{actorId:actor.id,ownerId:owner.id,companionId:comp.id},label:actor.name+' — Crafting First Aid for '+comp.name})));
}
export function planConstructEmergencyRound(party:readonly CharacterSheet[],entries:CompanionHpByOwner,actions:readonly ConstructAid[],roll:DieRoller,nowSeconds?:number){
 const patients=sparkingConstructs(party,entries),options=constructEmergencyOptions(party,entries);
 if(!patients.length||new Set(actions.map(a=>a.actorId)).size!==actions.length||new Set(actions.map(a=>a.companionId)).size!==actions.length||
 actions.some(a=>!options.some(o=>o.action.actorId===a.actorId&&o.action.ownerId===a.ownerId&&o.action.companionId===a.companionId)))return;
 const next={...entries},messages:string[]=[];
 for(const {owner,comp,entry} of patients){
  const aged=agedConstructVitality(entry,nowSeconds===undefined?undefined:nowSeconds+6);
  let v:Vitality={hp:0,maxHp:comp.maxHp,temporaryHp:0,dying:aged.breakage.sparking,wounded:0,drained:0,doomed:0,dead:false};
  const aid=actions.find(a=>a.ownerId===owner.id&&a.companionId===comp.id);
  if(aid){
   const actor=party.find(p=>p.id===aid.actorId)!;
   const check=resolveCheck({baseModifier:challengeModifier(actor,'crafting'),dc:15+v.dying},roll);
   v=stabilizeSparkingVitality(v,check.degree);
   messages.push(actor.name+' — '+comp.name+' First Aid: '+check.total+' vs DC '+check.dc+' ('+check.degree+').');
  }
  if(!v.dead&&v.dying>0){
   const dc=10+v.dying,natural=checkedDie(roll,20),degree=evaluateCheckDegree(natural,natural,dc);
   v=resolveRecovery(v,degree);
   messages.push(comp.name+' recovery: '+natural+' vs DC '+dc+' ('+degree+').');
  }
  const after:ConstructCompanionVitality={...aged,destroyed:v.dead,breakage:{...aged.breakage,sparking:v.dead?0:v.dying}};
  next[owner.id]={...next[owner.id],[comp.id]:after};
  messages.push(comp.name+(v.dead?' destroyed.':v.dying?' — Sparking '+v.dying+'.':' stabilized.'));
 }
 return {entries:next,messages};
}
