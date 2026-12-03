import type {ImportedFeat,WeaponAttack} from '../../../types/pf2e';
import type {RuleContext,RuleIssue,RuleSource} from '../core/contracts';
import {isPredicate,matchesPredicate} from '../core/predicates';
import {compilePlainTrait,projectPlainTraits} from '../../../../experiments/foundry-compat/item-traits.mjs';
import {projectRunicWeaponRules} from '../../../../experiments/foundry-compat/rune-upgrade.mjs';
import {foundryRiderMode,type FoundryRiderMode} from './foundryPilotMode';
import catalog from '../../../data/compendium/runtime-equipment-pilot-rules.json';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const verified=()=>catalog.schemaVersion===1&&catalog.upstream==='foundryvtt/pf2e'&&catalog.revision===revision;
const norm=(s:string)=>s.trim().toLowerCase();
export function projectFreshFistTraits(baseTraits:string[],baseWeaponId:string,owner:{ancestry:string;level:number;feats:readonly ImportedFeat[]},mode?:FoundryRiderMode){
 const issues:RuleIssue[]=[];
 const original={traits:baseTraits,applied:false,issues};
 if(foundryRiderMode(mode)!=='translated'||baseWeaponId!=='fist'||norm(owner.ancestry)!=='orc')return original;
 const record=catalog.records.find(r=>r.id==='feats:JP5pptkl1Fx1JK4m');
 const owned=owner.feats.filter(f=>norm(f.name)==='iron fists');
 if(!owned.length)return original;
 try{
  if(!verified()||!record||record.type!=='feat'||record.parentId!==null||record.publication.license!=='ORC'||record.system.actionType?.value!=='passive'||record.system.rules.length!==3)throw Error('Unreviewed Iron Fists source');
  if(!owned.some(f=>f.category==='Ancestry'&&f.ruleStatus!=='custom'&&Number.isSafeInteger(f.level)&&f.level>=1&&f.level<=owner.level&&(!f.sourceBook||f.sourceBook===record.publication.title)&&(f.actions===undefined||f.actions==='passive')))throw Error('Unverified Iron Fists ownership');
  const [strike,...alterations]=record.system.rules;
  if(strike.key!=='Strike'||!('fist' in strike)||strike.fist!==true||!baseTraits.some(t=>norm(t)==='unarmed'))throw Error('Unverified fist base');
  const source:RuleSource={id:record.id,name:record.name,kind:'feat',edition:'remaster',origin:'foundryvtt/pf2e@'+revision+':'+record.file};
  const context:RuleContext={actorId:'builder-draft',targetIds:[],source,actionId:'builder:weapon-traits',traits:{},options:[],facts:{}};
  const rules=alterations.map((r,i)=>{
   const result=compilePlainTrait(r,{allowedTraits:new Set(['shove','nonlethal']),itemIds:new Map([['xxxxxxFISTxxxxxx',baseWeaponId]])});
   if(result.status!=='candidate'||!('predicate' in result)||!isPredicate(result.predicate))throw Error('Unsupported fist trait alteration');
   return {...result,id:record.id+'/rule:'+(i+1)};
  });
  const raw=new Map(baseTraits.map(t=>[norm(t),t]));
  const result=projectPlainTraits({id:baseWeaponId,type:'weapon',ownerId:'builder-draft',baseTraits:[...raw.keys()]},rules,{ownerId:'builder-draft',matches:(p:unknown)=>isPredicate(p)&&matchesPredicate(p,context)});
  return {traits:result.traits.map((t:string)=>raw.get(t)??t),applied:true,issues};
 }catch(error){issues.push({code:'foundry-item-trait-blocked',ruleId:record?.id??'iron-fists',message:error instanceof Error?error.message:'Translation failed'});return original;}
}
/** Existing caller owns effect lifetime, the selected item and the native
 * potency/dice representation. This adapter computes only upgrade floors. */
export function resolveRunicWeaponFloors(w:WeaponAttack,rank:number,basePotency:number,mode?:FoundryRiderMode,selection?:{ownerId:string;weaponId:string}){
 const floor=rank>=9?3:rank>=6?2:1;
 const legacy={potency:Math.max(basePotency,floor),damageDice:Math.max(w.damageDice,floor+1)};
 const issues:RuleIssue[]=[];
 if(foundryRiderMode(mode)!=='translated')return {...legacy,mode:'native' as const,issues};
 try{
  const record=catalog.records.find(r=>r.id==='spell-effects:GnWkI3T3LYRlm3X8');
  if(!verified()||!record||record.type!=='effect'||record.parentId!==null||record.publication.license!=='ORC'||!selection||selection.weaponId!==w.id||w.traits.some(t=>norm(t)==='unarmed'))throw Error('Unverified Runic Weapon source or target');
  if(w.potency!==basePotency||!Number.isSafeInteger(w.potency))throw Error('Unknown native potency base');
  const result=projectRunicWeaponRules(record.system.rules,{ownerId:selection.ownerId,weaponId:w.id,selectedWeaponId:selection.weaponId,rank,potency:basePotency,damageDice:w.damageDice});
  return {potency:result.potency,damageDice:result.damageDice,mode:'translated' as const,issues};
 }catch(error){
  issues.push({code:'foundry-rune-fallback',ruleId:'spell-effects:GnWkI3T3LYRlm3X8',message:error instanceof Error?error.message:'Translation failed'});
  return {...legacy,mode:'fallback' as const,issues};
 }
}
