import type {CharacterSheet} from '../../src/types/pf2e';
import {emergencyOptions,planEmergencyRound,type EmergencyAction} from '../../src/lib/campaigns/emergencyRecovery';
import {projectSessionConsumables} from '../../src/lib/campaigns/sessionConsumables';
import {reconcileConsumableInventory} from '../../src/lib/inventorySynthesis';
import type {DieRoller} from '../../src/lib/rules/resolution/checks';

const dying=(pc:CharacterSheet)=>pc.persistentConditions?.some(c=>c.name==='Dying')&&!pc.persistentConditions.some(c=>c.name==='Dead');
const down=(pc:CharacterSheet)=>pc.currentHp<=0&&!pc.persistentConditions?.some(c=>c.name==='Dead');
const preference:Record<EmergencyAction['kind'],number>={heal:0,stabilize:1,dose:2,'first-aid':3};

/** The same post-encounter recovery the live Session Vitality gate requires
 * before the expedition continues: one round at a time, each conscious helper
 * gives at most one reviewed aid (Heal, Stabilize, a held healing dose or
 * First Aid), then the remaining patients roll recovery checks. Simple fixed
 * preference; declines Heroic Recovery. Bounded, never a free stabilization. */
export function settleEmergencyRecovery(party:CharacterSheet[],roll:DieRoller,maxRounds=60){
 const used:Record<string,string[]>={},messages:string[]=[];
 let rounds=0;
 // Also revive a stable hero still at 0 HP (Heal or a held dose), as players
 // would before moving on; stop once no aid is available.
 for(;rounds<maxRounds&&party.some(down)&&!party.every(pc=>pc.currentHp<=0);rounds++){
  const state={party,hp:Object.fromEntries(party.map(pc=>[pc.id,pc.currentHp])),conditions:Object.fromEntries(party.map(pc=>[pc.id,pc.persistentConditions??[]])),
   heroPoints:Object.fromEntries(party.map(pc=>[pc.id,pc.heroPoints??0])),used:{},casters:Object.fromEntries(party.map(pc=>[pc.id,pc.spellcasters])),
   daily:Object.fromEntries(party.filter(pc=>pc.daily).map(pc=>[pc.id,pc.daily!]))};
  const actions:EmergencyAction[]=[];
  for(const {action} of emergencyOptions(state).sort((a,b)=>preference[a.action.kind]-preference[b.action.kind]))
   if(!actions.some(a=>a.actorId===action.actorId||a.targetId===action.targetId)&&down(party.find(p=>p.id===action.targetId)!))actions.push(action);
  if(!actions.length&&!party.some(dying))break;
  const result=planEmergencyRound(state,actions,[],roll);
  if(!result)return {party,rounds,messages,used,reason:'Emergency recovery round rejected'};
  messages.push(...result.messages);
  party=party.map(pc=>{
   const spent=result.used[pc.id]??[];
   if(spent.length)(used[pc.id]??=[]).push(...spent);
   const next={...pc,currentHp:result.hp[pc.id]??pc.currentHp,persistentConditions:result.conditions[pc.id]??pc.persistentConditions,
    heroPoints:result.heroPoints[pc.id]??pc.heroPoints,daily:result.daily[pc.id]??pc.daily,spellcasters:result.casters?.[pc.id]??pc.spellcasters};
   return spent.length?reconcileConsumableInventory(next,projectSessionConsumables(next.consumables,spent)):next;
  });
 }
 return {party,rounds,messages,used,...(party.some(dying)?{reason:'Dying unresolved after '+rounds+' recovery rounds'}:{})};
}
