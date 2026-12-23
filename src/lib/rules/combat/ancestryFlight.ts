import type {Combatant} from '../../../types/pf2e';
import links from '../../../data/compendium/feats-source-links.json';
import {ownedFixedAncestrySource} from '../../ancestryAcquisition';
import {matchesAncestryFeat,ancestryIdentity} from '../../ancestryFeatSlots';
import {compiledEntry} from '../imports/compiledEntries';
import {ownedRuleSpeed} from '../imports/ownedSpeedRules';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';

/** Feats that let their ancestry Fly for one action, once per round. Speed,
 * frequency and landing come from each feat's compiled entry; this lists who
 * may own it and the feat that raises its Speed to 25 feet. */
const flights:readonly {id:string;ancestry:string;heritages?:readonly string[];upgrade?:readonly [name:string,id:string]}[]=[
 {id:'feats:UuVz1QY7QXD5cnLu',ancestry:'strix',upgrade:['Juvenile Flight','feats:pe6cHJzzMm5Tr25G']},
 {id:'feats:ryRpqixE7cN8svwB',ancestry:'sprite',upgrade:['Energize Wings','feats:cmhfYMEM4uzrNIiV']},
 {id:'feats:ER19TNTiYbNvkhw8',ancestry:'dragonet',upgrade:['Zip! Zoom!','feats:XbsmAJ4fOCTVvrtf']},
 {id:'feats:agvMFNvvuQFAveP8',ancestry:'awakened animal',heritages:['flying animal'],upgrade:['Strong of Wing','feats:eWQCoF7zeYSyLgB5']},
 {id:'feats:3xik5W8vs6bPA9rA',ancestry:'gremlin',heritages:['grimple','haniver','grimple gremlin','haniver gremlin'],upgrade:['Beating Wings','feats:tz98BwstfiFDgPPe']},
 {id:'feats:Tl8yckXeTCHnwrlM',ancestry:'tengu',heritages:['skyborn','skyborn tengu']},
 {id:'feats:zQgdTW7CPYw8km5F',ancestry:'dragonblood'},
 {id:'feats:kBnsLuh3eBLjwGpN',ancestry:'kobold'},
];
const compiled=flights.map(row=>{
 const entry=compiledEntry(row.id),action=entry.actions[0],[fly]=action.effects,[pool]=entry.resources;
 if(fly.type!=='movement.fly'||typeof fly.data.speedFt!=='number'||fly.data.endsOn!=='solid-ground'||pool?.recovery.kind!=='round'||pool.max!==1||
  action.costs.length!==2||!action.costs.some(c=>c.resource==='actions'&&c.amount===1))throw Error('Not a short flight: '+row.id);
 return {...row,name:action.source.name,speedFt:fly.data.speedFt};
});

/** These grants last for one Fly action. They never confer ongoing airborne
 * status. An owner of several uses the fastest; one who can always Fly needs none. */
export function ancestryFlight(actor:Combatant):{key:string;name:string;speed:number}|undefined{
 if(actor.side!=='pc'||actor.masterCombatantId||!actor.sourceCharacterId||!actor.playerAncestry||!actor.playerHeritage||ownedRuleSpeed(actor,'fly'))return;
 const owned=(feat:string,sourceId:string)=>ownedFixedAncestrySource(actor.feats??[],actor.level,{feat,sourceId},links.revision);
 let best:ReturnType<typeof ancestryFlight>;
 for(const {id,ancestry,heritages,upgrade,name,speedFt} of compiled){
  const root=owned(name,id);
  if(!root||!matchesAncestryFeat([ancestry],actor.playerAncestry,actor.playerHeritage)||
    heritages&&!heritages.some(h=>h===ancestryIdentity(actor.playerHeritage!)))continue;
  const stronger=upgrade&&owned(...upgrade);
  const base=stronger&&stronger.level>=5&&stronger.level>=root.level&&stronger.slot!==root.slot?25:speedFt;
  const speed=base+(ownedArchetypeGrant(actor,'wingedWarrior')?5:0);
  if(!best||speed>best.speed)best={key:id,name,speed};
 }
 return best;
}
