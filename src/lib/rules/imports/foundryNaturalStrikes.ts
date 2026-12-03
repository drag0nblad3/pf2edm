import type {ImportedFeat,ProficiencyRank,WeaponAttack} from '../../../types/pf2e';
import type {RuleIssue} from '../core/contracts';
import {compileNaturalStrike,materializeNaturalStrike} from '../../../../experiments/foundry-compat/unarmed-strike.mjs';
import {foundryRiderMode,type FoundryRiderMode} from './foundryPilotMode';
import catalog from '../../../data/compendium/runtime-unarmed-strike-rules.json';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const bindings=[
 {id:'heritages:WaCn0mcivFv1omNK',ancestry:'kobold',heritage:'strongjaw kobold',label:'PF2E.Weapon.Base.jaws',name:'Jaws',baseType:'jaws'},
 {id:'heritages:a6F2WjYU8D0suT8T',ancestry:'goblin',heritage:'razortooth goblin',label:'PF2E.Weapon.Base.jaws',name:'Jaws',slug:'razortooth-jaws',baseType:'jaws'},
 {id:'heritages:bLhIBwqdjTiVJ5qm',ancestry:'catfolk',heritage:'clawed catfolk',label:'PF2E.Weapon.Base.claw',name:'Claw',baseType:'claw'},
 {id:'heritages:2cii5ZkBsJ4DYdd2',ancestry:'leshy',heritage:'cactus leshy',label:'PF2E.BattleForm.Attack.Spine',name:'Spine'},
 {id:'feats:M5195FvfCN3X7gi9',ancestry:'orc',feat:'tusks (orc)',label:'PF2E.BattleForm.Attack.Tusk',name:'Tusks'},
 {id:'feats:AL2KD88ddEl5AetZ',ancestry:'catfolk',feat:'saber teeth',label:'PF2E.Weapon.Base.jaws',name:'Jaws',baseType:'jaws'}
] as const;
type Scope={ancestry:string;heritage:string;level:number;feats:readonly ImportedFeat[];rank:ProficiencyRank;str:number;dex:number;specialization:number;thief:boolean};
const norm=(s:string)=>s.trim().toLowerCase();
/** Fresh builder only. Exact source identities determine generated IDs.
 * Imported weapon totals and existing saved sheets are not recalculated. */
export function resolveFreshNaturalStrikes(owner:Scope,mode?:FoundryRiderMode){
 const weapons:WeaponAttack[]=[],issues:RuleIssue[]=[];
 if(foundryRiderMode(mode)!=='translated')return {weapons,issues};
 if(catalog.schemaVersion!==1||catalog.upstream!=='foundryvtt/pf2e'||catalog.revision!==revision||new Set(catalog.records.map(r=>r.id)).size!==catalog.records.length)return {weapons,issues:[{code:'foundry-strike-catalog',ruleId:'catalog',message:'Unreviewed natural Strike catalog'}]};
 for(const binding of bindings){
  if(norm(owner.ancestry)!==binding.ancestry)continue;
  const heritage='heritage' in binding;
  const owned=heritage?[]:owner.feats.filter(f=>norm(f.name)===binding.feat);
  if(heritage?norm(owner.heritage)!==binding.heritage:!owned.length)continue;
  try{
   const record=catalog.records.find(r=>r.id===binding.id);
   if(!record||record.parentId!==null||record.publication.license!=='ORC'||record.system.rules.length!==1)throw Error('Unverified natural attack record');
   if(heritage){
    if(record.type!=='heritage'||norm(record.name)!==binding.heritage||record.system.ancestry?.slug!==binding.ancestry)throw Error('Unverified heritage ownership');
   }else if(record.type!=='feat'||record.system.actionType?.value!=='passive'||norm(record.name)!==binding.feat||!owned.some(f=>f.category==='Ancestry'&&f.ruleStatus!=='custom'&&f.level===1&&owner.level>=1&&(!f.sourceBook||f.sourceBook===record.publication.title)&&(f.actions===undefined||f.actions==='passive')))throw Error('Unverified natural attack feat');
   const raw=record.system.rules[0];
   if(raw.label!==binding.label||('baseType' in raw?raw.baseType:undefined)!==('baseType' in binding?binding.baseType:undefined)||('slug' in raw?raw.slug:undefined)!==('slug' in binding?binding.slug:undefined))throw Error('Unverified natural Strike identity');
   const candidate=compileNaturalStrike(raw,{labels:new Map([[binding.label,binding.name]]),slugs:new Set('slug' in binding?[binding.slug]:[]),baseTypes:new Set('baseType' in binding?[binding.baseType]:[])});
   if(candidate.status!=='candidate')throw Error('Unsupported natural Strike');
   const w=materializeNaturalStrike(candidate,{...owner,id:'wpn-source-'+record.id+'-0'});
   weapons.push(w as WeaponAttack);
  }catch(error){issues.push({code:'foundry-natural-strike-blocked',ruleId:binding.id+'/rule:0',message:error instanceof Error?error.message:'Translation failed'});}
 }
 return {weapons,issues};
}
