import type {CharacterSheet,Combatant,ConditionInstance,DailyResources,SpellcasterProfile} from '../../../types/pf2e';
import {REVIVAL_SOURCE} from '../effects/elapsedRecoveryLock';
import {hasRestrictedSpellCandidate} from './restrictedSpellAuthority';
import {buildCastOptions} from '../../spellcasting';
import {ownsAncestryAbility,type AncestryDailyUse} from '../../ancestryReactions';
import {exhaustSurvivalReactions} from '../effects/survivalReaction';
import {TOUGH_TO_KILL} from './guardianVitality';
/** Exhaust the resource inventory that is currently represented by the
 * encounter and its settlement owner. Restricted preparation authorities,
 * independently reconciled special pools and companion daily state need their
 * own depletion journal before they can admit revival. */
export function revivalResourceIssue(actor:Combatant,state:readonly Combatant[]){
 if(actor.ownedResources?.length||state.some(c=>c.masterCombatantId===actor.id)||
  actor.spellcasters?.some(hasRestrictedSpellCandidate)||
  actor.daily?.advancedAlchemy?.some(r=>r.count>0)||actor.daily?.advancedAlchemyPlan?.length)
   return 'Revival resource settlement is not yet bound for this patient';
 if(actor.spellcasters?.some(sc=>sc.castingType==='innate'&&sc.spells.some(s=>s.rank>0&&s.innateUsesPerDay===undefined&&s.innateAtWill!==true)))return 'Unknown innate daily spell limit';
}
function exhaustProfile(sc:SpellcasterProfile):SpellcasterProfile{
 return {...sc,slotsUsed:{...sc.slotsMax},
   ...(sc.castingType==='prepared'?{preparedCantrips:[],...(sc.preparedSlots?{preparedSlots:Object.fromEntries(Object.entries(sc.preparedSlots).map(([r,slots])=>[r,slots.map(s=>({...s,spellName:null,expended:true}))]))}:{})}:{})};
}
export function exhaustRevivedResources(actor:Combatant,nowSeconds:number):Combatant{
 const daily:DailyResources={...actor.daily};
 const known:AncestryDailyUse[]=['Halfling Luck',"Cat's Luck"];
 const ancestry=known.filter(n=>ownsAncestryAbility(actor,n));
 if(ancestry.length)daily.ancestryUses=[...new Set([...(daily.ancestryUses??[]),...ancestry])];
 const survival=exhaustSurvivalReactions(actor).filter(id=>!daily.classFeatureDailyUses?.includes(id));
 if(survival.length)daily.classFeatureDailyUses=[...(daily.classFeatureDailyUses??[]),...survival];
 if(actor.className==='Guardian'&&actor.feats?.some(f=>f.publishedFeatSourceId===TOUGH_TO_KILL))daily.classFeatureDailyUses=[...(daily.classFeatureDailyUses??[]).filter(id=>id!==TOUGH_TO_KILL),TOUGH_TO_KILL];
 if(actor.feats?.some(f=>f.publishedFeatSourceId==='feats:MJg24e9fJd7OASvF')){
  daily.medicOverrideUsed=true;daily.medicOverrideReadyAtSeconds=nowSeconds+3600;
 }
 if(daily.staff)daily.staff={...daily.staff,charges:0};
 if(daily.vials)daily.vials={...daily.vials,current:0};
 if(daily.arcaneBond)daily.arcaneBond={...daily.arcaneBond,usedRanks:[...new Set([...(daily.arcaneBond.usedRanks??[]),...(actor.spellcasters??[]).flatMap(sc=>Object.keys(sc.slotsMax).map(Number))])]};
 if(daily.archetypeItems)daily.archetypeItems=daily.archetypeItems.map(i=>({...i,current:0}));
 if(daily.preparedTactics)daily.preparedTactics=[];
 if(actor.className?.toLowerCase()==='alchemist')daily.improviseAdmixtureUsed=true;
 for(const option of buildCastOptions(actor))if(option.kind==='innate'&&typeof option.spell.innateUsesPerDay==='number')
  daily.innateUsed={...daily.innateUsed,[option.key]:option.spell.innateUsesPerDay};
 return {...actor,daily,spellcasters:actor.spellcasters?.map(exhaustProfile),focusPointsCurrent:actor.focusPointsCurrent===undefined?undefined:0,heroPoints:0};
}
/** Raise Dead's result for a hero outside a fight: 1 Hit Point, nothing left of
 * the day's resources, and three conditions nothing removes for a week. The
 * prepared spells are spent, not forgotten, so a night's rest restores them. */
export function raiseDead(pc:CharacterSheet,conditions:readonly ConditionInstance[],nowSeconds:number):{hp:1;conditions:ConditionInstance[];spellcasters:SpellcasterProfile[];daily?:DailyResources}{
 const spent=exhaustRevivedResources({...pc,sourceCharacterId:pc.id,side:'pc',conditions:[]} as unknown as Combatant,nowSeconds);
 const applicationId='raise-dead:'+pc.id+':'+nowSeconds;
 const penalties:ConditionInstance[]=(['Clumsy','Drained','Enfeebled'] as const).map(name=>({name,value:2,sourceId:REVIVAL_SOURCE,applicationId,recoveryLocked:true,expiresAtSeconds:nowSeconds+604800,persistsAcrossEncounters:true}));
 return {hp:1,daily:spent.daily,
  conditions:[...conditions.filter(c=>!['Dead','Dying','Unconscious','Wounded','Clumsy','Drained','Enfeebled'].includes(c.name)),...penalties],
  spellcasters:pc.spellcasters.map(sc=>({...sc,slotsUsed:{...sc.slotsMax},...(sc.preparedSlots?{preparedSlots:Object.fromEntries(Object.entries(sc.preparedSlots).map(([rank,slots])=>[rank,slots.map(slot=>({...slot,expended:true}))]))}:{})}))};
}
