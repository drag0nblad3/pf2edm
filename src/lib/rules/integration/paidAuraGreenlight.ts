import type {Combatant,CombatEncounterData,SpellEntry} from '../../../types/pf2e';
import type {CastExecutionSelection} from './spellCastResources';
import {executeReviewedPaidAuraCast} from './reviewedAuraCast';
import {reviewedAuraCheckClock} from './reviewedAuraBoundary';
import {paidAuraReview} from './compiledSpellAuras';
import {compiledDamageDefenses} from '../effects/compiledDamageDefenses';
import {liveCompiledModifiers} from './liveCompiledEffects';
import {initialCombatantSnapshot} from './basicCombatActions';
import {stackModifiers} from '../resolution/modifiers';
import {SeededRandom} from '../core/transactionSupport';

/** Execute the real paid aura cast on a probe board: the caster pays, and the
 * aura's own bonuses, resistances or penalties reach exactly those inside whom
 * the spell names, enemies after a failed save. */
export function probePaidAuraCast(caster:Combatant,ally:Combatant,foe:Combatant,selection:CastExecutionSelection,spell:SpellEntry,encounter:CombatEncounterData,seed:number):string[]{
 const review=paidAuraReview(spell);
 if(!review)return ['bind:paid-aura-source-unreviewed'];
 const far={...ally,id:ally.id+':far',x:6,y:0},near={...foe,x:1,y:1,saves:{fortitude:-99,reflex:-99,will:-99}},farFoe={...near,id:foe.id+':far',x:6,y:1},actors=[{...caster,x:0,y:0},{...ally,x:1,y:0},near,far,farFoe];
 const tileMap=new Map(),strike={encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id,nowSeconds:6};
 const g={encounter,tileMap,strike} as unknown as Parameters<typeof executeReviewedPaidAuraCast>[5];
 const result=executeReviewedPaidAuraCast({snapshot:initialCombatantSnapshot(actors),authority:{groups:[],applications:[],nowSeconds:6}},0,'greenlight:paid-aura:'+seed,selection,review,g,new SeededRandom(seed));
 if(result.status!=='completed')return ['probe:paid-aura-'+result.status+('reason' in result?': '+result.reason:'')];
 const state=result.value.snapshot.state,clock=reviewedAuraCheckClock(state,encounter,tileMap,result.value.authority);
 const helps=review.definition.effects[0].affects==='allies',members=review.bindings[0].definition.members;
 const gains=(id:string)=>members.map(m=>{const a=state.find(x=>x.id===id)!;return m.kind==='modifier'?stackModifiers(liveCompiledModifiers(a,m.selectors[0],undefined,clock)).total:m.kind==='damage-defense'?compiledDamageDefenses(a.compiledEffects,a.id,clock).resistances.find(r=>r.type===m.damageType)?.value??0:NaN;});
 const given=members.map(m=>m.kind==='modifier'||m.kind==='damage-defense'?m.value:NaN),inside=helps?[caster.id,ally.id]:[near.id];
 const issues:string[]=[];
 if(state.find(a=>a.id===caster.id)?.actionsRemaining!==caster.actionsRemaining-selection.actionCost)issues.push('probe:incorrect-action-debit');
 if(actors.some(a=>JSON.stringify(gains(a.id))!==JSON.stringify(inside.includes(a.id)?given:given.map(()=>0))))issues.push('probe:paid-aura-membership');
 return issues;
}
