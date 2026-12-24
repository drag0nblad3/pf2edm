import type { SaveDegree } from './afflictions';
export interface Vitality {
  hp: number;
  maxHp: number;
  temporaryHp: number;
  /** Already lost HP that cannot be recovered while an exact effect is active. */
  unrecoverableHp?: number;
  temporarySource?: string;
  dying: number;
  wounded: number;
  doomed: number;
  drained: number;
  dead: boolean;
}
function amount(n:number) { if (!Number.isSafeInteger(n)||n<0) throw new Error('Invalid vitality amount'); return n; }
export function deathThreshold(v:Pick<Vitality,'doomed'>, base=4) { return Math.max(1,base-v.doomed); }
function checkDeath(v:Vitality, base=4):Vitality {
  return v.dying>=deathThreshold(v,base) || v.doomed>=base ? {...v,dead:true} : v;
}
/** Active reviewed regeneration caps a Dying increase below the lethal
 * threshold. It cannot reverse an already dead actor or erase Doomed death.
 * Callers establish suppression from the triggering damage first. */
function checkDyingDeath(v:Vitality,base:number,regenerating:boolean):Vitality{
 if(regenerating&&!v.dead&&v.doomed<base&&v.dying>=deathThreshold(v,base))
  return {...v,dying:Math.max(0,deathThreshold(v,base)-1)};
 return checkDeath(v,base);
}
/** Temporary HP never stacks. A caller chooses whether to replace a pool;
 * default keeps the greater amount. Source expiry only removes its own pool. */
export function grantTemporaryHp(v:Vitality, hp:number, source:string, replace=hp>v.temporaryHp):Vitality {
  amount(hp);
  if(hp>0&&(typeof source!=='string'||!source.trim()))throw Error('Invalid temporary HP source');
  return replace ? {...v,temporaryHp:hp,temporarySource:hp>0?source:undefined}:v;
}
export function expireTemporaryHp(v:Vitality, source:string):Vitality {
  return v.temporarySource===source?{...v,temporaryHp:0,temporarySource:undefined}:v;
}
/** Apply already-mitigated damage. Death/dying policy for ordinary NPCs,
 * nonlethal damage and special death effects belongs to caller. */
export function loseHp(v:Vitality, damage:number, critical=false, lethal=true, baseDeath=4):Vitality {
  amount(damage);
  if(v.dead||damage===0)return v;
  const absorbed=Math.min(v.temporaryHp,damage), loss=damage-absorbed;
  const temporaryHp=v.temporaryHp-absorbed;
  const next={...v,temporaryHp,temporarySource:temporaryHp>0?v.temporarySource:undefined,hp:Math.max(0,v.hp-loss)};
  if(loss===0||next.hp>0)return next;
  return settleZeroHpDamage(next,critical,lethal,baseDeath);
}
export function recoveryDC(v:Vitality):number|null {return v.dead||v.dying===0?null:10+v.dying;}
export function resolveRecovery(v:Vitality,degree:SaveDegree,baseDeath=4,regenerating=false):Vitality {
  if(v.dead||v.dying===0)return v;
  const delta=degree==='criticalSuccess'?-2:degree==='success'?-1:degree==='failure'?1:2;
  const dying=Math.max(0,v.dying+delta);
  return checkDyingDeath({...v,dying,wounded:v.wounded+Number(dying===0)},baseDeath,regenerating);
}
/** Heroic recovery removes Dying without changing Wounded or restoring HP. */
export function stabilizeVitality(v:Vitality):Vitality{
 return v.dead||v.dying===0?v:{...v,dying:0};
}
/** Healing contributions are based on the actual ordinary restoration, not
 * overhealing. Apply the final cap and recovery exactly once. */
export function healHp(v:Vitality, healing:number, preserveWoundedOnRecovery=false,amplifyRestored?:(restored:number)=>number):Vitality {
  amount(healing);if(v.dead||healing===0)return v;
  const locked=amount(v.unrecoverableHp??0);
  const ceiling=Math.max(0,v.maxHp-locked);
  const capped=(n:number)=>locked?Math.max(v.hp,Math.min(ceiling,v.hp+n)):Math.min(v.maxHp,v.hp+n);
  const ordinary=capped(healing);
  const bonus=amplifyRestored?amount(amplifyRestored(Math.max(0,ordinary-v.hp))):0;
  const hp=bonus?capped(healing+bonus):ordinary;
  const recovered=hp>0&&v.dying>0;
  return {...v,hp,dying:recovered?0:v.dying,wounded:v.wounded+Number(recovered&&!preserveWoundedOnRecovery)};
}
/** Increasing drained lowers current and maximum HP by level per increase;
 * reducing drained restores maximum only. This is HP loss, not damage. */
export function setDrained(v:Vitality, value:number, level:number):Vitality {
  // A creature below 1st level still loses 1 Hit Point for each step.
  amount(value);if(!Number.isSafeInteger(level))throw new Error('Invalid vitality level');
  const delta=(value-v.drained)*Math.max(1,level);
  const maxHp=Math.max(0,v.maxHp-delta);
  return {...v,drained:value,maxHp,hp:Math.min(maxHp,Math.max(0,v.hp-Math.max(0,delta)))};
}
export function setDoomed(v:Vitality,value:number,baseDeath=4,regenerating=false):Vitality {
  amount(value);return checkDyingDeath({...v,doomed:value},baseDeath,regenerating);
}

/** Only successful Treat Wounds that actually restores HP, or ten minutes
 * of rest at full HP, ends wounded. Caller proves uninterrupted rest. */
export function clearWounded(v:Vitality, event:{kind:'treat-wounds';hpRestored:number}|{kind:'rest';minutes:number}):Vitality {
  if(v.dead)return v;
  const clears=event.kind==='treat-wounds'?event.hpRestored>0:v.hp===v.maxHp&&event.minutes>=10;
  return clears?{...v,wounded:0}:v;
}
/** Full night's rest reduces drained and doomed. Normal rest healing and
 * wounded clearance depend on caller ordering and are not implied. */
export function finishRest(v:Vitality,level:number,baseDeath=4,reduction=1,drainedReduction=reduction):Vitality {
  amount(reduction);
  amount(drainedReduction);
  if(v.dead)return v;
  return setDoomed(setDrained(v,Math.max(0,v.drained-drainedReduction),level),Math.max(0,v.doomed-reduction),baseDeath);
}

/** Damage that reaches zero HP (or damages an already dying creature). */
export function settleZeroHpDamage(v:Vitality,critical=false,lethal=true,baseDeath=4,regenerating=false):Vitality{
 if(v.dead)return v;
 if(v.dying>0)return checkDyingDeath({...v,dying:v.dying+(critical?2:1)},baseDeath,regenerating);
 if(!lethal)return v;
 return checkDyingDeath({...v,dying:(critical?2:1)+v.wounded},baseDeath,regenerating);
}
/** Maximum stored without Drained; effective maximum is derived once. */
export function effectiveMaxHp(base:number,drained:number,level:number):number{
 return Math.max(0,base-drained*Math.max(1,level));
}

/** Massive damage is measured against maximum HP, not remaining HP. The
 * supplied amount is the resolved damage from one event, after mitigation. */
export function isMassiveDamage(damage:number,maxHp:number):boolean{
 amount(damage);amount(maxHp);
 return maxHp>0&&damage>=2*maxHp;
}
