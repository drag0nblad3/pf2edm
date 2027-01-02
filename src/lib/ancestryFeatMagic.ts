import type {SpellEntry,CharacterSheet,ImportedFeat,ProficiencyRank,SpellcasterProfile} from '../types/pf2e';
import {ancestryIdentity} from './ancestryFeatSlots';
import {heritageCantripOptions,resolveHeritageMagic,type HeritageMagicChoice} from './ancestryHeritageRules';
import {type CompendiumSpell,normalizeRulesName,lookupCompendiumFeat,lookupCompendiumSpell,listCompendiumSpells} from './pf2eRulesCompendium';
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
 // Three cantrips at once, each its own row of one pool.
 {feat:'Wildborn Adept',sourceId:'feats:3NZSRyoulnzsi3sn',tradition:'primal',spell:'Light',also:['Vitality Lash','Tangle Vine']},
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
interface ChosenSpellGrant{feat:string;sourceId:string;tradition:Tradition;
 /** A printed list. Without one, any common spell of the tradition. */
 options?:readonly {spell:string;tradition:Tradition}[];
 /** Two of these, each once a day; or both, when there are only two. */
 pairs?:readonly string[];
 /** The rank it is cast at; 1st when absent. */
 rank?:number;
 /** Spells of lower ranks count too, heightened to that rank. */
 lower?:true;
 /** The tradition is one an earlier innate spell from this ancestry has. */
 follows?:string;among?:readonly Tradition[];
 /** Whom it can target. */
 only?:'self'}
/** Spells picked with the feat, each cast once a day. */
export const chosenAncestrySpells=[
 {feat:'Extraplanar Supplication',sourceId:'feats:n3CbbtK4fgBznIMf',tradition:'divine',options:[{spell:'Bane',tradition:'divine'},{spell:'Bless',tradition:'divine'}]},
 // Remastered spells have no school, so any common 1st-rank arcane spell can match the tattoo.
 {feat:'Ornate Tattoo',sourceId:'feats:8RZ4VKXJgtl1aN27',tradition:'arcane'},
 {feat:'Speaker in Training',sourceId:'feats:gVCP5lZEWviHMGdV',tradition:'divine',options:[{spell:'Bless',tradition:'divine'},{spell:'Fleet Step',tradition:'primal'}]},
 {feat:'Unlock Secret',sourceId:'feats:ko399VJY2VsKE7iM',tradition:'occult'},
 {feat:'Nymph Magic',sourceId:'feats:n1mkGakx8syc81kq',tradition:'primal'},
 // A lower-rank spell can be picked too, and is heightened.
 {feat:'Transcendent Realization',sourceId:'feats:kIIcgcc5SWFkyiBj',tradition:'occult',rank:3,lower:true},
 {feat:'Virtue-Forged Tattoos',sourceId:'feats:Ezk3OgfPaRlEEyAD',tradition:'arcane',rank:3,lower:true},
 // Its tradition is that of an innate spell from an earlier elf feat.
 {feat:'Otherworldly Acumen',sourceId:'feats:KgiYiDz1lWoBMRlF',tradition:'arcane',rank:2,follows:'elf'},
 // Two spells of a printed list, each once a day; one option is one pair.
 {feat:'Celestial Magic',sourceId:'feats:esKk5XrnlqRayDPG',tradition:'divine',rank:2,pairs:['Clear Mind','Everlight','Humanoid Form','Revealing Light','Share Life','Sure Footing']},
 {feat:'Fiendish Magic',sourceId:'feats:UKYO5kiOnCY1hgCD',tradition:'divine',rank:2,pairs:['Disguise Magic','False Vitality','Invisibility','See the Unseen','Shatter','Paranoia']},
 {feat:'Methodical Magic',sourceId:'feats:IJa7dQvH3HLCBUhC',tradition:'divine',rank:2,pairs:['Calm','Dispel Magic','Lock','Mending','Shape Wood','Translate']},
 {feat:'Cautious Curiosity',sourceId:'feats:ZPK2Un5ChzeNc9Dx',tradition:'arcane',rank:2,pairs:['Disguise Magic','Silence'],follows:'gnome',among:['arcane','occult'],only:'self'},
] as const satisfies readonly ChosenSpellGrant[];
const chosenGrant=(feat:string):ChosenSpellGrant|undefined=>chosenAncestrySpells.find(r=>r.feat===feat);
/** Traditions of the innate spells this ancestry's feats and heritage already gave. */
export function earlierInnateTraditions(pc:Pick<CharacterSheet,'ancestry'|'heritage'|'spellcasters'>&{feats:readonly ImportedFeat[]},feat:string):Tradition[]{
 const trait=chosenGrant(feat)?.follows;
 if(!trait)return [];
 const from=new Set([...pc.feats.filter(f=>f.category==='Ancestry'&&f.name!==feat&&f.traits?.some(t=>t.toLowerCase()===trait)).map(f=>f.name),...(ancestryIdentity(pc.ancestry)===trait?[pc.heritage]:[])].map(n=>normalizeRulesName(n)));
 return [...new Set(pc.spellcasters.flatMap(c=>c.castingType==='innate'&&c.tradition!=='innate'&&from.has(normalizeRulesName(c.name.replace(/ \(Innate\)$/,'')))?[c.tradition as Tradition]:[]))];
}
/** What the player can pick. One option can be two spells. */
function chosenSpellOptions(row:ChosenSpellGrant,earlier?:readonly Tradition[]){
 const rank=row.rank??1,fits=(s:CompendiumSpell|null):s is CompendiumSpell=>!!s&&!isDniCompendiumSpell(s)&&!s.fo&&s.r>0&&s.r<=rank;
 const option=(spells:readonly CompendiumSpell[],tradition:Tradition,label='')=>({...spells[0],n:spells.map(s=>s.n).join(' + ')+label,spellName:spells[0].n,spellNames:spells.map(s=>s.n),tradition});
 if(row.options)return row.options.flatMap(o=>{const s=lookupCompendiumSpell(o.spell);return fits(s)?[option([s],o.tradition)]:[];});
 const traditions=row.follows?(row.among??(['arcane','divine','occult','primal'] as const)).filter(t=>!earlier||earlier.includes(t)):[row.tradition];
 return traditions.flatMap(tradition=>{
  const label=row.follows?' ('+tradition+')':'';
  if(row.pairs){
   const list=row.pairs.map(n=>lookupCompendiumSpell(n)).filter(fits);
   return list.flatMap((a,i)=>list.slice(i+1).map(b=>option([a,b],tradition,label)));
  }
  return listCompendiumSpells(s=>(row.lower?s.r>=1&&s.r<=rank:s.r===rank)&&!s.t.includes('cantrip')&&!s.fo&&s.tr.includes(tradition)&&(!s.ra||s.ra==='common')&&!isDniCompendiumSpell(s))
   .sort((a,b)=>a.n.localeCompare(b.n)).map(s=>option([s],tradition,label));
 });
}
export const ancestryMagicFeats=['Otherworldly Magic','First World Magic',...chosenAncestryCantrips.map(r=>r.feat),...multiTraditionAncestryCantrips.map(r=>r.feat),...chosenAncestrySpells.map(r=>r.feat)] as const;
export type AncestryMagicFeat=typeof ancestryMagicFeats[number];
export type AncestryMagicChoices=Partial<Record<AncestryMagicFeat,string>>;
export function ancestryFeatMagicTradition(feat:AncestryMagicFeat,ancestry:string,heritage:string,heritageChoice?:HeritageMagicChoice):Tradition{
 const row=chosenAncestryCantrips.find(r=>r.feat===feat)??chosenAncestrySpells.find(r=>r.feat===feat);
 if(row)return row.tradition;
 if(feat==='Otherworldly Magic')return 'arcane';
 const wellspring=heritage==='Wellspring Gnome'?resolveHeritageMagic(ancestry,heritage,heritageChoice):undefined;
 return wellspring?.required&&wellspring.complete?wellspring.tradition:'primal';
}
export function ancestryFeatCantripOptions(feat:AncestryMagicFeat,ancestry:string,heritage:string,heritageChoice?:HeritageMagicChoice,earlier?:readonly Tradition[]){
 const ranked=chosenGrant(feat);
 if(ranked)return chosenSpellOptions(ranked,earlier);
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
/** Cantrips cast at will as innate spells, with Charisma. */
export function innateCantripCaster(feat:string,spell:string|string[],tradition:Tradition,level:number,cha:number,rank:ProficiencyRank):SpellcasterProfile{
   const attackBonus=level+Math.max(2,rank)+cha;
   return {name:feat+' (Innate)',tradition,castingType:'innate',ability:'cha',proficiencyRank:Math.max(2,rank) as ProficiencyRank,attackBonus,spellDC:10+attackBonus,slotsMax:{},slotsUsed:{},spells:(typeof spell==='string'?[spell]:spell).map(name=>resolveSpellEntry(name,0,tradition,level,false,true))};
 }
export function ancestryFeatInnateCasters(feats:readonly ImportedFeat[],ancestry:string,heritage:string,choices:AncestryMagicChoices|undefined,heritageChoice:HeritageMagicChoice|undefined,level:number,cha:number,rank:ProficiencyRank,versatileChoices?:VersatileChoices):SpellcasterProfile[]{
 const profile=(feat:string,spell:string|string[],tradition:Tradition)=>innateCantripCaster(feat,spell,tradition,level,cha,rank);
 const fixed=[{feat:'Moon May',spell:'Guidance'},{feat:'Virga May',spell:'Electric Arc'}]
   .filter(r=>ancestryIdentity(heritage)==='changeling'&&hasNativeAncestryFeat(feats,r.feat))
   .map(r=>profile(r.feat,r.spell,'occult'));
 for(const row of fixedAncestryCantrips){
   const root=ownedFixedAncestrySource(feats,level,row,revision);
   if(!root||(row.feat==="Shoki's Argument"&&root.level<5))continue;
   const hit=lookupCompendiumSpell(row.spell);
   if(!hit||isDniCompendiumSpell(hit)||hit.fo||!(hit.r===0||hit.t.includes('cantrip')))continue;
   // A published fixed grant can be outside the normal tradition list.
   fixed.push(profile(row.feat,'also' in row?[hit.n,...row.also]:hit.n,row.tradition));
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
 return [...fixed,...rankedAncestryInnateCasters(feats,level,cha,rank,undefined,heritage==='Wellspring Gnome'?heritageChoice?.tradition:undefined),...ancestryMagicFeats.flatMap(feat=>{
   const ranked=chosenGrant(feat);
   if(ranked){
     const root=ownedFixedAncestrySource(feats,level,ranked,revision),picked=normalizeRulesName(choices?.[feat]??''),pick=picked?chosenSpellOptions(ranked).find(s=>normalizeRulesName(s.n)===picked):undefined;
     return root&&root.level>=featLevel(feat)&&pick?[dailyPool(ranked.feat,pick.tradition,level,cha,rank,pick.spellNames.map(name=>resolveSpellEntry(name,Math.max(ranked.rank??1,lookupCompendiumSpell(name)?.r??1),pick.tradition,level,false,true)))]:[];
   }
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
type GrantedSpell={spell:string;spellId:string;
 /** The printed rank, when it isn't the spell's own. */
 rank?:number;
 /** Casts a day, when more than one. */
 uses?:number;
 /** Whom it can target: only its caster, only someone else, or creatures with one of these traits. */
 only?:'self'|'others'|readonly string[];
 /** The one shape it can take. */
 form?:string};
type RankedGrant=GrantedSpell&{feat:string;sourceId:string;tradition:Tradition;heightenEvery?:number;heightenStart?:number;maxRank?:number;
 /** Cast instead of the first; one use a day covers them all. */
 or?:readonly GrantedSpell[];
 /** Cast besides the first, each with its own daily uses. */
 and?:readonly GrantedSpell[];
 /** An innate cantrip that comes with it. */
 cantrip?:string;
 /** Which of them it is today is chosen during daily preparations. */
 prepared?:true;
 /** Rank: half the level, rounded up. */
 halfLevel?:true;
 /** A higher rank from this level on. */
 later?:{level:number;rank:number}};
const CHARM={spell:'Charm',spellId:'spells:vLA0q0WOK2YPuJs6'},SANCTUARY={spell:'Sanctuary',spellId:'spells:8xRzLhwGL7Dgy3EZ'},DISGUISE={spell:'Illusory Disguise',spellId:'spells:i35dpZFI7jZcRoBo'};
const BANE={spell:'Bane',spellId:'spells:7ZinJNzxq0XF0oMx'},OBJECT={spell:'Illusory Object',spellId:'spells:2oH5IufzdESuYxat'};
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
 {feat:'Prey Disguise',sourceId:'feats:JQ5djMcP4YoNDbmY',...DISGUISE,tradition:'occult'},
 {feat:'Replicate',sourceId:'feats:bZGCOKLtCzMnrVwk',...DISGUISE,tradition:'occult'},
 {feat:'Enthralling Allure',sourceId:'feats:Zz5A8Yg0jGSK8GNu',...CHARM,tradition:'divine',halfLevel:true},
 {feat:'Infiltration Automaton',sourceId:'feats:jVrTWydQgDxiGGGF',spell:'Silence',spellId:'spells:gIdDLrbswTV3OBJy',tradition:'arcane'},
 {feat:'Entrancing Magic',sourceId:'feats:Ps0iehj8rZnbJxOt',...CHARM,or:[{spell:'Command',spellId:'spells:aIHY2DArKFweIrpf'},SANCTUARY],tradition:'occult',halfLevel:true},
 {feat:'Natural Illusionist',sourceId:'feats:HKGyFj2w5dzkf3SW',...DISGUISE,or:[{spell:'Item Facade',spellId:'spells:4ZGte0i9YbLh4dRi'},{spell:'Ventriloquism',spellId:'spells:yV7Ouzaoe7DHLESI'}],tradition:'primal',heightenEvery:2},
 {feat:'Fey Illusions',sourceId:'feats:8ipQ6NbRvL2Edle7',...DISGUISE,or:[OBJECT],tradition:'primal',heightenEvery:2},
 {feat:'Apprentice Sea Witch',sourceId:'feats:ZhXlvowfVIAr8E2x',spell:'Hydraulic Push',spellId:'spells:jfVCuOpzC6mUrf6f',or:[{spell:'Create Water',spellId:'spells:WzLKjSw6hsBhuklC'}],tradition:'primal'},
 {feat:'Empathic Calm',sourceId:'feats:llWKddRiyUHouaZx',spell:'Calm',spellId:'spells:b515AZlB0sridKSq',or:[SANCTUARY],tradition:'occult',halfLevel:true},
 {feat:"Colugo's Traversal",sourceId:'feats:xlPT1vT8pkgV3iCp',spell:'Jump',spellId:'spells:Q7QQ91vQtyi1Ux36',or:[{spell:'Gentle Landing',spellId:'spells:TTwOKGqmZeKSyNMH'}],tradition:'primal',later:{level:9,rank:3}},
 {feat:'Kitsune Spell Mysteries',sourceId:'feats:RP7TlsqNuge0dltp',...BANE,or:[OBJECT,SANCTUARY],prepared:true,tradition:'divine'},
 {feat:'Nagaji Spell Mysteries',sourceId:'feats:V4W2hTr5lm5vS8Dq',...CHARM,or:[{spell:'Fleet Step',spellId:'spells:aEM2cttJ2eYcLssW'},{spell:'Heal',spellId:'spells:rfZpqmj0AIIdkVIs'}],prepared:true,tradition:'occult'},
 // One or more spells, each with its own daily uses, at the rank the feat prints.
 {feat:"The Moon Weaver's Art",sourceId:'feats:ceQ09tTO4M7qwHXv',spell:'Invisible Item',spellId:'spells:nX85Brzax9f650aK',tradition:'occult'},
 {feat:'Aberration Kinship',sourceId:'feats:ClVSyZxWk5L5KVLd',spell:'Mindlink',spellId:'spells:D442XMADp01qJ7Cs',only:['aberration'],tradition:'occult'},
 {feat:'Share Thoughts',sourceId:'feats:G8WgbujrrnMQUQ8E',spell:'Mindlink',spellId:'spells:D442XMADp01qJ7Cs',only:['elf','half-elf','aiuvarin'],tradition:'occult'},
 {feat:'Animal Summoner',sourceId:'feats:0hmGJt1GiGYYxFFA',spell:'Summon Animal',spellId:'spells:4YnON9JHYqtLzccu',halfLevel:true,tradition:'primal'},
 {feat:'Phantom Orchestra',sourceId:'feats:18B3fL77WgEY25M1',spell:'Ventriloquism',spellId:'spells:yV7Ouzaoe7DHLESI',rank:2,cantrip:'Figment',tradition:'primal'},
 {feat:'Bark and Tendril',sourceId:'feats:2kAyZ3LB28BDhXKa',spell:'Entangling Flora',spellId:'spells:J6vNvrUT3b1hx2iA',rank:2,and:[{spell:'Oaken Resilience',spellId:'spells:YWrfKetOqDwVFut7',rank:2}],tradition:'primal'},
 {feat:"World-Protector's Hospitality",sourceId:'feats:2sVR3Z1TPZ8pQdQ0',spell:'Create Food',spellId:'spells:Mt6ZzkVX8Q4xigFq',rank:2,and:[{spell:'Cleanse Cuisine',spellId:'spells:qXTB7Ec9yYh5JPPV',rank:2}],tradition:'primal'},
 {feat:'Wheedle and Jig',sourceId:'feats:3yLdRzh16sT8RgFV',spell:'Enthrall',spellId:'spells:IihxWhRfpsBgQ5jS',rank:3,tradition:'arcane'},
 {feat:'Emissary Assistance',sourceId:'feats:4Pttzj49WiROm3ua',spell:'Feet to Fins',spellId:'spells:RvBlSIJmxiqfCpR9',rank:3,and:[{spell:'Water Breathing',spellId:'spells:MZGkMsPBztFN0pUO',rank:3}],tradition:'primal'},
 {feat:'Janni Hospitality',sourceId:'feats:6WwxTbX8KvU3Xxak',spell:'Create Food',spellId:'spells:Mt6ZzkVX8Q4xigFq',rank:2,and:[{spell:'Create Water',spellId:'spells:WzLKjSw6hsBhuklC',uses:2}],tradition:'arcane'},
 {feat:"Heroes' Call",sourceId:'feats:7cM7uKRKQDWz5eeu',spell:'Heroism',spellId:'spells:KqvqNAfGIE5a9wSv',rank:3,tradition:'occult'},
 {feat:'Shaitan Magic',sourceId:'feats:8buK32r3i3aGyyOR',spell:'Revealing Light',spellId:'spells:0qaqksrGGDj74HXE',rank:2,and:[{spell:'Resist Energy',spellId:'spells:Fr58LDSrbndgld9n',rank:2}],tradition:'arcane'},
 {feat:'Pinch Time',sourceId:'feats:8ukixWL8MBJOhPbW',spell:'Haste',spellId:'spells:o6YCGx4lycsYpww4',rank:3,only:'self',tradition:'arcane'},
 {feat:'Overburn',sourceId:'feats:N5pwypH6Ok7cYenD',spell:'Haste',spellId:'spells:o6YCGx4lycsYpww4',rank:3,only:'self',tradition:'arcane'},
 {feat:'Efreeti Magic',sourceId:'feats:AJVx3sHm6f6i8ZQW',spell:'Enlarge',spellId:'spells:wzctak6BxOW8xvFV',rank:2,and:[{spell:'Illusory Object',spellId:'spells:2oH5IufzdESuYxat',rank:2}],tradition:'arcane'},
 {feat:'Bone Caller',sourceId:'feats:B53sWzd5irAoLn2U',spell:'Animal Messenger',spellId:'spells:yhz9fF69uwRhnHix',rank:2,and:[{spell:'Marvelous Mount',spellId:'spells:WPKJOhEihhcIm2uQ',rank:2}],tradition:'primal'},
 {feat:'Studious Adept',sourceId:'feats:C2PmqTxQgWGTHluf',spell:'Humanoid Form',spellId:'spells:2qGqa33E4GPUCbMV',rank:2,and:[{spell:'Mirror Image',spellId:'spells:j8vIoIEWElvpwkcI',rank:2}],tradition:'arcane'},
 {feat:'Shory Aeromancer',sourceId:'feats:Eoy0zhpf8tYrTHN4',spell:'Fly',spellId:'spells:A2JfEKe6BZcTG1S8',rank:4,only:'self',tradition:'arcane'},
 {feat:'Sash of the Wind',sourceId:'feats:e8DABlCNZ0h0i9OA',spell:'Fly',spellId:'spells:A2JfEKe6BZcTG1S8',rank:4,only:'self',tradition:'primal'},
 {feat:'Breath Like Honey',sourceId:'feats:FZZXgmVMAmvKHWIo',spell:'Enthrall',spellId:'spells:IihxWhRfpsBgQ5jS',rank:3,tradition:'occult'},
 {feat:'Captivating Curiosity',sourceId:'feats:uOFzs058hy144rzm',spell:'Enthrall',spellId:'spells:IihxWhRfpsBgQ5jS',rank:3,tradition:'occult'},
 {feat:'Legendary Size',sourceId:'feats:IlzUi1viWgeRolU8',spell:'Enlarge',spellId:'spells:wzctak6BxOW8xvFV',rank:2,only:['vanara'],and:[{spell:'Shrink',spellId:'spells:PjhUmyKnq6K5uDby',rank:2,only:['vanara']}],tradition:'divine'},
 {feat:'Mentor of Legends',sourceId:'feats:JBjRGWVtVaxLckfH',spell:'Heroism',spellId:'spells:KqvqNAfGIE5a9wSv',rank:3,only:'others',tradition:'divine'},
 {feat:'Qlippoth Magic',sourceId:'feats:JXBEnawN7vHFtdNp',spell:'Blur',spellId:'spells:3JG1t3T4mWn6vTke',rank:2,and:[{spell:'Silence',spellId:'spells:gIdDLrbswTV3OBJy',rank:2}],tradition:'divine'},
 {feat:'Horn and Bone Incantation',sourceId:'feats:JXKbfwsyYWcqZUUl',spell:'Animal Form',spellId:'spells:wp09USMB3GIW1qbp',rank:2,and:[{spell:'Humanoid Form',spellId:'spells:2qGqa33E4GPUCbMV',rank:2}],tradition:'primal'},
 {feat:'Animal Magic',sourceId:'feats:JeMGDAD5s9AXCZ2G',spell:'Animal Messenger',spellId:'spells:yhz9fF69uwRhnHix',rank:2,and:[{spell:'Speak with Animals',spellId:'spells:BBvV7qoXGdw09q1C',rank:2}],tradition:'primal'},
 {feat:'Arcane Camouflage',sourceId:'feats:N8Ci3w5gQ68rj6a6',spell:'Blur',spellId:'spells:3JG1t3T4mWn6vTke',rank:2,and:[{spell:'Invisibility',spellId:'spells:XXqE1eY3w3z6xJCB',rank:2}],tradition:'arcane'},
 {feat:'Ancestral Healer',sourceId:'feats:PajUTojvRtTTEPPQ',spell:'Clear Mind',spellId:'spells:EfFMLVbmkBWmzoLF',rank:4,or:[{spell:'Sound Body',spellId:'spells:Et8RSCLx8w7uOLvo',rank:4}],tradition:'occult'},
 {feat:'Duskwalker Magic',sourceId:'feats:PxWdf4HAhZ8fUB3R',spell:'Augury',spellId:'spells:41TZEjhO6D1nWw2X',rank:2,and:[{spell:'Peaceful Rest',spellId:'spells:xRgU9rrhmGAgG4Rc',rank:2}],tradition:'divine'},
 {feat:'Fey Magic',sourceId:'feats:Qe9IUDVo7gsowMHq',spell:'Invisibility',spellId:'spells:XXqE1eY3w3z6xJCB',rank:2,and:[{spell:'Revealing Light',spellId:'spells:0qaqksrGGDj74HXE',rank:2}],tradition:'primal'},
 {feat:'First World Adept',sourceId:'feats:WUVNZoIZvr9XFv2x',spell:'Invisibility',spellId:'spells:XXqE1eY3w3z6xJCB',rank:2,and:[{spell:'Revealing Light',spellId:'spells:0qaqksrGGDj74HXE',rank:2}],tradition:'primal'},
 {feat:'Unhampered Passage',sourceId:'feats:RFXzsfEgz7WbDCQO',spell:'Unfettered Movement',spellId:'spells:aqRYNoSvxsVfqglH',only:'self',tradition:'primal'},
 {feat:'Analyze Information',sourceId:'feats:RTxPL1reRcJhhYeG',spell:'Hypercognition',spellId:'spells:ZYoC630tNGutgbE0',rank:3,tradition:'divine'},
 {feat:'Secrets of the Past',sourceId:'feats:Wu6refn3bqI1vYvi',spell:'Hypercognition',spellId:'spells:ZYoC630tNGutgbE0',rank:3,tradition:'occult'},
 {feat:'Dig up Secrets',sourceId:'feats:Zr1sspa9Q16V8uZV',spell:'Hypercognition',spellId:'spells:ZYoC630tNGutgbE0',rank:3,tradition:'occult'},
 {feat:'Natural Magnetism',sourceId:'feats:S6ilPkeroXoGgZXm',spell:'Magnetic Attraction',spellId:'spells:7dKtMehJ6YrXwJLR',rank:2,and:[{spell:'Magnetic Repulsion',spellId:'spells:24U1b9K4Lj94cgaj',rank:2}],tradition:'primal'},
 {feat:'Garuda Magic',sourceId:'feats:T6yXzRKNZrYKIcDi',spell:'Blur',spellId:'spells:3JG1t3T4mWn6vTke',rank:2,and:[{spell:'See the Unseen',spellId:'spells:jwK43yKsHTkJQvQ9',rank:2}],tradition:'divine'},
 {feat:"Morrigna's Spider Affinity",sourceId:'feats:TPX0fm9wxndpIqpk',spell:'Animal Messenger',spellId:'spells:yhz9fF69uwRhnHix',rank:2,and:[{spell:'Speak with Animals',spellId:'spells:BBvV7qoXGdw09q1C',rank:2},{spell:'Gecko Grip',spellId:'spells:5KobTMrZeZxuXMgl',rank:2}],tradition:'divine'},
 {feat:'Aboleth Transmutation',sourceId:'feats:Thhcli0PR7HBBcPX',spell:'Feet to Fins',spellId:'spells:RvBlSIJmxiqfCpR9',rank:3,and:[{spell:'Water Breathing',spellId:'spells:MZGkMsPBztFN0pUO',rank:2}],tradition:'arcane'},
 {feat:'Ancestral Form',sourceId:'feats:UWOSRX6FH6MZDlEw',spell:'Animal Form',spellId:'spells:wp09USMB3GIW1qbp',rank:3,tradition:'primal'},
 {feat:'Siphon Torment',sourceId:'feats:XdicxD5jMJ8JSVqk',spell:'Claim Curse',spellId:'spells:5OcZ3HBkrRFhSWCz',tradition:'divine'},
 {feat:'Rokoan Arts',sourceId:'feats:Xwk41o4fERfM07NR',spell:'Speak with Animals',spellId:'spells:BBvV7qoXGdw09q1C',and:[{spell:'Status',spellId:'spells:HTou8cG05yuSkesj'}],tradition:'primal'},
 {feat:'Embodied Dragoon Subjectivity',sourceId:'feats:YSEqqNx3McbS7k4n',spell:'Gentle Landing',spellId:'spells:TTwOKGqmZeKSyNMH',and:[{spell:'Marvelous Mount',spellId:'spells:WPKJOhEihhcIm2uQ'}],tradition:'occult'},
 {feat:'Call the Mob!',sourceId:'feats:abHpI2VizkrmUJwG',spell:'Mad Monkeys',spellId:'spells:tFKJCPvOQZxKq6ON',tradition:'primal'},
 {feat:'Brilliant Vision',sourceId:'feats:b95x1RNTFtp5TCM3',spell:'See the Unseen',spellId:'spells:jwK43yKsHTkJQvQ9',tradition:'occult'},
 {feat:'Velstrac Magic',sourceId:'feats:cSJHihvgeDu5K44j',spell:'Telekinetic Maneuver',spellId:'spells:mrDi3v933gsmnw25',rank:2,and:[{spell:'Web',spellId:'spells:9s5tqqXNzcoKamWx',rank:2}],tradition:'divine'},
 {feat:'Jalmeri Rakshasa Magic',sourceId:'feats:fYkAlUeIryOw7Ht8',spell:'Dispel Magic',spellId:'spells:9HpwDN4MYQJnW0LG',rank:2,and:[{spell:"Reaper's Lantern",spellId:'spells:dxOF7d5kAWusLKWF',rank:2}],tradition:'divine'},
 {feat:'Towering Growth',sourceId:'feats:fiA3rfqPcCKFCI83',spell:'Enlarge',spellId:'spells:wzctak6BxOW8xvFV',rank:2,uses:2,only:'self',tradition:'primal'},
 {feat:'Asura Magic',sourceId:'feats:gOv0OGTzKUhMoI8d',spell:'Blood Vendetta',spellId:'spells:TaaMEYdZXQXF0Sks',rank:2,and:[{spell:'Death Knell',spellId:'spells:dLdRqT6UxTKlsPgp',rank:2}],tradition:'divine'},
 {feat:'Marid Magic',sourceId:'feats:hgfRHSS5BsoyQ9Fj',spell:'Hydraulic Push',spellId:'spells:jfVCuOpzC6mUrf6f',rank:2,and:[{spell:'Mist',spellId:'spells:9XHmC2JgTUIQ1CCm',rank:2}],tradition:'arcane'},
 {feat:'Night Magic',sourceId:'feats:iRpVW1DPKVxlzIzt',spell:'Animal Form',spellId:'spells:wp09USMB3GIW1qbp',rank:2,form:'canine',and:[{spell:'Mist',spellId:'spells:9XHmC2JgTUIQ1CCm',rank:2}],tradition:'divine'},
 {feat:'Kizidhar Magic',sourceId:'feats:j7BhuP2ccnwpbQhw',spell:'Entangling Flora',spellId:'spells:J6vNvrUT3b1hx2iA',rank:2,and:[{spell:'One with Plants',spellId:'spells:dileJ0Yxqg76LMvu',rank:2}],tradition:'arcane'},
 {feat:'Flower Magic',sourceId:'feats:oGPX29AOsyHj18mK',spell:'Oaken Resilience',spellId:'spells:YWrfKetOqDwVFut7',rank:2,and:[{spell:'One with Plants',spellId:'spells:dileJ0Yxqg76LMvu',rank:2}],tradition:'arcane'},
 {feat:'Overwhelming Magic',sourceId:'feats:kmNpkIHjL1gmRzmd',spell:'Calm',spellId:'spells:b515AZlB0sridKSq',or:[{spell:'Laughing Fit',spellId:'spells:tlSE7Ly8vi1Dgddv'},{spell:'Stupefy',spellId:'spells:CQb8HtQ1BPeZmu9h'}],tradition:'occult'},
 {feat:'Rakshasa Magic',sourceId:'feats:lftLbPzfOzqAxbGW',spell:'Humanoid Form',spellId:'spells:2qGqa33E4GPUCbMV',rank:2,and:[{spell:'Illusory Creature',spellId:'spells:f8SBoXiXQjlCKqly',rank:2}],tradition:'divine'},
 {feat:'Blood Must Have Blood',sourceId:'feats:lzXVF6VTaPRfGDgj',spell:'Blood Vendetta',spellId:'spells:TaaMEYdZXQXF0Sks',rank:2,and:[{spell:'Share Life',spellId:'spells:d7Lwx6KAs47MtF0q',rank:2}],tradition:'primal'},
 {feat:'Agathion Magic',sourceId:'feats:n46s9MB8LLRQKwOp',spell:'Animal Form',spellId:'spells:wp09USMB3GIW1qbp',rank:2,and:[{spell:'Calm',spellId:'spells:b515AZlB0sridKSq',rank:2}],tradition:'divine'},
 {feat:'Scarlet Strands',sourceId:'feats:n4JiVs3f72XS99f6',spell:'Web',spellId:'spells:9s5tqqXNzcoKamWx',rank:4,tradition:'primal'},
 {feat:'Djinni Magic',sourceId:'feats:nHoRM1gLL7MtIiCS',spell:'Gust of Wind',spellId:'spells:g8QqHpv2CWDwmIm1',rank:2,and:[{spell:'Invisibility',spellId:'spells:XXqE1eY3w3z6xJCB',rank:2}],tradition:'arcane'},
 {feat:"Ceremony of Aeon's Guidance",sourceId:'feats:nYSSdczKdRj7pdW6',spell:'Augury',spellId:'spells:41TZEjhO6D1nWw2X',rank:2,and:[{spell:'Calm',spellId:'spells:b515AZlB0sridKSq',rank:2}],tradition:'divine'},
 {feat:"Ceremony of Aeon's Shield",sourceId:'feats:qAdlJvAHkWBisDJ0',spell:'Resist Energy',spellId:'spells:Fr58LDSrbndgld9n',rank:2,and:[{spell:'Share Life',spellId:'spells:d7Lwx6KAs47MtF0q',rank:2}],tradition:'divine'},
 {feat:"Catrina's Presence",sourceId:'feats:pt4oMtjAVGFQHtVw',spell:'Calm',spellId:'spells:b515AZlB0sridKSq',rank:2,uses:2,tradition:'divine'},
 {feat:'Whispers in the Night',sourceId:'feats:qYJyzAk8TOWPjaAL',spell:'Darkness',spellId:'spells:4GE2ZdODgIQtg51c',rank:2,and:[{spell:'Ventriloquism',spellId:'spells:yV7Ouzaoe7DHLESI',rank:2}],tradition:'occult'},
 {feat:'Kodama Call',sourceId:'feats:qp6O9QBifW9bj7IV',spell:'Helpful Wood Spirits',spellId:'spells:kcYCWMd1NVCJ5Zbu',rank:2,uses:2,tradition:'primal'},
 {feat:'Fade Away',sourceId:'feats:qr1E37Tla555tvIO',spell:'Invisibility',spellId:'spells:XXqE1eY3w3z6xJCB',rank:2,only:'self',and:[{spell:'Disguise Magic',spellId:'spells:PRrZ7anETWPm90YY',rank:2,only:'self'}],tradition:'occult'},
 {feat:'River Adaptation',sourceId:'feats:ruRhslwl9ReaVcY4',spell:'Feet to Fins',spellId:'spells:RvBlSIJmxiqfCpR9',only:'self',tradition:'divine'},
 {feat:'Janni Magic',sourceId:'feats:xDCtfNtbnaG166cy',spell:'Enlarge',spellId:'spells:wzctak6BxOW8xvFV',rank:2,and:[{spell:'Speak with Animals',spellId:'spells:BBvV7qoXGdw09q1C',rank:2}],tradition:'arcane'},
];
/** The level a feat is printed at, below which a slot cannot have given it. */
const featLevel=(feat:string)=>lookupCompendiumFeat(feat)?.l??5;
const castAs=(feat:string)=>feat+' (Innate)';
/** The spells a row can cast; one on the do-not-implement list is left out. */
const grantedSpells=(row:RankedGrant)=>isDniFeat(row.feat,row.sourceId)?[]:[row,...row.or??[],...row.and??[]].flatMap(g=>{
 const source=lookupCompendiumSpell(g.spell);
 return source&&source.sourceId===g.spellId&&!source.fo&&source.r>0&&!isDniCompendiumSpell(source)?[{...g,base:Math.max(source.r,g.rank??0)}]:[];
});
function grantRank(row:RankedGrant,base:number,level:number):number{
 const start=row.heightenStart??7;
 const rank=row.halfLevel?Math.ceil(level/2):row.later&&level>=row.later.level?row.later.rank:row.heightenEvery&&level>=start?Math.min(row.maxRank??10,2+Math.floor((level-start)/row.heightenEvery)):base;
 return Math.max(base,rank);
}
/** The rank an owned daily spell has at this level, for a pool acquired earlier. */
export function ancestryInnateRank(pool:string,spellId:string|undefined,level:number):number|undefined{
 const row=rankedAncestryGrants.find(r=>castAs(r.feat)===pool),spell=row&&grantedSpells(row).find(g=>g.spellId===spellId);
 return row&&spell?grantRank(row,spell.base,level):undefined;
}
/** Why an ancestry feat's innate spell can't target this creature or take this shape. */
export function innateSpellIssue(pool:SpellcasterProfile|undefined,spellId:string|undefined,casterId:string,targets:readonly {id:string;name:string;traits?:readonly string[];playerAncestry?:string;playerHeritage?:string}[],form?:string):string|undefined{
 if(pool?.castingType!=='innate')return;
 const feat=rankedAncestryGrants.find(r=>castAs(r.feat)===pool.name),chosen=chosenAncestrySpells.find(r=>castAs(r.feat)===pool.name) as ChosenSpellGrant|undefined;
 const spell=feat&&grantedSpells(feat).find(g=>g.spellId===spellId),only=spell?.only??chosen?.only,from=feat?.feat??chosen?.feat;
 if(spell?.form&&form!==undefined&&form!==spell.form)return from+' gives only the '+spell.form+' form.';
 if(!only)return;
 if(only==='self')return targets.some(t=>t.id!==casterId)?'With '+from+' you can target only yourself.':undefined;
 if(only==='others')return targets.some(t=>t.id===casterId)?'With '+from+' you can’t target yourself.':undefined;
 return targets.every(t=>[...t.traits??[],t.playerAncestry,t.playerHeritage].some(x=>!!x&&only.includes(x.toLowerCase())))?undefined:'With '+from+' you can target only a creature with one of these traits: '+only.join(', ')+'.';
}
/** Feats whose spell for the day is chosen during daily preparations. */
export const preparedAncestrySpells=(feats:readonly ImportedFeat[],level:number)=>rankedAncestryGrants.filter(r=>r.prepared&&(ownedFixedAncestrySource(feats,level,r,revision)?.level??0)>=featLevel(r.feat))
 .map(r=>({feat:r.feat,sourceId:r.sourceId,label:'innate spell for the day',note:'You can cast it once before your next daily preparations.',options:grantedSpells(r).map(g=>g.spell)}));
function dailyPool(feat:string,tradition:Tradition,level:number,cha:number,rank:number,spells:readonly SpellEntry[]):SpellcasterProfile{
 return {name:castAs(feat),tradition,castingSource:'innate',castingType:'innate',ability:'cha',proficiencyRank:rank as ProficiencyRank,
  attackBonus:cha+level+rank,spellDC:10+cha+level+rank,slotsMax:{},slotsUsed:{},spells:spells.map(s=>s.isCantrip?s:{...s,innateUsesPerDay:s.innateUsesPerDay??1})};
}
/** The tradition a Wellspring Gnome chose, read from the heritage's own cantrip. */
export function wellspringMagic(casters:readonly Pick<SpellcasterProfile,'name'|'tradition'|'spells'>[]|undefined):HeritageMagicChoice|undefined{
 const own=casters?.find(c=>c.name==='Wellspring Gnome (Innate)'),tradition=own?.tradition;
 return tradition==='arcane'||tradition==='divine'||tradition==='occult'?{tradition,cantrip:own?.spells[0]?.name}:undefined;
}
/** `wellspring` replaces the primal tradition of a gnome feat's spells. */
export function rankedAncestryInnateCasters(feats:readonly ImportedFeat[],level:number,cha:number,sharedRank:ProficiencyRank,newRootId?:string,wellspring?:Tradition):SpellcasterProfile[]{
 const rank=Math.max(sharedRank,level>=12?4:2) as ProficiencyRank;
 return rankedAncestryGrants.flatMap(printed=>{
  const row=wellspring&&printed.tradition==='primal'&&lookupCompendiumFeat(printed.feat)?.t.some(t=>t.toLowerCase()==='gnome')?{...printed,tradition:wellspring}:printed;
  const root=ownedFixedAncestrySource(feats,level,row,revision);
  if(!root||root.level<featLevel(row.feat)||(newRootId!==undefined&&root.id!==newRootId))return [];
  const spells=grantedSpells(row).flatMap(g=>{
   const spell=resolveSpellEntry(g.spell,grantRank(row,g.base,level),row.tradition,level,false,true);
   return spell.publishedSpellSourceId===g.spellId&&spell.isInnate&&!spell.isCantrip?[g.uses?{...spell,innateUsesPerDay:g.uses}:spell]:[];
  });
  if(row.cantrip)spells.push(resolveSpellEntry(row.cantrip,0,row.tradition,level,false,true));
  if(!spells.length)return [];
  return [{...dailyPool(row.feat,row.tradition,level,cha,rank,spells),...(row.or&&spells.length>1?{sharedDailyUse:true as const}:{}),...(row.prepared?{preparedDailyBy:row.sourceId}:{})}];
 });
}
/** Append a new owned pool without renumbering existing daily resource keys. */
export function applyRankedAncestryInnateAcquisition(pc:CharacterSheet,record:ImportedFeat):CharacterSheet|undefined{
 const row=rankedAncestryGrants.find(r=>r.sourceId===record.publishedFeatSourceId&&r.feat===record.name);
 if(!row||record.category!=='Ancestry')return pc;
 if(pc.spellcasters.some(sc=>sc.name===row.feat+' (Innate)'))return;
 // Innate cantrip pools saved before they recorded a rank: trained, expert at 12.
 const recorded=(sc:SpellcasterProfile)=>{
  const rank=pc.level>=12?4:2,own=sc.castingType==='innate'&&sc.proficiencyRank===undefined&&pc.attributes[sc.ability]+pc.level+rank===sc.attackBonus;
  return own?{...sc,proficiencyRank:rank as ProficiencyRank}:sc;
 };
 const ranks=pc.spellcasters.map(sc=>advanceVerifiedCasterRank(recorded(sc),pc.level,pc.level,pc.attributes[sc.ability],pc.attributes[sc.ability],0));
 if(ranks.some(rank=>rank===undefined))return;
 const rank=Math.max(2,...ranks.map(r=>r??0)) as ProficiencyRank;
 const [caster]=rankedAncestryInnateCasters(pc.feats,pc.level,pc.attributes.cha,rank,record.id,wellspringMagic(pc.spellcasters)?.tradition);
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
/** Adaptive Adept (Human L5, feats:DBWfPOYZaupwo3rz): choose a cantrip or
 * 1st-rank spell from the same tradition as Adapted Cantrip, added to class
 * spell options and cast as the character's class tradition. A 1st-rank spell
 * cannot be heightened (fixed at rank 1). */
export function adaptiveAdeptSpell(
  feats:readonly ImportedFeat[],
  level:number,
  classTradition:Tradition|undefined,
  adaptedTradition:Tradition|undefined,
  choice:{spell:string}|undefined,
  canCastRank3=level>=5,
){
  if(!classTradition||!adaptedTradition||adaptedTradition===classTradition||!choice||!canCastRank3||level<5)return undefined;
  if(!ownedFixedAncestrySource(feats,level,{feat:'Adapted Cantrip',sourceId:'feats:X9tKWtQrAcmn26Nv'},revision))return undefined;
  if((ownedFixedAncestrySource(feats,level,{feat:'Adaptive Adept',sourceId:'feats:DBWfPOYZaupwo3rz'},revision)?.level??0)<5)return undefined;
  const hit=lookupCompendiumSpell(choice.spell);
  if(!hit||isDniCompendiumSpell(hit)||hit.fo||!hit.tr.includes(adaptedTradition))return undefined;
  const isCantrip=hit.r===0||hit.t.includes('cantrip');
  if(!isCantrip&&hit.r!==1)return undefined;
  return resolveSpellEntry(hit.n,isCantrip?0:1,classTradition,level,false,false);
}
/** Mask of Power (Orc L5, feats:RrtqD8WmoUumauJD): requires Orc Warmask.
 * During daily preparations, choose Fear, Phantom Pain, or Sure Strike to cast
 * once per day as a 1st-rank innate spell of the warmask's tradition. */
export const MASK_OF_POWER_OPTIONS=[
  {spell:'Fear',spellId:'spells:4koZzrnMXhhosn0D'},
  {spell:'Phantom Pain',spellId:'spells:R8bqnYiThB6MYTxD'},
  {spell:'Sure Strike',spellId:'spells:Gb7SeieEvd0pL2Eh'},
] as const;
export function maskOfPowerSpell(
  feats:readonly ImportedFeat[],
  level:number,
  warmaskTradition:Tradition|undefined,
  choice:string|undefined,
  wearingWarmask=true,
){
  if(!warmaskTradition||!choice||!wearingWarmask||level<5)return undefined;
  if(!ownedFixedAncestrySource(feats,level,{feat:'Orc Warmask',sourceId:'feats:1HsH8hE79MDsi8kK'},revision))return undefined;
  if((ownedFixedAncestrySource(feats,level,{feat:'Mask of Power',sourceId:'feats:RrtqD8WmoUumauJD'},revision)?.level??0)<5)return undefined;
  const opt=MASK_OF_POWER_OPTIONS.find(o=>o.spell.toLowerCase()===choice.trim().toLowerCase());
  if(!opt)return undefined;
  const spell=resolveSpellEntry(opt.spell,1,warmaskTradition,level,false,true);
  return spell.publishedSpellSourceId===opt.spellId?{...spell,innateUsesPerDay:1}:undefined;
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
