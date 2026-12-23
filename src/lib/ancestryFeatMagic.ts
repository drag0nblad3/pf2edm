import type {SpellEntry,CharacterSheet,ImportedFeat,ProficiencyRank,SpellcasterProfile} from '../types/pf2e';
import {ancestryIdentity} from './ancestryFeatSlots';
import {heritageCantripOptions,resolveHeritageMagic,type HeritageMagicChoice} from './ancestryHeritageRules';
import {normalizeRulesName,lookupCompendiumSpell} from './pf2eRulesCompendium';
import {resolveSpellEntry} from './pf2eCompendium';
import {hasNativeAncestryFeat,ownedFixedAncestrySource} from './ancestryAcquisition';
import {isDniCompendiumSpell,isDniFeat} from './compendium/contentDni';

import {advanceVerifiedCasterRank} from './characterSheetPresentation';
import type {VersatileChoices} from './versatileHeritageChoices';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
type Tradition='arcane'|'divine'|'occult'|'primal';
// Published fixed-tradition, at-will cantrip acquisitions. Keep selection
// dependent grants out until the builder can record the required choices.
export const fixedAncestryCantrips=[
 {feat:'Icy Influence',sourceId:'feats:CNljtxbhWMEGrHVr',tradition:'primal',spell:'Frostbite'},
 {feat:"Storm's Lash",sourceId:'feats:bWyY9NtLU5wXr03y',tradition:'primal',spell:'Electric Arc'},
 {feat:'Primal Guidance',sourceId:'feats:d3RZo7V2lQNZ4bRv',tradition:'primal',spell:'Guidance'},
 {feat:'Appraiser’s Eye',sourceId:'feats:NgPNbMSlcuYOXZRW',tradition:'primal',spell:'Read Aura'},
 {"feat":"Mariner's Fire","sourceId":"feats:TmaxLWraJrvSQOkY","tradition":"primal","spell":"Ignition"},
 {"feat":"Undead Hunter","sourceId":"feats:gYfUa0h1Xp9r1GmT","tradition":"divine","spell":"Vitality Lash"},
 // Base Messenger grant; Automaton enhancement to multiple targets remains separate.
 {feat:'Messenger',sourceId:'feats:5eghBjOwHjELDEG3',tradition:'arcane',spell:'Message'},
 {feat:'Frightful Figment',sourceId:'feats:atuNGSfRofnqVZGy',tradition:'occult',spell:'Figment'},
 {feat:"Shoki's Argument",sourceId:'feats:B4e8V5nExlScjojY',tradition:'divine',spell:'Vitality Lash'},
 {feat:'Halo',sourceId:'feats:PGVXjbAi1Fa4uTmD',tradition:'divine',spell:'Light'},
 {feat:'Inherit the Dreaming Heirloom',sourceId:'feats:YFHZi0Yqv9IMBVfZ',tradition:'occult',spell:'Guidance'},
] as const;
export const chosenAncestryCantrips=[
 {feat:'Awakened Magic',sourceId:'feats:LaThPZtOGJ1VTNxl',tradition:'primal'},
 {feat:'Pantheon Magic',sourceId:'feats:O8FRS2PI66r73fBZ',tradition:'divine'},
 {feat:'Dramatic Magic',sourceId:'feats:PjC2GPVLbtwypo39',tradition:'occult'},
 {feat:'Shrouded Magic',sourceId:'feats:gsDDw5KAb7qlPkms',tradition:'occult'},
 {feat:'Studious Magic',sourceId:'feats:jNDjLsqpq13RqzD4',tradition:'arcane'},
 {feat:'Open Mind',sourceId:'feats:mAAlean6DuWd3wDT',tradition:'occult'},
 {feat:'Touch of the Sea',sourceId:'feats:va2ftf1UpJ01LXVD',tradition:'primal',options:['Gale Blast','Spout']},
 {feat:'Gremlin Cantrips',sourceId:'feats:tY9OothqtV3vMQUe',tradition:'primal',damageOnly:true},
 {feat:'Wildborn Magic',sourceId:'feats:af2fSePLvqMNNp0r',tradition:'primal'},
 {feat:'Awakened Jewel',sourceId:'feats:XVQ0grwx919KQ6ak',tradition:'occult'},
 {feat:'Dragon Spit',sourceId:'feats:UsJtnrqWOs7puRZa',tradition:'arcane',options:['Acid Splash','Electric Arc','Ignition','Ray of Frost']},
 {feat:'Arcane Tattoos',sourceId:'feats:Dq4JSejEdCzGNeTc',tradition:'arcane',options:['Shield','Tangle Vine','Daze','Electric Arc','Ghost Sound','Void Warp','Sigil']},
 {feat:'Kitsune Spell Familiarity',sourceId:'feats:Zz7isE8Td2xDWqR8',tradition:'divine',options:['Daze','Forbidding Ward','Ghost Sound']},
 {feat:'Nagaji Spell Familiarity',sourceId:'feats:mW9uhe3RorEJg6Mn',tradition:'occult',options:['Daze','Detect Magic','Telekinetic Hand']},
] as const;
// Persist a single explicit spell-and-tradition option in the existing choice
// field; no arbitrary default when a feat grants a choice of traditions.
export const multiTraditionAncestryCantrips=[
 {feat:'Inner Fire (Naari)',sourceId:'feats:N3xyK9keDm00oUY6',traditions:['primal','arcane'],spell:'Ignition'},
 {feat:'Springsoul',sourceId:'feats:eeXyNpzNvPcuOflc',traditions:['primal','arcane'],spell:'Tangle Vine'},
 {feat:'Bone Magic',sourceId:'feats:fLDhS0e6fBDjiCUA',traditions:['occult','primal']},
 {feat:'No Hands, No Problem',sourceId:'feats:xunnqCkAszIlanLF',traditions:['arcane','occult'],spell:'Telekinetic Hand'},
 {feat:'Sequestered Spell',sourceId:'feats:2hwI3i6YKWUPZrDu',traditions:['arcane','divine','occult','primal']},
] as const;
export const ancestryMagicFeats=['Otherworldly Magic','First World Magic',...chosenAncestryCantrips.map(r=>r.feat),...multiTraditionAncestryCantrips.map(r=>r.feat)] as const;
export type AncestryMagicFeat=typeof ancestryMagicFeats[number];
export type AncestryMagicChoices=Partial<Record<AncestryMagicFeat,string>>;
export function ancestryFeatMagicTradition(feat:AncestryMagicFeat,ancestry:string,heritage:string,heritageChoice?:HeritageMagicChoice):Tradition{
 const row=chosenAncestryCantrips.find(r=>r.feat===feat);
 if(row)return row.tradition;
 if(feat==='Otherworldly Magic')return 'arcane';
 const wellspring=heritage==='Wellspring Gnome'?resolveHeritageMagic(ancestry,heritage,heritageChoice):undefined;
 return wellspring?.required&&wellspring.complete?wellspring.tradition:'primal';
}
export function ancestryFeatCantripOptions(feat:AncestryMagicFeat,ancestry:string,heritage:string,heritageChoice?:HeritageMagicChoice){
 const multi=multiTraditionAncestryCantrips.find(r=>r.feat===feat);
 if(multi)return multi.traditions.flatMap(tradition=>{
   // Fixed named grants are explicitly legal in the published traditions,
   // even if the ordinary spell list omits the spell.
   const fixed='spell' in multi?lookupCompendiumSpell(multi.spell):undefined;
   const options='spell' in multi?(fixed&&!isDniCompendiumSpell(fixed)&&!fixed.fo&&(fixed.r===0||fixed.t.includes('cantrip'))?[fixed]:[]):heritageCantripOptions(tradition);
   return options.map(s=>({...s,n:s.n+' ('+tradition+')',spellName:s.n,tradition}));
 });
 const row=chosenAncestryCantrips.find(r=>r.feat===feat);
 const tradition=ancestryFeatMagicTradition(feat,ancestry,heritage,heritageChoice);
 const options=heritageCantripOptions(tradition);
 return options.filter(s=>(!row||!('options' in row)||row.options.some(n=>normalizeRulesName(n)===normalizeRulesName(s.n)))&&
   (!row||!('damageOnly' in row)||!!s.dm?.some(d=>d.t!=='healing'))).map(s=>({...s,spellName:s.n,tradition}));
}
export function ancestryFeatInnateCasters(feats:readonly ImportedFeat[],ancestry:string,heritage:string,choices:AncestryMagicChoices|undefined,heritageChoice:HeritageMagicChoice|undefined,level:number,cha:number,rank:ProficiencyRank,versatileChoices?:VersatileChoices):SpellcasterProfile[]{
 const profile=(feat:string,spell:string|string[],tradition:Tradition):SpellcasterProfile=>{
   const attackBonus=level+Math.max(2,rank)+cha;
   return {name:feat+' (Innate)',tradition,castingType:'innate',ability:'cha',attackBonus,spellDC:10+attackBonus,slotsMax:{},slotsUsed:{},spells:(typeof spell==='string'?[spell]:spell).map(name=>resolveSpellEntry(name,0,tradition,level,false,true))};
 };
 const fixed=[{feat:'Moon May',spell:'Guidance'},{feat:'Virga May',spell:'Electric Arc'}]
   .filter(r=>ancestryIdentity(heritage)==='changeling'&&hasNativeAncestryFeat(feats,r.feat))
   .map(r=>profile(r.feat,r.spell,'occult'));
 for(const row of fixedAncestryCantrips){
   const root=ownedFixedAncestrySource(feats,level,row,revision);
   if(!root||(row.feat==="Shoki's Argument"&&root.level<5))continue;
   const hit=lookupCompendiumSpell(row.spell);
   if(!hit||isDniCompendiumSpell(hit)||hit.fo||!(hit.r===0||hit.t.includes('cantrip')))continue;
   // A published fixed grant can be outside the normal tradition list.
   fixed.push(profile(row.feat,hit.n,row.tradition));
 }
 // Dokkaebi Fire (feats:gRa4bvQn7rI1LoRl): occult innate Ignition dealing mental
 // damage with illusion and mental traits instead of fire.
 const dokkaebi={feat:'Dokkaebi Fire',sourceId:'feats:gRa4bvQn7rI1LoRl'};
 if(ancestryIdentity(heritage)==='dokkaebi goblin'&&ownedFixedAncestrySource(feats,level,dokkaebi,revision)){
   const hit=lookupCompendiumSpell('Ignition');
   if(hit&&!isDniCompendiumSpell(hit)&&!hit.fo&&(hit.r===0||hit.t.includes('cantrip'))){
     const base=profile(dokkaebi.feat,hit.n,'occult');
     fixed.push({...base,spells:base.spells.map(sp=>({...sp,
       damageType:'mental',
       damageComponents:sp.damageComponents?.map(c=>({...c,type:'mental'})),
       traits:[...new Set([...(sp.traits??[]).filter(t=>t.toLowerCase()!=='fire'),'illusion','mental'])],
     }))});
   }
 }
 // Elemental Wrath (feats:yMfZulJcoSomQ6dO): innate primal Acid Splash dealing
 // the chosen energy type (acid, cold, electricity, or fire) instead of acid.
 const elementalWrath={feat:'Elemental Wrath',sourceId:'feats:yMfZulJcoSomQ6dO'};
 const wrathEnergy=versatileChoices?.elementalWrathDamage;
 if((ancestryIdentity(ancestry)==='elf'||ancestryIdentity(heritage)==='aiuvarin')&&wrathEnergy&&(['acid','cold','electricity','fire'] as const).includes(wrathEnergy)&&ownedFixedAncestrySource(feats,level,elementalWrath,revision)){
   const hit=lookupCompendiumSpell('Acid Splash');
   if(hit&&!isDniCompendiumSpell(hit)&&!hit.fo&&(hit.r===0||hit.t.includes('cantrip'))){
     const base=profile(elementalWrath.feat,hit.n,'primal');
     fixed.push({...base,spells:base.spells.map(sp=>({...sp,
       damageType:wrathEnergy,
       damageComponents:sp.damageComponents?.map(c=>({...c,type:wrathEnergy})),
       traits:[...new Set([...(sp.traits??[]).filter(t=>t.toLowerCase()!=='acid'),wrathEnergy])],
     }))});
   }
 }
 // Fey Cantrips is a simultaneous grant, not a choice between spells.
 const fey={feat:'Fey Cantrips',sourceId:'feats:gozOYxLVx7PQvOSj'};
 if(ownedFixedAncestrySource(feats,level,fey,revision)){
   const heritageKey=ancestryIdentity(heritage);
   const names=['Figment','Light',...(heritageKey==='kirakor sprite'?['Detect Magic']:heritageKey==='draxie sprite'?['Prestidigitation']:[])];
   const spells=names.map(name=>lookupCompendiumSpell(name));
   if(spells.every(s=>s&&!s.fo&&(s.r===0||s.t.includes('cantrip')))){
     const eligible=spells.flatMap(s=>s&&!isDniCompendiumSpell(s)?[s.n]:[]);
     if(eligible.length)fixed.push(profile(fey.feat,eligible,heritageKey==='gandharva'?'divine':'primal'));
   }
 }
 return [...fixed,...rankedAncestryInnateCasters(feats,level,cha,rank),...ancestryMagicFeats.flatMap(feat=>{
   const row=chosenAncestryCantrips.find(r=>r.feat===feat)??multiTraditionAncestryCantrips.find(r=>r.feat===feat);
   if(row?!ownedFixedAncestrySource(feats,level,row,revision):!hasNativeAncestryFeat(feats,feat))return [];
   if(feat==='No Hands, No Problem'&&(ownedFixedAncestrySource(feats,level,{feat,sourceId:'feats:xunnqCkAszIlanLF'},revision)?.level??0)<5)return [];
   const choice=ancestryFeatCantripOptions(feat,ancestry,heritage,heritageChoice).find(s=>normalizeRulesName(s.n)===normalizeRulesName(choices?.[feat]??''));
   // Makari changes the tradition of lizardfolk ancestry magic, not the
   // spell list from which Bone Magic's original selection was made.
   const tradition=feat==='Bone Magic'&&ancestryIdentity(ancestry)==='lizardfolk'&&ancestryIdentity(heritage)==='makari lizardfolk'?'divine':choice?.tradition;
   return choice&&tradition?[profile(feat,choice.spellName,tradition)]:[];
 })];
}

/** Exact published fixed daily spell grants; the normal innate cast resource
 * ledger owns spending and rest recovery. A named grant may cross traditions. */
type RankedGrant={feat:string;sourceId:string;spell:string;spellId:string;tradition:Tradition;heightenEvery?:number;heightenStart?:number;maxRank?:number};
export const rankedAncestryGrants:readonly RankedGrant[]=[
 {feat:"Water Conjuration",sourceId:'feats:ab7xlmUzPUOFnAl2',spell:'Create Water',spellId:'spells:WzLKjSw6hsBhuklC',tradition:'primal'},
 {feat:"Shadowy Disguise",sourceId:'feats:oSA1Ii6gTRGobeSO',spell:'Illusory Disguise',spellId:'spells:i35dpZFI7jZcRoBo',tradition:'occult'},
 {feat:"Oni's Mask",sourceId:'feats:YrawssRNHsyqYuHi',spell:'Illusory Disguise',spellId:'spells:i35dpZFI7jZcRoBo',tradition:'primal'},
 {feat:"Thrown Voice",sourceId:'feats:oEvcWFvBnsZ03OGW',spell:'Ventriloquism',spellId:'spells:yV7Ouzaoe7DHLESI',tradition:'primal'},
 {feat:"Cunning Tinker",sourceId:'feats:m64PtRsaiOkylVVk',spell:'Mending',spellId:'spells:dINQzhqGmIsqGMUY',tradition:'arcane',heightenEvery:3,heightenStart:7},
 {feat:'Advanced Targeting System',sourceId:'feats:ThqMksZRxNB18ivs',spell:'Sure Strike',spellId:'spells:Gb7SeieEvd0pL2Eh',tradition:'arcane'},
 {feat:'Offensive Analysis',sourceId:'feats:HCxmS8QGHL5O7LUf',spell:'Sure Strike',spellId:'spells:Gb7SeieEvd0pL2Eh',tradition:'divine'},
 {feat:"Tree's Ward",sourceId:'feats:KeE8Ky38dCX8XaTg',spell:'Protector Tree',spellId:'spells:K9gI08enGtmih5X1',tradition:'primal'},
 {feat:'Tranquil Sanctuary',sourceId:'feats:GGlpvu7i24ZXXkmX',spell:'Sanctuary',spellId:'spells:8xRzLhwGL7Dgy3EZ',tradition:'divine'},
 {feat:'Stem the Tide',sourceId:'feats:aW6Fg2Nowl4oB3qP',spell:'Protector Tree',spellId:'spells:K9gI08enGtmih5X1',tradition:'primal',heightenEvery:2},
 {feat:'Leave no Trace',sourceId:'feats:gEDi6gYNIozldcUe',spell:'Vanishing Tracks',spellId:'spells:zlnXpME1T2uvn8Lr',tradition:'primal'},
 {feat:'Distant Cackle',sourceId:'feats:P19AnciwNcSqxU7z',spell:'Ventriloquism',spellId:'spells:yV7Ouzaoe7DHLESI',tradition:'occult'},
 {feat:'Labyrinthine Echoes',sourceId:'feats:1rPcBoqCsmgFjily',spell:'Ventriloquism',spellId:'spells:yV7Ouzaoe7DHLESI',tradition:'occult',heightenEvery:2,maxRank:2},
 {feat:'Fey Disguise',sourceId:'feats:GTA6QM7cH40L8H5Q',spell:'Illusory Disguise',spellId:'spells:i35dpZFI7jZcRoBo',tradition:'primal',heightenEvery:2},
 {feat:'Supernatural Charm',sourceId:'feats:Rr7GdUjXhGhV04Pe',spell:'Charm',spellId:'spells:vLA0q0WOK2YPuJs6',tradition:'arcane'},
 {feat:'Devilish Wiles',sourceId:'feats:z0v9ENqGAwVodXpu',spell:'Charm',spellId:'spells:vLA0q0WOK2YPuJs6',tradition:'divine'},
];
export function rankedAncestryInnateCasters(feats:readonly ImportedFeat[],level:number,cha:number,sharedRank:ProficiencyRank,newRootId?:string):SpellcasterProfile[]{
 const rank=Math.max(sharedRank,level>=12?4:2) as ProficiencyRank;
 return rankedAncestryGrants.flatMap(row=>{
  const root=ownedFixedAncestrySource(feats,level,row,revision);
  if(!root||root.level<5||(newRootId!==undefined&&root.id!==newRootId)||isDniFeat(row.feat,row.sourceId))return [];
  const source=lookupCompendiumSpell(row.spell);
  if(!source||source.sourceId!==row.spellId||source.r!==1||source.fo||isDniCompendiumSpell(source))return [];
  const heightenStart=row.heightenStart??7;
  const spellRank=row.heightenEvery&&level>=heightenStart?Math.min(row.maxRank??10,2+Math.floor((level-heightenStart)/row.heightenEvery)):1;
  const spell=resolveSpellEntry(row.spell,spellRank,row.tradition,level,false,true);
  if(spell.publishedSpellSourceId!==row.spellId||!spell.isInnate||spell.isCantrip)return [];
  return [{name:row.feat+' (Innate)',tradition:row.tradition,castingSource:'innate',castingType:'innate',ability:'cha',proficiencyRank:rank,
    attackBonus:cha+level+rank,spellDC:10+cha+level+rank,slotsMax:{},slotsUsed:{},spells:[{...spell,innateUsesPerDay:1}]}];
 });
}
/** Append a new owned pool without renumbering existing daily resource keys. */
export function applyRankedAncestryInnateAcquisition(pc:CharacterSheet,record:ImportedFeat):CharacterSheet|undefined{
 const row=rankedAncestryGrants.find(r=>r.sourceId===record.publishedFeatSourceId&&r.feat===record.name);
 if(!row||record.category!=='Ancestry')return pc;
 if(pc.spellcasters.some(sc=>sc.name===row.feat+' (Innate)'))return;
 const ranks=pc.spellcasters.map(sc=>advanceVerifiedCasterRank(sc,pc.level,pc.level,pc.attributes[sc.ability],pc.attributes[sc.ability],0));
 if(ranks.some(rank=>rank===undefined))return;
 const rank=Math.max(2,...ranks.map(r=>r??0)) as ProficiencyRank;
 const [caster]=rankedAncestryInnateCasters(pc.feats,pc.level,pc.attributes.cha,rank,record.id);
 if(!caster)return;
 const shared=caster.proficiencyRank!;
 return {...pc,spellcasters:[...pc.spellcasters.map(sc=>({...sc,proficiencyRank:shared,attackBonus:pc.attributes[sc.ability]+pc.level+shared,spellDC:10+pc.attributes[sc.ability]+pc.level+shared})),caster]};
}
/** Adapted Cantrip (feats:X9tKWtQrAcmn26Nv): add one cantrip from another
 * magical tradition, cast as a spell of the character's class tradition. */
export function adaptedCantripSpell(
  feats:readonly ImportedFeat[],
  level:number,
  classTradition:Tradition|undefined,
  choice:{tradition:Tradition;spell:string}|undefined,
){
  if(!classTradition||!choice||choice.tradition===classTradition)return undefined;
  if(!ownedFixedAncestrySource(feats,level,{feat:'Adapted Cantrip',sourceId:'feats:X9tKWtQrAcmn26Nv'},revision))return undefined;
  const hit=lookupCompendiumSpell(choice.spell);
  if(!hit||isDniCompendiumSpell(hit)||hit.fo||!(hit.r===0||hit.t.includes('cantrip'))||!hit.tr.includes(choice.tradition))return undefined;
  return resolveSpellEntry(hit.n,0,classTradition,level,false,false);
}
/** A prepared caster may also prepare the adapted cantrip. A repertoire gives
 * up the known cantrip the player named for it. */
export function withAdaptedCantrip(spells:readonly SpellEntry[],castingType:string,adapted:SpellEntry|undefined,replaces?:string):SpellEntry[]{
 const same=(s:SpellEntry,name:string|undefined)=>s.name.toLowerCase()===name?.toLowerCase();
 if(!adapted||spells.some(s=>same(s,adapted.name)))return [...spells];
 if(castingType!=='spontaneous')return [...spells,adapted];
 return spells.some(s=>s.isCantrip&&same(s,replaces))?[...spells.filter(s=>!(s.isCantrip&&same(s,replaces))),adapted]:[...spells];
}
/** Tupilaq Carver (feats:m9tKNsZQQjHdsmEN): add Summon Construct to a divine
 * or primal spellcaster's spell list (summoned constructs also gain +4 status
 * bonus to Perception checks to sense/locate the target creature). */
export function tupilaqCarverSpellGrant(
  feats:readonly ImportedFeat[],
  level:number,
  classTradition:Tradition|undefined,
){
  if(classTradition!=='divine'&&classTradition!=='primal')return undefined;
  if(!ownedFixedAncestrySource(feats,level,{feat:'Tupilaq Carver',sourceId:'feats:m9tKNsZQQjHdsmEN'},revision))return undefined;
  const hit=lookupCompendiumSpell('Summon Construct');
  if(!hit||isDniCompendiumSpell(hit))return undefined;
  return resolveSpellEntry(hit.n,1,classTradition,level,false,false);
}
