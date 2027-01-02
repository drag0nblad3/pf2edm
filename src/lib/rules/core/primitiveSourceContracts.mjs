// Leaf schema checks, not mechanical implementation. Declarations are
// never effects: a later reviewed source/profile binder owns them.
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const exact=(v,required,optional=[])=>record(v)&&required.every(k=>Object.hasOwn(v,k))&&Object.keys(v).every(k=>required.includes(k)||optional.includes(k));
const text=v=>typeof v==='string'&&v.trim().length>0;
const pos=v=>Number.isSafeInteger(v)&&v>0;
const actor=v=>['origin','recipient','each-recipient'].includes(v);
const issue=message=>({code:'unsupported-input',message});
const units=['round','turn','minute','hour','day','week','month'];
const unit=v=>typeof v==='string'&&units.includes(v.replace(/s$/,''));
// A maximum is the cap of a sustained duration.
const duration=v=>v===null||exact(v,['kind','value','unit'])&&v.kind==='maximum'&&pos(v.value)&&unit(v.unit)||exact(v,['value','unit'])&&pos(v.value)&&unit(v.unit)||exact(v,['boundary','owner','turn'])&&['start','end'].includes(v.boundary)&&['origin','recipient','subject'].includes(v.owner)&&v.turn==='next';
const declaration=(kind,data,requires)=>({declaration:kind,data,requires});
const incrementFormula=v=>typeof v==='string'&&/^(?:[1-9][0-9]{0,2}d(?:4|6|8|10|12|20)(?:\+[0-9]{1,4})?|[1-9][0-9]{0,3})$/.test(v);
export const sourceContracts={
 'effect.timed-property':i=>exact(i,['recipient','property','duration'])&&i.recipient==='recipient'&&exact(i.duration,['value','unit'])&&i.duration.unit==='round'&&(i.property==='vitality-healing-half'&&[1,10].includes(i.duration.value)||i.property==='reactions-prohibited'&&i.duration.value===10)?{scope:'target',operation:'modifier.timed',data:{recipient:'recipient',selectors:[i.property],value:1,type:'untyped',rounds:i.duration.value,effectTrait:null},requires:['owning-application','duration-policy']}:issue('Expected reviewed finite recipient property'),
 'movement.base-speed':i=>exact(i,['recipient','mode','feet','duration'])&&i.recipient==='origin'&&i.mode==='fly'&&pos(i.feet)&&i.feet>=5&&i.feet<=120&&i.feet%5===0&&exact(i.duration,['boundary','owner','turn'])&&i.duration.boundary==='end'&&i.duration.owner==='origin'&&i.duration.turn==='next'?{scope:'action',operation:'modifier.timed',data:{recipient:'origin',selectors:['base-fly-speed'],value:i.feet,type:'untyped',nextOriginEnd:true,effectTrait:null},requires:['movement-speed-floor','duration-policy','owning-application']}:issue('Expected bounded origin fly Speed and finite next-turn clock'),
 'attack.environmental-strike':i=>{
  if(!exact(i,['recipient','strikeId','bonus','formula','damageType'],['deadlyDie'])||i.recipient!=='recipient'||!text(i.strikeId)||!Number.isSafeInteger(i.bonus)||typeof i.formula!=='string'||!/^([1-9][0-9]?)d(4|6|8|10|12|20)(\+[0-9]{1,4})?$/.test(i.formula)||!['bludgeoning','piercing','slashing'].includes(i.damageType)||i.deadlyDie!==undefined&&![4,6,8,10,12].includes(i.deadlyDie))return issue('Expected reviewed fixed environmental Strike');
  return {scope:'target',operation:'attack.environmental-strike',data:i,requires:['environmental-action-owner','strike-profile-authority','response-window-authority'],output:{kind:'degree',values:['criticalFailure','failure','success','criticalSuccess'],aliases:[]}};
 },
 'condition.environmental-hold':i=>exact(i,['recipient','strikeId','escapeDC','suspension'])&&i.recipient==='recipient'&&text(i.strikeId)&&pos(i.escapeDC)&&i.suspension==='board-owned'?{scope:'target',operation:'condition.environmental-hold',data:i,requires:['owning-application','restraint-source-authority','suspension-and-release-authority']}:issue('Expected source-owned restraint and board-owned suspension'),
 // Counteract one chosen condition's effect on the recipient (Mercy); the caster's statistic and the effect's own rank/DC decide.
 'effect.counteract-condition':i=>exact(i,['recipient','condition',...(i?.suppresses===undefined?[]:['suppresses'])])&&(i.suppresses===undefined||i.suppresses===true)&&i.recipient==='recipient'&&text(i.condition)?{scope:'target',operation:'counteract.condition',data:i,requires:['original-effect-rank-dc','counteract-statistic','exact-effect-removal']}:issue('Expected one chosen condition to counteract'),
 // A benefit tied to one other creature: a bonus against it, or its Hit Points shared (nativePrimitiveLinkedCondition.ts).
 'effect.linked-condition':i=>i?.kind==='spell-shield'&&exact(i,['recipient','kind','value','whileStance'])&&i.recipient==='recipient'&&pos(i.value)&&text(i.whileStance)||i?.kind==='cast-wound'&&exact(i,['recipient','kind','formula','type','multiplier','rounds'])&&i.recipient==='recipient'&&/^[1-9]\d?d(?:4|6|8|10|12)$/.test(i.formula)&&text(i.type)&&[1,2].includes(i.multiplier)&&pos(i.rounds)||i?.kind==='against-origin'&&exact(i,['recipient','kind','to','type','value','rounds',...(i.effectTrait===undefined?[]:['effectTrait']),...(i.saveEachTurn===undefined?[]:['saveEachTurn'])])&&i.recipient==='recipient'&&['attacks-and-damage','saves'].includes(i.to)&&['status','circumstance'].includes(i.type)&&Number.isSafeInteger(i.value)&&i.value<0&&pos(i.rounds)&&(i.effectTrait===undefined||text(i.effectTrait))&&(i.saveEachTurn===undefined||['fortitude','reflex','will'].includes(i.saveEachTurn))||exact(i,['recipient','kind','value','rounds','sustained'])&&i.recipient==='recipient'&&['foe-ward','pain-link'].includes(i.kind)&&pos(i.value)&&pos(i.rounds)&&typeof i.sustained==='boolean'?{scope:'target',operation:'effect.linked-condition',data:i,requires:['linked-creature-authority','owning-application']}:issue('Expected a reviewed linked condition'),
 'effect.counteract-light':i=>exact(i,['geometry'])&&i.geometry==='ray'?{scope:'target',operation:'counteract.light',data:i,requires:['authoritative-ray','original-effect-rank-dc','counteract-statistic','exact-effect-removal']}:issue('Expected reviewed ray counteraction geometry'),
 'check.skill-diversion':i=>exact(i,['mode','circumstanceBonus'])&&i.mode==='visual'&&i.circumstanceBonus===2?{scope:'action',operation:'check.skill-diversion',data:i,requires:['visual-diversion','subordinate-action']}:issue('Expected a reviewed visual diversion'),
 // An illusion in the caster's chosen square flanks for one melee attack (nativePsychicLeaves.ts).
 'effect.flanking-illusion':i=>exact(i,[])?{scope:'action',operation:'effect.flanking-illusion',data:i,requires:['player-square','flanking-policy','owning-application']}:issue('Expected a flanking illusion'),
 'effect.magic-sense':i=>exact(i,['radiusFt','saveBonus','rounds'])&&pos(i.radiusFt)&&[0,1,2].includes(i.saveBonus)&&pos(i.rounds)?{scope:'action',operation:'effect.magic-sense',data:i,requires:['magic-presence','owning-application']}:issue('Expected a reviewed magic sense'),
 'effect.communicate':i=>exact(i,['recipient'])&&i.recipient==='recipient'?{scope:'target',operation:'effect.communicate',data:i,requires:['recipient-reached']}:issue('Expected one recipient of the message'),
 'effect.send-held-item':i=>exact(i,['recipient','maxBulk'])&&i.recipient==='recipient'&&[0.1,1].includes(i.maxBulk)?{scope:'target',operation:'effect.send-held-item',data:i,requires:['player-held-item','willing-recipient']}:issue('Expected one held object to send'),
 'vitality.stabilize':i=>exact(i,['recipient'])&&i.recipient==='recipient'?{scope:'target',operation:'vitality.stabilize',data:{recipient:i.recipient},requires:['stabilize-policy']}:issue('Expected the reviewed recipient to lose Dying'),
 // A source-owned light emitter attached to the recipient; radii, lifetime and cap are reviewed source data.
 'effect.illumination':i=>exact(i,['recipient','brightRadiusFt','dimRadiusFt','magical','lifetime','maxActivePerOrigin'])&&i.recipient==='recipient'&&pos(i.brightRadiusFt)&&pos(i.dimRadiusFt)&&i.magical===true&&i.lifetime==='until-daily-preparations'&&pos(i.maxActivePerOrigin)?{scope:'target',operation:'effect.illumination',data:i,requires:['illumination-policy','owning-application']}:issue('Expected a reviewed attached light emitter'),
 'effect.armed-check-bonus':i=>exact(i,['recipient','grant','value','bonusType','expires','immunityRounds'])&&i.recipient==='recipient'&&text(i.grant)&&pos(i.value)&&i.bonusType==='status'&&i.expires==='origin-next-turn-start'&&pos(i.immunityRounds)?{scope:'target',operation:'effect.armed-check-bonus',data:i,requires:['armed-bonus-consumption','owning-application']}:issue('Expected a one-use armed check bonus with temporary immunity'),
 // A spell ward on one creature: attackers save against the caster's spell DC first (attackWard.ts).
 'effect.attack-ward':i=>exact(i,['recipient','save','durationRounds'])&&i.recipient==='recipient'&&i.save==='will'&&pos(i.durationRounds)?{scope:'target',operation:'effect.attack-ward',data:i,requires:['spell-dc','attack-ward-gate']}:issue('Expected a reviewed attack ward'),
 // The caster's chosen held weapon damage as if it hit with a melee Strike (weaponStrikeProgram.ts lowers it).
 // A critical axe leaf reads the attack total (its splash compares it with another creature's AC).
 'damage.weapon-strike':i=>exact(i,['recipient','weaponId','critical'],['valueBinding'])&&i.recipient==='recipient'&&text(i.weaponId)&&typeof i.critical==='boolean'&&(i.valueBinding===undefined||i.valueBinding==='prior-attack-total'&&i.critical)?{scope:'target',operation:'damage.weapon-strike',data:{...i,...(i.valueBinding?{valueOutput:'attack-total'}:{})},requires:['damage-policy','held-weapon-choice','owning-application',...(i.valueBinding?['prior-native-amount']:[])],...(i.valueBinding?{input:{kind:'degree',explicit:true}}:{})}:issue('Expected a held weapon damage leaf'),
 // Self-only fortune on the caster's next attack roll this turn, with temporary immunity.
 'effect.next-attack-fortune':i=>(exact(i,['recipient','grant','expires','immunityRounds'])&&text(i.grant)&&i.expires==='origin-turn-end'||exact(i,['recipient','grant','expires','durationRounds','immunityRounds'])&&i.grant==='Misfortune Cancellation'&&i.expires==='cancel-on-use'&&pos(i.durationRounds))&&i.recipient==='self'&&pos(i.immunityRounds)?{scope:'target',operation:'effect.next-attack-fortune',data:i,requires:['fortune-consumption','owning-application']}:issue('Expected a self-only next-attack fortune with temporary immunity'),
 // Temporary fundamental runes on one weapon the recipient wields; the weapon is the caster's cast-time choice.
 'effect.weapon-property-rune':i=>exact(i,['recipient','allowedRunes','durationRounds','expires'],['potencyFloor','metalTargetFormula'])&&(i.potencyFloor===undefined&&i.metalTargetFormula===undefined||i.allowedRunes?.length===1&&[1,2,3].includes(i.potencyFloor)&&/^1d(?:6|8|10|12)$/.test(i.metalTargetFormula))&&i.recipient==='recipient'&&Array.isArray(i.allowedRunes)&&i.allowedRunes.length>0&&new Set(i.allowedRunes).size===i.allowedRunes.length&&i.allowedRunes.every(r=>typeof r==='string'&&/^[a-z-]+$/.test(r))&&Number.isSafeInteger(i.durationRounds)&&i.durationRounds>0&&i.expires==='origin-turn-start'?{scope:'target',operation:'effect.weapon-property-rune',data:i,requires:['chosen-weapon','weapon-rune-policy','duration-policy']}:issue('Expected a timed chosen property rune grant'),
 'effect.weapon-rune-upgrade':i=>exact(i,['recipient','potency','striking','durationRounds','expires'])&&i.recipient==='recipient'&&[1,2,3].includes(i.potency)&&[1,2,3].includes(i.striking)&&pos(i.durationRounds)&&i.expires==='origin-turn-start'?{scope:'target',operation:'effect.weapon-rune-upgrade',data:i,requires:['chosen-wielded-weapon','strike-rune-projection','owning-application']}:issue('Expected temporary fundamental runes on a chosen wielded weapon'),
 // Extra damage and an attack bonus on one weapon the recipient wields, for a time or for its next Strike.
 'effect.weapon-end-turn-damage':i=>exact(i,['recipient','perHit','maximumHits','damageType','durationRounds','expires'])&&i.recipient==='recipient'&&pos(i.perHit)&&i.perHit<=5&&i.maximumHits===4&&i.damageType==='sonic'&&i.durationRounds===10&&i.expires==='origin-turn-start'?{scope:'target',operation:'effect.weapon-end-turn-damage',data:i,requires:['chosen-wielded-weapon','weapon-strike-receipts','recipient-turn-boundary']}:issue('Expected a timed weapon end-turn discharge'),
 'effect.weapon-infusion':i=>exact(i,['recipient','name','formula','damageType','durationRounds','expires'],['attackBonus','sanctified','nextStrike'])&&i.recipient==='recipient'&&text(i.name)&&/^[1-9]d(4|6|8|10|12)$/.test(i.formula)&&text(i.damageType)&&(i.attackBonus===undefined||i.attackBonus===1)&&(i.sanctified===undefined||i.sanctified===true)&&(i.nextStrike===undefined||i.nextStrike===true)&&pos(i.durationRounds)&&i.expires==='origin-turn-start'?{scope:'target',operation:'effect.weapon-infusion',data:i,requires:['chosen-wielded-weapon','strike-rune-projection','owning-application']}:issue('Expected a timed infusion of a chosen wielded weapon'),
 // An object in the aimed square that takes the damage of Strikes against its owner's allies beside it.
 'effect.guardian-tree':i=>exact(i,['anchor','armorClass','hitPoints','duration'],['strike'])&&i.anchor==='cast-area'&&(i.strike===undefined?i.armorClass===10:i.armorClass==='spell-dc'&&exact(i.strike,['formula','types','reachFt'])&&/^[1-9]\d?d(4|6|8|10|12)$/.test(i.strike.formula)&&Array.isArray(i.strike.types)&&i.strike.types.length>0&&i.strike.types.every(t=>typeof t==='string')&&pos(i.strike.reachFt))&&pos(i.hitPoints)&&i.hitPoints<=100&&i.hitPoints%10===0&&exact(i.duration,['value','unit'],['sustained'])&&(i.duration.sustained===true)===(i.strike!==undefined)&&i.duration.value===10&&i.duration.unit==='round'?{scope:'action',operation:'object.guardian-tree',data:i,requires:['owning-application','authoritative-area-cells','duration-policy']}:issue('Expected one guardian tree placed by its cast'),
 'effect.terrain-zone':i=>{
  const d=i.damage,clock=i.duration;
  // A spell's entry says who meets its area and what follows; the step only places it.
  if(i.contact!==undefined){
   const timed=exact(clock,['value','unit'],['sustained'])&&clock.unit==='round'&&pos(clock.value)&&clock.value<=600&&(clock.sustained===undefined||clock.sustained===true);
   if(!exact(i,['anchor','difficult','duration','contact'],['concealment','dismissible'])||i.anchor!=='cast-area'||typeof i.difficult!=='boolean'||i.concealment!==undefined&&i.concealment!==true||i.dismissible!==undefined&&i.dismissible!==true||!timed||
    !exact(i.contact,['entry','rank'],['choice'])||i.contact.choice!==undefined&&!text(i.contact.choice)||typeof i.contact.entry!=='string'||!i.contact.entry.startsWith('spells:')||!pos(i.contact.rank)||i.contact.rank>10)return issue('Expected a spell area placed by its cast, with its entry and finite duration');
   return {scope:'action',operation:'terrain.zone',data:i,requires:['owning-application','authoritative-area-cells','duration-policy','terrain-contact-authority','original-save-dc']};
  }
  // Warped space: it stretches or shortens ranged attacks, and its amp fixes it in place.
  if(i.lens!==undefined){
   const l=i.lens;
   if(!exact(i,['anchor','difficult','duration','lens'])||i.anchor!=='cast-area'||i.difficult!==false||!exact(l,['ft'],['fixed'])||!pos(l.ft)||l.ft%5||l.fixed!==undefined&&l.fixed!==true||
    !exact(clock,['value','unit'],['sustained'])||clock.unit!=='round'||clock.value!==10||(clock.sustained===true)===(l.fixed===true))return issue('Expected a lens placed by its cast, Sustained or fixed in place');
   return {scope:'action',operation:'terrain.zone',data:i,requires:['owning-application','authoritative-area-cells','duration-policy','terrain-contact-authority']};
  }
  const next=exact(clock,['boundary','owner','turn'])&&['start','end'].includes(clock.boundary)&&['origin','recipient'].includes(clock.owner)&&clock.turn==='next'&&(i.anchor==='target-space'||clock.owner==='origin');
  const rounds=exact(clock,['value','unit'])&&clock.unit==='round'&&pos(clock.value)&&clock.value<=600;
  // A sustained cast area (Animated Assault): its only trigger is the caster's Sustain, capped at the spell's rounds.
  const sustained=exact(clock,['sustained','value','unit'])&&clock.sustained===true&&clock.unit==='round'&&pos(clock.value)&&clock.value<=600&&i.anchor==='cast-area'&&!i.difficult&&!i.balance&&d?.trigger==='sustain';
  const b=i.balance;
  if(!exact(i,['anchor','difficult','duration'],['damage','balance','concealment','dismissible','ignites','barriers'])||i.dismissible!==undefined&&(i.dismissible!==true||i.anchor!=='cast-area')||i.barriers!==undefined&&(i.anchor!=='cast-area'||!i.difficult||d||b||i.ignites!==undefined||!rounds||!exact(i.barriers,['clearedBy','fliers'])||i.barriers.clearedBy!=='interact'||typeof i.barriers.fliers!=='boolean')||i.ignites!==undefined&&(i.anchor!=='cast-area'||!i.difficult||d||b||!rounds||!exact(i.ignites,['by','persistent'])||i.ignites.by!=='fire'||!exact(i.ignites.persistent,['formula','type'])||!incrementFormula(i.ignites.persistent.formula)||i.ignites.persistent.type!=='fire')||i.concealment!==undefined&&(i.concealment!==true||i.anchor!=='cast-area'||b||sustained)||!['target-space','target-and-adjacent','cast-area'].includes(i.anchor)||typeof i.difficult!=='boolean'||!i.difficult&&!d&&!b&&!i.concealment||!(next||rounds||sustained)||(d?.trigger==='sustain')!==sustained||
    b!==undefined&&(!exact(b,['statistic','alternativeSkill'])||b.statistic!=='reflex'||b.alternativeSkill!=='acrobatics'||i.anchor!=='cast-area')||
    d!==undefined&&(!exact(d,['formula','type','trigger'],['save'])||!incrementFormula(d.formula)||!['acid','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void'].includes(d.type)||!['enter-square','enter-area','start-turn','end-turn','enter-area-or-start-turn','sustain'].includes(d.trigger)||
    d.save!==undefined&&(!exact(d.save,['statistic','basic'])||!['fortitude','reflex','will'].includes(d.save.statistic)||d.save.basic!==true)))return issue('Expected bounded ground terrain, explicit trigger and finite turn duration');
  return {scope:i.anchor==='cast-area'?'action':'target',operation:'terrain.zone',data:i,requires:['owning-application','authoritative-area-cells','duration-policy','terrain-contact-authority',...(d?.save||b?['original-save-dc']:[])]};
 },
 'effect.recurring-healing':i=>{
  const rounds=i.duration?.value;
  const sustained=exact(i.duration,['value','unit','sustained'])&&i.duration.sustained===true;
  if(i.recipient==='secondary'&&exact(i,['recipient','amount','eligibility','duration','valueBinding'])&&i.valueBinding==='prior-positive-damage'&&pos(i.amount)&&i.amount<=100&&i.eligibility==='any'&&sustained&&i.duration.unit==='round'&&pos(rounds)&&rounds<=600)return {scope:'target',operation:'healing.recurring',data:{recipient:'secondary',amount:i.amount,eligibility:i.eligibility,rounds,sustained:true,valueOutput:'damage'},requires:['healing-policy','duration-policy','owning-application','prior-native-amount','secondary-recipient'],input:{kind:'damage-amount',explicit:true}};
  const temp=i.temporaryHpOnSustain,regen=i.regeneration;
  const validRegen=exact(regen,['deactivationTypes'])&&Array.isArray(regen.deactivationTypes)&&regen.deactivationTypes.length>0&&new Set(regen.deactivationTypes).size===regen.deactivationTypes.length&&regen.deactivationTypes.every(t=>['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void'].includes(t));
  if(!(exact(i,['recipient','amount','eligibility','duration'])||!sustained&&validRegen&&exact(i,['recipient','amount','eligibility','duration','regeneration'])||sustained&&exact(i,['recipient','amount','eligibility','duration','temporaryHpOnSustain'])&&pos(temp)&&temp<=100)||i.recipient!=='recipient'||!pos(i.amount)||i.amount>100||!['any','living','void-healing','undead'].includes(i.eligibility)||!(sustained||exact(i.duration,['value','unit']))||i.duration.unit!=='round'||!pos(rounds)||rounds>600)return issue('Expected fixed recurring healing and finite or sustained rounds');
  return {scope:'target',operation:'healing.recurring',data:{recipient:i.recipient,amount:i.amount,eligibility:i.eligibility,rounds,...(sustained?{sustained:true}:{}),...(temp===undefined?{}:{temporaryHpOnSustain:temp}),...(validRegen?{regeneration:regen}:{})},requires:['healing-policy','duration-policy','owning-application']};
 },
 'composition.area-trigger':i=>{
  if(!record(i)||!pos(i.count)||i.count>128||
    !(exact(i,['mode','count'])&&i.mode==='enter'||exact(i,['mode','count','radiusFt','seconds','eligible'])&&i.mode==='dwell'&&pos(i.radiusFt)&&pos(i.seconds)&&i.eligible==='living'))
   return issue('Expected bounded entry or living occupancy trigger');
  return declaration('area-trigger',i,['spatial-membership-authority','trigger-transaction-owner',...(i.mode==='dwell'?['clock-authority','continuous-occupancy']:[])]);
 },
 'composition.environmental-turn':i=>{
  if(!exact(i,['initiativeModifier','actions','actionPolicy'],['distanceFt'])||!Number.isSafeInteger(i.initiativeModifier)||!pos(i.actions)||i.actions>16||
    !(i.actionPolicy==='swept-area'&&pos(i.distanceFt)||i.actionPolicy==='prior-outcome-emitter'&&i.actions===1&&i.distanceFt===undefined))
   return issue('Expected fixed source-owned initiative routine');
  return declaration('environmental-turn',i,['environmental-action-owner','initiative-authority','action-budget-authority',i.actionPolicy==='swept-area'?'movement-path-authority':'outcome-target-authority']);
 },
 'composition.disable-objective':i=>{
  if(!exact(i,['required','criticalSuccess','budgetReduction'])||!pos(i.required)||i.required>128||i.criticalSuccess!==2||![0,1].includes(i.budgetReduction))
   return issue('Expected cumulative disable objective and explicit routine action reduction');
  return declaration('disable-objective',i,['skill-check-authority','check-progress-owner','action-budget-authority']);
 },
 // A source's fixed environmental origin is a declaration, not a fabricated
 // creature or permission to activate an action. Native binding must own it.
 'composition.environmental-origin':i=>{
  if(!exact(i,['sourceId','traits','magical'],['spellSourceId'])||!text(i.sourceId)||!Array.isArray(i.traits)||!i.traits.every(text)||new Set(i.traits).size!==i.traits.length||typeof i.magical!=='boolean'||i.spellSourceId!==undefined&&!text(i.spellSourceId))
   return issue('Expected exact environmental source, effect traits and magic policy');
  return declaration('environmental-origin',i,['environmental-action-owner','origin-identity','effect-trait-policy','target-geometry-authority','response-window-authority']);
 },
 'condition.increase':i=>{
  if(!exact(i,['recipient','name','amount'])||i.recipient!=='recipient'||!text(i.name)||!(pos(i.amount)||incrementFormula(i.amount)))
   return issue('Expected positive additive valued condition amount');
  return {scope:'target',operation:'condition.increase',data:i,requires:['condition-identity','additive-condition-policy','owning-application',...(typeof i.amount==='string'?['roll-identity']:[])]};
 },
 'effect.damage-defense':i=>{
  const rounds=i.duration?.unit==='round'?i.duration.value:i.duration?.unit==='minute'?i.duration.value*10:0;
  const turnEdge=(boundary,owner)=>exact(i.duration,['boundary','owner','turn'])&&i.duration.boundary===boundary&&i.duration.owner===owner&&i.duration.turn==='next',nextRecipientStart=turnEdge('start','recipient'),nextOriginEnd=turnEdge('end','origin'),sustained=exact(i.duration,['kind','value','unit'])&&i.duration.kind==='maximum'&&pos(rounds)&&rounds<=600;
  const types=['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void'];
  if(!exact(i,['recipient','defenses','duration'])||i.recipient!=='recipient'||!nextRecipientStart&&!nextOriginEnd&&!sustained&&(!exact(i.duration,['value','unit'])||!pos(rounds)||rounds>600)||!Array.isArray(i.defenses)||!i.defenses.length||i.defenses.length>8||!i.defenses.every(d=>exact(d,['defense','damageType','value'],['exceptMaterials','exceptTypes'])&&(d.exceptMaterials===undefined||d.defense==='resistance'&&d.damageType==='physical'&&Array.isArray(d.exceptMaterials)&&d.exceptMaterials.length===1&&['silver','adamantine'].includes(d.exceptMaterials[0]))&&(d.exceptTypes===undefined||d.defense==='resistance'&&d.damageType==='all-damage'&&Array.isArray(d.exceptTypes)&&d.exceptTypes.length>0&&d.exceptTypes.every(t=>types.includes(t)))&&(d.defense==='immunity'?(types.includes(d.damageType)||['precision','fall-damage'].includes(d.damageType))&&d.value===1:['resistance','weakness'].includes(d.defense)&&(types.includes(d.damageType)||d.defense==='resistance'&&['physical','all-damage'].includes(d.damageType))&&pos(d.value)))||new Set(i.defenses.map(d=>d.defense+':'+d.damageType)).size!==i.defenses.length)return issue('Expected fixed typed defense group and duration');
  return {scope:'target',operation:'defense.timed',data:{recipient:i.recipient,defenses:i.defenses,...(nextRecipientStart?{nextRecipientStart:true}:nextOriginEnd?{nextOriginEnd:true}:{rounds,...(sustained?{sustained:true}:{})})},requires:['damage-defense-policy','duration-policy','owning-application']};
 },
 'composition.source-reference':i=>{
  if(!exact(i,['reference','targetId','name','type','referenceStatus','label','relationship'])||![i.reference,i.targetId,i.name].every(text)||
   !['effect','condition','action','feat','spell','equipment','consumable'].includes(i.type)||!['exact-source','name-review'].includes(i.referenceStatus)||
   !(i.label===null||text(i.label))||i.relationship!=='requires-review')return issue('Expected source-link declaration');
  return declaration('source-reference',i,['source-relationship-review',...(i.referenceStatus==='name-review'?['exact-source-identity']:[])]);
 },
 'resource.cost':i=>{
  if(exact(i,['kind','source','action','traits','costBinding'],['actions'])&&i.source==='activation'&&i.costBinding==='declared-not-paid'&&
   (i.action===null||['Interact','Strike','Cast a Spell'].includes(i.action))&&Array.isArray(i.traits)&&i.traits.every(t=>['concentrate','manipulate'].includes(t))&&new Set(i.traits).size===i.traits.length&&
   (i.kind==='actions'&&[1,2,3].includes(i.actions)||['free','reaction'].includes(i.kind)&&!Object.hasOwn(i,'actions')))
   return declaration('activation-cost',i,['cost-authority','activation-action-review',...(i.kind==='reaction'?['reaction-trigger-authority']:[])]);
  if(exact(i,['kind','min','max','source'])&&['range','choice'].includes(i.kind)&&i.source==='action-glyph'&&[1,2,3].includes(i.min)&&[1,2,3].includes(i.max)&&i.min<i.max)
   return declaration('variable-action-cost',i,['cost-authority','mode-selection']);
  return issue('Expected bounded activation or variable action cost declaration');
 },
 'resource.frequency':i=>{
  if(!exact(i,['count','period','owner'])||!pos(i.count)||i.owner!=='origin'||
   !(units.includes(i.period)||exact(i.period,['value','unit'])&&pos(i.period.value)&&unit(i.period.unit)))return issue('Expected simple frequency declaration');
  return declaration('frequency',i,['frequency-policy','owned-use-history','clock-authority']);
 },
 'condition.lodged-projectile':i=>exact(i,['recipient','degree','trigger','removal'])&&i.recipient==='recipient'&&['success','criticalSuccess'].includes(i.degree)&&i.trigger==='recipient-next-turn-end'&&i.removal==='paid-interact'?{scope:'target',operation:'condition.lodged-projectile',data:i,requires:['owning-application','cast-rank','recipient-turn-boundary','interact-recovery','shared-area-damage'],requiresGate:true}:issue('Expected reviewed hit-gated lodged projectile'),
 'effect.forbidden-action':i=>exact(i,['recipient','action','dice'])&&i.recipient==='recipient'&&['strike','stride','cast-a-spell'].includes(i.action)&&pos(i.dice)&&i.dice<=20?{scope:'target',operation:'effect.forbidden-action',data:i,requires:['owning-application','original-spell-dc','recipient-turn-boundary']}:issue('Expected one forbidden action and its damage dice'),
 'movement.granted-reaction':i=>exact(i,['recipient'])&&i.recipient==='recipient'?{scope:'target',operation:'movement.granted-reaction',data:i,requires:['recipient-reaction','safe-ground-movement','player-destination']}:issue('Expected a recipient reaction to Step or Stride'),
 'escape.granted-reaction':i=>exact(i,['recipient'])&&i.recipient==='recipient'?{scope:'target',operation:'escape.granted-reaction',data:i,requires:['recipient-reaction','escape-recovery']}:issue('Expected a recipient reaction to Escape'),
 'condition.by-highest-attribute':i=>exact(i,['recipient','value','rounds'])&&i.recipient==='recipient'&&pos(i.value)&&i.value<=4&&pos(i.rounds)&&i.rounds<=100?{scope:'target',operation:'condition.by-highest-attribute',data:i,requires:['owning-application','duration-policy']}:issue('Expected a finite highest-attribute condition curse'),
 'knowledge.recall-burst':i=>exact(i,['count'])&&pos(i.count)&&i.count<=6?{scope:'action',operation:'knowledge.recall-burst',data:i,requires:['recall-knowledge']}:issue('Expected a bounded Recall Knowledge burst'),
 'maneuver.outcome':i=>exact(i,['recipient','maneuver','degree'],['carries'])&&(i.carries===undefined||i.carries===true&&i.maneuver==='disarm'&&i.degree==='criticalSuccess')&&i.recipient==='recipient'&&['trip','shove','disarm'].includes(i.maneuver)&&['success','criticalSuccess','criticalFailure'].includes(i.degree)?{scope:'target',operation:'maneuver.outcome',data:i,requires:['owning-application','condition-ownership'],requiresGate:true}:issue('Expected one graded maneuver outcome'),
 'affliction.expose':i=>exact(i,['recipient','affliction','degree'])&&i.recipient==='recipient'&&typeof i.affliction==='string'&&/^spells:[A-Za-z0-9]+(?:\/[a-z-]+)?$/.test(i.affliction)&&['criticalFailure','failure','criticalSuccess'].includes(i.degree)?{scope:'target',operation:'affliction.expose',data:i,requires:['owning-application','original-spell-dc','affliction-authority','clock-authority'],requiresGate:true}:issue('Expected the owning spell affliction and its save result'),
 'condition.impalement':i=>exact(i,['recipient','degree','grounding','duration'])&&i.recipient==='recipient'&&['success','criticalSuccess'].includes(i.degree)&&i.grounding==='board-at-hit'&&exact(i.duration,['value','unit'])&&i.duration.value===10&&i.duration.unit==='round'?{scope:'target',operation:'condition.impalement',data:i,requires:['owning-application','original-spell-dc','cast-rank','grounding-authority','escape-recovery'],requiresGate:true}:issue('Expected reviewed hit-gated impalement'),
 'condition.apply':i=>{
  if(!exact(i,['recipient','conditionId','name','value'],['reference','referenceStatus','duration','durationBinding','lifetimeBinding','valueBinding','interactRecovery','conditionValueMode','conditionSpeedPenaltyFt','automaticRetch','escapeDC','heldBy','extraActions','triggersManipulateOnTurnStart','repeatSave','preserveIfDamagedOrigin','strikeBonusDamage','wakeAsleepParalyzedRounds','recipientMetal'])||!actor(i.recipient)||
   ![i.conditionId,i.name].every(text)||!(i.value===null||pos(i.value))||
   (i.reference!==undefined&&!text(i.reference))||(i.referenceStatus!==undefined&&!['exact-source','name-review'].includes(i.referenceStatus))||
   Object.hasOwn(i,'reference')!==Object.hasOwn(i,'referenceStatus')||i.duration!==undefined&&!duration(i.duration)||i.durationBinding!==undefined&&(i.durationBinding!=='owning-effect'||i.duration!=null)||
   i.triggersManipulateOnTurnStart!==undefined&&i.triggersManipulateOnTurnStart!==true||
   i.preserveIfDamagedOrigin!==undefined&&(i.preserveIfDamagedOrigin!==true||i.name!=='Frightened')||
   i.repeatSave!==undefined&&!(exact(i.repeatSave,['save','on'],['reduceRounds'])&&['fortitude','reflex','will'].includes(i.repeatSave.save)&&['origin-start','target-end'].includes(i.repeatSave.on)&&(i.repeatSave.reduceRounds===undefined||pos(i.repeatSave.reduceRounds)))||
   i.strikeBonusDamage!==undefined&&!(exact(i.strikeBonusDamage,['damageType','value'])&&text(i.strikeBonusDamage.damageType)&&(i.strikeBonusDamage.value==='cast-rank'||pos(i.strikeBonusDamage.value)))||
   i.wakeAsleepParalyzedRounds!==undefined&&!pos(i.wakeAsleepParalyzedRounds))
   return issue('Expected source-linked condition and reviewed duration');
  // What an extra action can pay for, for as long as the haste lasts.
  if((i.name==='Quickened')!==(i.extraActions!==undefined)||i.extraActions!==undefined&&!(Array.isArray(i.extraActions)&&i.extraActions.length>0&&new Set(i.extraActions).size===i.extraActions.length&&i.extraActions.every(a=>['step','stride','strike'].includes(a))&&i.recipient==='recipient'&&i.value===null&&i.duration))return issue('Expected a finite Quickened with the actions it allows');
  if(i.name==='Compelled Wait'&&(i.conditionId!=='native:compelled-wait'||i.recipient!=='recipient'||![1,3].includes(i.value)||i.duration!==undefined||i.durationBinding!==undefined||i.lifetimeBinding!==undefined||i.valueBinding!==undefined||i.conditionSpeedPenaltyFt!==undefined))return issue('Expected next-turn mandatory wait budget');
  // Held by the area the same cast leaves, for as long as both are there.
  const areaHold=i.heldBy==='cast-area'&&['Grabbed','Restrained'].includes(i.name)&&i.conditionSpeedPenaltyFt===undefined&&i.duration===undefined&&i.durationBinding===undefined;
  if(i.heldBy!==undefined&&!(areaHold&&i.escapeDC==='spell-dc'))return issue('Expected a hold of the cast area');
  const escapeSpeed=i.escapeDC==='spell-dc'&&i.recipient==='recipient'&&['Escape-bound Speed Penalty','Immobilized','Grabbed','Restrained'].includes(i.name)&&i.value===null&&([-5,-10,-15,-20,-25,-30].includes(i.conditionSpeedPenaltyFt)||i.name!=='Escape-bound Speed Penalty'&&i.conditionSpeedPenaltyFt===undefined)&&(i.heldBy===undefined?exact(i.duration,['value','unit'])&&i.duration.unit==='round'&&pos(i.duration.value)||i.name==='Grabbed'&&exact(i.duration,['boundary','owner','turn'])&&i.duration.boundary==='end'&&i.duration.owner==='origin'&&i.duration.turn==='next':areaHold)&&i.lifetimeBinding===undefined&&i.automaticRetch===undefined;
  if(i.escapeDC!==undefined&&!escapeSpeed||i.name==='Escape-bound Speed Penalty'&&!escapeSpeed)return issue('Expected finite spell-DC Escape speed rider');
  if(!escapeSpeed&&i.conditionSpeedPenaltyFt!==undefined&&(i.name!=='Sickened'||i.recipient!=='recipient'||i.conditionSpeedPenaltyFt!==-10||!pos(i.value)||i.value>2||i.duration!==undefined||i.lifetimeBinding!==undefined)||i.automaticRetch!==undefined&&(i.automaticRetch!==true||i.conditionSpeedPenaltyFt!==-10||i.value!==1))return issue('Expected reviewed Sickened-owned Speed and recovery riders');
  const checkedRemoval=i.interactRecovery==='self-athletics'&&i.name==='Clumsy'&&i.value===1&&i.conditionValueMode==='additive'&&exact(i.duration,['value','unit'])&&i.duration.unit==='round'&&i.duration.value===10;
  if(i.conditionValueMode!==undefined&&!checkedRemoval)return issue('Expected source-reviewed additive condition increase');
  if(i.interactRecovery!==undefined&&(!(checkedRemoval||i.interactRecovery==='self'&&['Blinded','Dazzled','Immobilized'].includes(i.name)&&i.value===null)||i.recipient!=='recipient'||i.duration===undefined||i.durationBinding!==undefined||i.lifetimeBinding!==undefined||i.valueBinding!==undefined))return issue('Expected reviewed self Interact condition recovery');
  const link=i.lifetimeBinding;
  const priorCondition=exact(link,['kind','conditionId','name'])&&['prior-condition','effective-condition'].includes(link.kind)&&text(link.conditionId)&&text(link.name)&&link.name!=='Persistent Damage'&&link.conditionId!==i.conditionId&&link.name!==i.name;
  const priorPersistent=exact(link,['kind','damageType'])&&link.kind==='prior-persistent'&&text(link.damageType);
  if(link!==undefined&&(!(priorCondition||priorPersistent)||i.recipient!=='recipient'||i.duration!=null||i.durationBinding!==undefined))return issue('Expected exact prior condition or persistent packet lifetime');
  const carry=i.valueBinding!==undefined;
  // "prior-damage": only if the damage before it got through, and then perhaps only those of metal.
  const gated=i.valueBinding==='prior-damage';
  if(carry&&(!gated&&i.valueBinding!=='prior-hp-lost'||i.recipient!=='recipient'||link!==undefined)||i.recipientMetal!==undefined&&(i.recipientMetal!==true||!gated))return issue('Expected prior same-recipient HP loss');
  return {scope:i.recipient==='origin'?'action':'target',operation:'condition.apply',data:{...i,...(carry?{valueOutput:gated?'damage':'hp-lost'}:{})},requires:['condition-identity','condition-value-policy','condition-ownership','duration-policy',...(i.referenceStatus==='name-review'?['exact-source-identity']:[]),...(link?['prior-condition-ownership']:[]),...(carry?['prior-native-amount']:[])],...(link||carry?{input:{kind:priorCondition?'condition-grant':'damage-amount',explicit:true}}:{}),output:{kind:carry&&!gated?'damage-amount':'condition-grant',aliases:[]}};
 },
 'composition.action-restriction':i=>{
  if(!exact(i,['actor','policy','predicate','durationBinding'])||!actor(i.actor)||i.policy!=='prohibit'||!exact(i.predicate,['actionCost'])||i.predicate.actionCost!=='reaction'||i.durationBinding!=='owning-effect-review')return issue('Expected source-bound reaction prohibition');
  return {scope:i.actor==='origin'?'action':'target',operation:'restriction.apply',data:i,requires:['owning-application','restriction-authority','duration-policy']};
 },
 'action.subordinate':i=>{
  if(!exact(i,['actor','action','optional','costBinding'])||i.actor!=='origin'||!['stride','step','strike','stand','leap'].includes(i.action)||typeof i.optional!=='boolean'||i.costBinding!=='requires-review')return issue('Expected simple source-reviewed child action');
  return declaration('subordinate-action',i,['registered-child-action','parent-payment-authority','child-selection-authority','map-policy']);
 },
 'composition.rank-mode':i=>{
  if(exact(i,['heading','kind','changes'])&&text(i.heading)&&i.kind==='increments'&&Array.isArray(i.changes)&&i.changes.length===2&&i.changes.every(c=>exact(c,['formula','packetBinding'])&&incrementFormula(c.formula)&&['initial-damage-review','persistent-damage-review'].includes(c.packetBinding))&&new Set(i.changes.map(c=>c.packetBinding)).size===2)return declaration('rank-packet-increments',i,['rank-profile-review','rank-packet-binding']);
  if(exact(i,['heading','kind','duration'])&&text(i.heading)&&i.kind==='patch'&&exact(i.duration,['value','unit'])&&pos(i.duration.value)&&unit(i.duration.unit))return declaration('rank-duration',i,['rank-profile-review','duration-policy']);
  if(!exact(i,['kind','heading','statistic','formula','packetBinding'])||i.kind!=='increment'||!text(i.heading)||!['healing','damage'].includes(i.statistic)||
   typeof i.formula!=='string'||! /^(?:[1-9][0-9]{0,2}d(?:4|6|8|10|12|20)(?:\+[0-9]{1,4})?|[1-9][0-9]{0,3})$/.test(i.formula)||i.packetBinding!=='requires-review')
   return issue('Expected explicit rank packet increment');
  return declaration('rank-increment',i,['rank-profile-review','rank-packet-binding']);
 },
};

export function recipientPredicateShape(raw){
 if(exact(raw,['not']))raw=raw.not;
 // Recipient identity: the recipient is the origin (a spell's "if the target is yourself").
 if(exact(raw,['recipient'])&&exact(raw.recipient,['self'])&&raw.recipient.self===true)return true;
 return exact(raw,['recipient'],['negated'])&&exact(raw.recipient,['trait'],['willing'])&&
  ['living','undead','construct','undead-trait','breathes'].includes(raw.recipient.trait)&&
  (!Object.hasOwn(raw.recipient,'willing')||raw.recipient.willing===true)&&
  (!Object.hasOwn(raw,'negated')||raw.negated===true)&&!(raw.negated&&raw.recipient.willing);
}
