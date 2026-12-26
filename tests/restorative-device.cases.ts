import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSessionRecoveryActions} from '../src/lib/campaigns/sessionRecovery';
import {advanceMinutes,isFatiguedFromAwakeTime,newRestClock} from '../src/lib/restTracking';
import {createStarterRoster} from '../src/data/characterBuilder/iconics/roster/starter';
import {SUNBOUGH_SESSION_23_MIND_OF_SOVEREIGN} from '../src/data/campaigns/sunbough/session23MindOfSovereign';
import type {CharacterSheet,ConditionInstance,DailyResources,SessionNode,SpellcasterProfile} from '../src/types/pf2e';

type Update<T>=T|((old:T)=>T);
const node=SUNBOUGH_SESSION_23_MIND_OF_SOVEREIGN.nodes['s23-rejuvenation-crown'] as SessionNode;
const roster=createStarterRoster(1),living=roster.find(p=>p.id==='iconic-valeros')!,fallen=roster.find(p=>p.id==='iconic-kyra')!;
function scene(conditions:Record<string,ConditionInstance[]>,currentNode=node){
 const party=[living,fallen];
 const spent=(p:CharacterSheet)=>p.spellcasters.map(s=>({...s,slotsUsed:{...s.slotsMax}}));
 const state={
  clock:advanceMinutes(newRestClock(),1000),rests:{} as Record<string,number>,conditions,
  hp:{[living.id]:4,[fallen.id]:conditions[fallen.id]?0:5} as Record<string,number>,focus:{} as Record<string,number>,
  casters:Object.fromEntries(party.map(p=>[p.id,spent(p)])) as Record<string,SpellcasterProfile[]>,daily:{} as Record<string,DailyResources>,
 };
 const set=<K extends keyof typeof state>(key:K)=>(f:Update<(typeof state)[K]>)=>{state[key]=typeof f==='function'?(f as (old:(typeof state)[K])=>(typeof state)[K])(state[key]):f;};
 const noop=()=>{};
 const actions=()=>createSessionRecoveryActions({party,currentNode,campaignNowSeconds:100000,restClock:state.clock,shortRestsAtNode:state.rests,partyHp:state.hp,partyFocus:state.focus,partyDaily:state.daily,partyConditions:state.conditions,partyShieldHp:{},partyCasters:state.casters,
  setRestClock:set('clock'),setPartyHp:set('hp'),setPartyFocus:set('focus'),setPartyDaily:set('daily'),setPartyConditions:set('conditions'),setPartyCasters:set('casters'),setShortRestsAtNode:set('rests'),
  setPartyShieldHp:noop,setBattleMedicineImmunity:noop,setRecoveryLog:noop,setConfirmDailyRest:noop,setDailyPrep:noop} as unknown as Parameters<typeof createSessionRecoveryActions>[0]);
 return {state,actions};
}
const slots=(casters:readonly SpellcasterProfile[])=>casters.map(s=>Object.values(s.slotsUsed).reduce<number>((a,b)=>a+Number(b),0));

test('A restorative device gives one hero a full night of rest in minutes, once',()=>{
 const {state,actions}=scene({[living.id]:[{name:'Wounded',value:2},{name:'Fatigued'}]});
 assert.equal(isFatiguedFromAwakeTime(state.clock,living.id),true);
 actions().handleRestorative(living.id);
 assert.ok(state.hp[living.id]>4);
 assert.ok(!state.conditions[living.id].some(c=>c.name==='Fatigued'));
 assert.equal(state.clock.totalMinutes,1011);assert.equal(state.clock.day,1);
 assert.equal(isFatiguedFromAwakeTime(state.clock,living.id),false);
 assert.equal(isFatiguedFromAwakeTime(state.clock,fallen.id),true);
 assert.equal(state.hp[fallen.id],5);
 assert.equal(actions().restorativeIssue(living),'Already restored');
 const before=structuredClone(state);actions().handleRestorative(living.id);assert.deepEqual(state,before);
 actions().handleRestorative(fallen.id);
 assert.ok(slots(state.casters[fallen.id]).every(n=>n===0));
});
test('It returns the recently dead as raise dead, and only them',()=>{
 const dead=(hoursAgo:number):ConditionInstance[]=>[{name:'Dead',deathAtSeconds:100000-hoursAgo*3600} as ConditionInstance,{name:'Unconscious'}];
 const late=scene({[fallen.id]:dead(25)});
 assert.equal(late.actions().restorativeIssue(fallen),'Dead for too long');
 late.actions().handleRestorative(fallen.id);assert.equal(late.state.hp[fallen.id],0);
 const {state,actions}=scene({[fallen.id]:dead(2)});
 actions().handleRestorative(fallen.id);
 assert.equal(state.hp[fallen.id],1);
 assert.deepEqual(state.conditions[fallen.id].map(c=>[c.name,c.value,c.recoveryLocked]),[['Clumsy',2,true],['Drained',2,true],['Enfeebled',2,true]]);
 assert.ok(slots(state.casters[fallen.id]).some(n=>n>0));
 // The living hero they now are may wear it too; a week's penalties stay.
 actions().handleRestorative(fallen.id);
 assert.ok(state.hp[fallen.id]>1);
 assert.deepEqual(state.conditions[fallen.id].map(c=>[c.name,c.value]),[['Clumsy',2],['Drained',2],['Enfeebled',2]]);
 assert.equal(actions().restorativeIssue(fallen),'Already restored');
});
test('Scenes without a device offer nothing',()=>{
 const {actions}=scene({},{...node,restorative:undefined} as SessionNode);
 assert.equal(actions().restorative,undefined);
 assert.ok(actions().restorativeIssue(living));
});
