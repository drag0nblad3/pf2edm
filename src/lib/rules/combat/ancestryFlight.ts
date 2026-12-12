import type {Combatant} from '../../../types/pf2e';
import links from '../../../data/compendium/feats-source-links.json';
import {ownedFixedAncestrySource} from '../../ancestryAcquisition';
import {matchesAncestryFeat,ancestryIdentity} from '../../ancestryFeatSlots';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';

const flights=[
 ['strix','Fledgling Flight','UuVz1QY7QXD5cnLu','Juvenile Flight','pe6cHJzzMm5Tr25G'],
 ['sprite','Evanescent Wings','ryRpqixE7cN8svwB','Energize Wings','cmhfYMEM4uzrNIiV'],
 ['dragonet','Take Wing','ER19TNTiYbNvkhw8','Zip! Zoom!','XbsmAJ4fOCTVvrtf'],
 ['awakened animal','Take Flight','agvMFNvvuQFAveP8','Strong of Wing','eWQCoF7zeYSyLgB5',['flying animal']],
 ['gremlin','Gremlin Flight','3xik5W8vs6bPA9rA','Beating Wings','tz98BwstfiFDgPPe',['grimple','haniver','grimple gremlin','haniver gremlin']],
] as const;

/** These grants last for one Fly action. They never confer ongoing airborne status. */
export function ancestryFlight(actor:Combatant){
 if(actor.side!=='pc'||actor.masterCombatantId||!actor.sourceCharacterId||!actor.playerAncestry||!actor.playerHeritage)return;
 const owned=(feat:string,id:string)=>ownedFixedAncestrySource(actor.feats??[],actor.level,{feat,sourceId:'feats:'+id},links.revision);
 for(const [trait,name,id,upgrade,upgradeId,heritages] of flights){
  const root=owned(name,id);
  if(!root||!matchesAncestryFeat([trait],actor.playerAncestry,actor.playerHeritage)||
    heritages&&!heritages.some(h=>h===ancestryIdentity(actor.playerHeritage!)))continue;
  const stronger=owned(upgrade,upgradeId);
  const base=stronger&&stronger.level>=5&&stronger.level>=root.level&&stronger.slot!==root.slot?25:15;
  return {key:'feats:'+id,name,speed:base+(ownedArchetypeGrant(actor,'wingedWarrior')?5:0)};
 }
}
