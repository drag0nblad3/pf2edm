import type {CharacterSheet,ImportedFeat,ChampionArmamentRune} from '../../types/pf2e';
import {SHIELD_CATALOG,WEAPON_CATALOG} from '../../data/characterBuilder/equipment';
import {projectBlessedShield,blessedArmamentFromNativeBase,championArmamentRunes,championArmamentRunesFor,withoutBlessing,ownsDevotedBlessing,CHAMPION_DEDICATION_ID,DEVOUT_BLESSING_ID} from '../rules/progression/champion';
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
 return blessingValues(pc);
}
const blessingValues=(pc:CharacterSheet):string[]=>[...(nativeBaseShield(pc)?['shield']:[]),'swiftness',...eligibleWeaponIds(pc).flatMap(id=>runesFor(pc,id).map(rune=>'armament:'+id+(rune==='Ghost Touch'?'':':'+rune)))];
export function settleChampionBlessing(before:CharacterSheet,staged:CharacterSheet,value:string):
 {character:CharacterSheet;child:ImportedFeat}|undefined{
 if(staged.id!==before.id||staged.level!==3||staged.className!=='Champion'||staged.championBlessing||
 !championBlessingOptions(before).includes(value))return;
 return blessingFor(staged,value,3,'Granted by Blessing of the Devoted');
}
function blessingFor(staged:CharacterSheet,value:string,level:number,summary:string):{character:CharacterSheet;child:ImportedFeat}|undefined{
 let character:CharacterSheet;
 let kind:keyof typeof children;
 if(value==='shield'){
  if(!nativeBaseShield(staged)||!staged.shield)return;
  kind='shield';character={...staged,shield:projectBlessedShield(staged.shield,staged.level),championBlessing:{kind:'shield'}};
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
 return {character,child:{id:'class-choice:'+BLESSING_PARENT+':'+source.id,name:source.name,category:'Feature',level,
 actions:'passive',ruleStatus:'resolved',publishedFeatSourceId:source.id,sourceBook:'Pathfinder Player Core 2',
 summary}};
}

/** Devout Blessing (Champion archetype 6): the same three blessings, picked by what the player reads. */
const spoken=(pc:CharacterSheet,value:string):string=>{
 if(value==='shield')return children.shield.name;
 if(value==='swiftness')return children.swiftness.name;
 const [id,rune='Ghost Touch']=value.slice('armament:'.length).split(':');
 return children.armament.name+': '+pc.weapons.find(w=>w.id===id)!.name+' — '+rune;
};
export function devoutBlessingOptions(pc:CharacterSheet):string[]{
 return pc.source!=='builder'||pc.className==='Champion'||pc.championBlessing||!pc.feats.some(f=>f.publishedFeatSourceId===CHAMPION_DEDICATION_ID)?[]:
  [...new Set(blessingValues(pc).map(v=>spoken(pc,v)))];
}
export function applyDevoutBlessing(pc:CharacterSheet,record:ImportedFeat):CharacterSheet|undefined{
 const value=record.extra&&devoutBlessingOptions(pc).includes(record.extra)?blessingValues(pc).find(v=>spoken(pc,v)===record.extra):undefined;
 const made=value&&blessingFor(pc,value,Math.max(6,record.level),'Granted by Devout Blessing');
 return made?{...made.character,feats:[...made.character.feats,made.child]}:undefined;
}
/** What a character created with Devout Blessing can pick, and the pick itself: the chosen blessing, else the first. */
export function createdBlessingOptions(pc:CharacterSheet):string[]{
 return pc.feats.some(f=>f.publishedFeatSourceId===DEVOUT_BLESSING_ID)?devoutBlessingOptions(withoutDevoutBlessing(pc)):[];
}
const withoutDevoutBlessing=(pc:CharacterSheet):CharacterSheet=>({...pc,championBlessing:undefined,
 shield:pc.shield&&pc.championBlessing?.kind==='shield'?withoutBlessing(pc.shield):pc.shield,
 weapons:pc.weapons.map(w=>w.propertyRunes.some(r=>r.grantedBy==='champion-blessing')?{...w,propertyRunes:w.propertyRunes.filter(r=>r.grantedBy!=='champion-blessing')}:w)});
export function withCreatedBlessing(pc:CharacterSheet,choice?:string):CharacterSheet{
 const row=pc.feats.find(f=>f.publishedFeatSourceId===DEVOUT_BLESSING_ID);
 if(!row||row.extra||pc.championBlessing)return pc;
 const options=devoutBlessingOptions(pc),extra=choice&&options.includes(choice)?choice:options[0];
 if(!extra)return pc;
 const record={...row,extra};
 return applyDevoutBlessing({...pc,feats:pc.feats.map(f=>f===row?record:f)},record)??pc;
}


/** Daily reassignment never consumes, transfers or strips a purchased rune.
 * Earlier sheets without explicit grant provenance are left unchanged. */
export function championArmamentDailyOptions(pc:CharacterSheet):{value:string;label:string}[]{
 const b=pc.championBlessing;
 if(pc.source!=='builder'||!ownsDevotedBlessing(pc)||b?.kind!=='armament'||!b.grantTracked||
 !pc.feats.some(f=>f.category==='Feature'&&(f.level===3||pc.className!=='Champion')&&f.name==='Blessed Armament'&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===children.armament.id)))return [];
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
