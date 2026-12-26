import type {Combatant} from '../../../types/pf2e';
import {compiledSmokeVision} from '../imports/compiledCreatureStrikes';
import {publishedRoot} from '../imports/creatureRevision';

/** Smoke Vision: smoke conceals nobody from this creature. Fog, mist and sand still do. */
export const ignoresSmoke=(viewer:Combatant):boolean=>{
 const own=compiledSmokeVision.get(publishedRoot(viewer)??'');
 return !!own&&viewer.abilities?.some(a=>a.name===own.name&&a.type==='passive')===true;
};
