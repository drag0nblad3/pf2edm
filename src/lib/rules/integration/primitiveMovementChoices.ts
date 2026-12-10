import {isRecord} from '../core/predicates';

export type MovementChoices={success:number;criticalSuccess:number};
const degrees=['success','criticalSuccess'] as const;
/** Recover legal choices from the actual bounded branch leaves. The row
 * explicitly opts into this policy; mandatory radial moves remain mandatory. */
export function optionalMovementLimits(steps:unknown):MovementChoices|undefined{
 if(!Array.isArray(steps))return;
 const branches=steps.filter(s=>isRecord(s)&&s.primitive==='composition.branch'&&isRecord(s.input)&&s.input.on==='attack-degree'&&isRecord(s.input.branches));
 if(branches.length!==1)return;
 const b=branches[0].input.branches,limits:MovementChoices={success:0,criticalSuccess:0};
 let direction:unknown;
 for(const d of degrees){
  const leaves=b[d];if(!Array.isArray(leaves))return;
  const moves=leaves.filter(v=>isRecord(v)&&v.primitive==='movement.forced');
  if(moves.length!==1||!isRecord(moves[0].input))return;
  const m=moves[0].input;
  if(m.recipient!=='recipient'||!['away','toward'].includes(String(m.direction))||typeof m.feet!=='number'||!Number.isSafeInteger(m.feet)||m.feet<5||m.feet>60||m.feet%5||direction!==undefined&&direction!==m.direction)return;
  direction=m.direction;limits[d]=m.feet;
 }
 return limits;
}
export function readMovementChoices(raw:unknown,max:MovementChoices):MovementChoices|undefined{
 if(!isRecord(raw)||Object.keys(raw).length!==2)return;
 const result:MovementChoices={success:0,criticalSuccess:0};
 for(const d of degrees){
  const n=raw[d];if(typeof n!=='number'||!Number.isSafeInteger(n)||n<0||n>max[d]||n%5)return;
  result[d]=n;
 }
 return result;
}
