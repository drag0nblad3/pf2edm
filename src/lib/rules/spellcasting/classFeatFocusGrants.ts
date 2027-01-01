import type {CharacterSheet,ImportedFeat,SpellEntry,SpellcasterProfile} from '../../../types/pf2e';
import {lookupCompendiumSpell} from '../../pf2eRulesCompendium';
import {resolveSpellEntry} from '../../pf2eCompendium';
import {isDniFeat,isDniSpell} from '../../compendium/contentDni';
import {wizardAdvancedSchoolSpells,wizardSchoolFeature} from './wizardSchoolFocus';
import {resolveAdditionalMuse} from './bardAcquisition';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {sorcererBloodline} from './sorcererAcquisition';
import type {CompendiumFeat} from '../../pf2eRulesCompendium';

// Exact published feat-to-spell acquisition edges from the pinned Foundry
// archive. This table does not implement spell effects or authorize casting
// a spell outside its existing native runtime/targeting restrictions.
type Grant={className:string;featId:string;name:string;level:number;spellId:string;cantrip?:boolean;muse?:string;needs?:'focus'|'qi'|'companion'|'warden'|'snare';requiresSpell?:readonly string[]};
const wardenChoices=[
 {name:'Gravity Weapon',id:'spells:IWUe32Y5k2QFd7YQ',rank:1},
 {name:'Heal Companion',id:'spells:KIV2LqzS5KtqOItV',rank:1},
 {name:'Magic Hide',id:'spells:u2uSeH6YSbK1ajTy',rank:1},
 {name:'Distracting Decoy',id:'spells:z8bHh8KVttslQIU9',rank:1},
 {name:'Keen Smell',id:'spells:SXmEI4kVWVSagK4H',rank:1},
 {name:'Slime Spit',id:'spells:hWtB81P2KGzGHKAJ',rank:1},
 {name:'Animal Feature',id:'spells:vGEgI8e7AW6FQ3tP',rank:2},
 {name:'Enlarge Companion',id:'spells:8rj45fKzCFcB0fxs',rank:2},
 {name:"Hunter's Luck",id:'spells:GfrKNJ9pNeATiKCc',rank:2},
 {name:'Soothing Mist',id:'spells:RGBZrVRIEDb2G48h',rank:2},
] as const;
const wardenFeats=[
 {source:'feats:iT39wlCEC1aWaSx7',name:'Initiate Warden',className:'ranger',level:1,rank:1},
 {source:'feats:it2i6OXfGIizokpg',name:'Advanced Warden',className:'ranger',level:4,rank:2},
] as const;
export function wardenSpellNames(rank:1|2):string[]{return wardenChoices.filter(r=>r.rank===rank&&!isDniSpell(r.name,r.id)).map(r=>r.name);}
export function reviewedWardenSpell(name:string,level:number):SpellEntry|undefined{
 const row=wardenChoices.find(r=>r.name===name);
 if(!row||level<2*row.rank-1||isDniSpell(row.name,row.id))return;
 const hit=lookupCompendiumSpell(row.name);
 if(hit?.sourceId!==row.id||hit.r!==row.rank||!hit.t.includes('focus')||!hit.t.includes('ranger'))return;
 const spell=resolveSpellEntry(row.name,row.rank,'primal',level,true);
 return spell.publishedSpellSourceId===row.id&&spell.isFocus&&!spell.isCantrip&&spell.ruleStatus!=='custom'?spell:undefined;
}
export function isWardenSpell(spell:SpellEntry):boolean{
 return spell.isFocus===true&&[...wardenChoices,{name:'Snare Hopping',id:'spells:dDt8VFuLuhznT19v'}].some(r=>r.name===spell.name&&r.id===spell.publishedSpellSourceId);
}
function wardenFeat(feat:CompendiumFeat){return wardenFeats.find(r=>r.source===feat.sourceId&&r.name===feat.n&&r.level===feat.l&&!isDniFeat(r.name,r.source));}
export function isWardenFeatChoice(feat:CompendiumFeat){return !!wardenFeat(feat);}
export function wardenFeatOptions(pc:CharacterSheet,feat:CompendiumFeat):string[]{
 const root=wardenFeat(feat);
 if(!root||pc.source!=='builder'||pc.className!=='Ranger'||pc.level<root.level||
  root.rank===2&&!ownsReviewedClassFeat({...pc,side:'pc'},wardenFeats[0],true))return [];
 return wardenSpellNames(root.rank).filter(name=>!pc.focusSpells.some(s=>s.name===name)&&!!reviewedWardenSpell(name,pc.level));
}
/** The level-up choice owns the grant. Existing spent points remain spent. */
export function acquireWardenFeatChoice(pc:CharacterSheet,feat:CompendiumFeat,record:ImportedFeat):CharacterSheet|undefined{
 const before={...pc,feats:pc.feats.filter(f=>f.id!==record.id)};
 if(!record.extra||!record.slot||record.publishedFeatSourceId!==feat.sourceId||!wardenFeatOptions(before,feat).includes(record.extra))return;
 const spell=reviewedWardenSpell(record.extra,pc.level);if(!spell)return;
 const focusSpells=[...pc.focusSpells,spell],focusPointsMax=Math.min(3,pc.focusPointsMax+1);
 return {...pc,focusSpells,focusPointsMax,focusPointsCurrent:Math.min(pc.focusPointsCurrent,focusPointsMax),spellcasters:withWardenCaster(pc,focusSpells)};
}
function withWardenCaster(pc:CharacterSheet,spells:readonly SpellEntry[]):SpellcasterProfile[]{
 const spellcasters=[...pc.spellcasters];
 if(pc.className==='Ranger'&&spells.some(isWardenSpell)&&!spellcasters.some(s=>s.castingSource==='focus'&&s.tradition==='primal')){
  const rank=2,attack=pc.attributes.wis+pc.level+rank;
  spellcasters.push({castingSource:'focus',name:'Warden Spells (Primal)',tradition:'primal',castingType:'prepared',ability:'wis',proficiencyRank:rank,attackBonus:attack,spellDC:10+attack,slotsMax:{},slotsUsed:{},spells:[],preparedCantrips:[]});
 }
 return spellcasters;
}
const grants:readonly Grant[]=[
 {className:'Magus',featId:'feats:mzpLIuRQ81DCYdKU',name:'Force Fang',level:2,spellId:'spells:9mPEoOPN0AMuixIv',needs:'focus'},
 {className:'Magus',featId:'feats:ZlL18xGsa76isqkX',name:'Runic Impression',level:8,spellId:'spells:oOaEfsdVpgTXRhrY',needs:'focus'},
 {className:'Magus',featId:'feats:hJlLmjW0NNeV1Ous',name:"Conjurer's Countermeasure",level:6,spellId:'spells:rtisvvvhkpZPdgXc',needs:'focus'},
 {className:'Monk',featId:'feats:sNth17W3rRvtqjQp',name:'Ki Cutting Sight',level:6,spellId:'spells:jrlCEw9rqBi4qU6g',requiresSpell:['Inner Upheaval']},
 {className:'Monk',featId:'feats:UWG1USE0L2ZxEPiO',name:'Harmonize Self',level:4,spellId:'spells:qJZZdYBdNaWRJFER',needs:'qi'},
 {className:'Summoner',featId:'feats:2bCbfQ0KCSSYpg2q',name:'Unfetter Eidolon',level:1,spellId:'spells:hW9pgce6vTme61g1'},
 {className:'Summoner',featId:'feats:u5cPwhuCd3xTAlWl',name:'Extend Boost',level:1,spellId:'spells:CR8OKDbeFJoZbOCu'},
 {className:'Summoner',featId:'feats:DxcjEcxTbjlOA2C0',name:'Reinforce Eidolon',level:2,spellId:'spells:TYbCj4dgXDOZou9k',cantrip:true},
 {className:'Summoner',featId:'feats:YYTZFBT2WZMU14om',name:'Lifelink Surge',level:4,spellId:'spells:lOZhcvtej10TqlQm'},
 {className:'Bard',featId:'feats:jGTRRCqxn1FIBxE2',name:'Hymn of Healing',level:1,spellId:'spells:gSUQlTDYoLDGAsCP'},
 {className:'Bard',featId:'feats:sVjATEo8eqkAosNp',name:'Lingering Composition',level:1,spellId:'spells:irTdhxTixU9u9YUm',muse:'maestro muse'},
 {className:'Bard',featId:'feats:VToVEOxiyy53AcEp',name:"Loremaster's Etude",level:2,spellId:'spells:5Pc55FGGqVpIAJ62',muse:'enigma muse'},
 {className:'Bard',featId:'feats:FkN9QX1W2Iv56bkn',name:'Song of Strength',level:2,spellId:'spells:Xxdwkt0EEDgP1LGc',cantrip:true,muse:'warrior muse'},
 {className:'Bard',featId:'feats:eUXgY8W3fShlW7pd',name:'Uplifting Overture',level:2,spellId:'spells:f0Z5mqGA6Yu79B8x',cantrip:true,muse:'maestro muse'},
 {className:'Bard',featId:'feats:B0T6p3kcrOfSvLqQ',name:'Triple Time',level:4,spellId:'spells:c8R2fpk88fBwJ1ie',cantrip:true},
 {className:'Bard',featId:'feats:sahJHnojXO9eEXVE',name:'Rallying Anthem',level:4,spellId:'spells:bH0kPuf7UKxRvi2P',cantrip:true},
 {className:'Bard',featId:'feats:vWrGwqy4AhHMPz8V',name:'Dirge of Doom',level:6,spellId:'spells:1xLVcA8Y1onw7toT',cantrip:true},
 {className:'Bard',featId:'feats:FjuuX0vUWlYchRNM',name:'Fortissimo Composition',level:8,spellId:'spells:kF0rs9mCPvJGfAZE',muse:'maestro muse'},
 {className:'Bard',featId:'feats:0zSoSPwC4cpqRewj',name:'Song of Marching',level:6,spellId:'spells:LTUaK3smfm5eDiFK',cantrip:true},
 {className:'Champion',featId:'feats:TNpoEG0cUEAuSju7',name:'Sun Blade',level:4,spellId:'spells:pMTltbI3S3UIuFaR'},
 {className:'Champion',featId:'feats:jQ8JntOdBFHPw5S4',name:'Light of Revelation',level:4,spellId:'spells:ou56ShiFH7GWF8hX'},
 {className:'Ranger',featId:'feats:FhxkU6OftQeecpQW',name:'Heal Companion',level:1,spellId:'spells:KIV2LqzS5KtqOItV',needs:'companion'},
 {className:'Ranger',featId:'feats:y8VecqdECqyH1h6o',name:'Magic Hide',level:2,spellId:'spells:u2uSeH6YSbK1ajTy',needs:'warden'},
 {className:'Ranger',featId:'feats:Ea6Z5cxeBCCtPD5R',name:"Ranger's Bramble",level:6,spellId:'spells:KktHf7zIAWOr499h',requiresSpell:['Gravity Weapon','Heal Companion','Magic Hide','Snare Hopping','Animal Feature','Enlarge Companion',"Hunter's Luck",'Soothing Mist','Ephemeral Tracking']},
 {className:'Ranger',featId:'feats:BBN5G6epRWXGwZHv',name:'Masterful Warden',level:6,spellId:'spells:KktHf7zIAWOr499h',requiresSpell:['Gravity Weapon','Heal Companion','Magic Hide','Snare Hopping','Animal Feature','Enlarge Companion',"Hunter's Luck",'Soothing Mist','Ephemeral Tracking']},
 {className:'Ranger',featId:'feats:Tr2SnOE2WqFIIWIK',name:'Enlarge Companion',level:8,spellId:'spells:8rj45fKzCFcB0fxs',needs:'companion'},
 {className:'Ranger',featId:'feats:lIrPwGpJk9TldZ4c',name:'Snare Hopping',level:2,spellId:'spells:dDt8VFuLuhznT19v',needs:'snare'},
];

/** Reuse the existing focus list and spell resolver. The allocated class
 * slot, minimum level and published spell identity are required. Missing
 * feat source stamps are accepted for unambiguous acquired class feats. Focus cantrips must never add a Focus Point. */
export function appendClassFeatFocusGrants(className:string,level:number,feats:readonly ImportedFeat[],spells:SpellEntry[],context:{rangerCompanion?:boolean;bardMuses?:readonly string[];subclass?:string}={}):void{
 const advanced={source:'feats:5hUj7glY8YnO5sBI',name:'Advanced School Spell',className:'wizard',level:8};
 if(className==='Wizard'&&context.subclass&&feats.some(f=>f.slot&&f.name===advanced.name)&&ownsReviewedClassFeat({side:'pc',className,level,feats},advanced)){
  const row=wizardAdvancedSchoolSpells[wizardSchoolFeature(context.subclass)??''];
  if(row&&!isDniSpell(row[0],row[1])&&!spells.some(s=>s.publishedSpellSourceId===row[1])){
   const source=lookupCompendiumSpell(row[0]);
   if(source?.sourceId===row[1]&&source.t.includes('focus')){
    const spell=resolveSpellEntry(row[0],source.r,'focus',level,true);
    if(spell.publishedSpellSourceId===row[1]&&spell.isFocus&&spell.ruleStatus!=='custom')spells.push(spell);
   }
  }
 }
 // Advanced Bloodline (sorcerer 6): the advanced spell of the bloodline itself.
 const blood={source:'feats:eZrftEihfuJBldG5',name:'Advanced Bloodline',className:'sorcerer',level:6},advancedBlood=sorcererBloodline(className,context.subclass??'')?.advanced;
 if(advancedBlood&&feats.some(f=>f.slot&&f.name===blood.name)&&ownsReviewedClassFeat({side:'pc',className,level,feats},blood)&&!spells.some(s=>s.name===advancedBlood)){
  const source=lookupCompendiumSpell(advancedBlood);
  if(source?.t.includes('focus')&&!isDniSpell(source.n,source.sourceId)){
   const spell=resolveSpellEntry(source.n,source.r,'focus',level,true);
   if(spell.publishedSpellSourceId===source.sourceId&&spell.isFocus&&spell.ruleStatus!=='custom')spells.push(spell);
  }
 }
 for(const g of grants){
  if(g.className!==className||level<g.level||isDniFeat(g.name,g.featId)||isDniSpell(g.name,g.spellId))continue;
  if(!feats.some(f=>f.category==='Class'&&!!f.slot&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===g.featId)&&(!f.sourceLink||f.sourceLink.documentId===g.featId)&&f.name.trim().toLowerCase()===g.name.toLowerCase()&&f.level>=g.level&&f.level<=level))continue;
  if(spells.some(s=>s.name.toLowerCase()===g.name.toLowerCase()))continue;
  if(g.muse&&!context.bardMuses?.some(m=>m.trim().toLowerCase()===g.muse))continue;
  if(g.needs==='focus'&&!spells.some(s=>s.isFocus&&!s.isCantrip))continue;
  if(g.requiresSpell&&!spells.some(s=>s.isFocus&&!s.isCantrip&&g.requiresSpell!.includes(s.name)))continue;
  if(g.needs==='qi'&&!spells.some(s=>s.isFocus&&['Qi Rush','Inner Upheaval'].includes(s.name)))continue;
  if((g.needs==='companion'||g.needs==='warden')&&!context.rangerCompanion)continue;
  if(g.needs==='warden'&&!spells.some(isWardenSpell))continue;
  if(g.needs==='snare'&&(!spells.some(isWardenSpell)||!feats.some(f=>['Skill','General','Feature'].includes(f.category)&&f.level<=level&&f.name==='Snare Crafting'&&f.publishedFeatSourceId==='feats:DMetdzt1VJL2Y62i')))continue;
  const hit=lookupCompendiumSpell(g.name);
  if(hit?.sourceId!==g.spellId||hit.n!==g.name||Boolean(hit.t.includes('cantrip'))!==Boolean(g.cantrip))continue;
  const spell=resolveSpellEntry(g.name,g.cantrip?0:Math.max(1,hit.r),'focus',level,true);
  if(spell.publishedSpellSourceId!==g.spellId||!spell.isFocus||Boolean(spell.isCantrip)!==Boolean(g.cantrip)||spell.ruleStatus==='custom')continue;
  spells.push(spell);
 }
}

/** Apply the same acquired feat grants after native campaign advancement.
 * Preserve already-spent points; this is not daily preparation. */
export function reconcileClassFeatFocusGrants(pc:CharacterSheet):CharacterSheet{
 if(pc.source!=='builder')return pc;
 const focusSpells=[...pc.focusSpells];
 const primaryMuse=pc.className==='Bard'?pc.subclass??'':'';
 const recordedMuse=pc.creationRecord?.classChoices?.['Multifarious Muse'];
 const secondaryMuse=primaryMuse?resolveAdditionalMuse(primaryMuse,typeof recordedMuse==='string'?recordedMuse:undefined,pc.level,pc.feats):undefined;
 appendClassFeatFocusGrants(pc.className,pc.level,pc.feats,focusSpells,{rangerCompanion:pc.companions?.some(c=>c.kind==='animal_companion'),bardMuses:[primaryMuse,secondaryMuse??''],subclass:pc.subclass});
 if(focusSpells.length===pc.focusSpells.length)return pc;
 const additional=focusSpells.slice(pc.focusSpells.length).filter(s=>!s.isCantrip).length;
 const focusPointsMax=Math.min(3,pc.focusPointsMax+additional);
 const spellcasters=withWardenCaster(pc,focusSpells);
 return {...pc,focusSpells,spellcasters,focusPointsMax,focusPointsCurrent:Math.min(pc.focusPointsCurrent,focusPointsMax)};
}

export {grants as classFeatFocusGrantBindings};
