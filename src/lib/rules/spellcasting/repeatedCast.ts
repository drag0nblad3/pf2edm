import type {ConditionInstance} from '../../../types/pf2e';
/** A repeat that can be made now. Each Sustain gives one, unless its spell
 * allows only the first of a turn; a spell its caster repeats without Sustain
 * gives one on each later turn, for as many as are left. */
export const repeatReady=(c:Pick<ConditionInstance,'repeatCast'|'sustainClock'|'durationRounds'>):boolean=>{
 const r=c.repeatCast;
 if(!r)return false;
 if(r.casts)return r.casts.left>0&&typeof c.durationRounds==='number'&&c.durationRounds<r.casts.readyBelow;
 return r.targetId===undefined&&!r.onceATurn||c.sustainClock?.remainingEnds===1;
};
