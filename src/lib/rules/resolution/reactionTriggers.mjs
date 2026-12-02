/** Reusable trigger matching for baseline remaster reactions. Facts are projected
 * from authoritative working state and the actual emitting action instance.
 * Never accept these facts from an external ActionRequest or copy root traits
 * onto a child. This module does not spend reactions or calculate effects.
 */
/** @typedef {import('../core/contracts').RuleEvent} RuleEvent */
/** @typedef {import('../core/contracts').ReactionChoice} ReactionChoice */
const physical = new Set(['bludgeoning','piercing','slashing']);
const supported = new Set(['reactive-strike','shield-block','nimble-dodge','reactive-shield']);
const yes = value => value === true;
const no = value => value === false;
const has = (facts, id) => Array.isArray(facts.actionTraits) && facts.actionTraits.some(t=>t?.id === id);
const miss = reason => ({eligible:false,reason});
const match = (triggerId, effect) => ({eligible:true,triggerId,effect});

/** Facts are per reactor AND event, with a distinct actual target/check/damage
 * occurrence for multi-target actions. Missing evidence is not permission.
 * Result effect descriptors are execution metadata, not applied state changes.
 */
export function matchReactionTrigger(ruleId, event, reactorId, facts) {
  if (!supported.has(ruleId)) return miss('unsupported-reaction');
  if (!facts || !event?.id || !reactorId) return miss('missing-trigger-context');
  if (ruleId === 'reactive-strike') {
    if (event.actorId === reactorId || !yes(facts.inMeleeReach)) return miss('not-within-reach');
    if (event.type === 'action.started' && has(facts,'manipulate')) {
      return match('reactive-strike:manipulate',{kind:'melee-strike',targetId:event.actorId,ignoreMap:true,countTowardMap:false,disruptOnCritical:true});
    }
    if (event.type === 'check.before' && facts.checkKind === 'attack' && yes(facts.rangedAttack)) {
      return match('reactive-strike:ranged',{kind:'melee-strike',targetId:event.actorId,ignoreMap:true,countTowardMap:false,disruptOnCritical:false});
    }
    // Reach is evaluated at the departing square. A stationary move opens
    // its own end-of-move window, NOT at action.started.
    const departure = event.type === 'movement.leave' && yes(facts.voluntaryMove) && has(facts,'move');
    const stationary = event.type === 'action.completed' && has(facts,'move') && no(facts.leftSquare) && yes(facts.voluntaryMove);
    if (departure || stationary) {
      return match('reactive-strike:movement',{kind:'melee-strike',targetId:event.actorId,ignoreMap:true,countTowardMap:false,disruptOnCritical:false});
    }
    return miss('wrong-trigger-phase');
  }
  // Event.targetIds can describe a larger action; the projected target is the
  // particular attack/damage subject, not every member of the root target list.
  if (facts.targetId !== reactorId || event.actorId === reactorId) return miss('not-triggering-target');
  if (ruleId === 'nimble-dodge') {
    if (event.type !== 'check.before' || facts.checkKind !== 'attack' || !yes(facts.targetedByAttack)) return miss('not-attack-targeting-window');
    if (!yes(facts.canSeeAttacker) || !no(facts.encumbered)) return miss('visibility-or-encumbrance');
    if (!facts.checkId) return miss('missing-check-identity');
    return match('nimble-dodge:targeted',{kind:'scoped-ac-modifier',modifierType:'circumstance',value:2,checkId:facts.checkId,targetId:reactorId});
  }
  if (ruleId === 'shield-block') {
    if (event.type !== 'damage.before' || !yes(facts.damageFromAttack)) return miss('not-attack-damage-window');
    if (!yes(facts.shieldRaised) || !yes(facts.shieldUsable) || !facts.shieldId) return miss('shield-not-ready');
    if (!Array.isArray(facts.damageComponents) || !facts.damageComponents.some(c=>physical.has(c?.type)&&Number.isFinite(c.amount)&&c.amount>0)) return miss('no-physical-attack-damage');
    if (!facts.damageId) return miss('missing-damage-identity');
    return match('shield-block:physical-attack',{kind:'shield-block',shieldId:facts.shieldId,damageId:facts.damageId,targetId:reactorId});
  }
  if (event.type !== 'check.degree' || facts.checkKind !== 'attack' || !yes(facts.meleeStrike) || !yes(facts.attackerEnemy) ||
      !['success','critical-success'].includes(facts.degree)) return miss('not-melee-strike-hit');
  if (!yes(facts.shieldWielded) || !yes(facts.shieldUsable) || !facts.shieldId) return miss('shield-not-wielded');
  if (!facts.checkId) return miss('missing-check-identity');
  return match('reactive-shield:melee-hit',{kind:'raise-shield-and-reassess',shieldId:facts.shieldId,checkId:facts.checkId,targetId:reactorId});
}

/** Exact source exceptions are applied by A's exception resolver through this
 * port. A result of false or missing proof fails closed; do not interpret all
 * manipulate or move traits as automatically provoking every possible reaction.
 * Required ports: grants(state,action,event), facts(state,action,event,reactorId),
 * triggerAllowed(state,action,event,grant,triggerId), legal(state,action,event,grant,match).
 * grants are ordered by explicit adjudication policy and contain
 * {reactorId, ruleId, actionId}; distinct options require distinct action IDs.
 * legal is the authoritative action/resource availability check (D/A).
 */
export function createReactionEligibility(ports) {
  for (const name of ['grants','facts','triggerAllowed','legal']) if(typeof ports[name]!=='function') throw Error('Missing reaction eligibility port: '+name);
  function inspect(state,action,event) {
    const candidates=[], diagnostics=[], seen=new Set(), seenRules=new Map(), offers=[];
    for(const grant of ports.grants(state,action,event)) {
      if(!grant.reactorId||!grant.ruleId||!grant.actionId) throw Error('Invalid reaction grant');
      const id=JSON.stringify([event.id,grant.reactorId,grant.actionId]);
      // Duplicate grant sources of the same registered action are not additional
      // reactions; differing rule IDs under one action ID require adjudication.
      if(seen.has(id)) {
        const prior=seenRules.get(id);
        if(prior!==grant.ruleId) throw Error('Conflicting reaction grant rules: '+id);
        continue;
      }
      seen.add(id);seenRules.set(id,grant.ruleId);
      const facts=ports.facts(state,action,event,grant.reactorId);
      const result=matchReactionTrigger(grant.ruleId,event,grant.reactorId,facts);
      let reason;
      if(!result.eligible) reason=result.reason;
      else if(ports.triggerAllowed(state,action,event,grant,result.triggerId)!==true) reason='trigger-suppressed-or-unresolved';
      else if(ports.legal(state,action,event,grant,result)!==true) reason='reaction-action-unavailable';
      if(reason) diagnostics.push({id,reactorId:grant.reactorId,ruleId:grant.ruleId,reason});
      else {
        const choice={id,eventId:event.id,reactorId:grant.reactorId,actionId:grant.actionId};
        candidates.push(choice);offers.push({choice,ruleId:grant.ruleId,triggerId:result.triggerId,effect:result.effect});
      }
    }
    return {candidates,diagnostics,offers};
  }
  return {inspect,candidates:(state,action,event)=>inspect(state,action,event).candidates,
    /** Recompute effect from authoritative facts after a choice, not UI metadata. */
    selected(state,action,event,choice) {
      const offer=inspect(state,action,event).offers.find(o=>o.choice.id===choice.id && o.choice.eventId===choice.eventId && o.choice.reactorId===choice.reactorId && o.choice.actionId===choice.actionId);
      if(!offer) throw Error('Reaction no longer eligible');
      return offer;
    }};
}
