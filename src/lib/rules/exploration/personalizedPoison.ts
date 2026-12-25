import type {CharacterSheet,DailyResources} from '../../../types/pf2e';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';

/** Personalized Poisoning (investigator 2): study a place where a creature
 * spends a lot of time, then tailor the alchemical poisons you craft to it.
 * It takes a -2 circumstance penalty to saves against them; every other
 * creature gets a +2 circumstance bonus. */
export const PERSONALIZED_POISONING='feats:ppKEt8flkNJM7n0r';
type Owner=Pick<CharacterSheet,'className'|'level'|'feats'>&{daily?:DailyResources};
export const ownsPersonalizedPoisoning=(a:Owner):boolean=>ownsReviewedClassFeat({side:'pc',className:a.className,level:a.level,feats:a.feats},{source:PERSONALIZED_POISONING,name:'Personalized Poisoning',className:'investigator',level:2},true);
const words=(name:string)=>name.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u2019']/g,'').split(/[^a-z0-9]+/).filter(Boolean);
export const studiedCreatures=(a:Owner):readonly string[]=>ownsPersonalizedPoisoning(a)?a.daily?.studiedCreatures??[]:[];
/** The creature's name as the player knows it, once it is studied. */
export function studyCreature(a:Owner,name:string):string[]|undefined{
 const clean=name.trim().replace(/\s+/g,' '),known=a.daily?.studiedCreatures??[];
 if(!ownsPersonalizedPoisoning(a)||!words(clean).length||clean.length>80||known.some(k=>words(k).join()===words(clean).join()))return;
 return [...known,clean];
}
/** Whether a creature is the one named: "Captain Varnish" is "Elite Captain Merek Varnish (Aspis Corsair)". */
export function isStudied(creatureName:string,studied:string):boolean{
 const full=new Set(words(creatureName)),named=words(studied);
 return named.length>0&&named.every(w=>full.has(w));
}
