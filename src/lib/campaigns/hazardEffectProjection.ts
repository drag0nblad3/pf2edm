import {ALL_SKILLS} from '../pf2eRules';
import {projectPortableExplorationEffects,primaryCompiledInventory,type PartyCompiledEffects} from '../rules/integration/portableCompiledEffects';
import type {CharacterSheet} from '../../types/pf2e';
import {gameTimeTicks,type RestClock} from '../restTracking';
import {advanceCompiledEffects,removeCompiledEffect,DEXTERITY_CAP,UNARMORED_DEFENSE} from '../rules/effects/compiledEffects';

/** The session controller supplies the completed-history offset, not a
 * guessed clock from a stale actor. Recompute at each committed boundary. */
export function hazardEffectClock(pc:Pick<CharacterSheet,'sessionEffectClock'>,clock:Pick<RestClock,'totalMinutes'>|undefined):number|undefined{
 if(!clock)return;
 const offset=pc.sessionEffectClock?pc.sessionEffectClock.sessionStartSeconds:0;
 if(offset===undefined||!Number.isSafeInteger(offset)||offset<0)return;
 try{const now=offset+gameTimeTicks(clock.totalMinutes)*6;return Number.isSafeInteger(now)&&now>=offset?now:undefined;}catch{return;}
}
/** Only passive defenses have a complete one-shot hazard projection. Keep
 * all other portable effects in the session inventory; do not consume them
 * or invent movement, action, aura or event lifecycles in this adapter. */
export function projectHazardDefenses(pc:Pick<CharacterSheet,'id'|'explorationCompiledEffects'>,nowSeconds:number|undefined,scope:'defense'|'routine'='defense'){
 const p=pc.explorationCompiledEffects;
 if(!p||nowSeconds===undefined||!Number.isSafeInteger(nowSeconds)||nowSeconds<p.nowSeconds)return;
 let state=advanceCompiledEffects(p.state,{kind:'time',nowSeconds}).state;
 const selectors=new Set(['ac',DEXTERITY_CAP,UNARMORED_DEFENSE,'fortitude','reflex','will',...(scope==='routine'?['perception','land-speed','all-speeds','base-fly-speed',...ALL_SKILLS.map(s=>s.key)]:[])]);
 for(const g of state.groups){
  if(g.duration.kind!=='elapsed'||g.auraParent||g.members.some(m=>m.entityId!=='comb-pc-'+pc.id||m.kind!=='damage-defense'&&m.kind!=='modifier')||
    state.modifiers.some(m=>m.groupId===g.id&&m.member.selectors.some(s=>!selectors.has(s))))
   state=removeCompiledEffect(state,g.id,g.ownerId).state;
 }
 return state.groups.length?state:undefined;
}

/** All members of a campaign party must use the same independent clock. */
export function hazardPartyEffectClock(party:readonly Pick<CharacterSheet,'sessionEffectClock'>[],clock:Pick<RestClock,'totalMinutes'>|undefined){
 const clocks=party.map(pc=>hazardEffectClock(pc,clock));
 return clocks.length&&clocks.every(t=>t===clocks[0])?clocks[0]:undefined;
}
export function routineCompiledEffects(inventory:PartyCompiledEffects,party:readonly Pick<CharacterSheet,'id'>[],nowSeconds:number|undefined){
 const projections=projectPortableExplorationEffects(primaryCompiledInventory(inventory),party,nowSeconds);
 return Object.fromEntries(party.map(pc=>[pc.id,projectHazardDefenses({...pc,explorationCompiledEffects:projections[pc.id]},nowSeconds,'routine')]));
}
