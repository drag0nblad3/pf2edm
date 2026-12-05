import type { ProficiencyRank, SkillKey } from '../types/pf2e';
import type { WeaponCatalogItem, ArmorCatalogItem } from '../data/characterBuilder/types';
import type { ArchetypePick } from './archetypeFeatSlots';
import { lookupCompendiumFeat } from './pf2eRulesCompendium';
import { canonicalFeatName } from './rulesFilter';
import { ALL_SKILLS } from './pf2eRules';
import { dedicationCantripProfile, sorcererArchetypeBloodline, type DedicationTraditionChoices } from './dedicationSpellcasting';

type SkillRanks = Partial<Record<SkillKey, ProficiencyRank>>;
type ArmorCategory = ArmorCatalogItem['category'];
type ArmorRanks = Record<ArmorCategory, ProficiencyRank>;
type SkillGrant = { kind:'expert'|'trainOrExpert'|'train'|'trainFixed'|'chooseTrain'|'chooseImprove'|'chooseTrainOrExpert'; skills:SkillKey[] };
type DedicationProfile = {book:1|2|string; edition?:0|1; skills?:SkillGrant[]; feats?:string[]; actions?:readonly ('Hunt Prey'|'Rage')[]; armor?:'light'|'lightMedium'; weapon?:'martial'|'unarmed'|'archer'|'mauler'; notes?:string};
const expert=(...skills:SkillKey[]):SkillGrant=>({kind:'expert',skills});
const train=(...skills:SkillKey[]):SkillGrant=>({kind:'train',skills});
const improve=(...skills:SkillKey[]):SkillGrant=>({kind:'trainOrExpert',skills});
const choose=(...skills:SkillKey[]):SkillGrant=>({kind:'chooseTrain',skills});
const chooseImprove=(...skills:SkillKey[]):SkillGrant=>({kind:'chooseImprove',skills});

/** Reviewed native projections from the bundled remastered source entries.
 * A profile deliberately covers only the listed grant, not the whole feat. */
export const DEDICATION_GRANTS: Readonly<Record<string,DedicationProfile>> = {
  'Acrobat Dedication':{book:2,skills:[expert('acrobatics')],notes:'Critical Tumble Through terrain exception not automated.'},
  'Alchemist Dedication':{book:2,skills:[train('crafting')],notes:'Bomb proficiency, class DC, versatile vials and formulas pending.'},
  'Archaeologist Dedication':{book:2,skills:[expert('society','thievery')],notes:'Ancient-history Recall Knowledge bonus pending.'},
  'Archer Dedication':{book:2,weapon:'archer',notes:'Critical specialization pending.'},
  'Barbarian Dedication':{book:2,skills:[train('athletics')],actions:['Rage'],notes:'Basic Rage and its AC penalty modeled; instinct identity, anathema and class DC pending.'},
  'Bounty Hunter Dedication':{book:2,actions:['Hunt Prey'],notes:'Encounter Hunt Prey action available. Expanded quarry designation, Gather Information bonus and exploration tracking pending.'},
  'Bard Dedication':{book:1,skills:[train('occultism','performance')],notes:'Muse selection pending; cantrip pool modeled separately.'},
  'Bastion Dedication':{book:2,feats:['Reactive Shield'],notes:'Granted feat is classified independently; reaction execution not certified here.'},
  'Champion Dedication':{book:2,skills:[train('religion')],armor:'lightMedium',notes:'Deity skill, cause, aura, sanctification and class DC pending.'},
  'Cleric Dedication':{book:1,skills:[train('religion')],notes:'Deity skill and sanctification pending; cantrip pool modeled separately.'},
  'Dandy Dedication':{book:2,skills:[improve('deception','society')],notes:'Influence Rumor pending.'},
  'Druid Dedication':{book:1,skills:[train('nature')],notes:'Order skill and Wildsong pending; cantrip pool modeled separately.'},
  'Dual-Weapon Warrior Dedication':{book:2,feats:['Double Slice']},
  'Duelist Dedication':{book:2,feats:['Quick Draw'],notes:'Granted feat is classified independently; action execution not certified here.'},
  'Familiar Master Dedication':{book:2,notes:'Normal familiar acquisition or Enhanced Familiar grant modeled; familiar ability selection remains manual.'},
  'Magus Dedication':{book:'Pathfinder Secrets of Magic',edition:0,skills:[train('arcana')],notes:'Legacy printed dedication; cantrip pool modeled separately.'},
  'Fighter Dedication':{book:1,skills:[choose('acrobatics','athletics')],weapon:'martial',notes:'Separate fighter class DC pending.'},
  'Herbalist Dedication':{book:2,skills:[expert('nature')],notes:'Advanced alchemy and Nature crafting substitution pending.'},
  'Investigator Dedication':{book:2,skills:[train('society'),choose()],notes:'On the Case and class DC pending.'},
  'Linguist Dedication':{book:2,skills:[improve('society')],notes:'Language prerequisite and two Multilingual grants require language choice support.'},
  'Marshal Dedication':{book:2,skills:[chooseImprove('diplomacy','intimidation')],notes:'Fear-save aura pending.'},
  'Mauler Dedication':{book:2,weapon:'mauler',notes:'Critical specialization pending.'},
  'Medic Dedication':{book:2,skills:[expert('medicine')],notes:'Healing bonuses and daily immunity exception modeled; master hourly recharge pending.'},
  'Monk Dedication':{book:2,skills:[choose('acrobatics','athletics')],weapon:'unarmed',notes:'Powerful Fist and separate class DC pending.'},
  'Oracle Dedication':{book:2,skills:[train('religion')],notes:'Mystery skill and curse pending; cantrip pool modeled separately.'},
  'Ranger Dedication':{book:1,skills:[train('survival')],actions:['Hunt Prey'],notes:'Encounter Hunt Prey action available without Hunter’s Edge. Exploration tracking and separate class DC pending.'},
  'Rogue Dedication':{book:1,skills:[choose('stealth','thievery'),choose()],armor:'light',notes:'Skill feat choice, Surprise Attack and class DC pending.'},
  'Scroll Trickster Dedication':{book:2,feats:['Trick Magic Item'],notes:'Scroll-specific check modifiers pending.'},
  'Sentinel Dedication':{book:2,armor:'lightMedium',notes:'Armor proficiency progression beyond level 3 not certified.'},
  'Sorcerer Dedication':{book:2,notes:'Player Core 2 bloodline skill choices and cantrip access modeled; no full-class blood magic granted.'},
  'Witch Dedication':{book:1,notes:'Tradition skill and basic familiar modeled; familiar abilities and named patron choice pending.'},
  'Wizard Dedication':{book:1,skills:[train('arcana')],notes:'School choice pending; spellbook cantrip pool modeled separately.'},
  'Wrestler Dedication':{book:2,skills:[expert('athletics')],feats:['Titan Wrestler'],notes:'Nonlethal exception and Fortitude DC bonus pending.'},
  'Captivator Dedication':{book:'Pathfinder Impossible Magic',skills:[chooseImprove('deception','diplomacy')],notes:'Innate occult cantrip pool modeled separately.'},
  'Guardian Dedication':{book:'Pathfinder Battlecry!',skills:[train('athletics')],armor:'lightMedium',notes:'Separate class DC and higher-level armor progression pending.'},
  'Guerrilla Dedication':{book:'Pathfinder Battlecry!',skills:[{kind:'chooseTrainOrExpert',skills:['deception','thievery']}],notes:'Favored location and automatic Sneak pending.'},
  'Hedge Mage Dedication':{book:'Pathfinder Impossible Magic',skills:[chooseImprove('arcana','nature','occultism','religion')],notes:'Keepsake and spellcasting benefits pending.'},
  'Kineticist Dedication':{book:'Pathfinder Rage of Elements',skills:[train('nature')],notes:'Impulse statistics, aura and Elemental Blast pending.'},
  'Marine Marauder Dedication':{book:'Pathfinder Lost Omens High Seas',feats:['Underwater Marauder'],notes:'Swim degree upgrade and net rules pending.'},
  'Necromancer Dedication':{book:'Pathfinder Impossible Magic',skills:[train('occultism')],notes:'Thralls and class-specific actions pending; dirge cantrips modeled separately.'},
  'Psychic Dedication':{book:'Pathfinder Dark Archive (Remastered)',skills:[train('occultism')],notes:'Conscious mind, psi cantrip, amp and focus resources pending.'},
  'Runesmith Dedication':{book:'Pathfinder Impossible Magic',skills:[{kind:'trainFixed',skills:['crafting']}],notes:'Class DC, rune repertoire and etching pending.'},
  'Thaumaturge Dedication':{book:'Pathfinder Dark Archive (Remastered)',skills:[choose('arcana','nature','occultism','religion')],notes:'Class DC, implement, esoterica and Glimpse Vulnerability pending.'},
  'Wandering Chef Dedication':{book:'Pathfinder Lost Omens Tian Xia Character Guide',skills:[train('crafting')],notes:'Alchemical foods, vials and Subsist substitution pending.'},
};
export function dedicationProfile(name:string):DedicationProfile|undefined {
  const hit=lookupCompendiumFeat(name), profile=hit&&DEDICATION_GRANTS[hit.n];
  if(!hit||!profile||hit.n!==name||hit.l!==2||hit.rm!==(profile.edition??1)||hit.ra||
    hit.src!==(profile.book===1?'Pathfinder Player Core':profile.book===2?'Pathfinder Player Core 2':profile.book)||!hit.t.includes('archetype'))return;
  return profile;
}

const allSkillKeys=ALL_SKILLS.map(s=>s.key);
export interface DedicationSkillChoice { id:string; name:string; options:SkillKey[]; selected?:SkillKey; label:string }
export type DedicationSkillChoices = Record<string,SkillKey>;
export interface DedicationProjection {
  skills:SkillRanks; choices:DedicationSkillChoice[];
  feats:{name:string;dedication:string;level:number}[];
  actions:{name:'Hunt Prey'|'Rage';dedication:string;level:number}[];
  profiles:{name:string;profile:DedicationProfile}[];
}
export function projectDedicationGrants(picks:readonly ArchetypePick[], base:SkillRanks, level:number, selections:DedicationSkillChoices={},traditions:DedicationTraditionChoices={}):DedicationProjection {
  const skills={...base}, choices:DedicationSkillChoice[]=[], feats:DedicationProjection['feats']=[], profiles:DedicationProjection['profiles']=[],actions:DedicationProjection['actions']=[];
  const set=(sk:SkillKey,rank:ProficiencyRank)=>{skills[sk]=Math.max(skills[sk]??0,rank) as ProficiencyRank;};
  for(const pick of picks) {
    if(!pick.verified||pick.level>level)continue;
    const name=lookupCompendiumFeat(pick.name)?.n??'', profile=dedicationProfile(name);
    if(!profile)continue;
    profiles.push({name,profile});
    const tradition=name==='Witch Dedication'?dedicationCantripProfile(name,traditions[canonicalFeatName(name)])?.tradition:undefined;
    const traditionSkill:Record<'arcane'|'divine'|'occult'|'primal',SkillKey>={arcane:'arcana',divine:'religion',occult:'occultism',primal:'nature'};
    const bloodline=name==='Sorcerer Dedication'?sorcererArchetypeBloodline(traditions[canonicalFeatName(name)]):undefined;
    const skillGrants=tradition?[...(profile.skills??[]),train(traditionSkill[tradition])]:bloodline?[...(profile.skills??[]),train(...bloodline.skills)]:profile.skills??[];
    const chooseSkill=(id:string,options:SkillKey[],label:string,rank:(sk:SkillKey)=>ProficiencyRank)=>{
      const chosen=selections[id];
      const selected=options.includes(chosen)?chosen:undefined;
      choices.push({id,name,options,selected,label});
      if(selected)set(selected,rank(selected));
    };
    // Reserve every mandatory fixed skill before offering replacement choices.
    // Otherwise a replacement could consume a later fixed grant and move the choice.
    const reserved=new Set(skillGrants.filter(g=>['train','trainFixed','expert','trainOrExpert'].includes(g.kind)).flatMap(g=>g.skills));
    const available=()=>allSkillKeys.filter(sk=>!skills[sk]&&!reserved.has(sk));
    for(const [i,grant] of skillGrants.entries()){
      const id=canonicalFeatName(name)+':'+i;
      if(grant.kind==='expert'||grant.kind==='trainOrExpert'||grant.kind==='train'||grant.kind==='trainFixed'){
        for(const sk of grant.skills){
          if(grant.kind==='expert')set(sk,name==='Acrobat Dedication'?(level>=15?8:level>=7?6:4):4);
          else if(grant.kind==='trainOrExpert')set(sk,(skills[sk]??0)>=2?4:2);
          else if(grant.kind==='trainFixed'||!skills[sk])set(sk,2);
          else chooseSkill(id+':'+sk,available(),'Replacement for '+sk,()=>2);
        }
      }else if(grant.kind==='chooseTrain'){
        const preferred=grant.skills.filter(sk=>!skills[sk]);
        chooseSkill(id,preferred.length?preferred:available(),'Choose a trained skill',()=>2);
      }else if(grant.kind==='chooseTrainOrExpert'){
        const untrained=grant.skills.filter(sk=>!skills[sk]);
        chooseSkill(id,untrained.length?untrained:grant.skills,'Choose a skill to train or improve',()=>untrained.length?2:4);
      }else{
        chooseSkill(id,grant.skills,'Choose a skill to train or improve',sk=>(skills[sk]??0)>=2?4:2);
      }
    }
    for(const feat of profile.feats??[])if(lookupCompendiumFeat(feat))feats.push({name:feat,dedication:name,level:pick.level});
    for(const action of profile.actions??[])actions.push({name:action,dedication:name,level:pick.level});
  }
  return {skills,choices,feats,profiles,actions};
}

/** Native low-level armor baseline: the old builder used one armor rank for all categories.
 * Unknown classes are deliberately left on the old route. */
export function earlyArmorRanks(className:string,subclassName:string):ArmorRanks|undefined {
  const name=className.toLowerCase();
  const heavy=['fighter','champion'];
  const medium=['ranger','barbarian','druid','magus','thaumaturge'];
  const light=['rogue','bard','swashbuckler','investigator','kineticist'];
  const none=['wizard','sorcerer','summoner','witch','monk'];
  if(name==='cleric')return {unarmored:2,light:subclassName==='Warpriest'?2:0,medium:subclassName==='Warpriest'?2:0,heavy:0};
  if(![...heavy,...medium,...light,...none].includes(name))return;
  return {unarmored:name==='monk'?4:2,light:heavy.includes(name)||medium.includes(name)||light.includes(name)?2:0,
    medium:heavy.includes(name)||medium.includes(name)?2:0,heavy:heavy.includes(name)?2:0};
}
export function dedicationArmorRanks(base:ArmorRanks,projection:DedicationProjection):ArmorRanks{
  const ranks={...base};
  for(const {profile} of projection.profiles){
    if(profile.armor==='light')ranks.light=Math.max(ranks.light,2) as ProficiencyRank;
    if(profile.armor==='lightMedium'){
      if(ranks.light>=2&&ranks.medium>=2)ranks.heavy=Math.max(ranks.heavy,2) as ProficiencyRank;
      ranks.light=Math.max(ranks.light,2) as ProficiencyRank;
      ranks.medium=Math.max(ranks.medium,2) as ProficiencyRank;
    }
  }
  return ranks;
}

export function dedicationWeaponRank(item:WeaponCatalogItem,base:ProficiencyRank,rankFor:(category:WeaponCatalogItem['category'])=>ProficiencyRank,projection:DedicationProjection):ProficiencyRank{
  let rank=base;
  const raise=(next:ProficiencyRank)=>{rank=Math.max(rank,next) as ProficiencyRank;};
  for(const {profile} of projection.profiles){
    if(profile.weapon==='martial'&&item.category==='martial'||profile.weapon==='unarmed'&&item.category==='unarmed')raise(2);
  }
  // Familiarity changes category, not a stacking numeric bonus. It can use a
  // martial training grant already acquired from another dedication.
  const familiar=projection.profiles.some(({profile})=>
    profile.weapon==='archer'&&['bow','crossbow'].includes(item.group)||
    profile.weapon==='mauler'&&!item.isRanged&&item.category!=='unarmed'&&(item.hands===2||item.traits.some(t=>/^two-hand/i.test(t))));
  if(familiar&&item.category==='martial')raise(rankFor('simple'));
  if(familiar&&item.category==='advanced'){
    raise(rankFor('martial'));
    if(projection.profiles.some(({profile})=>profile.weapon==='martial'))raise(2);
  }
  return rank;
}
