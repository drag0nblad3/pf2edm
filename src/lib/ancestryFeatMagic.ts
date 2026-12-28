import type {SpellEntry,CharacterSheet,ImportedFeat,ProficiencyRank,SpellcasterProfile} from '../types/pf2e';
import {ancestryIdentity} from './ancestryFeatSlots';
import {heritageCantripOptions,resolveHeritageMagic,type HeritageMagicChoice} from './ancestryHeritageRules';
import {normalizeRulesName,lookupCompendiumSpell,listCompendiumSpells} from './pf2eRulesCompendium';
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
/** One 1st-rank spell picked with the feat, cast once a day. Without a list, any
 * common spell of the tradition. */
export const chosenAncestrySpells=[
 {feat:'Extraplanar Supplication',sourceId:'feats:n3CbbtK4fgBznIMf',tradition:'divine',options:[{spell:'Bane',tradition:'divine'},{spell:'Bless',tradition:'divine'}]},
 {feat:'Speaker in Training',sourceId:'feats:gVCP5lZEWviHMGdV',tradition:'divine',options:[{spell:'Bless',tradition:'divine'},{spell:'Fleet Step',tradition:'primal'}]},
 {feat:'Unlock Secret',sourceId:'feats:ko399VJY2VsKE7iM',tradition:'occult'},
 {feat:'Nymph Magic',sourceId:'feats:n1mkGakx8syc81kq',tradition:'primal'},
] as const;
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
export function ancestryFeatCantripOptions(feat:AncestryMagicFeat,ancestry:string,heritage:string,heritageChoice?:HeritageMagicChoice){
 const ranked=chosenAncestrySpells.find(r=>r.feat===feat);
 if(ranked)return 'options' in ranked?ranked.options.flatMap(o=>{const s=lookupCompendiumSpell(o.spell);return s&&!isDniCompendiumSpell(s)?[{...s,spellName:s.n,tradition:o.tradition as Tradition}]:[];}):
  listCompendiumSpells(s=>s.r===1&&!s.t.includes('cantrip')&&!s.fo&&s.tr.includes(ranked.tradition)&&(!s.ra||s.ra==='common')&&!isDniCompendiumSpell(s))
   .sort((a,b)=>a.n.localeCompare(b.n)).map(s=>({...s,spellName:s.n,tradition:ranked.tradition as Tradition}));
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
   return {name:feat+' (Innate)',tradition,castingType:'innate',ability:'cha',proficiencyRank:Math.max(2,rank) as ProficiencyRank,attackBonus,spellDC:10+attackBonus,slotsMax:{},slotsUsed:{},spells:(typeof spell==='string'?[spell]:spell).map(name=>resolveSpellEntry(name,0,tradition,level,false,true))};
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
 return [...fixed,...rankedAncestryInnateCasters(feats,level,cha,rank),...ancestryMagicFeats.flatMap(feat=>{
   const ranked=chosenAncestrySpells.find(r=>r.feat===feat);
   if(ranked){
     const root=ownedFixedAncestrySource(feats,level,ranked,revision),pick=ancestryFeatCantripOptions(feat,ancestry,heritage).find(s=>normalizeRulesName(s.n)===normalizeRulesName(choices?.[feat]??''));
     return root&&root.level>=5&&pick?[dailyPool(ranked.feat,pick.tradition,level,cha,rank,[resolveSpellEntry(pick.spellName,1,pick.tradition,level,false,true)])]:[];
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
type GrantedSpell={spell:string;spellId:string};
type RankedGrant=GrantedSpell&{feat:string;sourceId:string;tradition:Tradition;heightenEvery?:number;heightenStart?:number;maxRank?:number;
 /** Cast instead of the first; one use a day covers them all. */
 or?:readonly GrantedSpell[];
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
];
const castAs=(feat:string)=>feat+' (Innate)';
/** The spells a row can cast; one on the do-not-implement list is left out. */
const grantedSpells=(row:RankedGrant)=>isDniFeat(row.feat,row.sourceId)?[]:[row,...row.or??[]].flatMap(g=>{
 const source=lookupCompendiumSpell(g.spell);
 return source&&source.sourceId===g.spellId&&!source.fo&&source.r>0&&!isDniCompendiumSpell(source)?[{...g,base:source.r}]:[];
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
/** Feats whose spell for the day is chosen during daily preparations. */
export const preparedAncestrySpells=(feats:readonly ImportedFeat[],level:number)=>rankedAncestryGrants.filter(r=>r.prepared&&(ownedFixedAncestrySource(feats,level,r,revision)?.level??0)>=5)
 .map(r=>({feat:r.feat,sourceId:r.sourceId,label:'innate spell for the day',note:'You can cast it once before your next daily preparations.',options:grantedSpells(r).map(g=>g.spell)}));
function dailyPool(feat:string,tradition:Tradition,level:number,cha:number,rank:number,spells:readonly SpellEntry[]):SpellcasterProfile{
 return {name:castAs(feat),tradition,castingSource:'innate',castingType:'innate',ability:'cha',proficiencyRank:rank as ProficiencyRank,
  attackBonus:cha+level+rank,spellDC:10+cha+level+rank,slotsMax:{},slotsUsed:{},spells:spells.map(s=>({...s,innateUsesPerDay:1}))};
}
export function rankedAncestryInnateCasters(feats:readonly ImportedFeat[],level:number,cha:number,sharedRank:ProficiencyRank,newRootId?:string):SpellcasterProfile[]{
 const rank=Math.max(sharedRank,level>=12?4:2) as ProficiencyRank;
 return rankedAncestryGrants.flatMap(row=>{
  const root=ownedFixedAncestrySource(feats,level,row,revision);
  if(!root||root.level<5||(newRootId!==undefined&&root.id!==newRootId))return [];
  const spells=grantedSpells(row).flatMap(g=>{
   const spell=resolveSpellEntry(g.spell,grantRank(row,g.base,level),row.tradition,level,false,true);
   return spell.publishedSpellSourceId===g.spellId&&spell.isInnate&&!spell.isCantrip?[spell]:[];
  });
  if(!spells.length)return [];
  return [{...dailyPool(row.feat,row.tradition,level,cha,rank,spells),...(spells.length>1?{sharedDailyUse:true as const}:{}),...(row.prepared?{preparedDailyBy:row.sourceId}:{})}];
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
/** Ornate Tattoo (Human L5, feats:8RZ4VKXJgtl1aN27): requires Arcane Tattoos.
 * Choose a 1st-rank common arcane spell to cast once per day as an innate arcane spell. */
export function ornateTattooSpell(
  feats:readonly ImportedFeat[],
  level:number,
  choice:string|undefined,
){
  if(!choice||level<5)return undefined;
  if(!ownedFixedAncestrySource(feats,level,{feat:'Arcane Tattoos',sourceId:'feats:Dq4JSejEdCzGNeTc'},revision))return undefined;
  if((ownedFixedAncestrySource(feats,level,{feat:'Ornate Tattoo',sourceId:'feats:8RZ4VKXJgtl1aN27'},revision)?.level??0)<5)return undefined;
  const hit=lookupCompendiumSpell(choice);
  if(!hit||isDniCompendiumSpell(hit)||hit.fo||hit.r!==1||!hit.tr.includes('arcane'))return undefined;
  const spell=resolveSpellEntry(hit.n,1,'arcane',level,false,true);
  return {...spell,innateUsesPerDay:1};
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
