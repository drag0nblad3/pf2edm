import {newApparitionOptions} from './animistAdvancement';
import type {AttributeKey,CharacterSheet,SkillKey} from '../../types/pf2e';
import {createLevelAdvancementDraft,levelAdvancementRequirements,stageLevelSkillChoices,societyLanguageCount,type LevelAdvancementDraft} from './levelAdvancementDraft';
import {multilingualOptions} from '../ancestryFeatSlots';
import {trainIntelligenceSkill,type SkillAdvancementChoice} from '../skillAdvancement';

/** Produce inert intent only. Class choices are drawn from the same options
 * exposed to the manual draft; missing source obligations remain blockers. */
export function seedAutomaticLevelDraft(pc:CharacterSheet,selectedBoosts?:readonly AttributeKey[]):LevelAdvancementDraft|undefined{
 const draft=createLevelAdvancementDraft(pc);
 if(!draft||pc.levelAdvancementDraft)return;
 const requirement=levelAdvancementRequirements(pc,draft);
 if(!requirement)return;
 const weaponAbility=pc.weapons.find(w=>w.attackAttribute)?.attackAttribute??'str';
 const priority:AttributeKey[]=[pc.keyAbility,'con',weaponAbility,'wis','dex','cha','int','str'];
 const boosts=requirement.boostCount?(selectedBoosts?[...selectedBoosts]:[...new Set(priority)].slice(0,4)):[];
 if(!requirement.boostCount&&selectedBoosts?.length)return;
 const selected=new Set<string>();
 const classChoices=requirement.classChoices.map(c=>{
   const value=(pc.fighterWeaponGroup&&c.options.includes(pc.fighterWeaponGroup)?pc.fighterWeaponGroup:undefined)
    ??pc.weapons.find(w=>c.options.includes(w.group))?.group??c.options.find(o=>!selected.has(o))??'';
   selected.add(value);return {sourceId:c.sourceId,flag:c.flag,value};
 });
 return {...draft,boosts,classChoices,newApparition:newApparitionOptions(pc,draft.toLevel)[0]?.id};
}

/** Choose training and skill slots against the exact pre-feat projection.
 * Search is bounded and every complete candidate is revalidated by the
 * manual settlement function. No silent fallback to an unspent entitlement. */
export function suggestAutomaticSkillDraft(pc:CharacterSheet,draft:LevelAdvancementDraft,attrs:CharacterSheet['attributes']):
 {ok:true;draft:LevelAdvancementDraft}|{ok:false;reason:string}{
 const requirements=levelAdvancementRequirements(pc,draft);
 if(!requirements)return {ok:false,reason:'Unknown skill advancement requirements'};
 const skills=(Object.keys(pc.skills) as SkillKey[]).sort((a,b)=>pc.skills[b].profRank-pc.skills[a].profRank||pc.skills[b].modifier-pc.skills[a].modifier||a.localeCompare(b));
 const loreNames=[...new Set([...pc.lores.map(l=>l.name),'Architecture Lore','Engineering Lore'])];
 const training:SkillAdvancementChoice[]=skills.filter(k=>pc.skills[k].profRank===0).map(skill=>({kind:'skill',skill}));
 training.push(...loreNames.map(name=>({kind:'lore' as const,name})));
 const needsTraining=attrs.int>pc.attributes.int;
 const language=needsTraining?requirements.intelligenceLanguageOptions[0]:undefined;
 if(needsTraining&&!language)return {ok:false,reason:'No verified language option for Intelligence increase'};
 let budget=256;
 for(const choice of needsTraining?training:[undefined]){
   const trained=choice?trainIntelligenceSkill(pc,choice):undefined;
   if(trained&&!trained.ok)continue;
   const base=trained?.ok?trained.character:pc;
   const seed={...draft,intelligenceTraining:choice,intelligenceLanguage:language,skillChoices:[]};
   const slots=levelAdvancementRequirements(base,seed)?.skillSlots;
   if(!slots)continue;
   function visit(picks:SkillAdvancementChoice[]):LevelAdvancementDraft|undefined{
     if(budget<=0)return;
     if(picks.length===slots!.length){
       budget--;
       const chosen={...seed,skillChoices:picks},learned=societyLanguageCount(base,chosen);
       const proposed=learned?{...chosen,societyLanguages:multilingualOptions([...pc.languages,...(language?[language]:[])]).slice(0,learned)}:chosen;
       return stageLevelSkillChoices(pc,proposed,attrs).ok?proposed:undefined;
     }
     const slot=slots![picks.length];
     const candidates:SkillAdvancementChoice[]=skills.filter(k=>slot.candidates.includes(k)).map(skill=>({kind:'skill',skill}));
     if(!slot.restriction)candidates.push(...loreNames.map(name=>({kind:'lore' as const,name})));
     for(const next of candidates){
       const result=visit([...picks,next]);
       if(result)return result;
       if(budget<=0)return;
     }
   }
   const result=visit([]);
   if(result)return {ok:true,draft:result};
   if(budget<=0)break;
 }
 return {ok:false,reason:'No complete validated automatic skill and language selection within search budget'};
}
