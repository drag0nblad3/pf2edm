import type {Combatant,WeaponAttack,WeaponGroup} from '../../../types/pf2e';
import type {RuleElement,RuleSource} from '../core/contracts';
import {RuleRegistry} from '../core/ruleRegistry';
import {characterSourceRevision,classLevelFeatureRequirements} from '../../characterSourceFacts';

type GroupPrecision={className:string;sourceId:string;name:string;group:WeaponGroup;flat?:number;sides?:number;excludedTraits:readonly string[]};
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
// Pinned Slinger's Precision occurrences 0 and 2. The later upgrade and
// combination-weapon proficiency are separate contracts, not approximated.
const rows:readonly GroupPrecision[]=[
 {className:'Gunslinger',sourceId:'class-features:vXbk7Nm1TOTTUNvF',name:"Slinger's Precision",group:'crossbow',flat:2,excludedTraits:['repeating']},
 {className:'Gunslinger',sourceId:'class-features:vXbk7Nm1TOTTUNvF',name:"Slinger's Precision",group:'firearm',sides:4,excludedTraits:['repeating']},
];
const registry=new RuleRegistry();
/** Check-local ordinary ranged weapon group precision. Exact acquisition is
 * required; the native Strike owner rolls/doubles/mitigates the contribution.
 * No mutation of weapon base damage or independent settlement. */
export function collectWeaponGroupPrecision(owner:Pick<Combatant,'id'|'side'|'className'|'level'|'feats'>,weapon:Pick<WeaponAttack,'group'|'traits'|'isRanged'|'damageType'>){
 const empty={flat:0,dice:[] as ReturnType<RuleRegistry['collect']>['damageDice']};
 if(characterSourceRevision!==revision||owner.side!=='pc'||!weapon.isRanged||!Number.isInteger(owner.level)||owner.level<1||owner.level>=13)return empty;
 const traits=new Set(weapon.traits.map(t=>t.trim().toLowerCase()));
 const elements:RuleElement[]=[];
 for(const row of rows){
  if(owner.className!==row.className||weapon.group!==row.group||row.excludedTraits.some(t=>traits.has(t)))continue;
  if(!classLevelFeatureRequirements(row.className,1)?.some(g=>g.sourceId===row.sourceId))continue;
  if(!owner.feats?.some(f=>f.level===1&&f.name===row.name&&f.actions==='passive'&&
    (f.sourceLink?f.sourceLink.documentId===row.sourceId&&f.sourceLink.revision===revision&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===row.sourceId):f.publishedFeatSourceId===row.sourceId)))continue;
  const source:RuleSource={id:row.sourceId,kind:'feat',name:row.name,edition:'remaster',origin:'foundryvtt/pf2e@'+revision};
  const id=JSON.stringify([owner.id,row.sourceId,row.group]);
  const selector='strike-precision';
  if(row.flat!==undefined)elements.push({id,source,type:'FlatModifier',data:{selector,type:'untyped',value:row.flat}});
  if(row.sides!==undefined)elements.push({id,source,type:'DamageDice',data:{selector,count:1,sides:row.sides,type:weapon.damageType,category:'precision',criticalOnly:false}});
 }
 const result=registry.collect(elements,{actorId:owner.id,targetIds:[],actionId:'basic:strike',source:{id:'basic:strike',kind:'basic',name:'Strike'},traits:{},facts:{},options:[],
  roll:{id:'strike-precision',kind:'damage',selector:'strike-precision',subjectId:owner.id}});
 return {flat:result.modifiers.reduce((sum,m)=>sum+m.value,0),dice:result.damageDice};
}
