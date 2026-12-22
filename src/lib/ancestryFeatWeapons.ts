import {resolveVersatileChoices,VERSATILE_ATTACKS,type VersatileChoices} from './versatileHeritageChoices';
import {ancestryIdentity,matchesAncestryFeat} from './ancestryFeatSlots';
import type {ImportedFeat,ProficiencyRank,AttributeKey,WeaponAttack,WeaponGroup,DamageComponent} from '../types/pf2e';
import {hasNativeAncestryFeat,ownedFixedAncestrySource,fixedMorphicStrike,chosenNaturalStrikes} from './ancestryAcquisition';
import fixedStrikeCatalog from '../data/compendium/ancestry-fixed-strikes.json';
import {projectAncestryNaturalUpgrade,projectDraconicNaturalUpgrade} from './ancestryNaturalWeapons';
import {rangedAncestryStrikeSpecs} from './ancestryRangedStrikes';

type StrikeSpec={id:string;name:string;die:number;type:string;traits:string[];range?:number;reach?:number;materials?:string[];group?:WeaponGroup;damageComponents?:DamageComponent[]};
const strikeRows:readonly {feats:readonly string[];strike:StrikeSpec;heritageTrait?:string}[]=[
 {feats:['Tusks (Orc)','Tusks'],strike:{id:'tusks',name:'Tusks',die:6,type:'piercing',traits:['finesse','unarmed']}},
 {feats:['Saber Teeth'],strike:{id:'saber-teeth',name:'Jaws',die:6,type:'piercing',traits:['unarmed']}},
 {feats:['Seedpod'],strike:{id:'seedpod',name:'Seedpod',die:4,type:'bludgeoning',traits:['manipulate','unarmed'],range:30}},
 {feats:['Hag Claws'],heritageTrait:'changeling',strike:{id:'hag-claws',name:'Claw',die:4,type:'slashing',traits:['agile','finesse','unarmed']}},
 {feats:['Slag May'],heritageTrait:'changeling',strike:{id:'slag-may-claw',name:'Claw',die:6,type:'slashing',traits:['grapple','unarmed'],materials:['cold-iron']}},
 {feats:['Fangs'],heritageTrait:'dhampir',strike:{id:'dhampir-fangs',name:'Fangs',die:6,type:'piercing',traits:['grapple','unarmed']}},
 {feats:['Tusks (Half-Orc)'],heritageTrait:'dromaar',strike:{id:'dromaar-tusks',name:'Jaws',die:6,type:'piercing',traits:['unarmed']}},
 {feats:['Smashing Tail'],heritageTrait:'nephilim',strike:{id:'nephilim-tail',name:'Tail',die:6,type:'bludgeoning',traits:['sweep','unarmed']}},
];
export function ancestryFeatWeapons(feats:readonly ImportedFeat[],level:number,mods:Record<AttributeKey,number>,rank:ProficiencyRank,spec:number,thief=false,ancestry='',heritage='',choices?:VersatileChoices):WeaponAttack[]{
 const selected=resolveVersatileChoices(heritage,feats,choices).choices;
 const chosen: {strike:StrikeSpec}[]=chosenNaturalStrikes(feats,level,ancestryIdentity(ancestry),selected,ancestryIdentity(heritage));
 for(const [name,pick] of [['Draconic Aspect',selected.draconicAspect],['Bestial Manifestation',selected.bestialManifestation]] as const){const a=VERSATILE_ATTACKS[name].find(x=>x.name===pick);if(a)chosen.push({strike:{...a,id:name.toLowerCase().replace(/ /g,'-')+'-'+a.name.toLowerCase(),traits:[...a.traits]}});}
 const morphic=ancestryIdentity(ancestry)==='yaoguai'?fixedMorphicStrike(feats,level,ancestryIdentity(heritage),selected.morphicDamage):undefined;
 if(morphic)chosen.push({strike:morphic});
 if(ancestryIdentity(ancestry)==='goblin'&&ancestryIdentity(heritage)==='irongut goblin'&&ownedFixedAncestrySource(feats,level,{feat:'Fang Sharpener',sourceId:'feats:FnGOkNyLF4w3FyqZ'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7'))
  chosen.push({strike:{id:'fang-sharpener-jaws',name:'Jaws',die:4,type:'piercing',traits:['unarmed']}});
 // Lavasoul (feats:JoeepCWheQChcQ9s): Magma Spike unarmed attack dealing 1d4 piercing + 1 fire.
 if(matchesAncestryFeat(['naari'],ancestry,heritage)&&ownedFixedAncestrySource(feats,level,{feat:'Lavasoul',sourceId:'feats:JoeepCWheQChcQ9s'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7'))
  chosen.push({strike:{id:'lavasoul-magma-spike',name:'Magma Spike',die:4,type:'piercing',traits:['agile','finesse','unarmed'],damageComponents:[{formula:'1d4',type:'piercing'},{formula:'1',type:'fire'}]}});
 const fixed: {strike:StrikeSpec}[]=fixedStrikeCatalog.records.flatMap(row=>
   ownedFixedAncestrySource(feats,level,row,fixedStrikeCatalog.revision)&&
   (row.strike.group==='brawling'||row.strike.group==='knife')
    ?[{strike:{...row.strike,die:row.heritageDie?.heritages.includes(ancestryIdentity(heritage))?row.heritageDie.die:row.strike.die,group:row.strike.group as WeaponGroup,...(row.heritageMaterials?.heritages.includes(ancestryIdentity(heritage))?{materials:row.heritageMaterials.materials}: {})}}]:[]);
 return [...strikeRows.filter(r=>(!r.heritageTrait||matchesAncestryFeat([r.heritageTrait],ancestry,heritage))&&r.feats.some(n=>hasNativeAncestryFeat(feats,n))),...chosen,...fixed,...rangedAncestryStrikeSpecs(feats,level,ancestry,heritage,selected).map((strike):{strike:StrikeSpec}=>({strike}))].map(({strike:s}):WeaponAttack=>{
  const finesse=s.traits.includes('finesse'),attribute=s.range||finesse&&mods.dex>mods.str?'dex':'str';
  return {id:'ancestry-feat-'+s.id,name:s.name,group:s.group??(s.range?'other':'brawling'),weaponCategory:'unarmed',attackBonus:mods[attribute]+(rank?level+rank:0),attackAttribute:attribute,
   potency:0,striking:0,damageSourceInventory:{materials:s.materials??[],propertyRunesKnown:true},handsRequired:0,attackHands:0,
   damageDice:1,damageDie:s.die,damageBonus:(s.range?0:thief&&finesse?mods.dex:mods.str)+spec,damageType:s.type,
   ...(s.damageComponents?{damageComponents:s.damageComponents}:{}),
   propertyRunes:[],isRanged:!!s.range,rangeIncrementFt:s.range,reachFt:s.reach??5,reload:0,loaded:true,traits:[...s.traits]};
 }).map(w=>projectDraconicNaturalUpgrade(projectAncestryNaturalUpgrade(w,ancestry,feats,level,heritage),heritage,feats,level,selected.draconicAspect));
}


export {strikeRows as legacyAncestryStrikeRows};
