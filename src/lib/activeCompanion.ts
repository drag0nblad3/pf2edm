/** Which animal companions come along, and which of them are nimble or savage. Player Core 206; Advanced Player's Guide,
 * Beastmaster: of several companions one is active and the others stay nearby until Call Companion. */
import type {CharacterSheet,CompanionProfile} from '../types/pf2e';
import {rescaleCompanionToLevel} from './pf2eCompanions';

type Owner={feats?:readonly {name:string;level?:number}[];level:number;companions?:CompanionProfile[]};
const has=(pc:Owner,names:readonly string[])=>!!pc.feats?.some(f=>names.includes(f.name.trim().toLowerCase())&&(f.level??0)<=pc.level);
const ownAnimal=(c:CompanionProfile)=>c.kind==='animal_companion'&&!c.purchasedMount;

/** The companions a beastmaster chooses between; none while there is no choice to make. */
export function companionChoices(pc:Owner):CompanionProfile[]{
 const animals=(pc.companions??[]).filter(ownAnimal);
 return animals.length>1&&has(pc,['beastmaster dedication'])?animals:[];
}
export const activeCompanion=(pc:Owner)=>{const all=companionChoices(pc);return all.find(c=>!c.stabled)??all[0];};
/** Call Companion: this one comes, the rest wait nearby. */
export function callCompanion<T extends Owner>(pc:T,id:string):T{
 const all=companionChoices(pc);
 return all.some(c=>c.id===id)?{...pc,companions:pc.companions!.map(c=>all.includes(c)?{...c,stabled:c.id!==id||undefined}:c)}:pc;
}
/** Everyone who takes part in a fight. */
export function fieldedCompanions(pc:Owner,calledId?:string):CompanionProfile[]{
 const all=companionChoices(pc),active=all.find(c=>c.id===calledId)??activeCompanion(pc);
 return (pc.companions??[]).filter(c=>all.includes(c)?c===active:!(c.stabled&&c.kind==='animal_companion'));
}

/** Feats that let mature companions become nimble or savage. Incredible Mount asks when it is taken. */
const ADVANCING=['incredible beastmaster companion','incredible companion (druid)','incredible companion (ranger)','incredible animal companion',
 'incredible dragon companion','battle-hardened companion','imposing destrier'];
/** Mature companions still waiting for their owner's choice. */
export const canAdvanceCompanion=(pc:Owner,c:CompanionProfile)=>ownAnimal(c)&&!!c.isMature&&!c.animalAdvancement&&pc.level>=8&&has(pc,ADVANCING);
export function advanceCompanion(pc:CharacterSheet,id:string,choice:'Nimble'|'Savage'):CharacterSheet{
 const c=pc.companions?.find(x=>x.id===id);
 return c&&canAdvanceCompanion(pc,c)?{...pc,companions:pc.companions!.map(x=>x===c?rescaleCompanionToLevel({...x,animalAdvancement:choice},pc.level,pc.maxHp,pc.ac):x)}:pc;
}
