import type {CampaignState,CharacterSheet,DowntimeActivityRecord} from '../../src/types/pf2e';
import {getDowntimeBudget,settleDowntimeActivity} from '../../src/lib/campaignDowntime';
import {emergencyOptions,planEmergencyRound,type EmergencyAction} from '../../src/lib/campaigns/emergencyRecovery';
import {projectSessionConsumables} from '../../src/lib/campaigns/sessionConsumables';
import {reconcileConsumableInventory} from '../../src/lib/inventorySynthesis';
import type {DieRoller} from '../../src/lib/rules/resolution/checks';

const dying=(pc:CharacterSheet)=>pc.persistentConditions?.some(c=>c.name==='Dying')&&!pc.persistentConditions.some(c=>c.name==='Dead');
const down=(pc:CharacterSheet)=>pc.currentHp<=0&&!pc.persistentConditions?.some(c=>c.name==='Dead');
const preference:Record<EmergencyAction['kind'],number>={heal:0,stabilize:1,dose:2,scroll:2,'first-aid':3};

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

/** Unconscious (Player Core): at 0 HP but not dying, you return to 1 HP and
 * wake once enough time passes, at least 10 minutes. The journey waits that
 * minimum instead of leaving a stable hero down for the rest of the campaign. */
export function wakeStableHeroes(party:CharacterSheet[]):{party:CharacterSheet[];woke:boolean}{
 let woke=false;
 party=party.map(pc=>{
  if(pc.currentHp>0||pc.persistentConditions?.some(c=>['Dying','Dead','Petrified'].includes(c.name)))return pc;
  woke=true;
  return {...pc,currentHp:1,persistentConditions:(pc.persistentConditions??[]).filter(c=>c.name!=='Unconscious')};
 });
 return {party,woke};
}

/** Between chapters, injured heroes spend their remaining downtime on the
 * production Recovery project (nightly recovery per day, not a full heal). */
export function downtimeRecovery(campaign:CampaignState):CampaignState{
 for(const pc of campaign.roster.filter(p=>campaign.activePartyIds.includes(p.id)&&p.currentHp<p.maxHp)){
  const budget=getDowntimeBudget(campaign,pc);
  const days=Math.min(14,budget.remaining);
  if(!budget.sessionNumber||days<1)continue;
  const record:DowntimeActivityRecord={id:'sim-recovery-'+budget.sessionNumber+'-'+pc.id,timestamp:'simulation',afterSessionNumber:budget.sessionNumber,
   characterId:pc.id,characterName:pc.name,activityType:'downtime_project',projectKind:'Recovery',daysSpent:days,goldDeltaGp:0,summary:pc.name+' recovers for '+days+' days (simulation)'};
  campaign=settleDowntimeActivity(campaign,record,budget.used);
 }
 return campaign;
}
