import type {CharacterSheet,SkillKey} from '../../../types/pf2e';
import type {CharacterBuilderDraft} from '../../characterBuilderDraft';
import {championCauseFromLabel} from './champion';
import {ALL_SKILLS} from '../../pf2eRules';
import {resolveSpellEntry} from '../../pf2eCompendium';
import {isDniSpell} from '../../compendium/contentDni';
import {DOMAIN_INITIAL_SPELLS} from './domainSpells';
import {WEAPON_CATALOG} from '../../../data/characterBuilder/equipment';
import inventory from '../../../data/compendium/owned-rule-inventory.json';
import type {ImportedFeat} from '../../../types/pf2e';
import {publishedDeityGrantEligible,publishedDeityValueChoices} from '../imports/ownedValueChoices';

type Sanctification=NonNullable<CharacterSheet['sanctification']>;
export type ChampionDevotion='Lay on Hands'|'Touch of the Void'|'Shields of the Spirit';
type Deity={id:string;name:string;skills:readonly SkillKey[];sanctification:readonly Sanctification[];font:readonly ('heal'|'harm')[];weapons:readonly string[];domains:readonly string[]};
/** Builder ids differ from Foundry slugs only in separators (spiked-chain is
 * spiked_chain, battle-axe is battleaxe). */
export function catalogWeaponId(slug:string):string|undefined{
 const key=(s:string)=>s.replace(/[-_]/g,'');
 return WEAPON_CATALOG.find(w=>key(w.id)===key(slug))?.id;
}
/** Natural attacks a follower may or may not have. Every cleric and champion is
 * already trained in unarmed attacks, so these need no catalog item. */
export const NATURAL_FAVORED:ReadonlySet<string>=new Set(['jaws','claw']);
/** Every pinned deity or pantheon whose favored weapons the builder can apply:
 * at least one equippable weapon, and the rest equippable or natural. One with
 * any other uncatalogued weapon is withheld rather than half applied. */
export const CHAMPION_DEITIES:readonly Deity[]=(inventory.deities as unknown as readonly Deity[]).filter(d=>
 d.skills.length>0&&d.weapons.some(slug=>!!catalogWeaponId(slug))&&
 d.weapons.every(slug=>!!catalogWeaponId(slug)||NATURAL_FAVORED.has(slug)));
export const CHAMPION_DEVOTION_SOURCES:Record<ChampionDevotion,string>={
 'Lay on Hands':'spells:zNN9212H2FGfM7VS','Touch of the Void':'spells:jFmWSIpJGGebim6y','Shields of the Spirit':'spells:ZL97DcoJ8us6EwAF',
};
export function championSanctificationAllowsCause(subclass:string,sanctification:Sanctification):boolean{
 const cause=championCauseFromLabel(subclass);
 if(!cause)return false;
 if(cause==='redemption'||cause==='grandeur')return sanctification==='Holy';
 if(cause==='desecration'||cause==='iniquity')return sanctification==='Unholy';
 return true; // Justice, Liberation and Obedience have no sanctification requirement.
}
export function championDeityOptions(subclass:string){
 return CHAMPION_DEITIES.flatMap(d=>{
  const source='class-features:ehL7mnkqxN5wIkgu';
  if(!publishedDeityGrantEligible(source,d.id))return [];
  const offered=publishedDeityValueChoices(source,{rollOption:'sanctification'},d.id);
  const sanctification=d.sanctification.filter(s=>offered?.includes(s.toLowerCase())&&championSanctificationAllowsCause(subclass,s));
  return sanctification.length?[{...d,sanctification}]:[];
 });
}
export function selectedChampionDeity(className:string,subclass:string,choice:CharacterBuilderDraft['championDeity']){
 if(className!=='Champion'||!choice)return;
 const deity=championDeityOptions(subclass).find(d=>d.id===choice.deityId&&d.sanctification.includes(choice.sanctification));
 if(!deity)return;
 const skill=choice.skill??(deity.skills.length===1?deity.skills[0]:undefined);
 if(!skill||!deity.skills.includes(skill))return;
 return {...deity,skill};
}
export function championDevotionOptions(deity:Pick<Deity,'font'>):ChampionDevotion[]{
 return [...(deity.font.includes('heal')?['Lay on Hands' as const]:[]),...(deity.font.includes('harm')?['Touch of the Void' as const]:[]),'Shields of the Spirit'];
}
/** Legacy drafts without a deity keep their old focus spell. New explicit
 * selections fail closed instead of acquiring an unauthorized second spell. */
export function selectedChampionDevotion(draft:Pick<CharacterBuilderDraft,'className'|'subclassName'|'championDeity'|'championDevotion'>):ChampionDevotion|undefined{
 if(draft.className!=='Champion')return;
 if(!draft.championDeity)return draft.championDevotion===undefined?'Lay on Hands':undefined;
 const deity=selectedChampionDeity(draft.className,draft.subclassName,draft.championDeity);
 if(!deity)return;
 const options=championDevotionOptions(deity),chosen=draft.championDevotion??options[0];
 return options.includes(chosen)?chosen:undefined;
}
export function championDevotionSpell(draft:CharacterBuilderDraft,level:number){
 const name=selectedChampionDevotion(draft);
 if(!name||isDniSpell(name,CHAMPION_DEVOTION_SOURCES[name]))return;
 const spell=resolveSpellEntry(name,Math.ceil(level/2),'divine',level,true);
 return spell.publishedSpellSourceId===CHAMPION_DEVOTION_SOURCES[name]&&spell.isFocus&&spell.ruleStatus!=='custom'?spell:undefined;
}
/** Deity's Domain (Player Core 2 champion 1, feats:FXKIALDXAzEBfj5A): one of
 * the deity's domains; its initial domain spell is a devotion spell. */
export const DEITYS_DOMAIN='feats:FXKIALDXAzEBfj5A';
export function ownsDeitysDomain(feats:readonly Pick<ImportedFeat,'name'|'category'|'level'>[],level:number){
 return feats.some(f=>f.category==='Class'&&f.name.trim().toLowerCase().replace(/[’]/g,"'")==="deity's domain"&&f.level<=level);
}
export function championDomainOptions(draft:Pick<CharacterBuilderDraft,'className'|'subclassName'|'championDeity'>){
 const deity=selectedChampionDeity(draft.className,draft.subclassName,draft.championDeity);
 const domains=deity&&publishedDeityValueChoices(DEITYS_DOMAIN,{flag:'deitysDomain'},deity.id);
 return (domains??[]).filter(d=>DOMAIN_INITIAL_SPELLS[d]&&!isDniSpell(DOMAIN_INITIAL_SPELLS[d].name,DOMAIN_INITIAL_SPELLS[d].sourceId)).map(domain=>({domain,spell:DOMAIN_INITIAL_SPELLS[domain].name}));
}
export function championDomainSpell(draft:CharacterBuilderDraft,feats:readonly Pick<ImportedFeat,'name'|'category'|'level'>[],level:number){
 if(draft.className!=='Champion'||!draft.championDomain||!ownsDeitysDomain(feats,level))return;
 const option=championDomainOptions(draft).find(o=>o.domain===draft.championDomain);
 if(!option)return;
 const spell=resolveSpellEntry(option.spell,Math.ceil(level/2),'divine',level,true);
 return spell.publishedSpellSourceId===DOMAIN_INITIAL_SPELLS[option.domain].sourceId&&spell.isFocus&&spell.ruleStatus!=='custom'?spell:undefined;
}
export function applyNativeChampionDeity(sheet:CharacterSheet,choice:CharacterBuilderDraft['championDeity']):CharacterSheet{
 const deity=selectedChampionDeity(sheet.className,sheet.subclass??'',choice);
 if(sheet.source!=='builder'||!deity||!choice)return sheet;
 const skill=deity.skill,ability=ALL_SKILLS.find(s=>s.key===skill)!.ability;
 return {...sheet,sanctification:choice.sanctification,skills:{...sheet.skills,[skill]:sheet.skills[skill].profRank>=2?sheet.skills[skill]:{profRank:2,modifier:sheet.attributes[ability]+sheet.level+2}},specials:[...sheet.specials,'Deity: '+deity.name]};
}

/** Uncommon starting weapons require a favored-weapon access grant from the
 * character's own deity: a champion's, or a cleric's chosen Font deity. This is
 * builder access only, not a restriction on loot. */
export function championStartingWeaponAllowed(draft:Pick<CharacterBuilderDraft,'className'|'subclassName'|'championDeity'|'clericDeityId'>,weaponId:string):boolean{
 const item=WEAPON_CATALOG.find(w=>w.id===weaponId);
 if(!item?.favoredOnly&&weaponId!=='spiked_chain'&&weaponId!=='katana')return true;
 const deity=draft.className==='Cleric'?CHAMPION_DEITIES.find(d=>d.id===draft.clericDeityId):
  selectedChampionDeity(draft.className,draft.subclassName,draft.championDeity);
 return deity?.weapons.some(slug=>catalogWeaponId(slug)===weaponId)??false;
}
