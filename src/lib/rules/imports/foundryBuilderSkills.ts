import type {ImportedFeat,ProficiencyRank,SkillKey} from '../../../types/pf2e';
import {foundryRiderMode,type FoundryRiderMode} from './foundryPilotMode';
import {compileSelectedSkill,standardSkills} from '../../../../experiments/foundry-compat/selected-skill.mjs';
import {resolveDerived} from '../../../../experiments/foundry-compat/derived-state.mjs';
import {isPredicate,matchesPredicate} from '../core/predicates';
import type {RuleContext,RuleIssue} from '../core/contracts';
import catalog from '../../../data/compendium/runtime-builder-skill-rules.json';
export type BuilderSkillChoices={skilledHuman?:SkillKey;naturalSkill?:readonly SkillKey[];skillTraining?:SkillKey};
export type BuilderSkillSource=keyof BuilderSkillChoices;
export const skillSources:readonly BuilderSkillSource[]=['skilledHuman','naturalSkill','skillTraining'];
export const skillChoiceLabels={skilledHuman:'Skilled Human',naturalSkill:'Natural Skill',skillTraining:'Skill Training'} as const;
export const isStandardSkill=(value:unknown):value is SkillKey=>typeof value==='string'&&standardSkills.includes(value);
const norm=(s:string)=>s.trim().toLowerCase();
export const builderSkillSourceForFeat=(name:string)=>skillSources.find(s=>s!=='skilledHuman'&&norm(skillChoiceLabels[s])===norm(name));
const sources={
 skilledHuman:{id:'heritages:zVf0Hlp5xG0Q7kmc',flags:['skill'],requiresUntrained:false},
 naturalSkill:{id:'feats:Rfyhlyql1GSoDkI2',flags:['skillOne','skillTwo'],requiresUntrained:true},
 skillTraining:{id:'feats:P6icK2DbRoZ3H6kc',flags:['skill'],requiresUntrained:true}
} as const;
type Owner={ancestry:string;heritage:string;level:number;intelligence:number;feats:readonly ImportedFeat[];choices?:BuilderSkillChoices};
type Ranks=Record<SkillKey,ProficiencyRank>;
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
export function resolveFreshBuilderSkills(base:Ranks,owner:Owner,explicit?:FoundryRiderMode){
 let ranks={...base};const applied:Partial<Record<BuilderSkillSource,SkillKey[]>>={},issues:RuleIssue[]=[],eligible:Partial<Record<BuilderSkillSource,SkillKey[]>>={};
 if(foundryRiderMode(explicit)!=='translated')return {ranks,applied,issues,eligible};
 if(!Number.isSafeInteger(owner.level)||owner.level<1||owner.level>20||standardSkills.some(s=>![0,2,4,6,8].includes(base[s as SkillKey])))return {ranks,applied,issues:[{code:'foundry-skill-base',ruleId:'builder',message:'Invalid fresh skill bases'}],eligible};
 for(const key of skillSources){
   const spec=sources[key],name=skillChoiceLabels[key],record=catalog.records.find(r=>r.id===spec.id);
   const matching=owner.feats.filter(f=>norm(f.name)===norm(name));
   const human=norm(owner.ancestry)==='human';
   if(key==='skilledHuman'?norm(owner.heritage)!==norm(name):!matching.length)continue;
   try{
     if(catalog.revision!==revision||catalog.schemaVersion!==1||catalog.upstream!=='foundryvtt/pf2e'||!record||record.parentId!==null||record.publication.license!=='ORC')throw Error('Unreviewed skill source');
     if(key==='skilledHuman'?(!human||record.type!=='heritage'):record.type!=='feat'||record.system.actionType?.value!=='passive'||matching.length!==1||
       matching[0].ruleStatus==='custom'||matching[0].level<1||matching[0].level>owner.level||(matching[0].sourceBook&&matching[0].sourceBook!==record.publication.title)||
       (matching[0].actions!==undefined&&matching[0].actions!=='passive')||
       (key==='naturalSkill'?(matching[0].category!=='Ancestry'||!human):(!['Skill','General'].includes(matching[0].category)||owner.intelligence<1)))throw Error('Unverified ownership or prerequisite');
     const allowed=standardSkills.filter(s=>!spec.requiresUntrained||ranks[s as SkillKey]===0) as SkillKey[];
     eligible[key]=allowed;
     const raw=owner.choices?.[key],selected=Array.isArray(raw)?Array.from(raw):[raw];
     if(selected.length!==spec.flags.length||!selected.every(isStandardSkill)||new Set(selected).size!==selected.length||selected.some(s=>!allowed.includes(s)))throw Error('Choose distinct eligible skills explicitly');
     if(record.system.rules.length!==2*spec.flags.length)throw Error('Unexpected skill source siblings');
     const pending={...ranks},instance=key==='skilledHuman'?spec.id:matching[0].id;
     const bindings=new Map(standardSkills.map(s=>['system.skills.'+s+'.rank',{slot:s,kind:'rank',phases:['applyAEs'],modes:['upgrade']}]));
     for(const [index,flag] of spec.flags.entries()){
       const choiceRule=record.system.rules[2*index],rule=record.system.rules[2*index+1],skill=selected[index] as SkillKey;
       const config=choiceRule.choices;
       if(choiceRule.key!=='ChoiceSet'||choiceRule.flag!==flag||!config||config.config!=='skills'||JSON.stringify('predicate' in config?config.predicate??[]:[])!==JSON.stringify(spec.requiresUntrained?['skill:{choice|value}:rank:0']:[])||Object.keys(config).some(k=>!['config','predicate'].includes(k)))throw Error('Unverified choice configuration');
       const c=compileSelectedSkill(rule,bindings,new Map(),{ownerId:'builder-draft',sourceInstanceId:instance,flag,choice:{ownerId:'builder-draft',sourceInstanceId:instance,flag,value:skill,confirmed:true},allowedSkills:new Set(allowed)});
       if(c.status!=='candidate'||!('predicate' in c)||!isPredicate(c.predicate))throw Error('Unsupported selected skill rule');
       const ctx:RuleContext={actorId:'builder-draft',targetIds:[],source:{id:record.id,name:record.name,kind:key==='skilledHuman'?'ancestry':'feat',edition:'remaster',origin:'foundryvtt/pf2e@'+revision+':'+record.file},actionId:'builder:skills',traits:{},options:[],facts:{}};
       const result=resolveDerived(new Map(Object.entries(pending)),[{...c,id:JSON.stringify([instance,flag])}],{phase:'applyAEs',factsFor:()=>new Map([['@actor.level',owner.level]]),matches:(p:unknown)=>isPredicate(p)&&matchesPredicate(p,ctx)});
       const rank=result.values.get(skill);
       if(![0,2,4,6,8].includes(rank))throw Error('Invalid resulting rank');
       pending[skill]=rank as ProficiencyRank;
     }
     ranks=pending;applied[key]=selected as SkillKey[];
   }catch(error){issues.push({code:'foundry-builder-skill-blocked',ruleId:spec.id,message:error instanceof Error?error.message:'Translation failed'});}
 }
 return {ranks,applied,issues,eligible};
}
