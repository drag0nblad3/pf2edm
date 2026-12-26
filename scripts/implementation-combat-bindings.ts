/** Scoped existing combat and spellcasting contributions. These tables are
 * read from production owners; no duplicate source inventory or per-feat review. */
import type {Row} from './player-automation-summary';
import type {ImplementationBinding,BindingStage} from './implementation-coverage';
import {normalizeRulesName} from '../src/lib/pf2eRulesCompendium';
import {classFeatPassiveBindings} from '../src/lib/rules/combat/classFeatPassives';
import {classFeatSkillGrantBindings} from '../src/lib/classFeatSkillGrants';
import {publishedRankFloor} from '../src/lib/rules/imports/ownedRankUpgrades';
import {classArmorDefenseBindings} from '../src/lib/rules/imports/ownedClassArmorDefenses';
import {scopedIkonModifierBindings,scopedIncomingAttackBindings,seerDefenseSource,skinId} from '../src/lib/rules/imports/scopedClassRules';
import {mentalWardsSource,classSaveChoiceBinding} from '../src/lib/classSaveChoices';
import {fixedArchetypeFocusBindings} from '../src/lib/rules/spellcasting/archetypeFocusGrants';
import {chosenArchetypeFocusBindings} from '../src/lib/rules/spellcasting/archetypeChosenFocus';
import {archetypeInnateBindings} from '../src/lib/rules/spellcasting/archetypeInnateCantrips';
import {reviewedArchetypeSlotTracks,archetypeBreadthBindings} from '../src/lib/rules/spellcasting/archetypeSlots';
import {archetypeWeaponBindings} from '../src/lib/rules/imports/archetypeWeaponRules';
import {archetypeGrantBindings} from '../src/lib/rules/imports/archetypeGrants';
import {ancestryReactionNames} from '../src/lib/ancestryReactions';
import {familiarStatAbilities} from '../src/lib/characterCompanionStats';
import {sharedFamiliarSource} from '../src/lib/pf2eCompanions';
import {isDniFamiliarAbility} from '../src/lib/compendium/contentDni';

export function combatImplementationBindings(rows:readonly Row[]):ImplementationBinding[]{
 const out:ImplementationBinding[]=[];
 const add=(sourceId:string|undefined,route:string,stage:BindingStage='code-linked')=>{if(sourceId)out.push({sourceId,route,stage});};
 const names=new Map<string,Set<string>>();
 for(const r of rows)if(r.archiveSource){
  const k=r.category+'|'+normalizeRulesName(r.name),ids=names.get(k)??new Set<string>();
  ids.add(r.archiveSource.id);names.set(k,ids);
 }
 const named=(category:string,name:string)=>{const ids=names.get(category+'|'+normalizeRulesName(name));return ids?.size===1?[...ids][0]:undefined;};
 for(const [key,r] of Object.entries(classFeatPassiveBindings))add(r.id,'combat:class-passive:'+key);
 for(const r of classFeatSkillGrantBindings){
  if(r.floor&&publishedRankFloor(r.id,'system.skills.'+r.floor.skill+'.rank',r.level))add(r.id,'acquisition:class-feat-skill-floor:'+r.floor.skill,'integrated');
  for(const c of r.children)add(r.id,'acquisition:class-feat-grant:'+c.id,'integrated');
 }
 for(const r of classArmorDefenseBindings)add(r.id,'combat:class-armor-resistance','integrated');
 for(const [id,option] of scopedIkonModifierBindings)add(id,'combat:scoped-ikon:'+option);
 for(const r of scopedIncomingAttackBindings)add(r.ikonId,'combat:incoming-attack-modifier','integrated');
 add(seerDefenseSource,'combat:origin-trait-defense','integrated');
 add(skinId,'combat:attuned-skin-resistance');
 add(mentalWardsSource,'combat:save-degree:will','integrated');
 add(classSaveChoiceBinding.id,'combat:save-degree:chosen-save');
 for(const r of fixedArchetypeFocusBindings)add(r.id,'acquisition:archetype-focus:'+r.spellId,'integrated');
 for(const r of chosenArchetypeFocusBindings)add(r.id,'acquisition:archetype-focus-choice','integrated');
 for(const [key,pool] of Object.entries(archetypeInnateBindings))
  for(const [,id] of pool.spells)add(archetypeGrantBindings[key as keyof typeof archetypeInnateBindings].feat.id,'acquisition:archetype-innate:'+id,'integrated');
 for(const name of reviewedArchetypeSlotTracks){
  const track=name==='Rivethun Involutionist'?'Rivethun':name;
  for(const tier of ['Basic','Expert','Master'])add(named('archetype',tier+' '+track+' Spellcasting'),'acquisition:archetype-spell-slots:'+tier.toLowerCase());
 }
 for(const name of Object.values(archetypeBreadthBindings))add(named('archetype',name),'acquisition:archetype-spell-breadth');
 for(const r of archetypeWeaponBindings)add(archetypeGrantBindings[r.grant].feat.id,'combat:archetype-weapon-proficiency','integrated');
 for(const [key,name] of Object.entries(ancestryReactionNames))add(named('ancestry',name),'combat:ancestry-reaction:'+key);
 add(sharedFamiliarSource,'acquisition:familiar-companion','integrated');
 // Familiar rows currently carry normalized catalog identity rather than a
 // pinned Foundry root. Only actual named stat contributions earn credit.
 for(const [key,name] of Object.entries(familiarStatAbilities)){
  const hits=rows.filter(r=>r.kind==='familiar'&&r.category==='familiar'&&normalizeRulesName(r.name)===normalizeRulesName(name));
  if(hits.length===1&&!isDniFamiliarAbility(name))add('familiar:'+normalizeRulesName(name),'companion:stat:'+key,'integrated');
 }
 return out;
}
