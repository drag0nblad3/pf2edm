import type {Combatant} from '../../../types/pf2e';
import type {TimedGrant} from '../../compendium/compiledSpells';
import {getTileElevationFt} from '../combat/gridGeometry';
import type {StrikeGeometry} from './atomicStrike';

/** Ancestry feats whose action gives their owner a benefit for a while, as
 * data. The shared timed-effect owner (l4ClassFeatActions.ts) plays them. */
export interface TimedAncestryAction {
 id:string;text(a:Combatant):string;grants(a:Combatant):readonly TimedGrant[];rounds(a:Combatant):number;
 /** Seconds until it can be used again. */
 every?:number;
 /** A feat that adds one use for each time it was taken. */
 more?:string;
 /** Why it cannot be used here. */
 refuse?(a:Combatant,g:StrikeGeometry):string|undefined;
}
const HOUR=3600,DAY=86400;
const armor=(value:number):TimedGrant=>({kind:'modifier',selectors:['ac'],type:'circumstance',value});
const halfLevel=(a:Combatant)=>Math.max(1,Math.floor(a.level/2));
/** Concealment that shows where you are: attacks need the flat check, but it is nothing to Hide in. */
const haze=(id:string,rounds:(a:Combatant)=>number,every?:number,refuse?:TimedAncestryAction['refuse']):TimedAncestryAction=>
 ({id,rounds,...(every?{every}:{}),...(refuse?{refuse}:{}),grants:()=>[{kind:'concealed'}],text:a=>'Concealed for '+(rounds(a)>1?rounds(a)+' rounds':'1 round')+', though not enough to Hide'});
const wings=(id:string,minutes:number):TimedAncestryAction=>({id,every:DAY,rounds:()=>minutes*10,grants:()=>[{kind:'speed',movement:'fly',feet:'land-speed'}],text:()=>'A fly Speed equal to your Speed for '+minutes+' minutes'});
const night=(id:string):TimedAncestryAction=>({id,every:HOUR,rounds:()=>10,grants:()=>[{kind:'sense',sense:'darkvision'}],text:()=>'Sees through darkness for 1 minute'});
const REPAIR='feats:ZGT7NLpcvREkJsMd';
/** Repair Module keeps every nanite busy. */
const nanitesBusy=(a:Combatant)=>a.compiledEffects?.groups.some(g=>g.sourceId===REPAIR)?'Your nanites are busy with Repair Module':undefined;
export const TIMED_ANCESTRY_ACTIONS:readonly TimedAncestryAction[]=[
 {id:'feats:1gAehVvstGY885kJ',rounds:()=>1,text:()=>'+1 circumstance bonus to AC, and +1 to damage with quills, until your next turn', // Bristle
  grants:()=>[armor(1)]}, // `bristleDamage` adds the damage
 {id:'feats:iY08DGiUW8MVBR5k',rounds:()=>1,text:()=>'+2 circumstance bonus to AC, and to saves against spells, until your next turn', // Sheltering Wing (its prerequisite, Dragon's Flight, always makes it +2)
  grants:()=>[armor(2)]}, // `shelteringWingSave` adds the saves
 night('feats:NjPZbQjJJIygS1ru'),night('feats:wiV1CBh1OBhQCfbp'), // Shadow Sight, Dissolution's Sight
 {id:'feats:nKkbEKbE9vfKWKdd',rounds:()=>1,text:()=>'Imprecise tremorsense 20 feet until your next turn',grants:()=>[{kind:'sense',sense:'tremorsense'}], // Echoes in Stone; `ancestryTremorsenseRange` reads it while it runs
  refuse:(a,g)=>a.zFt>getTileElevationFt(a.x,a.y,g.tileMap)||g.tileMap.get(a.x+','+a.y)?.terrain==='water'?'Stand on stone or earth first':undefined},
 haze('feats:tB6V6rWv8vAFsKsX',halfLevel,DAY,nanitesBusy), // Nanite Shroud
 {...haze('feats:Ewk7h9aQpKvy1RJo',halfLevel,DAY),more:'feats:lT2sOwC6Pi5P4Yq0'}, // Extraplanar Haze, with Ancillary Motes
 haze('feats:FTmw3W91nHfnAe5S',()=>1),haze('feats:wQ9aR5U9phCSM2WW',()=>1), // Veil of the First World, Plane Step
 wings('feats:vtCrMziYxNyj8kP7',10),wings('feats:FUOUyhHufNH4ri7H',10),wings('feats:YgytD4HGjWNFwiev',5), // Divine Wings, Wings of Air, Arcane Propulsion
 {id:'feats:V6b42u8dNn7K6FwJ',every:DAY,rounds:()=>10,grants:()=>[{kind:'leaves-difficult-terrain'}],text:()=>'For 1 minute, the squares you Step or Stride out of become difficult terrain'}, // Flowering Path; riverBed.ts lays it
 {id:REPAIR,every:DAY,rounds:()=>10,grants:a=>[{kind:'fast-healing',value:halfLevel(a),heals:'any'}],text:a=>'Fast healing '+halfLevel(a)+' for 1 minute'},
];
