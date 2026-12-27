import type {Combatant} from '../../../types/pf2e';
import {affixedMovementShares} from '../effects/compiledTalismans';
import {wornLandSpeedFraction} from '../imports/wornMovement';
import {timedConsumableSwimEqualsLand} from '../integration/timedConsumableEffects';
import {classFeatAthleteSpeedFraction,classFeatSwimEqualsLand} from './classFeatPassives';
import {liveSpeedEqualsLand} from '../integration/liveCompiledEffects';

/** Climb, swim and fly Speeds stated as a share of the live land Speed, whatever
 * grants them. Never persisted, and never fed back through speed modifiers. */
export function derivedSpeedFraction(actor:Combatant,mode:'climb'|'swim'|'fly'):number|undefined{
 if(liveSpeedEqualsLand(actor,mode))return 1;
 if(mode==='fly')return;
 const shares=[...affixedMovementShares(actor.conditions,mode),classFeatAthleteSpeedFraction(actor),wornLandSpeedFraction(actor,mode),
  mode==='swim'&&(timedConsumableSwimEqualsLand(actor.conditions)||classFeatSwimEqualsLand(actor))?1:undefined].filter(n=>n!==undefined);
 return shares.length?Math.max(...shares):undefined;
}
