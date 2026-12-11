import type {Combatant,CombatEncounterData,SpellEntry} from '../../../types/pf2e';
import type {CastExecutionSelection} from './spellCastResources';
import {executeReviewedPaidAuraCast} from './reviewedAuraCast';
import {reviewedAuraCheckClock} from './reviewedAuraBoundary';
import {publishedBlessPaidAuraCast} from './reviewedBlessSource';
import {liveCompiledModifiers} from './liveCompiledEffects';
import {initialCombatantSnapshot} from './basicCombatActions';
import {stackModifiers} from '../resolution/modifiers';
import {SeededRandom} from '../core/transactionSupport';

/** Owned spells admitted to the native paid aura cast by an exact source review. */
export function paidAuraReview(spell:SpellEntry){return publishedBlessPaidAuraCast(spell);}
/** Execute the real paid aura cast on a probe board: the caster pays, and the
 * reviewed child modifier reaches the caster and an ally inside the
 * emanation but not an ally outside it or an enemy. */
export function probePaidAuraCast(caster:Combatant,ally:Combatant,foe:Combatant,selection:CastExecutionSelection,spell:SpellEntry,encounter:CombatEncounterData,seed:number):string[]{
 const review=paidAuraReview(spell);
 if(!review)return ['bind:paid-aura-source-unreviewed'];
 const far={...ally,id:ally.id+':far',x:6,y:0},actors=[{...caster,x:0,y:0},{...ally,x:1,y:0},{...foe,x:2,y:0},far];
 const tileMap=new Map(),strike={encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id,nowSeconds:6};
 const g={encounter,tileMap,strike} as unknown as Parameters<typeof executeReviewedPaidAuraCast>[5];
 const result=executeReviewedPaidAuraCast({snapshot:initialCombatantSnapshot(actors),authority:{groups:[],applications:[],nowSeconds:6}},0,'greenlight:paid-aura:'+seed,selection,review,g,new SeededRandom(seed));
 if(result.status!=='completed')return ['probe:paid-aura-'+result.status+('reason' in result?': '+result.reason:'')];
 const state=result.value.snapshot.state,clock=reviewedAuraCheckClock(state,encounter,tileMap,result.value.authority);
 const bonus=(id:string)=>stackModifiers(liveCompiledModifiers(state.find(a=>a.id===id)!,'attack',undefined,clock)).total;
 const issues:string[]=[];
 if(state.find(a=>a.id===caster.id)?.actionsRemaining!==caster.actionsRemaining-selection.actionCost)issues.push('probe:incorrect-action-debit');
 if(bonus(caster.id)!==1||bonus(ally.id)!==1||bonus(far.id)!==0||bonus(foe.id)!==0)issues.push('probe:paid-aura-membership');
 return issues;
}
