import type { Combatant, DegreeOfSuccess, SaveKey } from '../types/pf2e';
import { blastElements, knownKineticElements, availableHands } from './playerRules';
import type { BlastElement } from './playerRules';
import { hasFeat } from './classFeatCombat';

export interface ImpulseProfile {
 name:string; element:BlastElement; cost:1|2|3; overflow:boolean; shape:'cone'|'line'|'burst'|'touch'; size:number; range:number;
 damageType?:string; save?:SaveKey; formula:(level:number)=>string;
 critical?:'prone'|'push'|'bleed'|'clumsy'; persistent?:'bleed';
 partial?:boolean;
}
export const impulseDice=(level:number)=>1+Math.floor((Math.max(1,level)-1)/2);
export const impulseProfiles:Record<string,ImpulseProfile>={
 'hail of splinters':{name:'Hail of Splinters',element:'wood',cost:2,overflow:true,shape:'cone',size:30,range:0,damageType:'piercing',save:'reflex',formula:l=>impulseDice(l)+'d4',persistent:'bleed'},
 'tidal hands':{name:'Tidal Hands',element:'water',cost:2,overflow:true,shape:'cone',size:30,range:0,damageType:'bludgeoning',save:'reflex',formula:l=>impulseDice(l)+'d8',critical:'push',partial:true},
 'tremor':{name:'Tremor',element:'earth',cost:2,overflow:true,shape:'burst',size:10,range:30,damageType:'bludgeoning',save:'fortitude',formula:l=>l<3?'1d8':'1d8+'+(impulseDice(l)-1)+'d10',critical:'prone',partial:true},
 'shard strike':{name:'Shard Strike (shards)',element:'metal',cost:2,overflow:false,shape:'cone',size:15,range:0,damageType:'slashing',save:'reflex',formula:l=>impulseDice(l)+'d6',critical:'bleed'},
 'shard strike spines':{name:'Shard Strike (spines)',element:'metal',cost:2,overflow:false,shape:'line',size:30,range:0,damageType:'piercing',save:'reflex',formula:l=>impulseDice(l)+'d6',critical:'clumsy'},
 "ocean's balm":{name:"Ocean's Balm",element:'water',cost:1,overflow:false,shape:'touch',size:5,range:5,formula:l=>impulseDice(l)+'d8'},
};
export function impulseKey(name:string){return name.trim().toLowerCase().replace(/[’‘]/g,"'");}
export function impulseEligible(actor:Combatant,profile:ImpulseProfile){
 const name=profile.name.replace(/ \((?:shards|spines)\)$/,'');
 return hasFeat(actor,name)&&actor.kineticAuraActive===true&&!actor.defeated&&availableHands(actor)>0&&!actor.conditions.some(c=>['Unconscious','Dying','Paralyzed','Restrained','Stunned'].includes(c.name))&&knownKineticElements([actor.playerSubclass??'',...(actor.playerSpecials??[])]).includes(profile.element);
}
const extraTypes:Record<BlastElement,string>={air:'cold',earth:'poison',fire:'cold',metal:'electricity',water:'acid',wood:'poison'};
export function blastDamageTypes(actor:Pick<Combatant,'feats'>,element:BlastElement):string[]{
 return [...blastElements[element].types,...(hasFeat(actor,'Versatile Blasts')?[extraTypes[element]]:[])];
}
export function persistentBasicMultiplier(degree:DegreeOfSuccess):number {return degree==='criticalSuccess'?0:degree==='success'?0.5:degree==='criticalFailure'?2:1;}
export function oceanBalmResistance(level:number){return 1+impulseDice(level);}

export type BlastInfusion='agile'|'backswing'|'forceful'|'reach'|'sweep'|'volley'|'propulsive'|'thrown';
export const blastInfusions:BlastInfusion[]=['agile','backswing','forceful','reach','sweep','volley','propulsive','thrown'];
export function infusionMode(infusion:BlastInfusion){return ['volley','propulsive','thrown'].includes(infusion)?'ranged':'melee';}
export function blastInfusionProfile(element:BlastElement,mode:'melee'|'ranged',infusion?:BlastInfusion){
 if(infusion&&infusionMode(infusion)!==mode)return null;
 const increment=infusion==='volley'?100:infusion==='propulsive'?50:infusion==='thrown'?20:0;
 return {range:mode==='melee'?(infusion==='reach'?10:5):increment?increment*6:blastElements[element].range,increment,traits:infusion?[infusion]:[],volley:infusion==='volley'?30:0};
}
export function blastStrengthDamage(str:number,mode:'melee'|'ranged',infusion?:BlastInfusion){
 return mode==='melee'||infusion==='thrown'?str:infusion==='propulsive'?str<0?str:Math.floor(str/2):0;
}
export function infusedBlastTypes(actor:Pick<Combatant,'feats'>,element:BlastElement,infusion?:BlastInfusion){
 return Array.from(new Set([...blastDamageTypes(actor,element),...(infusion?['bludgeoning','piercing','slashing']:[])]));
}
