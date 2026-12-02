import type { Combatant, DegreeOfSuccess, SaveKey } from '../types/pf2e';
import { blastElements, knownKineticElements } from './playerRules';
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
 return hasFeat(actor,name)&&actor.kineticAuraActive===true&&!actor.defeated&&(actor.freeHands===undefined||actor.freeHands-(actor.combatGrabHands??0)>0)&&!actor.conditions.some(c=>['Unconscious','Dying','Paralyzed','Restrained','Stunned'].includes(c.name))&&knownKineticElements([actor.playerSubclass??'',...(actor.playerSpecials??[])]).includes(profile.element);
}
const extraTypes:Record<BlastElement,string>={air:'cold',earth:'poison',fire:'cold',metal:'electricity',water:'acid',wood:'poison'};
export function blastDamageTypes(actor:Pick<Combatant,'feats'>,element:BlastElement):string[]{
 return [...blastElements[element].types,...(hasFeat(actor,'Versatile Blasts')?[extraTypes[element]]:[])];
}
export function persistentBasicFormula(formula:string,degree:DegreeOfSuccess):string|undefined{
 if(degree==='criticalSuccess')return;
 // Keep a formula, not a pre-rolled fixed amount; persistent damage rolls anew each turn.
 return degree==='criticalFailure'?'('+formula+')*2':degree==='success'?'('+formula+')/2':formula;
}
export function oceanBalmResistance(level:number){return 1+impulseDice(level);}
