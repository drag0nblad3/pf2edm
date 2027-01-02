import type {Json} from '../core/contracts';
import type {SaveKey,SpellSaveOutcomes} from '../../../types/pf2e';
import type {AttackMisfortune} from '../combat/attackMisfortune';
import {findCompiledEntry} from './compiledEntries';

/** A penalty or weakness one result of the save leaves behind (scripts/entry-spell-save.ts). */
export type SavePenalty={readonly until:{readonly rounds:number}|{readonly turn:'origin-end'|'recipient-start'}}&({readonly kind:'modifier';readonly selector:string;readonly type:'status'|'circumstance';readonly value:number;readonly lockSpeeds?:true}|{readonly kind:'weakness';readonly damageType:string;readonly value:number|'level'|'half-level'});
/** A spell whose area stays and asks its save of whoever meets it later. */
export interface SpellArea {
 readonly save:SaveKey;readonly basic:boolean;
 readonly target:{readonly kind:'area';readonly shape:'burst'|'cone'|'line'|'emanation';readonly rangeFt:number;/** A cylinder: how tall it stands. */readonly heightFt?:number;/** The aimed square alone. */readonly square?:true};
 readonly hostileOnly?:true;readonly livingOnly?:true;readonly groundedOnly?:true;readonly excludeCaster?:true;
 readonly immunity?:{readonly seconds:number;readonly scope:'all-casters'|'same-caster';readonly degrees:readonly (keyof SpellSaveOutcomes)[]};
 readonly on:readonly ('enter'|'start'|'end')[];
 /** It also asks everyone inside as it is cast. */readonly initial:boolean;
 readonly rounds:number;readonly sustained?:true;
 /** Asked once in a turn or a round, or for entering once in a round; or asked until it has done damage in the round. */readonly once?:'turn'|'round'|'entry'|'damage';
 readonly difficult?:true;readonly concealment?:true;/** The cloud is smoke, which some creatures see through. */readonly smoke?:true;
 /** Damage without a save, `lingers` of each rank, for whoever is there at that moment. */readonly lingering?:'start-turn'|'end-turn';
 /** Leaves alone who is immune to this damage type. */readonly unlessImmune?:string;
 /** Sustaining it asks everyone inside again, the first time each round; `soon` in the round it is cast, too. */readonly repeats?:'soon'|'later';
 /** Whoever fails is this many feet slower until it leaves the area, and Escapes that and Immobilized against the spell DC. */readonly entangles?:number;
 /** Whoever fails is this many feet slower until it leaves the area (circumstance penalty, no Escape). */readonly slowsInArea?:number;
 /** Difficult terrain for flying creatures. */readonly difficultForFliers?:true;
 /** Creatures in the area cannot detect anything using scent. */readonly suppressesScent?:true;
 readonly moves?:AreaMoves;
 /** Whom its save grabs or restrains, it holds until it ends or they Escape. */readonly grips?:true;
 /** Some result moves creatures toward the center. */readonly draws?:true;
 /** The caster can spend 1 action (concentrate) to Dismiss the area. */readonly dismissible?:true;
 /** Creatures confused by this area never harm its caster. */readonly confusedSparesOrigin?:true;
 /** Creatures dazzled on a failed save against this area cannot use imprecise spiritsense while dazzled this way. */readonly suppressesSpiritsense?:true;
 /** What its caster chose, where the entry has an action for each choice. */readonly choice?:{readonly key:string;readonly label:string};
 readonly ranks:readonly {readonly rank:number;readonly sizeFt:number;/** Whoever fails rolls the first attack of the round twice for the lower result, and takes this much if it fails. */readonly jinx?:AttackMisfortune;/** What Sustaining it does to those it holds, the first time each round. */readonly squeezes?:Readonly<Record<'Grabbed'|'Restrained',{readonly formula:string;readonly type:string}>>;readonly damage:readonly {readonly formula:string;readonly type:string;/** Dealt to such creatures only. */readonly recipientTrait?:string}[];/** Conditions of a result that an Escape against the spell's DC ends. */readonly escapes?:Readonly<Partial<Record<keyof SpellSaveOutcomes,readonly string[]>>>;readonly outcomes:SpellSaveOutcomes;
  readonly penalties?:Readonly<Partial<Record<keyof SpellSaveOutcomes,readonly SavePenalty[]>>>;readonly lingers?:{readonly formula:string;readonly type:string};/** The results of a save asked when it moves, if they differ. */readonly again?:SpellSaveOutcomes}[];
}
/** What Sustaining the spell does to its area, the first time each round (scripts/entry-area-moves.ts). */
export interface AreaMoves {
 /** How far it can go. Without a number, anywhere in range. */readonly ft?:number;
 /** It has to stay within the spell's range of its caster. */readonly inRange?:true;
 /** The save it asks again of everyone where it now is: whenever it's moved, or only when its caster wants. */readonly asks?:'moved'|'chosen';
 /** Creatures above the ground are asked then, though the cast spares them. */readonly everyone?:true;
 /** Already in the round it's cast. */readonly soon?:true;
 /** It flies there: whoever it passes is asked too, and every Sustain moves it, not only the first. */readonly flies?:true;
}
/** Which spell and rank a lasting area on the board belongs to. */
export interface SpellAreaBinding {readonly entry:string;readonly rank:number;/** What its caster chose. */readonly choice?:string}
export function spellAreaOf(sourceId:string|undefined,choice?:string){
 const action=findCompiledEntry(sourceId)?.actions.find(a=>(a.effects[0]?.data as {choice?:{key?:string}}|undefined)?.choice?.key===choice),effect=action?.effects[0];
 return action&&(effect?.type==='spell.area'||effect?.type==='creature.cloud')?{kind:effect.type==='spell.area'?'spell' as const:'creature' as const,name:action.source.name,traits:(action.traits.action??[]).map(t=>t.id),data:effect.data as Json as unknown as SpellArea}:undefined;
}
/** How high an area reaches: a cloud is as high as it is wide. */
export const spellAreaHeight=({data,rank}:{readonly data:SpellArea;readonly rank:SpellArea['ranks'][number]}):number=>data.target.heightFt??rank.sizeFt;
/** The area a binding names, or undefined when no entry has that rank. */
export function boundSpellArea(binding:SpellAreaBinding){
 const area=spellAreaOf(binding.entry,binding.choice),rank=area?.data.ranks.find(r=>r.rank===binding.rank);
 return area&&rank?{...area,rank}:undefined;
}
