import type {CharacterSheet,ImportedFeat,ProficiencyRank,SpellcasterProfile,SpellEntry} from '../../../types/pf2e';
import featLinks from '../../../data/compendium/feats-source-links.json';
import {lookupCompendiumFeat,lookupCompendiumSpell,type CompendiumFeat} from '../../pf2eRulesCompendium';
import {resolveSpellEntry} from '../../pf2eCompendium';
import {isDniCompendiumFeat,isDniCompendiumSpell} from '../../compendium/contentDni';
import {advanceVerifiedCasterRank} from '../../characterSheetPresentation';

const blessed={name:'Blessed One Dedication',id:'feats:eBdajOzs8kiJDic2',tradition:'divine',ability:'cha'} as const;
const beast={name:'Beastmaster Dedication',id:'feats:wdmUH6hdat7jpEWt',tradition:'primal',ability:'cha'} as const;
const student={name:'Student of Perfection Dedication',id:'feats:eHjqNXgylSuvA887',tradition:'occult',ability:'wis'} as const;
const emissary={name:'Rivethun Emissary Dedication',id:'feats:H8w717IWBRyg8ugO',tradition:'divine',ability:'wis'} as const;
const cultivator={name:'Cultivator Dedication',id:'feats:nRyfLEs9JfEX2CTc',tradition:'occult',ability:'wis'} as const;
const stellarDancer={name:'Stellar Dancer Dedication',id:'feats:GWuNyc0Ad22mqHsI',tradition:'primal',ability:'cha'} as const;
const grants=[
 {name:emissary.name,id:emissary.id,level:2,root:emissary,spell:'Entreat Spirit',spellId:'spells:Yph1UqZU8vMc9bJG',rank:1},
 {name:blessed.name,id:blessed.id,level:2,root:blessed,spell:'Lay on Hands',spellId:'spells:zNN9212H2FGfM7VS',rank:1},
 {name:cultivator.name,id:cultivator.id,level:2,root:cultivator,spell:'Adapt Self',spellId:'spells:GUnw9YXaW3YyaCAU',rank:1},
 {name:'Blessed Sacrifice',id:'feats:NrCloSukzSUCprsM',level:4,root:blessed,spell:"Protector's Sacrifice",spellId:'spells:rQYob0QMJ0I1U2sU',rank:1},
 {name:'Heal Animal',id:'feats:OJxEF5FONTtEdbpP',level:4,root:beast,spell:'Heal Animal',spellId:'spells:Zmh4ynfnCtwKeAYl',rank:1},
 {name:'Spirit of the Beast',id:'feats:GTKzA1rfUtQwxvgz',level:4,root:beast,spell:'Spirit of the Beast',spellId:'spells:wgAsL86ji5hulh7x',rank:2},
 {name:'Perfect Strike',id:'feats:Y4gYfrxjSir2Enui',level:4,root:student,spell:'Perfect Strike',spellId:'spells:GQopUYTuhmtb7WMG',rank:2},
 {name:'Immortal Lightness',id:'feats:SrTb0JpENFZ0i0mO',level:4,root:cultivator,spell:'Athletic Rush',spellId:'spells:UGJzJRJDoonfWqqI',rank:1},
 {name:'Dance of the Guiding Lights',id:'feats:CzrVOO5h3mAEffu4',level:4,root:stellarDancer,spell:'Zenith Star',spellId:'spells:Yrek2Yd4k3DPC2zV',rank:1},
] as const;
type Grant=typeof grants[number];
type Owner={level:number;feats?:readonly ImportedFeat[]};
/** The fixed focus roots own distinct casting statistics even when another
 * focus source uses the same tradition and ability. Direct creation and
 * advancement use the same pinned root identity. */
export function fixedArchetypeFocusRootId(name:string,tradition:string,ability:string):string|undefined{
 return [blessed,beast,student,emissary,cultivator,stellarDancer].find(root=>root.name===name&&root.tradition===tradition&&root.ability===ability)?.id;
}
function owned(owner:Owner,name:string,id:string,min:number){
 const source=lookupCompendiumFeat(name);
 if(!source||source.sourceId!==id||source.l!==min||isDniCompendiumFeat(source))return;
 const rows=(owner.feats??[]).filter(f=>f.publishedFeatSourceId===id);
 if(rows.length!==1)return;
 const row=rows[0];
 return row.name===name&&row.category==='Archetype'&&!!row.slot&&Number.isSafeInteger(row.level)&&row.level>=min&&row.level<=owner.level&&
  (!row.sourceLink||row.sourceLink.documentId===id&&row.sourceLink.revision===featLinks.revision)?row:undefined;
}
function ownsGrant(owner:Owner,g:Grant){
 const root=owned(owner,g.root.name,g.root.id,2),feat=owned(owner,g.name,g.id,g.level);
 return root&&feat&&(g.id===g.root.id||root.level<=feat.level&&root.slot!==feat.slot)?feat:undefined;
}
export function isFixedArchetypeFocusGrant(feat:CompendiumFeat){
 return grants.some(g=>g.name===feat.n&&feat.t.includes('archetype')||g.id===feat.sourceId);
}
export function reviewedFocusDedication(feat:CompendiumFeat){
 return [blessed,emissary,cultivator].some(root=>feat.n===root.name&&feat.sourceId===root.id)&&!isDniCompendiumFeat(feat);
}
function focusPoolMatches(sc:SpellcasterProfile,g:Grant){
 return sc.castingSource==='focus'&&sc.archetypeDedicationSourceId===g.root.id&&sc.tradition===g.root.tradition&&sc.ability===g.root.ability&&
  sc.castingType==='prepared'&&!Object.values(sc.slotsMax).some(Boolean)&&!Object.values(sc.slotsUsed).some(Boolean)&&!sc.spells.length;
}
/** Source-bound stat pool for fixed archetype focus grants. This does not
 * change spell-specific targeting, reactions, or effect admission. */
export function archetypeFocusCasterIndex(owner:Owner&{spellcasters?:readonly SpellcasterProfile[]},spell:SpellEntry):number|undefined{
 const g=grants.find(g=>g.spellId===spell.publishedSpellSourceId&&g.spell===spell.name);
 if(!g||!spell.isFocus||!ownsGrant(owner,g))return;
 const pools=owner.spellcasters??[];
 const indices=pools.flatMap((sc,i)=>focusPoolMatches(sc,g)?[i]:[]);
 return indices.length===1?indices[0]:undefined;
}
export function applyFixedArchetypeFocusGrant(before:CharacterSheet,after:CharacterSheet,feat:CompendiumFeat):CharacterSheet|undefined{
 if(!isFixedArchetypeFocusGrant(feat))return after;
 const g=grants.find(g=>g.name===feat.n&&g.id===feat.sourceId&&g.level===feat.l);
 if(!g||isDniCompendiumFeat(feat)||before.source!=='builder'||after.source!=='builder'||before.level!==after.level||
  before.feats.some(f=>f.publishedFeatSourceId===g.id)||!ownsGrant(after,g))return;
 if(g.id!==g.root.id&&!owned(before,g.root.name,g.root.id,2))return;
 if(g.id===emissary.id&&((before.skills.diplomacy?.profRank??0)<2||(before.skills.religion?.profRank??0)<2))return;
 if(g.id===cultivator.id&&(before.skills.occultism?.profRank??0)<2)return;
 const source=lookupCompendiumSpell(g.spell);
 if(!source||source.sourceId!==g.spellId||!source.fo||source.r!==g.rank||isDniCompendiumSpell(source))return;
 if(before.focusSpells.some(s=>s.publishedSpellSourceId===g.spellId||s.name===g.spell))return;
 const spell=resolveSpellEntry(g.spell,g.rank,g.root.tradition,after.level,true);
 if(!spell.isFocus||spell.publishedSpellSourceId!==g.spellId||spell.ruleStatus==='custom')return;
 const max=before.focusPointsMax,current=before.focusPointsCurrent;
 if(typeof max!=='number'||typeof current!=='number'||!Number.isSafeInteger(max)||max<0||max>3||!Number.isSafeInteger(current)||current<0||current>max)return;
 const existing=after.spellcasters.filter(sc=>sc.archetypeDedicationSourceId===g.root.id);
 if(existing.length>1||existing.some(sc=>!focusPoolMatches(sc,g)))return;
 const ranks=after.spellcasters.map(sc=>advanceVerifiedCasterRank(sc,after.level,after.level,after.attributes[sc.ability],after.attributes[sc.ability],0));
 if(ranks.some(r=>r===undefined))return;
 const rank=Math.max(2,...ranks.map(r=>r??0)) as ProficiencyRank;
 const stat=(sc:SpellcasterProfile)=>({...sc,proficiencyRank:rank,attackBonus:after.attributes[sc.ability]+after.level+rank,spellDC:10+after.attributes[sc.ability]+after.level+rank});
 const pools=after.spellcasters.map(stat);
 if(!existing.length)pools.push(stat({name:g.root.name+' (Focus)',castingSource:'focus',archetypeDedicationSourceId:g.root.id,tradition:g.root.tradition,castingType:'prepared',ability:g.root.ability,proficiencyRank:rank,attackBonus:0,spellDC:0,slotsMax:{},slotsUsed:{},spells:[],preparedCantrips:[],preparationAccess:'known'}));
 const nextMax=g.id===emissary.id||g.id===cultivator.id||g.id==='feats:CzrVOO5h3mAEffu4'?Math.max(1,max):Math.min(3,max+1);
 const occ=after.skills.occultism;
 const skills=g.id===cultivator.id&&occ&&occ.profRank<4?{...after.skills,occultism:{...occ,profRank:4 as const,modifier:occ.modifier+4-occ.profRank}}:after.skills;
 return {...after,skills,spellcasters:pools,focusSpells:[...after.focusSpells,spell],focusPointsMax:nextMax,focusPointsCurrent:current+nextMax-max};
}

export {grants as fixedArchetypeFocusBindings};
