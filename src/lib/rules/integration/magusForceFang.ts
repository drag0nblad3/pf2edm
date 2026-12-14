import type {Combatant,SpellEntry} from '../../../types/pf2e';
import type {ActionRequest,RandomSource,ReactionDecision} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';
import {isDniFeat} from '../../compendium/contentDni';
import {planCastResources,type CastSelection} from './spellCastResources';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {spellCastingIssue,rollSpellDisruption,spellEffectImmunity} from './spellDisruption';
import {dieRollerFromRandom} from '../resolution/checks';
import {effectiveSpellRank} from './spellChecks';
import {weaponReady} from '../../playerEquipmentRules';
import {meleeReachFt} from '../combat/sizeEffects';
import {withinCreatureReach} from '../combat/gridGeometry';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {cannotAct,hasCondition} from '../../combatEngine';
import {rangedSpellstrikeEligible} from './magusVolatileSpark';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {attackDamageReactionIssue,routeNativePlannedAttack,type PlannedAttackOutcome} from './nativePlannedAttack';
import type {StrikeGeometry} from './atomicStrike';

export const FORCE_FANG='spells:9mPEoOPN0AMuixIv';
const source={id:FORCE_FANG,kind:'spell' as const,name:'Force Fang'};
export const isForceFang=(spell:SpellEntry)=>spell.publishedSpellSourceId===FORCE_FANG&&spell.isFocus===true&&!spell.isCantrip;
const traits=['focus','force','magus','manipulate'];
export function forceFangReach(actor:Combatant,target:Combatant,g:StrikeGeometry){
 return actor.weapons.some(w=>!w.isRanged&&weaponReady(actor,w)&&withinCreatureReach(actor,target,meleeReachFt(actor,w))&&!checkCreatureLine(actor,target,g.tileMap,meleeReachFt(actor,w),true).blocked)||
 actor.weapons.some(w=>rangedSpellstrikeEligible(actor,target,w,g.tileMap)&&!checkCreatureLine(actor,target,g.tileMap).blocked);
}
export function forceFangDice(rank:number){return 1+Math.floor((rank-1)/2);}
function boundCast(actor:Combatant,selection:CastSelection){
 if(actor.side!=='pc'||actor.className!=='Magus'||actor.masterCombatantId||isDniFeat('Force Fang',FORCE_FANG)||selection.programChoice!==undefined)return;
 const plan=planCastResources(actor,selection);
 if(!plan.ok||plan.option.kind!=='focus'||!isForceFang(plan.spell))return;
 return {...plan,spell:{...plan.spell,traits,actions:1 as const,targetType:'singleEnemy' as const,isSpellAttack:false}};
}
function issue(state:readonly Combatant[],r:ActionRequest,selection:CastSelection,g:StrikeGeometry){
 const a=state.find(c=>c.id===r.actorId),t=state.find(c=>c.id===r.targetIds[0]);
 if(!a||!t||a.id!==g.turnOwnerId||t.defeated||t.mergedFamiliar||t.side===a.side||a.id===t.id||r.targetIds.length!==1||new Set(state.map(c=>c.id)).size!==state.length)return 'Invalid Force Fang actor or target';
 const cast=boundCast(a,selection);
 if(!cast||cannotAct(a)||hasCondition(a,'Confused')||hasCondition(a,'Fleeing')||spellCastingIssue(a,cast.spell,g.tileMap)||!planCombatActionDebit(state,a.id,1,0))return 'Force Fang unavailable';
 if(!forceFangReach(a,t,g))return 'Target outside weapon or unarmed reach';
 if(reactiveStrikeCandidates(a,a,state,'manipulate',(reactor,p)=>!checkCreatureLine(reactor,{...a,...p},g.tileMap).blocked).length)return 'Force Fang requires native casting reaction support';
 if(!g.defensiveWindows&&attackDamageReactionIssue(state,t,true))return 'Force Fang damage reaction not migrated';
}
function plan(state:readonly Combatant[],r:ActionRequest,selection:CastSelection,g:StrikeGeometry,random:RandomSource):PlannedAttackOutcome{
 const a=state.find(c=>c.id===r.actorId)!,t=state.find(c=>c.id===r.targetIds[0])!;
 const cast=boundCast(a,selection),debit=planCombatActionDebit(state,a.id,1,0);
 if(!cast||!debit)throw Error('Force Fang debit unavailable');
 const roll=dieRollerFromRandom(random),disruption=rollSpellDisruption(a,cast.spell,roll);
 const working=applyCombatActionDebit(state,debit).map(c=>c.id===a.id?{...c,...cast.resources,spellstrikeSpent:disruption.success?false:a.spellstrikeSpent}:c);
 const label='Force Fang';
 if(!disruption.success)return {state:working,label,damage:[],skipped:'Cast disrupted'};
 if(spellEffectImmunity(t,cast.spell).length)return {state:working,label,damage:[],skipped:'Target immune'};
 const visibility=getTargetVisibilityState(a,t,g.encounter,g.tileMap,g.lightSources,g.darknessZones);
 if(visibility.flatCheckDC&&roll(20)<visibility.flatCheckDC)return {state:working,label,damage:[],skipped:'Failed targeting flat check'};
 const dice=forceFangDice(effectiveSpellRank(cast.spell,a.level));
 let amount=dice;for(let i=0;i<dice;i++)amount+=roll(4);
 return {state:working,label,damage:[{targetId:t.id,type:'force',amount,isCrit:false,magical:true,spell:true,damageSource:{magical:true}}]};
}
export function routeForceFang(snapshot:RuleSnapshot<Combatant[]>,id:string,actorId:string,targetId:string,selection:CastSelection,g:StrikeGeometry,random:RandomSource,decision?:ReactionDecision){
 const r:ActionRequest={id,actorId,targetIds:[targetId],actionId:FORCE_FANG,choices:{optionKey:selection.optionKey,rank:selection.rank}};
 return routeNativePlannedAttack(snapshot,r,g,{source,cost:1,traits,damageWindows:!!g.defensiveWindows,issue:s=>issue(s,r,selection,g),plan:(s,rng)=>plan(s,r,selection,g,rng)},random,decision);
}
