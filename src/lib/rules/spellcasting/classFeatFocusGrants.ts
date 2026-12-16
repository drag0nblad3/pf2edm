import type {CharacterSheet,ImportedFeat,SpellEntry,SpellcasterProfile} from '../../../types/pf2e';
import {lookupCompendiumSpell} from '../../pf2eRulesCompendium';
import {resolveSpellEntry} from '../../pf2eCompendium';
import {isDniFeat,isDniSpell} from '../../compendium/contentDni';
import {resolveAdditionalMuse} from './bardAcquisition';

// Exact published feat-to-spell acquisition edges from the pinned Foundry
// archive. This table does not implement spell effects or authorize casting
// a spell outside its existing native runtime/targeting restrictions.
type Grant={className:string;featId:string;name:string;level:number;spellId:string;cantrip?:boolean;muse?:string;needs?:'focus'|'qi'|'companion'|'warden';requiresSpell?:readonly string[]};
const grants:readonly Grant[]=[
 {className:'Magus',featId:'feats:mzpLIuRQ81DCYdKU',name:'Force Fang',level:2,spellId:'spells:9mPEoOPN0AMuixIv',needs:'focus'},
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
 {className:'Bard',featId:'feats:0zSoSPwC4cpqRewj',name:'Song of Marching',level:6,spellId:'spells:LTUaK3smfm5eDiFK',cantrip:true},
 {className:'Champion',featId:'feats:TNpoEG0cUEAuSju7',name:'Sun Blade',level:4,spellId:'spells:pMTltbI3S3UIuFaR'},
 {className:'Champion',featId:'feats:jQ8JntOdBFHPw5S4',name:'Light of Revelation',level:4,spellId:'spells:ou56ShiFH7GWF8hX'},
 {className:'Ranger',featId:'feats:FhxkU6OftQeecpQW',name:'Heal Companion',level:1,spellId:'spells:KIV2LqzS5KtqOItV',needs:'companion'},
 {className:'Ranger',featId:'feats:y8VecqdECqyH1h6o',name:'Magic Hide',level:2,spellId:'spells:u2uSeH6YSbK1ajTy',needs:'warden'},
 {className:'Ranger',featId:'feats:Ea6Z5cxeBCCtPD5R',name:"Ranger's Bramble",level:6,spellId:'spells:KktHf7zIAWOr499h',requiresSpell:['Gravity Weapon','Heal Companion','Magic Hide','Snare Hopping','Animal Feature','Enlarge Companion',"Hunter's Luck",'Soothing Mist','Ephemeral Tracking']},
];

/** Reuse the existing focus list and spell resolver. The allocated class
 * slot, minimum level and published spell identity are required. Missing
 * feat source stamps are accepted for unambiguous acquired class feats. Focus cantrips must never add a Focus Point. */
export function appendClassFeatFocusGrants(className:string,level:number,feats:readonly ImportedFeat[],spells:SpellEntry[],context:{rangerCompanion?:boolean;bardMuses?:readonly string[]}={}):void{
 for(const g of grants){
  if(g.className!==className||level<g.level||isDniFeat(g.name,g.featId)||isDniSpell(g.name,g.spellId))continue;
  if(!feats.some(f=>f.category==='Class'&&!!f.slot&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===g.featId)&&(!f.sourceLink||f.sourceLink.documentId===g.featId)&&f.name.trim().toLowerCase()===g.name.toLowerCase()&&f.level>=g.level&&f.level<=level))continue;
  if(spells.some(s=>s.name.toLowerCase()===g.name.toLowerCase()))continue;
  if(g.muse&&!context.bardMuses?.some(m=>m.trim().toLowerCase()===g.muse))continue;
  if(g.needs==='focus'&&!spells.some(s=>s.isFocus&&!s.isCantrip))continue;
  if(g.requiresSpell&&!spells.some(s=>s.isFocus&&!s.isCantrip&&g.requiresSpell!.includes(s.name)))continue;
  if(g.needs==='qi'&&!spells.some(s=>s.isFocus&&['Qi Rush','Inner Upheaval'].includes(s.name)))continue;
  if((g.needs==='companion'||g.needs==='warden')&&!context.rangerCompanion)continue;
  if(g.needs==='warden'&&!spells.some(s=>s.isFocus&&['Gravity Weapon','Heal Companion'].includes(s.name)))continue;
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
 appendClassFeatFocusGrants(pc.className,pc.level,pc.feats,focusSpells,{rangerCompanion:pc.companions?.some(c=>c.kind==='animal_companion'),bardMuses:[primaryMuse,secondaryMuse??'']});
 if(focusSpells.length===pc.focusSpells.length)return pc;
 const additional=focusSpells.slice(pc.focusSpells.length).filter(s=>!s.isCantrip).length;
 const focusPointsMax=Math.min(3,pc.focusPointsMax+additional);
 const spellcasters=[...pc.spellcasters];
 if(pc.className==='Ranger'&&focusSpells.some(s=>['Gravity Weapon','Heal Companion','Magic Hide'].includes(s.name))&&!spellcasters.some(s=>s.castingSource==='focus'&&s.tradition==='primal')){
  const rank=2,attack=pc.attributes.wis+pc.level+rank;
  const caster:SpellcasterProfile={castingSource:'focus',name:'Warden Spells (Primal)',tradition:'primal',castingType:'prepared',ability:'wis',proficiencyRank:rank,attackBonus:attack,spellDC:10+attack,slotsMax:{},slotsUsed:{},spells:[],preparedCantrips:[]};
  spellcasters.push(caster);
 }
 return {...pc,focusSpells,spellcasters,focusPointsMax,focusPointsCurrent:Math.min(pc.focusPointsCurrent,focusPointsMax)};
}

export {grants as classFeatFocusGrantBindings};
