import type {CharacterSheet,ImportedFeat} from '../../types/pf2e';
import {SHIELD_CATALOG,WEAPON_CATALOG} from '../../data/characterBuilder/equipment';
import {blessedShieldFromNativeBase,blessedArmamentFromNativeBase} from '../rules/progression/champion';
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
 return pc.weapons.filter(w=>WEAPON_CATALOG.some(d=>w.id==='wpn-b-'+d.id&&d.category!=='unarmed')&&
 pc.weapons.filter(other=>other.id===w.id).length===1).map(w=>w.id);
}
/** Restrict equipment-dependent choices to reviewed native equipment shapes.
 * Swiftness remains available without an item. Ghost Touch is the supported
 * existing armament rune choice; other rune selections need a wider adapter. */
export function championBlessingOptions(pc:CharacterSheet):string[]{
 if(pc.source!=='builder'||pc.className!=='Champion'||pc.level!==2||pc.championBlessing)return [];
 return [...(nativeBaseShield(pc)?['shield']:[]),'swiftness',...eligibleWeaponIds(pc).map(id=>'armament:'+id)];
}
export function settleChampionBlessing(before:CharacterSheet,staged:CharacterSheet,value:string):
 {character:CharacterSheet;child:ImportedFeat}|undefined{
 if(staged.id!==before.id||staged.level!==3||staged.className!=='Champion'||staged.championBlessing||
 !championBlessingOptions(before).includes(value))return;
 let character:CharacterSheet;
 let kind:keyof typeof children;
 if(value==='shield'){
  if(!nativeBaseShield(staged)||!staged.shield)return;
  kind='shield';character={...staged,shield:blessedShieldFromNativeBase(staged.shield,3),championBlessing:{kind:'shield'}};
 }else if(value==='swiftness'){
  kind='swiftness';character={...staged,championBlessing:{kind:'swiftness'}};
 }else{
  const weaponId=value.slice('armament:'.length);
  if(!eligibleWeaponIds(staged).includes(weaponId))return;
  kind='armament';character={...staged,weapons:staged.weapons.map(w=>w.id===weaponId?blessedArmamentFromNativeBase(w):w),
   championBlessing:{kind:'armament',weaponId,rune:'Ghost Touch'}};
 }
 const source=children[kind];
 return {character,child:{id:'class-choice:'+BLESSING_PARENT+':'+source.id,name:source.name,category:'Feature',level:3,
 actions:'passive',ruleStatus:'resolved',publishedFeatSourceId:source.id,sourceBook:'Pathfinder Player Core 2',
 summary:'Granted by Blessing of the Devoted'}};
}
