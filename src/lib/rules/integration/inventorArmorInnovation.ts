import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import type {CharacterSheet,Combatant,ImportedFeat,InventoryItemEntry} from '../../../types/pf2e';
import {ownsClassChoice} from '../imports/classChoiceAuthority';
import type {NumericModifier} from '../resolution/modifiers';
import {lookupEquipment,mundaneArmorRecord} from '../../equipmentCompendium';

export const MANIFOLD_MODIFICATIONS='feats:4osf0dNeZ19KBoTb';
export const ARMOR_INNOVATION='class-features:fpwtpm8pdwO1I6MO';
export const HARMONIC_OSCILLATOR='class-features:dsy2w4LfjMIWgy5D';
const parent='class-features:jIAgXe2FetAKBwt7';
export const innovationSuits=[
 {id:'equipment:N42lmp3Ft6EsSvzg',name:'Power Suit'},
 {id:'equipment:56CTZheeNhNPpLo1',name:'Subterfuge Suit'},
] as const;
/** Exact level-one choices, with data for the already supported resistance
 * and typed-statistic primitives. Restricted suits are explicit. */
type ArmorModification={id:string;name:string;suit?:string;resistance?:{types:string[];base:number;overdriveBonus?:number;otherworldly?:true};modifier?:{selector:string;type:'status'|'circumstance';base:number;overdrive:number;master?:number}};
export const armorModifications:readonly ArmorModification[]=[
 {id:HARMONIC_OSCILLATOR,name:'Harmonic Oscillator',resistance:{types:['force','sonic'],base:3,overdriveBonus:2}},
 {id:'class-features:xndlv9T3JgYYUtf8',name:'Metallic Reactance',resistance:{types:['acid','electricity'],base:3,overdriveBonus:2}},
 {id:'class-features:5Xj38QeMKcFdrzqH',name:'Phlogistonic Regulator',resistance:{types:['cold','fire'],base:0,overdriveBonus:2}},
 {id:'class-features:sTWY6PLqr1X7icgZ',name:'Speed Boosters',modifier:{selector:'land-speed',type:'status',base:5,overdrive:10}},
 {id:'class-features:OkxoJWrOXhM25mhi',name:'Muscular Exoskeleton',suit:innovationSuits[0].id,modifier:{selector:'athletics',type:'circumstance',base:0,overdrive:1,master:2}},
 {id:'class-features:X3TtVdNhrydeQ3SX',name:'Subtle Dampeners',suit:innovationSuits[1].id,modifier:{selector:'stealth',type:'circumstance',base:0,overdrive:1,master:2}},
 {id:'class-features:jHE4fPwU0sSIAjMo',name:'Otherworldly Protection',resistance:{types:['spirit'],base:3,otherworldly:true}},
];
export const armorBreakthroughParent='class-features:78HIjRbGoONMpF31',armorRevolutionParent='class-features:tXbadIT3LzwuSR19';
type ArmorUpgrade={id:string;name:string;suit?:string;physical?:string;initial?:readonly string[];breakthrough?:readonly string[];selectionLabel?:string;extra?:string};
const ENHANCED_RESISTANCE='class-features:T3742fu7oIM3W6Gz';
const armorPhysical:readonly ArmorUpgrade[]=[
 {id:'class-features:svGLZdD4PF7miAKA',name:'Dense Plating',physical:'slashing'},
 {id:'class-features:hwqaS9m2RwGe0kJk',name:'Layered Mesh',physical:'piercing'},
 {id:'class-features:SRS8102DGTzJ4NmC',name:'Tensile Absorption',physical:'bludgeoning'}
];
const energyInitial=armorModifications.filter(m=>m.resistance&&!m.resistance.otherworldly).map(m=>m.id);
const breakthroughUpgrades:readonly ArmorUpgrade[]=[
 ...armorPhysical,
 {id:'class-features:T3742fu7oIM3W6Gz',name:'Enhanced Resistance',initial:armorModifications.filter(m=>m.resistance).map(m=>m.id)},
 {id:'class-features:V5qmKLmI3RL68RGb',name:'Hyper Boosters',initial:['class-features:sTWY6PLqr1X7icgZ']},
 {id:'class-features:ySkTxnoNuDluk6Cb',name:'Antimagic Plating'}
];
const revolutionaryUpgrades:readonly ArmorUpgrade[]=[
 ...breakthroughUpgrades,
 {id:'class-features:vUt71oX9QNLAUmZn',name:'Energy Barrier',initial:energyInitial},
 {id:'class-features:82rxCGBb5qf9fwbp',name:'Incredible Resistance',breakthrough:armorPhysical.map(m=>m.id)},
 {id:'class-features:8jELNQUBMAXUj3zR',name:'Physical Protections',breakthrough:armorPhysical.map(m=>m.id)}
];
type ArmorChoiceRecord=Pick<ImportedFeat,'publishedFeatSourceId'|'extra'>;
export function armorProgressionChoices(owned:readonly ArmorChoiceRecord[],level:number){
 const ids=new Set(owned.map(f=>f.publishedFeatSourceId));
 if(!ids.has(ARMOR_INNOVATION))return [];
 const suits=owned.filter(f=>f.publishedFeatSourceId===ARMOR_INNOVATION);
 const suit=suits.length===1?suits[0].extra:undefined;
 const extraRows=owned.filter(f=>f.publishedFeatSourceId===MANIFOLD_MODIFICATIONS);
 const extra=extraRows.length===1?armorModifications.find(m=>m.name===extraRows[0].extra&&(!m.suit||m.suit===suit)):undefined;
 if(extra)ids.add(extra.id);
 const priorResistance=armorModifications.filter(m=>m.resistance&&ids.has(m.id));
 // Both later slots admit unused initial modifications. Multiple eligible
 // Enhanced Resistance recipients require a choice carried by the same
 // published feature grant, not another invented source or a global flag.
 const available:readonly ArmorUpgrade[]=level===7?[...breakthroughUpgrades,...armorModifications]:level===15?[...revolutionaryUpgrades,...armorModifications]:[];
 return available.filter(m=>!ids.has(m.id)&&(!m.suit||m.suit===suit)&&(!m.initial||m.initial.some(id=>ids.has(id)))&&(!m.breakthrough||m.breakthrough.some(id=>ids.has(id)))).flatMap(m=>m.id!==ENHANCED_RESISTANCE||priorResistance.length===1?[m]:priorResistance.map(recipient=>({...m,selectionLabel:m.name+' — '+recipient.name,extra:recipient.id})));
}
function acquiredArmorUpgrade(a:Owner,level:7|15){
 if(!chosenSuit(a))return;
 const parentId=level===7?armorBreakthroughParent:armorRevolutionParent;
 // Exclude the current edge's own selection from the prerequisite inventory.
 const candidates=armorProgressionChoices((a.feats??[]).filter(f=>f.level<level),level).filter(m=>{
  if(!ownsClassChoice(a,{className:'Inventor',level,parentId,choiceId:m.id}))return false;
  const rows=a.feats?.filter(f=>f.level===level&&f.publishedFeatSourceId===m.id)??[];
  return rows.length===1&&rows[0].extra===m.extra;
 });
 return candidates.length===1?candidates[0]:undefined;
}
type Owner={id:string;className?:string;level:number;feats?:readonly ImportedFeat[]};
function chosenSuit(a:Owner){
 const picks=a.feats?.filter(f=>f.publishedFeatSourceId===ARMOR_INNOVATION&&f.level===1&&f.actions==='passive')??[];
 const suit=picks.length===1?innovationSuits.find(s=>s.id===picks[0].extra):undefined;
 if(!suit)return;
 const mods=armorModifications.filter(m=>ownsClassChoice(a,{className:'Inventor',level:1,parentId:parent,choiceId:ARMOR_INNOVATION,action:{id:m.id,cost:'passive'}}));
 if(mods.length!==1||mods[0].suit&&mods[0].suit!==suit.id)return;
 return {suit,modification:mods[0]};
}
export function innovationArmorCatalog(a:Owner){
 const suit=chosenSuit(a)?.suit,record=suit&&lookupEquipment(suit.id);
 return record?.l===0&&record.ra==='unique'&&record.category==='medium'?mundaneArmorRecord(record):undefined;
}
export function initialArmorInnovation(pc:CharacterSheet):CharacterSheet{
 if(pc.source!=='builder')return pc;
 const suit=innovationArmorCatalog(pc);
 if(!suit)return pc;
 const rows=pc.inventory?.filter(i=>i.category==='armor'&&i.equipmentSourceId===suit.id&&i.carryState==='worn'&&i.quantity===1)??[];
 if(rows.length!==1)return pc;
 return {...pc,armorInnovationItemId:rows[0].id,inventory:pc.inventory?.map(i=>i.id===rows[0].id?{...i,armorRunes:{potency:0,resilient:0}}:i)};
}
export function ownedArmorInnovation(pc:CharacterSheet):InventoryItemEntry|undefined{
 const suit=innovationArmorCatalog(pc),rows=pc.inventory?.filter(i=>i.id===pc.armorInnovationItemId)??[];
 return suit&&rows.length===1&&rows[0].equipmentSourceId===suit.id&&rows[0].quantity===1&&rows[0].category==='armor'&&rows[0].carryState!=='dropped'?rows[0]:undefined;
}
export function wornArmorInnovationId(a:Combatant):string|undefined{
 const suit=innovationArmorCatalog(a);
 return a.side==='pc'&&!a.masterCombatantId&&suit&&a.armorCheck?.sourceId===suit.id&&a.armorCheck.grantedItemId?a.armorCheck.grantedItemId:undefined;
}
/** A second initial modification is a persisted feat choice, not an
 * inferred free modification. Use the same legal suit/modification catalog. */
export function manifoldArmorOptions(a:Owner):string[]{
 const armor=chosenSuit(a);
 if(a.className?.toLowerCase()!=='inventor'||a.level<8||!armor)return [];
 const breakthrough=acquiredArmorUpgrade(a,7);
 return armorModifications.filter(m=>m.id!==armor.modification.id&&m.id!==breakthrough?.id&&(!m.suit||m.suit===armor.suit.id)).map(m=>m.name);
}
function manifoldArmorModification(a:Owner):ArmorModification|undefined{
 if(!ownsReviewedClassFeat({...a,side:'pc'},{source:MANIFOLD_MODIFICATIONS,name:'Manifold Modifications',className:'inventor',level:8}))return;
 const rows=(a.feats??[]).filter(f=>f.publishedFeatSourceId===MANIFOLD_MODIFICATIONS);
 const row=rows.length===1?rows[0]:undefined;
 if(!row?.slot||!row.extra||!manifoldArmorOptions(a).includes(row.extra))return;
 return armorModifications.find(m=>m.name===row.extra);
}
function activeArmorModifications(a:Owner,b:ArmorUpgrade|undefined,r:ArmorUpgrade|undefined):ArmorModification[]{
 const initial=chosenSuit(a)?.modification;
 if(!initial)return [];
 const extra=manifoldArmorModification(a);
 return [initial,...armorModifications.filter(m=>m.id===b?.id||m.id===r?.id||m.id===extra?.id)];
}
export function innovationArmorResistances(a:Combatant,overdriveActive=false):{type:string;value:number}[]{
 if(!wornArmorInnovationId(a))return [];
 const b=acquiredArmorUpgrade(a,7),r=acquiredArmorUpgrade(a,15);
 const mods=activeArmorModifications(a,b,r);
 // A later initial resistance does not change the recipient of an
 // already acquired Enhanced Resistance.
 const enhanced=b?.id===ENHANCED_RESISTANCE?b.extra??mods[0]?.id:r?.id===ENHANCED_RESISTANCE?r.extra??mods.find(m=>m.resistance)?.id:undefined;
 const half=Math.floor(a.level/2),rows:{type:string;value:number}[]=[];
 for(const m of mods){
  const resistance=m.resistance;
  if(!resistance)continue;
  const value=resistance.base+(m.id===enhanced?a.level:half)+(overdriveActive?(resistance.overdriveBonus??0):0);
  const types=[...resistance.types];
  if(resistance.otherworldly){
   types.push(a.voidHealing?'vitality':'void');
   const sanctification=a.armorCheck?.wearerSanctification;
   if(sanctification==='holy')types.push('unholy');
   if(sanctification==='unholy')types.push('holy');
  }
  if(value>0)rows.push(...types.map(type=>({type,value})));
 }
 if(r?.physical)rows.push({type:r.physical,value:half});
 if(b?.physical)rows.push({type:b.physical,value:r?.id==='class-features:82rxCGBb5qf9fwbp'?a.level:half});
 if(r?.id==='class-features:8jELNQUBMAXUj3zR')rows.push(...['bludgeoning','piercing','slashing','bleed'].map(type=>({type,value:half})));
 if(r?.id==='class-features:vUt71oX9QNLAUmZn')rows.push(...['acid','cold','electricity','fire','force','sonic','vitality','void'].map(type=>({type,value:half+2})));
 return rows;
}
export function innovationArmorSpellDefense(a:Combatant,actualSpell:boolean):NumericModifier[]{
 if(!actualSpell||!wornArmorInnovationId(a))return [];
 const upgrade=[acquiredArmorUpgrade(a,7),acquiredArmorUpgrade(a,15)].find(u=>u?.id==='class-features:ySkTxnoNuDluk6Cb');
 return upgrade?[{source:upgrade.id,type:'circumstance',value:1}]:[];
}
/** Same typed modifier pipeline as other live statistic contributions. */
export function innovationArmorModifiers(a:Combatant,selector:string,overdriveActive=false):NumericModifier[]{
 if(!wornArmorInnovationId(a))return [];
 const b=acquiredArmorUpgrade(a,7),r=acquiredArmorUpgrade(a,15);
 const upgrade=[b,r].find(u=>u?.id==='class-features:V5qmKLmI3RL68RGb');
 if(selector==='land-speed'&&upgrade)return [{source:upgrade.id,type:'status',value:overdriveActive?(a.skillRanks?.crafting??0)>=8?30:20:10}];
 const m=activeArmorModifications(a,b,r).find(m=>m.modifier?.selector===selector),rule=m?.modifier;
 if(!m||!rule)return [];
 const value=overdriveActive?(rule.master!==undefined&&(a.skillRanks?.crafting??0)>=6?rule.master:rule.overdrive):rule.base;
 return value?[{source:m.id,type:rule.type,value}]:[];
}
