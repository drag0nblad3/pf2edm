import type {CharacterSheet,DailyResources} from '../../types/pf2e';
import {sheetVoidHealing} from '../dailyResources';
import {OUTLASTS_REST,absoluteActionReady,spendAbsoluteAction} from '../rules/integration/timedActionCooldown';

/** Where the party says it spends the ten minutes. The map can't tell, so the players do. */
export type RestSurroundings='sun'|'water';
export const REST_SURROUNDINGS:Record<RestSurroundings,string>={sun:'outdoors by day',water:'submerged in water'};
type Healer=Pick<CharacterSheet,'level'|'attributes'|'feats'|'ancestry'|'heritage'|'ancestryTraits'>;

/** Level 9 feats that close wounds while resting 10 minutes: Constitution modifier × half level. */
const REST_HEALING:{source:string;name:string;where?:RestSurroundings;vitality?:true}[]=[
 {source:'feats:7vUOlVqjheZV0Nmc',name:'Vivacious Conduit',vitality:true},
 {source:'feats:LrPfGV6snjCrZ4h2',name:'Nodal Healing'},
 {source:'feats:velPTcpjLXPnaYrm',name:'Solar Rejuvenation',where:'sun'},
 {source:'feats:zpQEOqMDoujexNfA',name:'Replenishing Hydration',where:'water'},
];
const owns=(pc:Pick<CharacterSheet,'feats'>,source:string,name:string)=>
 !!pc.feats?.some(f=>f.publishedFeatSourceId===source||f.name.trim().toLowerCase()===name.toLowerCase());
const rows=(pc:Healer)=>REST_HEALING.filter(row=>owns(pc,row.source,row.name)&&!(row.vitality&&sheetVoidHealing(pc)));

/** The surroundings that would let this character heal while resting. */
export const restSurroundingsFor=(pc:Healer):RestSurroundings[]=>rows(pc).flatMap(row=>row.where??[]);
/** HP regained by resting 10 minutes, and the feats that give it. */
export function restHealing(pc:Healer,where:readonly RestSurroundings[]=[]):{amount:number;sources:string[]}{
 const each=Math.max(0,(pc.attributes?.con??0)*Math.floor(pc.level/2));
 const open=each?rows(pc).filter(row=>!row.where||where.includes(row.where)):[];
 return {amount:each*open.length,sources:open.map(row=>row.name)};
}

/** Sunlight Healing (conrasu): 10 minutes meditating in direct sunlight, then immune for a day. */
const SUNLIGHT='sunlight-healing',LASTING=OUTLASTS_REST+SUNLIGHT,DAY=86400;
export const sunlightImmune=(daily:DailyResources|undefined,now:number|undefined)=>
 daily?.actionReadyAt?.[SUNLIGHT]!==undefined||now!==undefined&&!absoluteActionReady(daily,LASTING,now,DAY);
/** Without a campaign clock the immunity lasts until the next daily preparations. */
export const noteSunlight=(daily:DailyResources|undefined,now:number|undefined):DailyResources=>now===undefined?
 {...daily,actionReadyAt:{...daily?.actionReadyAt,[SUNLIGHT]:Number.MAX_SAFE_INTEGER}}:spendAbsoluteAction(daily,LASTING,now,DAY);
export function sunlightHealing(pc:Pick<CharacterSheet,'level'|'ancestry'|'feats'|'currentHp'>):{formula:string;lasting:boolean}|undefined{
 if(pc.ancestry.trim().toLowerCase()!=='conrasu'||pc.currentHp<=0)return;
 const dice=owns(pc,'feats:ZwvSiuFFsyNGJiB3','Ceremony of Sunlight')?pc.level:Math.max(1,Math.ceil(pc.level/2));
 const gift=owns(pc,'feats:hZUFP1NPwdGMzs1y',"Ceremony of Sun's Gift");
 return {formula:gift?String(dice*8):dice+'d8',lasting:gift};
}
/** Rite of Light may mend an adjacent ally instead. */
export const sharesSunlight=(pc:Pick<CharacterSheet,'heritage'>)=>/^rite of light\b/i.test(pc.heritage?.trim()??'');
export const sunlightPatients=(pc:CharacterSheet,party:readonly CharacterSheet[])=>!sunlightHealing(pc)?[]:
 party.filter(p=>p.id===pc.id||sharesSunlight(pc)&&!p.persistentConditions?.some(c=>c.name==='Dead'));
