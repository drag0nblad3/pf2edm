import type {CharacterSheet,SkillKey} from '../../../types/pf2e';
import type {CharacterBuilderDraft} from '../../characterBuilderDraft';
import {championCauseFromLabel} from './champion';
import {ALL_SKILLS} from '../../pf2eRules';
import {resolveSpellEntry} from '../../pf2eCompendium';
import {isDniSpell} from '../../compendium/contentDni';

type Sanctification=NonNullable<CharacterSheet['sanctification']>;
export type ChampionDevotion='Lay on Hands'|'Touch of the Void'|'Shields of the Spirit';
type Deity={id:string;name:string;skills:readonly SkillKey[];sanctification:readonly Sanctification[];font:readonly ('heal'|'harm')[];weapons:readonly string[]};
/** Exact remastered Divine Mysteries deity roots: skill, font and sanctification.
 * Optional sanctification includes None; mandatory sanctification does not. */
export const CHAMPION_DEITIES:readonly Deity[]=[
 {"id":"deities:eErEiVmBqltYXFJ6","name":"Iomedae","skills":["intimidation"],"sanctification":["Holy"],"font":["heal"],"weapons":["longsword"]},
 {"id":"deities:d56paSkcwvll2OhR","name":"Abadar","skills":["society"],"sanctification":["None","Holy","Unholy"],"font":["harm","heal"],"weapons":["crossbow"]},
 {"id":"deities:QRkcFciCOmFoxF1B","name":"Asmodeus","skills":["deception"],"sanctification":["Unholy"],"font":["harm"],"weapons":["mace"]},
 {"id":"deities:AlL9GtlTldbqNoVm","name":"Calistria","skills":["deception"],"sanctification":["None","Holy","Unholy"],"font":["harm","heal"],"weapons":["whip"]},
 {"id":"deities:v67fHklTZ6LoU54q","name":"Cayden Cailean","skills":["athletics"],"sanctification":["None","Holy"],"font":["heal"],"weapons":["rapier"]},
 {"id":"deities:JgqH3BhuEuA4Zyqs","name":"Desna","skills":["acrobatics"],"sanctification":["None","Holy"],"font":["heal"],"weapons":["starknife"]},
 {"id":"deities:mm1j6UbHqFCI8fwB","name":"Erastil","skills":["survival"],"sanctification":["None","Holy"],"font":["heal"],"weapons":["longbow"]},
 {"id":"deities:swwwP7eVmlNuWTb7","name":"Gozreh","skills":["survival"],"sanctification":["None"],"font":["heal"],"weapons":["trident"]},
 {"id":"deities:qqqrbq4uCrelQvgH","name":"Irori","skills":["athletics"],"sanctification":["None","Holy","Unholy"],"font":["harm","heal"],"weapons":["fist"]},
 {"id":"deities:aipkJQxP4GBsTaGq","name":"Lamashtu","skills":["survival"],"sanctification":["None","Unholy"],"font":["harm","heal"],"weapons":["falchion"]},
 {"id":"deities:9EKyWmjLUu42evxC","name":"Nethys","skills":["arcana"],"sanctification":["None","Holy","Unholy"],"font":["harm","heal"],"weapons":["staff"]},
 {"id":"deities:GX6PF9ifR47Xyjg9","name":"Norgorber","skills":["stealth"],"sanctification":["None","Unholy"],"font":["harm"],"weapons":["shortsword"]},
 {"id":"deities:QZD0u1jxwz0kj8uI","name":"Pharasma","skills":["medicine"],"sanctification":["None"],"font":["heal"],"weapons":["dagger"]},
 {"id":"deities:Bhxji0kxIbMKqdkw","name":"Rovagug","skills":["athletics"],"sanctification":["Unholy"],"font":["harm"],"weapons":["greataxe"]},
 {"id":"deities:BNycwu3I21dTh4D9","name":"Sarenrae","skills":["medicine"],"sanctification":["None","Holy"],"font":["heal"],"weapons":["scimitar"]},
 {"id":"deities:gxwmzxUWBOhdgFSN","name":"Shelyn","skills":["crafting","performance"],"sanctification":["None","Holy"],"font":["heal"],"weapons":["glaive"]},
 {"id":"deities:sZrdzh0ANQnZGXJb","name":"Torag","skills":["crafting"],"sanctification":["None","Holy"],"font":["heal"],"weapons":["warhammer"]},
 {"id":"deities:22n3N47sqbqbDxbp","name":"Urgathoa","skills":["intimidation"],"sanctification":["Unholy"],"font":["harm"],"weapons":["scythe"]},
 {"id":"deities:ZfN7jkK6boU1FuiS","name":"Zon-Kuthon","skills":["intimidation"],"sanctification":["None","Unholy"],"font":["harm"],"weapons":["spiked-chain"]},
 {"id":"deities:HtRxo4J3elFteIqu","name":"Arazni","skills":["intimidation"],"sanctification":["None","Holy","Unholy"],"font":["harm","heal"],"weapons":["rapier"]},
 {"id":"deities:jL1qiVOZBKXETtVD","name":"Nocticula","skills":["society"],"sanctification":["None","Holy"],"font":["heal"],"weapons":["dagger"]},
 {"id":"deities:s9opv94lGDRKnw6W","name":"Shizuru","skills":["society"],"sanctification":["None","Holy"],"font":["heal"],"weapons":["katana"]},
 {"id":"deities:r5vooG7NfvA9prJK","name":"Kurgess","skills":["athletics"],"sanctification":["None","Holy"],"font":["heal"],"weapons":["javelin"]},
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
