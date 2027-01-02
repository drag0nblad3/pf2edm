import {requiresPrimitiveTeleportDestination} from '../../compendium/primitiveSpellDisplay';
import {teleportChoicePoint} from './nativePrimitiveTeleport';
import {oneMoreForSpell} from '../spellcasting/itemSpellActivation';
import {spendOneMoreActivation} from '../resolution/itemUses';
import type {WarpPoint} from './warpSpace';
import { relinquishedCastIssue, dedicatedCastIssue } from '../../animistPractices';
import {itemSpellIsDaily,itemSpellDrawsCard} from '../spellcasting/itemSpellActivation';
import {classFeatFocusGrantBindings} from '../spellcasting/classFeatFocusGrants';
import {MAGUS_CONFLUX_SPELLS} from '../../earlyClassFeatures';
import {restrictedFocusExcluded} from './desperatePrayer';
import {witchHex} from './witchPatrons';
import {focusPointsAvailableForSpell} from '../spellcasting/castOptions';
import {isGraveSpell} from '../../necromancerGraveSpells';
import type {SpellEntry} from '../../../types/pf2e';
import {buildCastOptions,expendSlot,heightenSpell,type CastOption,type CasterLike} from '../../spellcasting';
import {spendStaffCharges} from '../../dailyResources';
import {BOND_CONSERVATION,conservedBond,spendArcaneBond} from '../spellcasting/wizardArcaneBond';
import {spendExtraSlot} from '../spellcasting/extraSlotCasting';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {curriculumChoices} from './curriculumResources';
import {spendScrollDose,wandUseKey} from '../spellcasting/scrollCasting';
import {projectHeldWeaponAreaChoice,allowsPrimitiveSpellEffectChoice,primitiveCastChoices,primitiveCastChoiceOptional,requiresPrimitiveCastChoice,requiresPrimitiveSecondaryRecipient,requiresPrimitiveWeaponChoice,requiresPrimitiveCasterWeaponChoice} from '../../compendium/primitiveSpellDisplay';
import {resolveCastVariant} from './spellCastVariants';

/** Magus archetype Spellstriker (feats:16QBDinolgG2M66d) can only recharge
 * Spellstrike via a 1-minute activity, even with conflux spells. */
export function isArchetypeSpellstrikeOnly(actor: { className?: string; level: number; feats?: readonly { publishedFeatSourceId?: string; category?: string; slot?: string; level?: number }[] }): boolean {
  if (actor.className?.toLowerCase() === 'magus') return false;
  const feats = actor.feats ?? [];
  const ded = feats.filter(f => f.publishedFeatSourceId === 'feats:TxKWgxor49xntDlU' && f.category === 'Archetype' && !!f.slot);
  const st = feats.filter(f => f.publishedFeatSourceId === 'feats:16QBDinolgG2M66d' && f.category === 'Archetype' && !!f.slot);
  if (ded.length !== 1 || st.length !== 1) return false;
  const d = ded[0], s = st[0];
  return Number.isSafeInteger(d.level) && Number.isSafeInteger(s.level) &&
    d.level! >= 2 && s.level! >= 4 && d.level! < s.level! && s.level! <= actor.level && d.slot !== s.slot;
}

export interface CastSelection {actorId:string;optionKey:string;rank:number;programChoice?:string;/** Warp Space's square. */warpFrom?:WarpPoint}
type Actor=CasterLike&{id:string;turnSourceUses?:string[]};
type Resources=Pick<CasterLike,'spellcasters'|'focusPointsCurrent'|'daily'|'sourceScopedEffects'|'hexCastThisTurn'|'consumables'|'heldItemHands'|'freeHands'|'unpackedItemIds'>&{spellstrikeSpent?:boolean;turnSourceUses?:string[]};
export type CastResourcePlan=
 | {ok:false;reason:'wrong-actor'|'missing-option'|'ambiguous-option'|'unavailable'|'invalid-rank'|'resource-mismatch'|'relinquished-control'|'dedicated-apparition'}
 | {ok:true;option:CastOption;spell:SpellEntry;resources:Resources};

/** Rebuild the authoritative option from the current actor, rather than trusting
 * the UI's cached remaining count, selected kind or supplied spell payload.
 * Pure preflight/debit plan; the enclosing action owns atomic commitment. */
export function planCastResources(actor:Actor,selection:CastSelection,includeDmInterpreted=false):CastResourcePlan{
 if(actor.id!==selection.actorId)return {ok:false,reason:'wrong-actor'};
 const matches=buildCastOptions(actor,includeDmInterpreted).filter(o=>o.key===selection.optionKey);
 if(!matches.length)return {ok:false,reason:'missing-option'};
 if(matches.length!==1)return {ok:false,reason:'ambiguous-option'};
 const option=matches[0],rank=selection.rank;
 if(!Number.isSafeInteger(rank)||rank<0||rank>10)return {ok:false,reason:'invalid-rank'};
 if(!option.usable)return {ok:false,reason:'unavailable'};
 if(relinquishedCastIssue(actor,option))return {ok:false,reason:'relinquished-control'};
 if(dedicatedCastIssue(actor,option))return {ok:false,reason:'dedicated-apparition'};
 const slotted=option.kind==='prepared'||option.kind==='spontaneous';
 if(slotted){
   if(!option.ranks.some(r=>r.rank===rank&&r.free>0))return {ok:false,reason:'unavailable'};
 }else if(rank!==(option.defaultRank??option.spell.rank))return {ok:false,reason:'invalid-rank'};
 const spell=projectHeldWeaponAreaChoice(slotted&&rank!==option.spell.rank?heightenSpell(option.spell,rank):option.spell,selection.programChoice);
 const resources:Resources=witchHex(spell)?{hexCastThisTurn:true}:{};
 if(option.bondedRecall){
   const caster=actor.spellcasters?.[option.casterIndex];
   const daily=caster&&spendArcaneBond(actor,caster,rank);
   if(!daily)return {ok:false,reason:'resource-mismatch'};
   resources.daily=daily;
   if(conservedBond(actor,rank))resources.sourceScopedEffects=actor.sourceScopedEffects!.filter(e=>e.sourceId!==BOND_CONSERVATION);
   // A school with a curriculum has one daily bond use. Unified Magical
   // Theory has multiple uses, but no curriculum and cannot qualify.
   const current=actor.focusPointsCurrent,max=actor.focusPointsMax;
   if(caster?.curriculum&&actor.daily?.arcaneBond?.usedRanks.length===0&&
      ownsReviewedClassFeat({...actor,side:'pc'},{source:'feats:JGfJPx6xkx11zHlW',name:'Linked Focus',className:'wizard',level:4},true)&&
      caster.spells.some(s=>s.name===spell.name&&s.rank<=rank&&curriculumChoices(caster,s.rank).some(([name])=>name===s.name))&&
      typeof current==='number'&&typeof max==='number'&&Number.isSafeInteger(current)&&Number.isSafeInteger(max)&&current>=0&&max<=3&&current<max)
     resources.focusPointsCurrent=current+1;
 }else if(option.extraSlotSource){
   const daily=spendExtraSlot(actor,option.extraSlotSource);
   if(!daily)return {ok:false,reason:'resource-mismatch'};
   resources.daily=daily;
 }else if(slotted){
   const casters=actor.spellcasters??[];
   const next=expendSlot(casters,option,rank);
   const oldCaster=casters[option.casterIndex],newCaster=next[option.casterIndex];
   if(!oldCaster||!newCaster||oldCaster===newCaster)return {ok:false,reason:'resource-mismatch'};
   resources.spellcasters=next;
 }else if(option.kind==='focus'||option.psiAmp){
   const points=actor.focusPointsCurrent??0;
   if(!Number.isSafeInteger(points)||points<=0||focusPointsAvailableForSpell(actor,spell)<=0)return {ok:false,reason:'resource-mismatch'};
   resources.focusPointsCurrent=points-1;
   if(actor.daily?.graveFocusRestricted&&actor.className==='Necromancer'&&isGraveSpell(spell)&&option.kind==='focus'){
    const daily={...actor.daily};delete daily.graveFocusRestricted;resources.daily=daily;
   }
   // Casting a conflux spell recharges Spellstrike (actions:QDW9H8XLIjuW2fE4).
   if(actor.daily?.restrictedFocus&&option.kind==='focus'&&!restrictedFocusExcluded(actor.daily,spell)){const daily={...(resources.daily??actor.daily)};delete daily.restrictedFocus;resources.daily=daily;}
   if((MAGUS_CONFLUX_SPELLS.has(spell.name.toLowerCase())||classFeatFocusGrantBindings.some(g=>g.className==='Magus'&&g.spellId===spell.publishedSpellSourceId))&&!isArchetypeSpellstrikeOnly(actor))resources.spellstrikeSpent=false;
   if(actor.className?.toLowerCase()==='psychic'&&!option.psiAmp)resources.daily={...actor.daily,psychicNonClassFocusSpent:true};
 }else if(option.kind==='innate'&&spell.innateUsesPerDay!==undefined){
   const used=actor.daily?.innateUsed?.[option.key]??0,limit=spell.innateUsesPerDay;
   if(!Number.isSafeInteger(used)||used<0||!Number.isSafeInteger(limit)||used>=limit||option.remaining<1)return {ok:false,reason:'resource-mismatch'};
   resources.daily={...actor.daily,innateUsed:{...actor.daily?.innateUsed,[option.key]:used+1}};
 }else if(option.kind==='item'&&itemSpellIsDaily(spell.itemActivation)){
   const used=actor.daily?.innateUsed?.[option.key]??0;
   const more=used===1&&oneMoreForSpell(actor,spell.itemActivation,option.key);
   if(used!==0&&!more)return {ok:false,reason:'resource-mismatch'};
   const daily=more?spendOneMoreActivation(actor.daily):actor.daily;
   resources.daily={...daily,innateUsed:{...daily?.innateUsed,[option.key]:1}};
   resources.turnSourceUses=[...actor.turnSourceUses??[],option.key];
 }else if(option.kind==='item'&&itemSpellDrawsCard(spell.itemActivation)){
   const itemId=option.activationItemId,drawn=itemId===undefined?undefined:actor.daily?.drawnCards?.[itemId]??[];
   if(!drawn||option.remaining<1)return {ok:false,reason:'resource-mismatch'};
   resources.daily={...actor.daily,drawnCards:{...actor.daily?.drawnCards,[itemId!]:[...drawn,spell.name]}};
 }else if(option.kind==='scroll'){
   const paid=option.scrollItemId&&spendScrollDose(actor,option.scrollItemId);
   if(!paid)return {ok:false,reason:'resource-mismatch'};
   Object.assign(resources,paid);
 }else if(option.kind==='wand'){
   if(!option.wandItemId||option.remaining!==1)return {ok:false,reason:'resource-mismatch'};
   resources.daily={...actor.daily,innateUsed:{...actor.daily?.innateUsed,[wandUseKey(option.wandItemId)]:1}};
 }else if(option.kind==='staff'){
   const charges=actor.daily?.staff?.charges,cost=option.staffCost;
   if(typeof charges!=='number'||!Number.isSafeInteger(charges)||typeof cost!=='number'||!Number.isSafeInteger(cost)||cost<0||charges<cost)return {ok:false,reason:'resource-mismatch'};
   if(cost>0)resources.daily=spendStaffCharges(actor.daily,cost);
 }
 return {ok:true,option,spell,resources};
}


export interface CastExecutionSelection extends CastSelection {actionCost:1|2|3}
/** Materialize both rank and action-count choice against the same snapshot.
 * A rejected variant never returns a resource debit plan. */
export function planCastExecution(actor:Actor,selection:CastExecutionSelection){
 const plan=planCastResources(actor,selection);
 if(!plan.ok)return plan;
 const variant=resolveCastVariant(plan.spell,selection.actionCost,actor.level);
 if(!variant.ok)return variant;
 const requires=requiresPrimitiveCastChoice(variant.spell);
 if(requiresPrimitiveTeleportDestination(variant.spell)?!teleportChoicePoint(selection.programChoice):requires?!(selection.programChoice===undefined&&primitiveCastChoiceOptional(variant.spell))&&!primitiveCastChoices(variant.spell,actor.level)?.some(c=>c.key===selection.programChoice):requiresPrimitiveSecondaryRecipient(variant.spell)||requiresPrimitiveWeaponChoice(variant.spell)||requiresPrimitiveCasterWeaponChoice(variant.spell)?!selection.programChoice:selection.programChoice!==undefined&&(!allowsPrimitiveSpellEffectChoice(variant.spell)||!selection.programChoice))return {ok:false as const,reason:'Invalid or missing cast choice'};
 return {...plan,spell:variant.spell};
}

/** What the player is shown while aiming: the weapon a spell changes is asked for only once they confirm. */
export function previewCastExecution(actor:Actor,selection:CastExecutionSelection):ReturnType<typeof planCastExecution>{
 const plan=planCastExecution(actor,selection);
 if(plan.ok||selection.programChoice!==undefined)return plan;
 const paid=planCastResources(actor,selection),variant=paid.ok&&resolveCastVariant(paid.spell,selection.actionCost,actor.level);
 return paid.ok&&variant&&variant.ok&&requiresPrimitiveWeaponChoice(variant.spell)?{...paid,spell:variant.spell}:plan;
}

/** Presentation derives from the same authoritative plan as the cast debit. */
export function castResourceLabel(plan:ReturnType<typeof planCastExecution>|undefined):string|undefined{
 if(!plan?.ok)return;
 const {option,spell}=plan;
 if(option.psiAmp||option.kind==='focus')return '1 Focus Point';
 if(option.kind==='prepared'||option.kind==='spontaneous')return 'Rank '+spell.rank+' slot';
 if(option.kind==='staff')return (option.staffCost??0)+' staff charges';
 if(option.kind==='innate')return 'Innate casting';
 if(option.kind==='repeat')return spell.sustainedRepeat?.ownTraits?'Repeat the attack':'Sustain';
 if(option.kind==='scroll')return '1 scroll';
 if(option.kind==='wand')return "Today's use of the wand";
 if(option.kind==='item'&&itemSpellDrawsCard(spell.itemActivation))return '1 card';
 if(option.kind==='item')return spell.itemActivation?.mode==='innate-cantrip'?'Innate cantrip (worn item)':'Activate '+(spell.itemActivation?.activationName??'item');
}
