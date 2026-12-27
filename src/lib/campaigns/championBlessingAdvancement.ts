import type {CharacterSheet,ImportedFeat,ChampionArmamentRune} from '../../types/pf2e';
import {SHIELD_CATALOG,WEAPON_CATALOG} from '../../data/characterBuilder/equipment';
import {projectBlessedShield,blessedArmamentFromNativeBase,championArmamentRunes,championArmamentRunesFor} from '../rules/progression/champion';
import {acquiredCatalogWeapon} from '../inventoryWeapon';
import {classLevelFeatureRequirements} from '../characterSourceFacts';

export const BLESSING_PARENT='class-features:ERwuazupczhUSZ73';
const children={
 shield:{id:'class-features:QQP0mu0cyWIwNUh9',name:'Blessed Shield'},
 armament:{id:'class-features:EtltLdiy9kNfHU0c',name:'Blessed Armament'},
 swiftness:{id:'class-features:Z6E1O8X7CFcyczB1',name:'Blessed Swiftness'},
} as const;
type Requirement=NonNullable<ReturnType<typeof classLevelFeatureRequirements>>[number];
/** Exact archived ChoiceSet -> GrantItem edge. This is a bounded adapter for
 * already implemented blessing effects, not a generic inferred grant. */
export function blessingChoiceEdge(g:Requirement):boolean{
 return g.sourceId===BLESSING_PARENT&&g.identityResolved&&g.level===3&&g.choices.length===1&&
 g.choices[0].flag==='blessing'&&g.grants.length===1&&g.grants[0].uuid==='{item|flags.system.rulesSelections.blessing}';
}
function nativeBaseShield(pc:CharacterSheet):boolean{
 const s=pc.shield;
 return !!s&&SHIELD_CATALOG.some(d=>d.name===s.name&&d.acBonus===s.acBonus&&d.hardness===s.hardness&&d.maxHp===s.maxHp&&d.acBonus>0)&&
 Number.isFinite(s.currentHp)&&s.currentHp>=0&&s.currentHp<=s.maxHp&&
 (s.brokenThreshold===undefined||s.brokenThreshold===Math.floor(s.maxHp/2));
}
function eligibleWeaponIds(pc:CharacterSheet):string[]{
 return pc.weapons.filter(w=>{
  if(pc.weapons.filter(other=>other.id===w.id).length!==1)return false;
  const links=pc.inventory?.filter(i=>i.linkedWeaponId===w.id)??[];
  if(links.length>1||links.some(i=>i.category!=='weapon'||i.quantity!==1||i.carryState==='dropped'))return false;
  const native=WEAPON_CATALOG.find(d=>w.id==='wpn-b-'+d.id&&d.category!=='unarmed');
  if(native)return true;
  // Purchased/looted mundane weapons must have a unique physical inventory
  // link and a verified catalog/source identity, not merely an attack label.
  const owned=links[0],catalog=acquiredCatalogWeapon(pc,w);
  return !!owned&&!!catalog&&catalog.category!=='unarmed'&&
   w.id==='wpn-inv-'+owned.id&&!!w.equipmentSourceId&&owned.equipmentSourceId===w.equipmentSourceId&&
   w.weaponCategory===catalog.category&&w.group===catalog.group;
 }).map(w=>w.id);
}
const runesFor=(pc:CharacterSheet,weaponId:string)=>championArmamentRunesFor(pc.weapons.find(w=>w.id===weaponId)!);
/** Restrict equipment-dependent choices to reviewed native equipment shapes.
 * Swiftness remains available without an item. Offer only executable runes. */
export function championBlessingOptions(pc:CharacterSheet):string[]{
 if(pc.source!=='builder'||pc.className!=='Champion'||pc.level!==2||pc.championBlessing)return [];
 return [...(nativeBaseShield(pc)?['shield']:[]),'swiftness',...eligibleWeaponIds(pc).flatMap(id=>runesFor(pc,id).map(rune=>'armament:'+id+(rune==='Ghost Touch'?'':':'+rune)))];
}
export function settleChampionBlessing(before:CharacterSheet,staged:CharacterSheet,value:string):
 {character:CharacterSheet;child:ImportedFeat}|undefined{
 if(staged.id!==before.id||staged.level!==3||staged.className!=='Champion'||staged.championBlessing||
 !championBlessingOptions(before).includes(value))return;
 let character:CharacterSheet;
 let kind:keyof typeof children;
 if(value==='shield'){
  if(!nativeBaseShield(staged)||!staged.shield)return;
  kind='shield';character={...staged,shield:projectBlessedShield(staged.shield,3),championBlessing:{kind:'shield'}};
 }else if(value==='swiftness'){
  kind='swiftness';character={...staged,championBlessing:{kind:'swiftness'}};
 }else{
  const [weaponId,runeName='Ghost Touch']=value.slice('armament:'.length).split(':');
  const rune=championArmamentRunes.find(r=>r===runeName);
  if(!rune||!eligibleWeaponIds(staged).includes(weaponId)||!runesFor(staged,weaponId).includes(rune))return;
  kind='armament';character={...staged,weapons:staged.weapons.map(w=>w.id===weaponId?blessedArmamentFromNativeBase(w,rune):w),
   championBlessing:{kind:'armament',weaponId,rune,grantTracked:true}};
 }
 const source=children[kind];
 return {character,child:{id:'class-choice:'+BLESSING_PARENT+':'+source.id,name:source.name,category:'Feature',level:3,
 actions:'passive',ruleStatus:'resolved',publishedFeatSourceId:source.id,sourceBook:'Pathfinder Player Core 2',
 summary:'Granted by Blessing of the Devoted'}};
}

/** Daily reassignment never consumes, transfers or strips a purchased rune.
 * Earlier sheets without explicit grant provenance are left unchanged. */
export function championArmamentDailyOptions(pc:CharacterSheet):{value:string;label:string}[]{
 const b=pc.championBlessing;
 if(pc.source!=='builder'||pc.className!=='Champion'||pc.level<3||b?.kind!=='armament'||!b.grantTracked||
 !pc.feats.some(f=>f.category==='Feature'&&f.level===3&&f.name==='Blessed Armament'&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===children.armament.id)))return [];
 const marks=pc.weapons.flatMap(w=>w.propertyRunes.filter(r=>r.grantedBy==='champion-blessing').map(r=>({weaponId:w.id,rune:r.name})));
 if(marks.length>1||marks.some(m=>m.weaponId!==b.weaponId||m.rune!==b.rune))return [];
 return eligibleWeaponIds(pc).flatMap(id=>runesFor(pc,id).map(rune=>({value:JSON.stringify([id,rune]),label:pc.weapons.find(w=>w.id===id)!.name+' — '+rune})));
}
export function settleChampionArmamentDaily(pc:CharacterSheet,value:string):CharacterSheet|undefined{
 if(!championArmamentDailyOptions(pc).some(o=>o.value===value))return;
 const [weaponId,rune]=JSON.parse(value) as [string,ChampionArmamentRune];
 const weapons=pc.weapons.map(w=>{
  const clean={...w,propertyRunes:w.propertyRunes.filter(r=>r.grantedBy!=='champion-blessing')};
  return w.id===weaponId?blessedArmamentFromNativeBase(clean,rune):clean;
 });
 return {...pc,weapons,championBlessing:{kind:'armament',weaponId,rune,grantTracked:true}};
}
