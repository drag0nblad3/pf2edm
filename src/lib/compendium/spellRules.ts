import {projectPrimitiveSaveSpell,requiresPrimitiveCastChoice,isPrimitiveInnateSaveSource} from './primitiveSpellDisplay';
import {basicTimedBuffSpell} from './basicTimedBuffSpells';
import {compiledAuraSpell,compiledFormSpell,compiledTimedSpell} from './compiledSpells';
import {compiledReactionSpell} from './reactionSpells';
import {basicDruidOrderSpell} from './basicDruidOrderSpell';
import {basicRecoverySpell} from './basicRecoverySpells';
import {reviewedWispExceptionSource} from '../rules/integration/wispSpellImmunity';
import { isSizeSpell, sizeSpellPatch } from '../rules/combat/sizeEffects';
import type { SpellCastVariant, SpellEntry } from '../../types/pf2e';
import programs from '../../data/compendium/primitive-spell-actions.json';
import { spellAtCost } from './actionCasts';
import { type CompendiumSpell, lookupCompendiumSpell, spellFromCompendium, hasReviewedPrimitiveSaveProfile } from '../pf2eRulesCompendium';
import { loadResolvedRulesCache } from './resolvedCache';
import {linkSpellAcquisition} from './spellIdentity';

/** A spell its caster can cast with several counts of actions, each with its own program.
 * The caster's tradition need not list it, because classes grant spells from other lists; who may have it is settled when it is acquired. */
function actionCastSpell(hit:CompendiumSpell|null,rank:number,tradition:SpellEntry['tradition'],isFocus:boolean,isInnate:boolean,effectiveRank:number):SpellEntry|undefined{
  const row=hit&&programs.records.find(r=>r.sourceId===hit.sourceId&&r.actionCasts);
  if(!hit||!row||isInnate||isFocus!==row.focus||rank===0!==row.cantrip||!Object.hasOwn(row.profiles,String(effectiveRank)))return;
  const identity={id:`${tradition}-${rank}-${hit.n.toLowerCase().replace(/[^a-z0-9]/g,'_')}`,name:hit.n,rank:isFocus&&rank!==0?effectiveRank:rank,tradition:isFocus?'focus' as const:tradition,isFocus,isCantrip:row.cantrip,isInnate:false};
  const casts=row.actionCasts!.map(cast=>{const at=spellAtCost(hit,cast,effectiveRank);return projectPrimitiveSaveSpell(spellFromCompendium(at,identity,effectiveRank),at,effectiveRank);});
  // Ground that only slows asks for no roll at all.
  if(casts.some((c,i)=>c.manualOnly||!c.saveOutcomes&&!c.isSpellAttack&&!row.actionCasts![i].areaTerrain))return;
  const variants=casts.map(({actions,targetType,targetCount,rangeFt,areaRadiusFt,areaSquare,isSpellAttack,saveType,damageFormula,damageType,damageComponents,persistentDamage,saveOutcomes,saveImmunity,traits})=>JSON.parse(JSON.stringify({actions,targetType,targetCount,rangeFt,areaRadiusFt,areaSquare,...(isSpellAttack?{isSpellAttack}:{}),saveType,damageFormula,damageType,damageComponents,persistentDamage,saveOutcomes,saveImmunity,traits})) as SpellCastVariant);
  return {...casts[0],actions:'variable',traits:hit.t,castVariants:{rank:effectiveRank,variants}};
}
/**
 * Comprehensive PF2e Remastered + Splatbook Spell Resolver.
 * Checks local resolved cache first, then extensive built-in library (50+ spells including
 * Light, Darkness, Haste, Slow, Sure Strike, Fireball, Lightning Bolt, Breathe Fire,
 * Electric Arc, Heal, Harm, Soothe, Force Barrage, Bless, Bane, Fear, Grease, Runic Weapon,
 * Courageous Anthem, Hydraulic Push, Caustic Blast, Acid Grip, Sudden Bolt, etc.).
 */
export function resolveSpellEntry(
  rawName: string,
  rank: number,
  tradition: SpellEntry['tradition'],
  casterLevel: number,
  isFocus = false,
  isInnate = false
): SpellEntry {
  const hit=lookupCompendiumSpell(rawName);
  const timedRank=rank===0||isFocus?Math.max(1,rank,Math.ceil(casterLevel/2)):rank;
  const timed=compiledTimedSpell(hit,rank,tradition,isFocus,isInnate,timedRank)??basicTimedBuffSpell(hit,rawName,rank,tradition,isFocus,isInnate,timedRank);
  if(timed)return timed;
  const shape=compiledFormSpell(hit,rank,tradition,isFocus,isInnate,timedRank)??compiledAuraSpell(hit,rank,tradition,isFocus,isInnate,timedRank)??compiledReactionSpell(hit,rank,tradition,isFocus,isInnate,timedRank);
  if(shape)return shape;
  const counted=actionCastSpell(hit,rank,tradition,isFocus,isInnate,timedRank);
  if(counted)return counted;
  const display=linkSpellAcquisition(resolveSpellDisplay(rawName,rank,tradition,casterLevel,isFocus,isInnate),hit);
  const effectiveRank=rank===0||isFocus?Math.max(rank,Math.ceil(casterLevel/2),1):rank;
  if(!hit)return display;
  if(requiresPrimitiveCastChoice(display)){
    const canonical=spellFromCompendium(hit,{id:display.id,name:display.name,rank:display.rank,tradition:display.tradition,isFocus:display.isFocus,isCantrip:display.isCantrip,isInnate:display.isInnate},effectiveRank);
    return projectPrimitiveSaveSpell(canonical,hit,effectiveRank);
  }
  // Prefer a complete canonical primitive save projection to stale summaries.
  if(hit.sv&&!display.compiledEffect&&!display.rankProfiles&&display.ruleStatus!=='custom'){
    const canonical=spellFromCompendium(hit,{id:display.id,name:display.name,rank:display.rank,tradition:display.tradition,isFocus:display.isFocus,isCantrip:display.isCantrip,isInnate:display.isInnate},effectiveRank);
    const projected=projectPrimitiveSaveSpell(canonical,hit,effectiveRank);
    if((projected!==canonical||isPrimitiveInnateSaveSource(projected))&&projected.saveOutcomes&&!projected.manualOnly)return projected;
  }
  return projectPrimitiveSaveSpell(display,hit,effectiveRank);
}

function resolveSpellDisplay(
  rawName: string,
  rank: number,
  tradition: SpellEntry['tradition'],
  casterLevel: number,
  isFocus = false,
  isInnate = false
): SpellEntry {
  const norm = rawName.trim().toLowerCase();
  const cantripRank = Math.max(1, Math.ceil(casterLevel / 2));
  const effRank = rank === 0 || isFocus ? Math.max(rank, cantripRank) : rank;
  const id = `${tradition}-${rank}-${norm.replace(/[^a-z0-9]/g, '_')}`;

  const order=basicDruidOrderSpell(rawName,norm,id,effRank,isFocus);
  if(order)return order;

  if(isSizeSpell({name:rawName})&&effRank>=2){
    const hit=lookupCompendiumSpell(rawName);
    return {id,name:rawName,rank:effRank,tradition:isFocus?'focus':isInnate?'innate':tradition,isFocus,isInnate,isCantrip:false,actions:2,targetType:'singleAlly',rangeFt:30,description:hit?.d??'Change the size of a willing creature for 5 minutes.',sourceBook:hit?.src,ruleStatus:'automated',...sizeSpellPatch({name:rawName},effRank)};
  }
  // Player Core warden focus spells: companion ownership is checked before debit.
  // Gravity Weapon uses the shared round-scoped weapon Strike ledger.
  if (isFocus && ['gravity weapon','heal companion','magic hide'].includes(norm)) {
    const hit=lookupCompendiumSpell(rawName);
    if(hit){
      const identity={id,name:rawName,rank:effRank,tradition:'focus' as const,isFocus:true,isInnate:false,isCantrip:false,description:hit.d,sourceBook:hit.src,traits:hit.t};
      if(norm==='magic hide')return {...identity,actions:1,targetType:'singleAlly',rangeFt:30,ruleStatus:'automated',conditionApplied:{name:'Magic Hide',value:1,durationRounds:10}};
      if(norm==='heal companion')return {...identity,actions:'variable',targetType:'singleAlly',rangeFt:30,ruleStatus:'automated',healFormula:`${effRank}d10+${effRank*8}`,castVariants:{rank:effRank,variants:[
        {actions:1,targetType:'singleAlly',rangeFt:5,healFormula:`${effRank}d10`},
        {actions:2,targetType:'singleAlly',rangeFt:30,healFormula:`${effRank}d10+${effRank*8}`}
      ]}};
      return {...identity,actions:1,targetType:'self',rangeFt:0,ruleStatus:'automated',conditionApplied:{name:'Gravity Weapon',durationRounds:10,expiresAt:'start'}};
    }
  }
  // Reviewed variable-action sources take precedence over old cached summaries.
  const variantHit=lookupCompendiumSpell(rawName);
  if(variantHit&&(variantHit.a==='1 to 3'||hasReviewedPrimitiveSaveProfile(variantHit))){
    const entry=spellFromCompendium(variantHit,{id,name:rawName,rank:isFocus&&rank!==0?effRank:rank,tradition:isFocus?'focus':isInnate?'innate':tradition,isFocus,isCantrip:rank===0,isInnate},effRank);
    if(!entry.manualOnly&&(entry.rankProfiles||hasReviewedPrimitiveSaveProfile(variantHit)&&entry.saveOutcomes))return entry;
  }
  const recovery=basicRecoverySpell(variantHit,id,rank,tradition,isFocus,isInnate);
  if(recovery)return recovery;
  const cache = loadResolvedRulesCache();
  const reviewedHex=isFocus&&['clinging ice','stoke the heart','life boost','evil eye','needle of vengeance','phase familiar','patrons puppet','cackle'].includes(norm.replace(/[’']/g,''));
  const cached = reviewedHex?undefined:cache.spells[norm];
  if (cached) {
    return {
      id,
      name: rawName,
      rank: isFocus&&rank!==0 ? effRank : rank,
      actions: cached.actions ?? 2,
      tradition: isFocus ? 'focus' : isInnate ? 'innate' : tradition,
      isFocus,
      isCantrip: rank === 0,
      isInnate,
      targetType: cached.targetType ?? 'singleEnemy',
      rangeFt: cached.rangeFt ?? 30,
      areaRadiusFt: cached.areaRadiusFt,
      saveType: cached.saveType,
      isSpellAttack: cached.isSpellAttack,
      damageFormula: cached.damageFormula,
      healFormula: cached.healFormula,
      damageType: cached.damageType,
      conditionApplied: cached.conditionApplied,
      lightEffect: cached.lightEffect,
      description: cached.description ?? `Resolved PF2e spell (${rawName}).`,
      ruleStatus: 'resolved',
    };
  }

  const compendiumHit = lookupCompendiumSpell(rawName);
  const base = {
    id,
    name: rawName,
    traits: compendiumHit?.t,
    sourceBook: compendiumHit?.src,
    publishedSpellSourceId:compendiumHit?reviewedWispExceptionSource(compendiumHit,rawName):undefined,
    rank: isFocus&&rank!==0 ? effRank : rank,
    tradition: isFocus ? ('focus' as const) : isInnate ? ('innate' as const) : tradition,
    isFocus,
    isCantrip: rank === 0,
    isInnate,
    ruleStatus: 'automated' as const,
  };

  // Light & Darkness dynamic per-square lighting spells!
  if (norm === 'light') {
    return {
      ...base,
      actions: 2,
      targetType: 'self',
      rangeFt: 120,
      lightEffect: { brightRadiusFt: 20, dimRadiusFt: 40 },
      description: 'Creates a glowing orb shedding bright light in 20 ft (dim out to 40 ft) on the tactical grid.',
    };
  }
  if (norm === 'darkness') {
    return {
      ...base,
      actions: 3,
      targetType: 'aoeBurst',
      rangeFt: 120,
      areaRadiusFt: 20,
      lightEffect: 'darkness',
      description: 'Creates a 20-ft burst of magical darkness suppressing mundane light on the battlemap.',
    };
  }

  // Remastered Cantrips
  // These published cantrips have explicit, source-gated save profiles.
  if (compendiumHit && rank === 0 && ['daze','frostbite','electric arc','caustic blast'].includes(norm)) {
    const reviewed = spellFromCompendium(compendiumHit, base, effRank);
    if (reviewed.saveOutcomes) return reviewed;
  }
  if (norm === 'electric arc') {
    return { ...base, actions: 2, targetType: 'multiEnemy', rangeFt: 30, saveType: 'reflex', damageFormula: `${effRank + 1}d4`, damageType: 'electricity', description: `Arc lightning hits up to 2 foes within 30 ft (${effRank + 1}d4 electricity, basic Reflex).` };
  }
  if (norm === 'ignition' || norm === 'produce flame') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 30, isSpellAttack: true, damageFormula: `${effRank + 1}d4`, damageType: 'fire', persistentDamage: { formula: `${effRank}d4`, type: 'fire' }, description: `Spell attack dealing ${effRank + 1}d4 fire (melee d6; crit inflicts persistent fire).` };
  }
  if (norm === 'telekinetic projectile') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 30, isSpellAttack: true, damageFormula: `${effRank + 1}d6`, damageType: 'bludgeoning', description: `Hurls debris with a spell attack for ${effRank + 1}d6 bludgeoning/piercing/slashing.` };
  }
  if (norm === 'needle darts') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 60, isSpellAttack: true, damageFormula: `${effRank + 2}d4`, damageType: 'piercing', persistentDamage: { formula: String(effRank), type: 'bleed' }, description: `Fires metal needles for ${effRank + 2}d4 piercing (crit inflicts persistent bleed).` };
  }
  if (norm === 'frostbite' || norm === 'ray of frost') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 60, saveType: 'fortitude', damageFormula: `${effRank + 1}d4`, damageType: 'cold', description: `Basic Fortitude save dealing ${effRank + 1}d4 cold damage (weakness triggers on crit fail).` };
  }
  if (norm === 'caustic blast' || norm === 'acid splash') {
    return { ...base, actions: 2, targetType: 'aoeBurst', rangeFt: 30, areaRadiusFt: 5, saveType: 'reflex', damageFormula: `${Math.ceil(effRank/2)}d8`, damageType: 'acid', persistentDamage:{formula:String(Math.ceil(effRank/2)),type:'acid'}, description: compendiumHit?.d ?? 'Acid burst; persistent acid on critical failure.' };
  }
  if (norm === 'void warp' || norm === 'chill touch') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 30, saveType: 'fortitude', damageFormula: `${effRank + 1}d4`, damageType: 'void', conditionApplied:{name:'Enfeebled',value:1,durationRounds:1,expiresAt:'start',onCriticalFailureOnly:true}, description: compendiumHit?.d ?? 'Basic Fortitude save; Enfeebled 1 on critical failure.' };
  }
  if (norm === 'vitality lash' || norm === 'disrupt undead') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 30, saveType: 'fortitude', damageFormula: `${effRank + 1}d6`, damageType: 'vitality', description: `Basic Fortitude save dealing ${effRank + 1}d6 vitality damage to undead/void creatures.` };
  }
  if (norm === 'daze') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 60, saveType: 'will', damageFormula: `${Math.max(1, Math.ceil(effRank / 2))}d6`, damageType: 'mental', conditionApplied: { name: 'Stunned', value: 1, onCriticalFailureOnly: true }, description: `Basic Will save for mental damage; Stunned 1 on Critical Failure.` };
  }
  if (norm === 'warp step') {
    return { ...base, actions: 2, targetType: 'self', rangeFt: 0, conditionApplied: { name: 'Warp Step', value: 5, durationRounds: 1, expiresAt: 'end' }, description: compendiumHit?.d ?? '+5-foot status bonus to Speed until the end of your turn, then Stride twice.' };
  }
  if (norm === 'shield') {
    return { ...base, actions: 1, targetType: 'self', rangeFt: 0, conditionApplied: { name: 'Magic Shield', value:5*Math.max(1,Math.ceil(effRank/2)), durationRounds: 1, expiresAt: 'start' }, description: compendiumHit?.d??'Raises a magical ward (+1 circumstance AC until your next turn); permits Shield Block.' };
  }
  if (norm === 'courageous anthem' || norm === 'inspire courage') {
    return { ...base, traits:['auditory','bard','cantrip','composition','concentrate','emotion','mental'], actions: 1, targetType: 'emanation', rangeFt: 60, conditionApplied: { name: 'Courageous', durationRounds: 1 }, description: 'Composition cantrip: you and allies within 60 ft gain +1 status bonus to attacks, damage and saves against fear for 1 round.' };
  }
  if (norm === 'song of strength') {
    return { ...base, traits:['auditory','bard','cantrip','composition','concentrate','emotion','mental'], actions:1, targetType:'emanation', rangeFt:60, conditionApplied:{name:'Song of Strength',durationRounds:1}, description:'Composition cantrip: +1 status bonus to Athletics checks and DCs against Athletics actions for 1 round.' };
  }
  if (norm === 'sanctuary') {
    return { ...base, actions: 2, targetType: 'singleAlly', rangeFt: 5, description: compendiumHit?.d ?? 'Attackers must succeed at a Will save to attack the warded creature; ends if it uses a hostile action.' };
  }
  if (norm === 'grease') {
    return { ...base, actions: 2, targetType: 'aoeBurst', rangeFt: 30, areaRadiusFt: 5, saveType: 'reflex', description: compendiumHit?.d ?? 'Coats four squares in grease: creatures there save (Reflex or Acrobatics) or fall prone; moving onto it requires Balance.' };
  }
  if (norm === 'guidance') {
    return { ...base, actions: 1, targetType: 'singleAlly', rangeFt: 30, description: compendiumHit?.d ?? 'Grants +1 status bonus to one eligible roll, then temporary immunity.' };
  }

  // Ranked & Focus Spells
  if (norm === 'heal') {
    return { ...base, actions: 'variable', targetType: 'singleAlly', rangeFt: 30, healFormula: `${effRank}d8+${effRank * 8}`, description: `1◆ Touch (${effRank}d8), 2◆ 30ft (${effRank}d8+${effRank * 8}), or 3◆ 30ft Emanation (${effRank}d8 to every living creature, foes included; harms undead).` };
  }
  if (norm === 'soothe') {
    return { ...base, actions: 2, targetType: 'singleAlly', rangeFt: 30, healFormula: `${effRank}d10+${effRank * 4}`, description: `Restores ${effRank}d10+${effRank * 4} HP (+2 status vs mental effects).` };
  }
  if (norm === 'harm') {
    return { ...base, actions: 'variable', targetType: 'singleEnemy', rangeFt: 30, saveType: 'fortitude', damageFormula: `${effRank}d8`, damageType: 'void', description: compendiumHit?.d ?? 'Void energy damages living creatures and heals willing undead.' };
  }
  if (norm === 'force barrage' || norm === 'magic missile') {
    return { ...base, actions: 'variable', targetType: 'singleEnemy', rangeFt: 120, damageFormula: `${Math.max(1, Math.ceil(effRank / 2))}d4+${Math.max(1, Math.ceil(effRank / 2))}`, damageType: 'force', description: 'Auto-hit force shards: fires 1 shard per action spent (up to 3◆, 120 ft range).' };
  }
  if (norm === 'sure strike' || norm === 'true strike') {
    return { ...base, actions: 1, targetType: 'self', rangeFt: 0, conditionApplied: { name: 'Sure Strike', durationRounds: 1 }, description: 'Roll twice on your next attack roll this turn and take the higher result (Fortune).' };
  }
  if (norm === 'runic weapon' || norm === 'magic weapon') {
    return { ...base, actions: 2, targetType: 'singleAlly', rangeFt: 5, description: compendiumHit?.d ?? 'Temporarily improves a chosen weapon to +1 striking (or better when heightened).' };
  }
  if (norm === 'fear') {
    if (compendiumHit) {
      const reviewed = spellFromCompendium(compendiumHit, base, effRank);
      if (reviewed.saveOutcomes) return {
        ...reviewed, ruleStatus: 'automated',
        targetType: effRank >= 3 ? 'multiEnemy' : 'singleEnemy',
        ...(effRank >= 3 ? { targetCount: { min: 1, max: 5 } } : {}),
      };
    }
    // Heightened (3rd): up to five creatures (Player Core). Ported from stale PR #11.
    return { ...base, actions: 2, targetType: effRank >= 3 ? 'multiEnemy' : 'singleEnemy', ...(effRank >= 3 ? { targetCount: { min: 1, max: 5 } } : {}), rangeFt: 30, saveType: 'will', conditionApplied: { name: 'Frightened', value: 2, onSuccess: true }, description: 'Will save: Success Frightened 1, Failure Frightened 2, Crit Fail Frightened 3.' };
  }
  if (norm === 'breathe fire' || norm === 'burning hands') {
    if (norm === 'breathe fire' && compendiumHit) {
      const reviewed = spellFromCompendium(compendiumHit, base, effRank);
      if (reviewed.saveOutcomes) return reviewed;
    }
    return { ...base, actions: 2, targetType: 'aoeCone', rangeFt: 15, areaRadiusFt: 15, saveType: 'reflex', damageFormula: `${effRank * 2}d6`, damageType: 'fire', description: `15-ft cone blast dealing ${effRank * 2}d6 fire damage (basic Reflex).` };
  }
  if (norm === 'chilling spray') {
    if (compendiumHit) {
      const reviewed = spellFromCompendium(compendiumHit, base, effRank);
      if (reviewed.saveOutcomes) return reviewed;
    }
    return { ...base, actions: 2, targetType: 'aoeCone', rangeFt: 15, areaRadiusFt: 15, saveType: 'reflex', damageFormula: `${effRank * 2}d4`, damageType: 'cold', description: `15-ft cone of freezing shards dealing ${effRank * 2}d4 cold damage (basic Reflex).` };
  }
  if (norm === 'cone of cold') {
    return { ...base, actions: 2, targetType: 'aoeCone', rangeFt: 60, areaRadiusFt: 60, saveType: 'reflex', damageFormula: `${effRank * 2 + 2}d6`, damageType: 'cold', description: `60-ft cone of bitter cold dealing ${effRank * 2 + 2}d6 cold damage (basic Reflex).` };
  }
  if (norm === 'noise blast' || norm === 'sound burst') {
    // Prefer the source-reviewed remaster table; retain the existing legacy alias fallback.
    if (compendiumHit) {
      const reviewed = spellFromCompendium(compendiumHit, base, effRank);
      if (reviewed.saveOutcomes) return reviewed;
    }
    return { ...base, actions: 2, targetType: 'aoeBurst', rangeFt: 30, areaRadiusFt: 10, saveType: 'fortitude', damageFormula: `${effRank + 1}d10`, damageType: 'sonic', description: `10-ft burst dealing ${effRank + 1}d10 sonic damage (basic Fortitude).` };
  }
  if (norm === 'thunderstrike') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 120, saveType: 'reflex', damageFormula: `${effRank}d12`, damageComponents:[{formula:`${effRank}d12`,type:'electricity'},{formula:`${effRank}d4`,type:'sonic'}], damageType: 'electricity', description: `Calls down lightning for ${effRank}d12 electricity + ${effRank}d4 sonic (basic Reflex).` };
  }
  if (norm === 'hydraulic push') {
    return {...base,actions:2,targetType:'singleEnemy',rangeFt:60,isSpellAttack:true,damageFormula:`${effRank*2+1}d6`,damageType:'bludgeoning',description:compendiumHit?.d??'Spell attack and push.'};
  }
  if (norm === 'horizon thunder sphere' || norm === 'fire ray') {
    return { ...base, actions: 2, targetType: 'singleEnemy', rangeFt: 60, isSpellAttack: true, damageFormula: `${Math.max(2, effRank * 2)}d6`, damageType: norm === 'fire ray' ? 'fire' : 'electricity', description: `Spell attack dealing ${Math.max(2, effRank * 2)}d6 damage.` };
  }
  if (norm === 'slow') {
    if (compendiumHit) {
      const reviewed = spellFromCompendium(compendiumHit, base, effRank);
      if (reviewed.saveOutcomes) return {
        ...reviewed, ruleStatus: 'automated',
        targetType: effRank >= 6 ? 'multiEnemy' : 'singleEnemy',
        ...(effRank >= 6 ? { targetCount: { min: 1, max: 10 } } : {}),
      };
    }
    // Heightened (6th): up to 10 creatures (Player Core). Ported from stale PR #11.
    return { ...base, actions: 2, targetType: effRank >= 6 ? 'multiEnemy' : 'singleEnemy', ...(effRank >= 6 ? { targetCount: { min: 1, max: 10 } } : {}), rangeFt: 30, saveType: 'fortitude', conditionApplied: { name: 'Slowed', value: 1, durationRounds: 10, onSuccess: true }, description: 'Fortitude save: Success Slowed 1 (1 rd), Failure Slowed 1 (1 min), Crit Fail Slowed 2.' };
  }
  if (norm === 'haste') {
    return { ...base, actions: 2, targetType: 'singleAlly', rangeFt: 30, conditionApplied: { name: 'Quickened', value: 1, durationRounds: 10, extraActions:['stride','strike'] }, description: 'Ally becomes Quickened (+1 action each turn for Stride or Strike).' };
  }
  if (norm === 'grease' || norm === 'command') {
    return { ...base, actions: 2, targetType: 'utility', rangeFt: 30, manualOnly: true, ruleStatus: 'resolved', description: compendiumHit?.d ?? 'Requires manual adjudication of the chosen effect and saving throw.' };
  }
  if (norm === 'lay on hands') {
    return { ...base, actions: 1, targetType: 'singleAlly', rangeFt: 5, healFormula: `${effRank * 6}`, damageFormula:`${effRank}d6`, damageType:'vitality',saveType:'fortitude', description: compendiumHit?.d ?? `Focus spell restoring ${effRank * 6} HP (+2 status AC for 1 round).` };
  }
  if (norm === 'heal animal') {
    return { ...base, actions: 'variable', targetType: 'singleAlly', rangeFt: 30, healFormula: `${effRank}d8+${effRank * 8}`, description: compendiumHit?.d??'Heal an animal companion: touch for 1 action or 30 ft and extra healing for 2 actions.' };
  }
  if(isFocus&&['phase familiar','patrons puppet','cackle'].includes(norm.replace(/[’']/g,''))){
    const phase=norm==='phase familiar';
    return {...base,actions:phase?'reaction':'free',targetType:'utility',rangeFt:phase?60:0,manualOnly:true,ruleStatus:'resolved',traits:phase?['focus','hex','manipulate','witch']:norm==='cackle'?['concentrate','focus','hex','witch']:['focus','hex','witch'],description:compendiumHit?.d??rawName+' — use the dedicated combat control.'};
  }
  if(isFocus&&norm==='clinging ice'){
    return {...base,actions:1,targetType:'singleEnemy',rangeFt:30,saveType:'reflex',damageFormula:effRank+'d4',damageType:'cold',description:compendiumHit?.d??'Cold damage and a sustained Speed penalty.',
      saveOutcomes:{
        criticalSuccess:{damageMultiplier:0,conditions:[]},
        success:{damageMultiplier:0.5,conditions:[]},
        failure:{damageMultiplier:1,conditions:[{name:'Clinging Ice',value:5,refreshValue:'replace',sustainRounds:10,durationRounds:2,expiresOn:'caster',expiresAt:'end'}]},
        criticalFailure:{damageMultiplier:2,conditions:[{name:'Clinging Ice',value:10,refreshValue:'replace',sustainRounds:10,durationRounds:2,expiresOn:'caster',expiresAt:'end'}]},
      }};
  }
  if(isFocus&&norm==='stoke the heart'){
    return {...base,actions:1,targetType:'singleAlly',rangeFt:30,conditionApplied:{name:'Stoke the Heart',value:2+Math.floor((effRank-1)/2),durationRounds:2},description:compendiumHit?.d??'Sustained status bonus to damage rolls.'};
  }
  if(isFocus&&norm==='life boost'){
    return {...base,actions:1,targetType:'singleAlly',rangeFt:30,conditionApplied:{name:'Life Boost',value:effRank*2,durationRounds:4,expiresAt:'start'},description:compendiumHit?.d??'Fast healing for four rounds.'};
  }
  if(isFocus&&norm==='nudge fate'){
    return {...base,actions:1,targetType:'singleAlly',rangeFt:30,traits:['cantrip','concentrate','hex','witch'],conditionApplied:{name:'Nudge Fate',value:1,durationRounds:10},description:compendiumHit?.d??'Retroactive +1 status bonus to turn a failure into a success or critical failure into a failure, then ends.'};
  }
  if(isFocus&&norm==='discern secrets'){
    return {...base,actions:1,targetType:'singleAlly',rangeFt:30,traits:['cantrip','concentrate','hex','witch'],conditionApplied:{name:'Discern Secrets',value:1,durationRounds:2},description:compendiumHit?.d??'Free-action Recall Knowledge, Seek, or Sense Motive and sustained +1 status bonus to that check.'};
  }
  if(isFocus&&norm==='shroud of night'){
    return {...base,actions:1,targetType:'singleEnemy',rangeFt:30,saveType:'will',traits:['cantrip','darkness','hex','manipulate','witch'],description:compendiumHit?.d??'Shroud target eyes in darkness; on failure creatures are Concealed unless it has greater darkvision.',saveOutcomes:{
      criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0,conditions:[]},
      failure:{damageMultiplier:0,conditions:[{name:'Shroud of Night',value:1,refreshValue:'replace',sustainRounds:10,durationRounds:2,expiresOn:'caster',expiresAt:'end'}]},
      criticalFailure:{damageMultiplier:0,conditions:[{name:'Shroud of Night',value:1,refreshValue:'replace',sustainRounds:10,durationRounds:2,expiresOn:'caster',expiresAt:'end'}]},
    }};
  }
  if(isFocus&&norm==='wilding word'){
    return {...base,actions:1,targetType:'singleEnemy',rangeFt:30,saveType:'will',traits:['cantrip','concentrate','hex','mental','witch'],description:compendiumHit?.d??'Target takes a -2 status penalty to rolls to harm you and becomes Sickened when damaging you on a failed save.',saveOutcomes:{
      criticalSuccess:{damageMultiplier:0,conditions:[]},
      success:{damageMultiplier:0,conditions:[{name:'Wilding Word',value:1,refreshValue:'replace',sustainRounds:10,durationRounds:2,expiresOn:'caster',expiresAt:'end'}]},
      failure:{damageMultiplier:0,conditions:[{name:'Wilding Word',value:2,refreshValue:'replace',sustainRounds:10,durationRounds:2,expiresOn:'caster',expiresAt:'end'}]},
      criticalFailure:{damageMultiplier:0,conditions:[{name:'Wilding Word',value:3,refreshValue:'replace',sustainRounds:10,durationRounds:2,expiresOn:'caster',expiresAt:'end'}]},
    }};
  }
  if(isFocus&&norm==='veil of dreams'){
    return {...base,actions:1,targetType:'singleEnemy',rangeFt:30,saveType:'will',traits:['focus','hex','manipulate','mental','sleep','witch'],description:compendiumHit?.d??'Sustained -1 status penalty to Perception, attack rolls, and Will saves (-2 vs sleep), plus DC 5 concentrate flat check on failure.',saveOutcomes:{
      criticalSuccess:{damageMultiplier:0,conditions:[]},
      success:{damageMultiplier:0,conditions:[{name:'Veil of Dreams',value:1,refreshValue:'replace',sustainRounds:10,durationRounds:2,expiresOn:'caster',expiresAt:'end'}]},
      failure:{damageMultiplier:0,conditions:[{name:'Veil of Dreams',value:2,refreshValue:'replace',sustainRounds:10,durationRounds:2,expiresOn:'caster',expiresAt:'end'}]},
      criticalFailure:{damageMultiplier:0,conditions:[{name:'Veil of Dreams',value:2,refreshValue:'replace',sustainRounds:10,durationRounds:2,expiresOn:'caster',expiresAt:'end'}]},
    }};
  }
  if(isFocus&&norm==='elemental betrayal'){
    return {...base,actions:1,targetType:'singleEnemy',rangeFt:30,traits:['concentrate','focus','hex','witch'],conditionApplied:{name:'Elemental Betrayal',value:2+Math.floor((effRank-1)/2),durationRounds:2},description:compendiumHit?.d??'Sustained weakness to a chosen elemental trait (air, earth, fire, metal, water, or wood).'};
  }
  if(isFocus&&norm==='blood ward'){
    return {...base,actions:1,targetType:'singleAlly',rangeFt:30,traits:['concentrate','focus','hex','witch'],conditionApplied:{name:'Blood Ward',value:effRank>=5?2:1,durationRounds:2},description:compendiumHit?.d??'Sustained status bonus to AC and saving throws against creatures with a chosen trait.'};
  }
  // This triggered hex cannot safely use the generic immediate basic-save route.
  if(isFocus&&norm==='needle of vengeance'){
    return {...base,actions:1,targetType:'utility',rangeFt:30,manualOnly:true,ruleStatus:'resolved',traits:['focus','hex','manipulate','mental','witch'],description:compendiumHit?.d??'Choose a protected creature; hostile actions against it trigger a basic Will save for mental damage.'};
  }
  if (isFocus&&norm==='evil eye') {
    return {...base,actions:1,targetType:'singleEnemy',rangeFt:30,saveType:'will',traits:['cantrip','curse','hex','manipulate','witch'],description:compendiumHit?.d??'Sickened on a failed Will save; sustaining maintains the recovery restriction while the caster can see the target.',saveOutcomes:{
      criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0,conditions:[]},
      failure:{damageMultiplier:0,conditions:[{name:'Sickened',value:1},{name:'Evil Eye',refreshValue:'replace',sustainRounds:10,durationRounds:2,expiresOn:'caster',expiresAt:'end'}]},
      criticalFailure:{damageMultiplier:0,conditions:[{name:'Sickened',value:2},{name:'Evil Eye',refreshValue:'replace',sustainRounds:10,durationRounds:2,expiresOn:'caster',expiresAt:'end'}]},
    }};
  }
  if (norm === 'evil eye') {
    return { ...base, actions: 1, targetType: 'singleEnemy', rangeFt: 30, saveType: 'will', conditionApplied: { name: 'Sickened', value: 1, onSuccess: false }, description: 'Hex cantrip: Will save or Sickened 1 (Sickened 2 on Critical Failure).' };
  }
  if (norm === 'ancestral memories') {
    return { ...base, actions: 1, targetType: 'utility', rangeFt: 60,manualOnly:true,ruleStatus:'resolved',description:compendiumHit?.d??'Choose a bonus to the next spell attack or a penalty to a target’s next save against your spell.' };
  }
  if (norm === 'ki strike') {
    return { ...base, actions: 1, targetType: 'utility', rangeFt: 0,manualOnly:true,ruleStatus:'resolved',description:compendiumHit?.d??'Make a Strike or Flurry of Blows as part of this focus spell; adjudicate its chosen damage type.' };
  }
  if (norm === 'hymn of healing') {
    return {...base,traits:['bard','composition','concentrate','focus','healing','vitality','auditory'],actions:2,targetType:'singleAlly',rangeFt:30,description:compendiumHit?.d??'Sustained healing composition; fast healing and temporary HP scale by rank.'};
  }
  if (norm === 'uplifting overture') {
    return {...base,traits:['auditory','bard','cantrip','composition','concentrate','emotion','mental'],actions:1,targetType:'singleAlly',rangeFt:60,description:'Prepare Aid for one ally on one selected skill. The reaction may use Performance; failure becomes success.'};
  }
  if (norm === 'fortissimo composition'||norm === 'lingering composition') {
    return {...base,traits:['bard','concentrate','focus','spellshape'],actions:'free',targetType:'utility',rangeFt:0,manualOnly:true,ruleStatus:'resolved',description:compendiumHit?.d??'Free spellshape. Use Performance to modify an eligible composition. Use the combined composition action on a supported cantrip.'};
  }
  if (norm === "loremaster's etude" || norm === 'loremaster’s etude') {
    return {...base,traits:['bard','composition','focus','fortune','manipulate'],actions:'free',targetType:'singleAlly',rangeFt:30,manualOnly:true,ruleStatus:'resolved',description:compendiumHit?.d??'Triggered free action when you or an ally attempts Recall Knowledge; roll twice and keep the higher result.'};
  }
  if (norm === 'counter performance') {
    return { ...base, traits:['bard','composition','concentrate','focus','fortune','manipulate','mental'],actions: 'reaction', targetType: 'utility', rangeFt: 60,manualOnly:true,ruleStatus:'resolved',description:compendiumHit?.d??'Reaction to an auditory or visual saving throw: substitute an eligible Performance result.' };
  }
  if (norm === 'hand of the apprentice') {
    // Runs as the declarative weapon Strike program (weaponStrikeProgram.ts);
    // the held weapon is the cast choice, so no fixed damage formula here.
    return { ...base, actions: 1, targetType: 'singleEnemy', rangeFt: 500, isSpellAttack: true,
      ruleStatus: 'resolved', description: compendiumHit?.d ?? 'Make a spell attack with a held trained melee weapon; use its Strike damage with your spellcasting ability instead of Strength.' };
  }
  // These effects need source-scoped protection, terrain or summon state.
  // Until the dedicated mechanics are present, do not approximate a save,
  // condition, terrain effect or attack from the compendium's generic fields.
  if (['charming push','earthworks','scramble body','fortify summoning'].includes(norm)) {
    return { ...base, actions: norm==='earthworks'?'variable':norm==='scramble body'?2:1,
      targetType:'utility', rangeFt:norm==='earthworks'?60:30, manualOnly:true,
      ruleStatus:'resolved', description:compendiumHit?.d??'Resolve this school spell manually.' };
  }
  if (norm === 'force bolt') {
    return { ...base, actions: 1, targetType: 'singleEnemy', rangeFt: 30, damageFormula: `${Math.max(1, Math.ceil(effRank / 2))}d4+${Math.max(1, Math.ceil(effRank / 2))}`, damageType: 'force', description: 'Auto-hit focus shard dealing force damage.' };
  }
  if (norm === 'summon animal') {
    return { ...base, actions: 3, targetType: 'utility', rangeFt: 30, summonSubtype: 'animal', description: `3◆ Conjures a Rank ${effRank} Animal Minion onto the Flip-Mat (2 immediate actions; Sustain 1◆ each turn).` };
  }
  if (norm === 'summon elemental') {
    return { ...base, actions: 3, targetType: 'utility', rangeFt: 30, summonSubtype: 'elemental', description: `3◆ Conjures a Rank ${effRank} Elemental Minion onto the Flip-Mat (2 immediate actions; Sustain 1◆ each turn).` };
  }
  if (norm === 'summon construct') {
    return { ...base, actions: 3, targetType: 'utility', rangeFt: 30, summonSubtype: 'construct', description: `3◆ Conjures a Rank ${effRank} Construct Minion onto the Flip-Mat (2 immediate actions; Sustain 1◆ each turn).` };
  }
  if (norm === 'summon undead') {
    return { ...base, actions: 3, targetType: 'utility', rangeFt: 30, summonSubtype: 'undead', description: `3◆ Conjures a Rank ${effRank} Undead Minion onto the Flip-Mat (2 immediate actions; Sustain 1◆ each turn).` };
  }
  if (norm === 'summon fey') {
    return { ...base, actions: 3, targetType: 'utility', rangeFt: 30, summonSubtype: 'fey', description: `3◆ Conjures a Rank ${effRank} Fey Minion onto the Flip-Mat (2 immediate actions; Sustain 1◆ each turn).` };
  }

  // Bundled compendium (every spell, cantrip and focus spell)
  if (compendiumHit) {
    return spellFromCompendium(compendiumHit, base, effRank);
  }

  // Unknown spell (homebrew or from an unsupported source): keep it, but don't invent damage.
  // The GM adjudicates it or exports an external rule request.
  return {
    ...base,
    actions: 2,
    targetType: 'utility',
    rangeFt: 30,
    manualOnly: true,
    description: `Imported spell (${tradition}, rank ${effRank}) with no built-in rules. Use external rule requests or manual adjudication.`,
    ruleStatus: 'custom',
  };
}

