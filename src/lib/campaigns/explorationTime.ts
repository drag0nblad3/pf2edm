import {hazardPerceptionRank} from '../rules/exploration/hazardChecks';
import {ownsLowLevelSource} from '../rules/exploration/lowLevelSkillFeats';
import {canParticipate} from './challengeChecks';
import {ownedArchetypeGrant,scoutSpeedStatus} from '../rules/imports/archetypeGrants';
import {nativeArmorSpeed} from '../armorCheckRules';
import {ownsArmoredRegimentTraining} from '../inventoryArmor';
import {inventoryEncumbrance} from '../inventoryEncumbrance';
import {ownsActionSource,baseAuthoredSkillAction,unassumingLaborerEligible} from '../rules/exploration/authoredSkillActions';
import {effectiveExplorationSkillRank} from '../rules/integration/temporaryMutagenSkills';
import {rankedActivityTime} from '../rules/exploration/skillActivityTime';
import type {CharacterSheet,SessionNode,ExplorationMapConfig,ExplorationHotspot,SkillKey,SessionModule,SpellEntry} from '../../types/pf2e';
import {gameTimeTicks,advanceMinutes,newRestClock,formatDuration,type RestClock} from '../restTracking';

export const explorationTimeSources={"trackFullSpeed":"feats:urQZwmzg2kS53vd5","forensic":"feats:Ws9JlysHcFoz6WAQ","disguise":"feats:e4KB4pSkx2lDBNw3"} as const;

/** Authorable estimates, never wall-clock UI timing. Six-second resolution. */
export const EXPLORATION_TIME={
  inspect:1, search:10, recall:0.1, disable:1, negotiate:1,
  dialogue:0.5, puzzle:1, puzzleBypass:1, purchase:1, downtime:60,
  sameLocation:0.1, localTransition:10, districtTransition:30,
  mapWidthFt:300, hubWidthFt:2400, defaultSpeedFt:25
} as const;
const valid=(n:unknown):n is number=>{
 if(typeof n!=='number')return false;
 try{gameTimeTicks(n);return true;}catch{return false;}
};
export function actionMinutes(override:number|undefined,fallback:number):number{
 return valid(override)?override:fallback;
}
type TimedSkillAction={skill?:SkillKey;timeMinutes?:number;checkAction?:ExplorationHotspot['checkAction']};
// Preserve explicit campaign time estimates. Full Gather Information and
// Coerce and Identify Magic use their published durations when no estimate was supplied.
const actionDefaultMinutes=(context:TimedSkillAction['checkAction'],fallback:number)=>{
 const action=baseAuthoredSkillAction(context);
 return action==='survey-wildlife'||action==='recall-knowledge-forensic'?10:action==='recall-knowledge-creature'||action==='recall-knowledge-local-rumor'||action==='recall-knowledge-oddity'?0.1:action==='gather-information'?120:action==='coerce'?1:action==='lie'||action==='sense-motive'?0.1:action==='impersonate-simple'||action==='impersonate-noble-simple'?1:action==='identify-magic'||action==='identify-magic-item'?10:action==='decipher-writing'?1:fallback;
};
/** Only an active, extended Search activity earns the passive cadence. */
export function searchActivityMinutes(actor:Parameters<typeof hazardPerceptionRank>[0]&Pick<CharacterSheet,'explorationActivity'>,minutes:number):number{
 const rank=hazardPerceptionRank(actor)??0;
 if(actor.explorationActivity!=='Search'||rank<6||!ownsLowLevelSource(actor,'feats:GdZLxDtFXaQI3Fop',7,'General'))return minutes;
 return Math.ceil(gameTimeTicks(minutes)/(rank>=8?4:2))/10;
}
const timeRules=[
 {action:'gather-information',skill:'diplomacy',source:'feats:4RjDxgvNXNl5GG9d',factor:.5}, // Hobnobber
 {action:'coerce',skill:'intimidation',source:'feats:ar2DUlvDK4LDcH9J',factor:.1}, // Quick Coercion
] as const;
// Reusable capped activity times: six-second ticks represent one encounter round.
const rankTimeRules=[{
 actions:['identify-magic','identify-magic-item'],skills:['arcana','nature','occultism','religion'],source:'feats:IlOQuCQIhjJpig3S',
 minutesByRank:{2:1,4:1,6:.1,8:.1}
}] as const;
function skillActivityMinutes(context:TimedSkillAction['checkAction'],minutes:number,actor?:CharacterSheet,actualSkill?:SkillKey){
 const action=baseAuthoredSkillAction(context);
 if(action==='seek'&&actor&&minutes>=1)return searchActivityMinutes(actor,minutes);
 if(action==='decipher-writing'&&actor&&actualSkill&&['arcana','occultism','religion','society'].includes(actualSkill)&&
  (['arcana','occultism','religion','society'] as const).some(k=>(effectiveExplorationSkillRank(actor,k)??0)>=6)&&
  ownedArchetypeGrant({...actor,side:'pc'},'unravelMysteries'))return Math.ceil(gameTimeTicks(minutes)/2)/10;
 if(context==='track-full-speed'&&actor&&actualSkill==='survival'&&(effectiveExplorationSkillRank(actor,'survival')??0)>=2&&ownsActionSource(actor,explorationTimeSources.trackFullSpeed))
  return Math.ceil(gameTimeTicks(minutes)/2)/10;
 if(action==='recall-knowledge-forensic'&&actor&&actualSkill==='medicine'&&(effectiveExplorationSkillRank(actor,'medicine')??0)>=2&&ownsActionSource(actor,explorationTimeSources.forensic))
  return Math.min(minutes,Math.max(5,Math.ceil(gameTimeTicks(minutes)/2)/10));
 if(action==='lie')return Math.max(.1,minutes);
 // These explicit simple disguise activities include the preparation time;
 // a Lore alternative is not a disguise check and receives no feat reduction.
 if((action==='impersonate-simple'||action==='impersonate-noble-simple')&&actor&&(actualSkill==='deception'||actualSkill==='society')&&
  (actor.skills?.deception?.profRank??0)>=4&&ownsActionSource(actor,explorationTimeSources.disguise,2))
  return Math.max(.1,(actor.skills.deception.profRank>=6?0.1:Math.ceil(gameTimeTicks(minutes)*.1)/10));
 if(actor&&actualSkill&&action){
  for(const row of rankTimeRules){
   if(!row.actions.some(a=>a===action))continue;
   const cap=rankedActivityTime(actor,actualSkill,row);
   if(cap!==undefined)return Math.min(minutes,cap);
  }
 }
 const rule=timeRules.find(r=>r.action===action);
 if(!rule||!actor||actualSkill!==rule.skill||(effectiveExplorationSkillRank(actor,rule.skill)??0)<2||!ownsActionSource(actor,rule.source))return minutes;
 // Round up to the existing six-second clock resolution; never make a
 // positive-duration activity free.
 return Math.ceil(gameTimeTicks(minutes)*rule.factor)/10;
}
export function dialogueMinutes(option:TimedSkillAction,actor?:CharacterSheet,actualSkill=option.skill):number{
 const fallback=option.skill==='diplomacy'?EXPLORATION_TIME.negotiate:EXPLORATION_TIME.dialogue;
 return skillActivityMinutes(option.checkAction,actionMinutes(option.timeMinutes,actionDefaultMinutes(option.checkAction,fallback)),actor,actualSkill);
}
export function hotspotMinutes(h:ExplorationHotspot,actor?:CharacterSheet,actualSkill=h.alternateLore?undefined:h.skill):number{
 const fallback=/search|rummage|survey|inspect thoroughly/i.test(h.label??'')?EXPLORATION_TIME.search:
 h.skill==='thievery'?EXPLORATION_TIME.disable:
 h.skill==='arcana'||h.skill==='religion'||h.skill==='occultism'||h.skill==='society'||h.skill==='nature'?EXPLORATION_TIME.recall:
 EXPLORATION_TIME.inspect;
 const minutes=skillActivityMinutes(h.checkAction,actionMinutes(h.animalEmpathy?.minutes??h.timeMinutes,actionDefaultMinutes(h.checkAction,fallback)),actor,actualSkill);
 return actor&&unassumingLaborerEligible(actor,h.checkAction,h.genericLaborer,actualSkill)?Math.min(minutes,1):minutes;
}
/** A normal one-to-three-action Cast a Spell fits into one six-second tick.
 * Longer authored activities supply their own explicit minutes. */
export function utilityCastMinutes(spell:Pick<SpellEntry,'actions'>,override?:number):number{
 return actionMinutes(override,typeof spell.actions==='number'||spell.actions==='free'?0.1:1);
}
export function initialSessionClock(session:Pick<SessionModule,'nodes'|'startNodeId'>,base:RestClock=newRestClock()){
 const start=session.nodes[session.startNodeId];
 const minutes=start?.type==='exploration'&&valid(start.travelMinutes)?start.travelMinutes:0;
 return advanceMinutes(base,minutes,minutes>0?`Opening journey: ${start.title} (${formatDuration(minutes)}).`:undefined);
}
export interface LeadTimeWindow {hubId:string;leadId:string;startedAtMinutes:number;minimumMinutes:number}
export function remainingLeadMinutes(window:LeadTimeWindow,nowMinutes:number):number{
 return Math.max(0,gameTimeTicks(window.minimumMinutes)-Math.max(0,gameTimeTicks(nowMinutes)-gameTimeTicks(window.startedAtMinutes)))/10;
}
export const PICK_UP_THE_PACE_SOURCE='feats:38uOVS8fLZxraUrg';
export const CARAVAN_LEADER_SOURCE='feats:5ZsmRm7HvFAw2XDZ';
/** Player Core Hustle: double ordinary travel pace for CON × 10 minutes
 * (minimum 10). All travelers must be mobile; a missing or unsafe party
 * does not silently accelerate. The General feat changes only group duration. */
export function groupHustleMinutes(party:readonly CharacterSheet[]):number{
 if(!party.length||party.some(p=>!canParticipate(p)||!Number.isSafeInteger(p.attributes?.con)||!Number.isFinite(p.speedFt)||p.speedFt<=0||p.persistentConditions?.some(c=>['Fatigued','Immobilized','Restrained','Grabbed'].includes(c.name))))return 0;
 const durations=party.map(p=>Math.max(10,p.attributes.con*10));
 const leaders=party.filter(p=>p.attributes.con>=2&&ownsLowLevelSource(p,PICK_UP_THE_PACE_SOURCE,3,'General'));
 const extended=leaders.some(p=>ownsLowLevelSource(p,CARAVAN_LEADER_SOURCE,11,'General'));
 return leaders.length?Math.max(...durations)+(extended?20:0):Math.min(...durations);
}
/** Round up on the shared six-second clock. Hustle covers twice the distance
 * per tick, and cannot reduce travel below half the ordinary duration. */
export function settleHustleTravel(walkingMinutes:number,party:readonly CharacterSheet[]){
 const ticks=gameTimeTicks(walkingMinutes),limit=gameTimeTicks(groupHustleMinutes(party));
 const hustleTicks=Math.min(limit,Math.floor(ticks/2));
 return {minutes:(ticks-hustleTicks)/10,hustleMinutes:hustleTicks/10};
}
export interface TravelEstimate{minutes:number;hustleMinutes?:number;basis:'authored'|'same-location'|'local-estimate'|'district-estimate'|'none'}
/** Edge overrides win; a destination's legacy authored entry cost applies on
 * first entry only. Revisiting is never free simply because it is visited. */
export function sceneTravel(from:SessionNode|undefined,to:SessionNode,visited:boolean,leadAlreadyCharged=false,party:readonly CharacterSheet[]=[]):TravelEstimate{
 if(!from||from.id===to.id||to.type==='debrief'||leadAlreadyCharged)return {minutes:0,basis:'none'};
 const edge=to.travelFromMinutes?.[from.id];
 if(valid(edge))return {minutes:edge,basis:'authored'};
 if(!visited&&to.type==='exploration'&&valid(to.travelMinutes)){
  if(to.hustleFromNodeId===from.id){
   const travel=settleHustleTravel(to.travelMinutes,party);
   return travel.hustleMinutes>0?{...travel,basis:'authored'}:{minutes:travel.minutes,basis:'authored'};
  }
  return {minutes:to.travelMinutes,basis:'authored'};
 }
 const a=from.location.trim().toLowerCase(),b=to.location.trim().toLowerCase();
 if(a===b)return {minutes:EXPLORATION_TIME.sameLocation,basis:'same-location'};
 // Maps lack a physical scale; a shared location component suggests a local
 // transition, otherwise budget a district transfer. Authors can replace it.
 const tokens=(s:string)=>s.split(/\s*[·,–—|:/]\s*/).filter(Boolean);
 const shared=tokens(a).some(t=>tokens(b).includes(t));
 return shared?{minutes:EXPLORATION_TIME.localTransition,basis:'local-estimate'}:
 {minutes:EXPLORATION_TIME.districtTransition,basis:'district-estimate'};
}
/** Exploration-map travel uses the slowest member's travel Speed, not
 * the fastest scout's Speed. Authored scene time overrides are unaffected. */
export function explorationPartyTravelSpeed(party:readonly CharacterSheet[]):number{
 const regiment=party.some(ownsArmoredRegimentTraining);
 return Math.min(...party.map(pc=>{
  if(!Number.isFinite(pc.speedFt)||pc.speedFt<=0)return 0;
  // Native sheets store the unpenalized Speed baseline. Do not apply the
  // armor penalty twice to imported totals with unknown provenance.
  const speed=regiment?pc.speedFt:nativeArmorSpeed(pc);
  const scout=pc.source==='builder'?scoutSpeedStatus({...pc,side:'pc'},true):0;
  // Armor relief is not relief from the separate Encumbered condition.
  const encumbered=pc.source==='builder'&&(inventoryEncumbrance(pc)||pc.persistentConditions?.some(c=>c.name==='Encumbered'));
  return Math.max(5,speed+scout-(encumbered?10:0));
 }).filter(n=>n>0));
}
type Point={x:number;y:number};
/** Travel at exploration pace (half a movement Speed per round), rounding
 * up to the next six-second tick. Abstract maps use a clearly estimated scale. */
export function mapTravelMinutes(from:Point,to:Point,config:Pick<ExplorationMapConfig,'widthFt'|'heightFt'|'aspectRatio'>,partySpeed:number,hub=false):number{
 const width=typeof config.widthFt==='number'&&Number.isFinite(config.widthFt)&&config.widthFt>0?config.widthFt:hub?EXPLORATION_TIME.hubWidthFt:EXPLORATION_TIME.mapWidthFt;
 const parts=config.aspectRatio?.split(/[/:]/).map(Number);
 const ratio=parts?.length===2&&parts.every(n=>Number.isFinite(n)&&n>0)?parts[0]/parts[1]:1;
 const height=typeof config.heightFt==='number'&&Number.isFinite(config.heightFt)&&config.heightFt>0?config.heightFt:width/ratio;
 const distance=Math.hypot((to.x-from.x)*width/100,(to.y-from.y)*height/100);
 const speed=Number.isFinite(partySpeed)&&partySpeed>0?partySpeed:EXPLORATION_TIME.defaultSpeedFt;
 return distance===0?0:Math.ceil(distance/(speed/2))/10;
}

export {timeRules as skillActivityTimeBindings,rankTimeRules as rankedSkillActivityTimeBindings};
