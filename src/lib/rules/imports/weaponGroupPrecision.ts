import type {Combatant,WeaponAttack,WeaponGroup} from '../../../types/pf2e';
import type {RuleElement,RuleSource} from '../core/contracts';
import {RuleRegistry} from '../core/ruleRegistry';
import {characterSourceRevision,classLevelFeatureRequirements} from '../../characterSourceFacts';
import {getClassWeaponRank} from '../../pf2eClassProgression';
import {explicitRuneTier} from './equipmentProvenance';

type GroupPrecision={className:string;sourceId:string;name:string;group:WeaponGroup;flat?:number;sides?:number;excludedTraits:readonly string[]};
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
// Pinned Slinger's Precision occurrences 0 and 2. The later upgrade and
// combination-weapon proficiency are separate contracts, not approximated.
const rows:readonly GroupPrecision[]=[
 {className:'Gunslinger',sourceId:'class-features:vXbk7Nm1TOTTUNvF',name:"Slinger's Precision",group:'crossbow',flat:2,excludedTraits:['repeating']},
 {className:'Gunslinger',sourceId:'class-features:vXbk7Nm1TOTTUNvF',name:"Slinger's Precision",group:'firearm',sides:4,excludedTraits:['repeating']},
];
const registry=new RuleRegistry();
type StrikeOwner=Pick<Combatant,'id'|'side'|'className'|'level'|'feats'>;
function ownsClassStrikeFeature(owner:StrikeOwner,className:string,level:number,sourceId:string,name:string){
 if(characterSourceRevision!==revision||owner.side!=='pc'||owner.className!==className||!Number.isInteger(owner.level)||owner.level<level)return false;
 if(!classLevelFeatureRequirements(className,level)?.some(g=>g.sourceId===sourceId))return false;
 return !!owner.feats?.some(f=>f.level===level&&f.name===name&&f.actions==='passive'&&
    (f.sourceLink?f.sourceLink.documentId===sourceId&&f.sourceLink.revision===revision&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===sourceId):f.publishedFeatSourceId===sourceId));
}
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
  if(!ownsClassStrikeFeature(owner,row.className,1,row.sourceId,row.name))continue;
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

/** Source-bound untyped flat Strike contributions. Base-type modifiers enter
 * ordinary damage; different damage types remain distinct packets. Explicit
 * equipment/rank facts are required. Do not infer striking from inherent dice.
 * Native class floors cover ordinary weapon proficiency; additional individual
 * proficiency grants are not inferred from attack totals. */
export function collectClassStrikeFlats(owner:StrikeOwner,weapon:Pick<WeaponAttack,'group'|'traits'|'weaponCategory'|'striking'>){
 const elements:RuleElement[]=[];
 const selector='strike-class-flat';
 const add=(className:string,level:number,sourceId:string,name:string,value:number,type:string)=>{
  if(!value||!ownsClassStrikeFeature(owner,className,level,sourceId,name))return;
  const source:RuleSource={id:sourceId,kind:'feat',name,edition:'remaster',origin:'foundryvtt/pf2e@'+revision};
  elements.push({id:JSON.stringify([owner.id,sourceId]),source,type:'FlatModifier',data:{selector,type:'untyped',value}});
  types.set(sourceId,type);
 };
 const types=new Map<string,string>();
 const category=weapon.weaponCategory;
 const striking=explicitRuneTier(weapon.striking);
 if(category&&category!=='unarmed'&&!weapon.traits.some(t=>t.toLowerCase()==='unarmed')&&striking&&owner.level<15)
  add('Runesmith',7,'class-features:fEhjpcmxclOQVRYv','Runic Optimization',1+striking,'base');
 if(category&&owner.level<15&&owner.className==='Exemplar'){
  const rank=getClassWeaponRank('Exemplar',owner.level,category,weapon.group);
  if(rank>=4)add('Exemplar',7,'class-features:cAuV9xgPTwZ26Nj0','Spirit Striking',rank/2,'spirit');
 }
 const result=registry.collect(elements,{actorId:owner.id,targetIds:[],actionId:'basic:strike',source:{id:'basic:strike',kind:'basic',name:'Strike'},traits:{},facts:{},options:[],
  roll:{id:selector,kind:'damage',selector,subjectId:owner.id}});
 return result.modifiers.map(m=>({source:m.source.name,amount:m.value,type:types.get(m.source.id)!}));
}
