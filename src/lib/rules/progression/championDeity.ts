import type {CharacterSheet,SkillKey} from '../../../types/pf2e';
import type {CharacterBuilderDraft} from '../../characterBuilderDraft';
import {championCauseFromLabel} from './champion';
import {ALL_SKILLS} from '../../pf2eRules';
import {resolveSpellEntry} from '../../pf2eCompendium';
import {isDniSpell} from '../../compendium/contentDni';
import {DOMAIN_INITIAL_SPELLS} from './domainSpells';
import type {ImportedFeat} from '../../../types/pf2e';

type Sanctification=NonNullable<CharacterSheet['sanctification']>;
export type ChampionDevotion='Lay on Hands'|'Touch of the Void'|'Shields of the Spirit';
type Deity={id:string;name:string;skills:readonly SkillKey[];sanctification:readonly Sanctification[];font:readonly ('heal'|'harm')[];weapons:readonly string[];domains:readonly string[]};
/** Exact remastered Divine Mysteries deity roots: skill, font, sanctification and primary domains (deities-001.jsonl).
 * Optional sanctification includes None; mandatory sanctification does not. */
export const CHAMPION_DEITIES:readonly Deity[]=[
 {"id":"deities:eErEiVmBqltYXFJ6","name":"Iomedae","skills":["intimidation"],"sanctification":["Holy"],"font":["heal"],"weapons":["longsword"],"domains":["confidence","might","truth","zeal"]},
 {"id":"deities:d56paSkcwvll2OhR","name":"Abadar","skills":["society"],"sanctification":["None","Holy","Unholy"],"font":["harm","heal"],"weapons":["crossbow"],"domains":["cities","earth","travel","wealth"]},
 {"id":"deities:QRkcFciCOmFoxF1B","name":"Asmodeus","skills":["deception"],"sanctification":["Unholy"],"font":["harm"],"weapons":["mace"],"domains":["confidence","fire","trickery","tyranny"]},
 {"id":"deities:AlL9GtlTldbqNoVm","name":"Calistria","skills":["deception"],"sanctification":["None","Holy","Unholy"],"font":["harm","heal"],"weapons":["whip"],"domains":["pain","passion","secrecy","trickery"]},
 {"id":"deities:v67fHklTZ6LoU54q","name":"Cayden Cailean","skills":["athletics"],"sanctification":["None","Holy"],"font":["heal"],"weapons":["rapier"],"domains":["cities","freedom","indulgence","might"]},
 {"id":"deities:JgqH3BhuEuA4Zyqs","name":"Desna","skills":["acrobatics"],"sanctification":["None","Holy"],"font":["heal"],"weapons":["starknife"],"domains":["dreams","luck","moon","travel"]},
 {"id":"deities:mm1j6UbHqFCI8fwB","name":"Erastil","skills":["survival"],"sanctification":["None","Holy"],"font":["heal"],"weapons":["longbow"],"domains":["earth","family","nature","wealth"]},
 {"id":"deities:swwwP7eVmlNuWTb7","name":"Gozreh","skills":["survival"],"sanctification":["None"],"font":["heal"],"weapons":["trident"],"domains":["air","nature","travel","water"]},
 {"id":"deities:qqqrbq4uCrelQvgH","name":"Irori","skills":["athletics"],"sanctification":["None","Holy","Unholy"],"font":["harm","heal"],"weapons":["fist"],"domains":["knowledge","might","perfection","truth"]},
 {"id":"deities:aipkJQxP4GBsTaGq","name":"Lamashtu","skills":["survival"],"sanctification":["None","Unholy"],"font":["harm","heal"],"weapons":["falchion"],"domains":["family","might","nightmares","trickery"]},
 {"id":"deities:9EKyWmjLUu42evxC","name":"Nethys","skills":["arcana"],"sanctification":["None","Holy","Unholy"],"font":["harm","heal"],"weapons":["staff"],"domains":["destruction","knowledge","magic","protection"]},
 {"id":"deities:GX6PF9ifR47Xyjg9","name":"Norgorber","skills":["stealth"],"sanctification":["None","Unholy"],"font":["harm"],"weapons":["shortsword"],"domains":["death","secrecy","trickery","wealth"]},
 {"id":"deities:QZD0u1jxwz0kj8uI","name":"Pharasma","skills":["medicine"],"sanctification":["None"],"font":["heal"],"weapons":["dagger"],"domains":["death","fate","healing","knowledge"]},
 {"id":"deities:Bhxji0kxIbMKqdkw","name":"Rovagug","skills":["athletics"],"sanctification":["Unholy"],"font":["harm"],"weapons":["greataxe"],"domains":["air","destruction","earth","zeal"]},
 {"id":"deities:BNycwu3I21dTh4D9","name":"Sarenrae","skills":["medicine"],"sanctification":["None","Holy"],"font":["heal"],"weapons":["scimitar"],"domains":["fire","healing","sun","truth"]},
 {"id":"deities:gxwmzxUWBOhdgFSN","name":"Shelyn","skills":["crafting","performance"],"sanctification":["None","Holy"],"font":["heal"],"weapons":["glaive"],"domains":["creation","family","passion","protection"]},
 {"id":"deities:sZrdzh0ANQnZGXJb","name":"Torag","skills":["crafting"],"sanctification":["None","Holy"],"font":["heal"],"weapons":["warhammer"],"domains":["creation","earth","family","protection"]},
 {"id":"deities:22n3N47sqbqbDxbp","name":"Urgathoa","skills":["intimidation"],"sanctification":["Unholy"],"font":["harm"],"weapons":["scythe"],"domains":["indulgence","magic","might","undeath"]},
 {"id":"deities:ZfN7jkK6boU1FuiS","name":"Zon-Kuthon","skills":["intimidation"],"sanctification":["None","Unholy"],"font":["harm"],"weapons":["spiked-chain"],"domains":["ambition","darkness","destruction","pain"]},
 {"id":"deities:HtRxo4J3elFteIqu","name":"Arazni","skills":["intimidation"],"sanctification":["None","Holy","Unholy"],"font":["harm","heal"],"weapons":["rapier"],"domains":["confidence","freedom","pain","protection"]},
 {"id":"deities:jL1qiVOZBKXETtVD","name":"Nocticula","skills":["society"],"sanctification":["None","Holy"],"font":["heal"],"weapons":["dagger"],"domains":["change","creation","darkness","travel"]},
 {"id":"deities:s9opv94lGDRKnw6W","name":"Shizuru","skills":["society"],"sanctification":["None","Holy"],"font":["heal"],"weapons":["katana"],"domains":["duty","perfection","sun","vigil"]},
 {"id":"deities:r5vooG7NfvA9prJK","name":"Kurgess","skills":["athletics"],"sanctification":["None","Holy"],"font":["heal"],"weapons":["javelin"],"domains":["ambition","might","truth","zeal"]},
];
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
  const sanctification=d.sanctification.filter(s=>championSanctificationAllowsCause(subclass,s));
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
 return (deity?.domains??[]).filter(d=>DOMAIN_INITIAL_SPELLS[d]&&!isDniSpell(DOMAIN_INITIAL_SPELLS[d].name,DOMAIN_INITIAL_SPELLS[d].sourceId)).map(domain=>({domain,spell:DOMAIN_INITIAL_SPELLS[domain].name}));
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

/** Newly exposed uncommon starting weapons require a verified favored-weapon
 * access grant. This is builder access only, not a restriction on loot. */
export function championStartingWeaponAllowed(draft:Pick<CharacterBuilderDraft,'className'|'subclassName'|'championDeity'>,weaponId:string):boolean{
 const favored=weaponId==='spiked_chain'?'spiked-chain':weaponId==='katana'?'katana':undefined;
 if(!favored)return true;
 return selectedChampionDeity(draft.className,draft.subclassName,draft.championDeity)?.weapons.includes(favored)??false;
}
