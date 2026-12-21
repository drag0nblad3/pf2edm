import {projectNativeRollOptions} from '../core/nativeRollOptions';
import {ownsClassChoice} from './classChoiceAuthority';
import type {Combatant} from '../../../types/pf2e';
import type {RuleElement,RuleIssue} from '../core/contracts';
import {RuleRegistry} from '../core/ruleRegistry';
import {collectDefaultCombatSources,type FeatOwner} from './runtimeModifiers';
import {lookupEquipment} from '../../equipmentCompendium';
import {translateOwnedDamageDefense} from './ownedDefenseTranslation';

import {ownedClassArmorDefenseElements} from './ownedClassArmorDefenses';
import {domainInnateDefenseElements} from '../../archetypeDomainInnateFollowups';
import {classArchetypeDefenseElements} from '../../archetypeClassArchetypes';
type Owner=Partial<Pick<Combatant,'id'|'side'|'level'|'feats'|'className'|'wearingArmor'|'wornArmorCategory'|'armorCheck'>>;
const registry=new RuleRegistry();
const selector='damage-mitigation';
/** Collect source-backed defenses into the existing damage owner. Nothing is
 * persisted to the sheet and no independent damage settlement is performed. */
export function ownedDamageDefenses(actor:Owner){
 const empty={weaknesses:[] as {type:string;value:number}[],resistances:[] as {type:string;value:number}[],
  immunities:[] as string[],issues:[] as RuleIssue[],admissionIssues:[] as readonly RuleIssue[]};
 if(actor.side!=='pc'||!actor.id||!Number.isSafeInteger(actor.level)||actor.level!<1||actor.level!>20)return empty;
 const owner:FeatOwner={id:actor.id,side:actor.side,level:actor.level,feats:actor.feats};
 const resistance=collectDefaultCombatSources(owner,new Set(),'Resistance');
 const weakness=collectDefaultCombatSources(owner,new Set(),'Weakness');
 const immunity=collectDefaultCombatSources(owner,new Set(),'Immunity');
 const ids=new Set([...resistance.ruleIds,...weakness.ruleIds,...immunity.ruleIds]);
 const records=new Map(resistance.catalog.records.map(r=>[r.id,r]));
 // The class-specific transitional adapter and automatic source compiler can
 // both describe the same occurrence. Prefer the canonical compiled rule when
 // admitted; never send conflicting copies to the registry.
 const elements:RuleElement[]=[...ownedClassArmorDefenseElements(actor).filter(e=>!ids.has(e.source.id+'/rule:0')),...domainInnateDefenseElements(owner),...classArchetypeDefenseElements(owner)];
 // Pinned Seer practice supplies both resistance types at level 9.
 if(actor.level!>=9&&ownsClassChoice({...actor,id:owner.id},{className:'Animist',level:1,parentId:'class-features:P3rO6yeGY7YbccRG',choiceId:'class-features:NRQOorKeZ310FXuk'})){
  for(const type of ['spirit','void'])elements.push({id:JSON.stringify([owner.id,'class-features:NRQOorKeZ310FXuk',type]),type:'Resistance',source:{id:'class-features:NRQOorKeZ310FXuk',kind:'class',name:'Seer'},data:{type,value:Math.floor(actor.level!/2)}});
 }
 for(const r of records.values()){
  for(const [i,raw] of r.system.rules.entries()){
   if(!ids.has(r.id+'/rule:'+i))continue;
   const t=translateOwnedDamageDefense(raw,actor.level!);
   if('code' in t)continue;
   elements.push({id:JSON.stringify([owner.id,r.id,i]),type:t.type,
    source:{id:r.id,kind:'feat',name:r.name,edition:r.publication.remaster?'remaster':'legacy',
      origin:'foundryvtt/pf2e@'+resistance.catalog.revision+':'+r.file},data:t.data,predicate:t.predicate});
  }
 }
 const armor=actor.wearingArmor&&actor.armorCheck?lookupEquipment(actor.armorCheck.sourceId):undefined;
 const {options}=projectNativeRollOptions({armorCategory:armor?.type==='armor'?armor.category:undefined});
 const result=registry.collect(elements,{actorId:owner.id,targetIds:[],actionId:'damage:owned-defenses',
  source:{id:'damage:owned-defenses',kind:'basic',name:'Damage mitigation'},traits:{},facts:{},options,
  roll:{id:'damage:owned-defenses',kind:'damage',selector,subjectId:owner.id}});
 return {immunities:result.immunities.map(i=>i.type),weaknesses:result.damageDefenses.filter(d=>d.kind==='weakness').map(d=>({type:d.require[0],value:d.value})),
  resistances:result.damageDefenses.filter(d=>d.kind==='resistance').map(d=>({type:d.require[0],value:d.value})),
  issues:[...result.issues],admissionIssues:[...resistance.admissionIssues,...immunity.admissionIssues]};
}
