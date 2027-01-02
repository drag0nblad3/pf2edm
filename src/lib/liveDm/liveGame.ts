import {repeatedOpeningCantrip} from '../rules/combat/encounterExplorationSetup';
import {availableEncounterShield} from '../combatCarriedItems';
import {isShieldBroken} from '../rules/combat/armorClass';
import {ownedArchetypeGrant,soloDancerAvailable} from '../rules/imports/archetypeGrants';
import {canLeadExpert} from '../rules/exploration/lowLevelSkillFeats';
import {queueSceneNotices} from './socialInterpretation';
import {detectMagicExplorationRank} from '../rules/exploration/utilitySpellAccess';
import {canParticipate} from '../campaigns/challengeChecks';
import type {CharacterSheet,CombatEncounterData,ExplorationActivity} from '../../types/pf2e';
import type {CombatCompletionPayload} from '../rules/integration/encounterSettlement';
import {withStakes} from './stakes';
import {exploringParty} from '../rules/exploration/standingEffects';
import {FUTURE_SESSION_BATTLEMAPS} from '../../data/battlemapAssets';
import {CLUES,NPCS,OPENING,TAVERN_WORLD,buildTavernFight,type StoryNpc,type World} from './tavernStory';
import {historyLines,newChronicle,remember} from './chronicle';
import {strangerSpeech} from './speech';
import {applyDmRequests,newTavern,settleFight,settleRoll,type PendingFight,type TavernState} from './referee';
import type {Activity,ActivityResult} from './activities';
import type {SlashCustomCommand} from './slashCommands';
import {dmTurns,tavernTurn,type DmTurn} from './dmPrompt';

export function canChooseActivity(pc:CharacterSheet,choice:ExplorationActivity,party:readonly CharacterSheet[]=[]){
  if(!canParticipate(pc))return false;
  switch(choice){
    case 'Deception Initiative (GM)':return false;
    case 'Detect Magic':return detectMagicExplorationRank(pc)>0;
    case 'Defend':{
      const shield=availableEncounterShield(pc);
      return !!shield&&!isShieldBroken(shield);
    }
    case 'Solo Dancer Initiative':return soloDancerAvailable({...pc,side:'pc'},pc.skills.performance?.profRank)&&Number.isFinite(pc.skills.performance?.modifier);
    case 'Gladiator Performance Initiative':return !!ownedArchetypeGrant({...pc,side:'pc'},'gladiator')&&Number.isFinite(pc.skills.performance?.modifier);
    case 'Follow the Expert':return party.some(p=>p.id!==pc.id&&canParticipate(p)&&p.explorationActivity==='Avoid Notice'&&canLeadExpert(p,p.skills.stealth?.profRank??0));
    case 'Repeat a Spell':return !!repeatedOpeningCantrip(pc);
    default:return true;
  }
}

export function chooseActivity<S extends TavernState>(state:S,id:string,choice:ExplorationActivity):S{
  const pc=state.party.find(p=>p.id===id);
  if(!pc||pc.explorationActivity===choice||!canChooseActivity(pc,choice,state.party)||state.finished||state.pendingFight||state.pendingCheck||state.lastRoll||state.interpretationReply)return state;
  return {...state,party:state.party.map(p=>p===pc?{...p,explorationActivity:choice}:p)};
}

/** What the live DM screen needs from a story. */
export interface LiveGame<S extends TavernState> {
  key:string;allNpcs:readonly StoryNpc[];victory:string;
  title(state:S):string;subtitle(state:S):string;image(state:S):string;
  fresh(party:readonly CharacterSheet[],run:string):S;
  world(state:S):World;facts(state:S):string[];
  turns(state:S,after:'player'|'result'):DmTurn[];
  apply(state:S,requests:readonly unknown[],after:'player'|'result'):S;
  settleRoll(state:S):S;settleFight(state:S,payload:CombatCompletionPayload):S;
  buildFight(state:S,fight:PendingFight,level:number):CombatEncounterData;
  /** The DM looked something up and must answer again with what it found. */
  wantsFollowUp?(state:S):boolean;
  recap?(state:S):DmTurn[]|null;recapTier?(state:S):'quick'|undefined;foldRecap?(state:S,reply:string):S;
  promptSections?(state:S,after:'player'|'result'):{core:number;scene:number;requests:number;history:number;tail:number;total:number};
  /** A small call that chooses which notes to send, when the player has turned that on. */
  pick?(state:S):DmTurn[]|null;foldPick?(state:S,reply:string):S;
  memory?(state:S):{deep:boolean;lookups:number};setMemory?(state:S,deep:boolean):S;
  /** Pins a note, or removes it when `keep` is false. */
  editNote?(state:S,id:string,keep:boolean):S;
  /** Starting over is offered only where nothing outside the story depends on it. */
  canRestart:boolean;
  wait?(state:S,minutes:number):S;
  openExits?(state:S):{to:string;label:string;minutes:number;fatigue:boolean}[];
  travelDirect?(state:S,to:string):S;
  restInSafety?(state:S):S;
  factions?(state:S):{id:string;name:string;standing:string}[];
  journey?(state:S):{label:string;total:number;spent:number;reason:string}|undefined;
  resolveJourney?(state:S,onward:boolean):S;
  safeBreak?(state:S):boolean;
  /** Full campaigns may pause between real-world sessions, without advancing game time. */
  session?(state:S):{number:number;recap?:string;leadOut?:string;leadIn?:string};
  canEndSession?(state:S):boolean;
  sessionRecap?(state:S):DmTurn[];
  endSession?(state:S,reply?:string):S;
  beginNextSession?(state:S):S;
  downtime?(state:S):{number:number;days:number;reason:string;projects:boolean;status:'offered'|'open'|'closed'}|undefined;
  settleDowntimeOffer?(state:S,accept:boolean):S;
  resumeDowntime?(state:S,projects:readonly string[]):S;
  /** One of the normal game's challenge scenes, waiting to be played. */
  activity?(state:S):Activity|null;settleActivity?(state:S,result:ActivityResult):S;declineActivity?(state:S):S;
  /** What has happened, as the game recorded it: only what was announced at the table. */
  history?(state:S):string[];
  /** The party's big decisions. The player can take back one the DM got wrong. */
  decisions?(state:S):{id:string;text:string}[];undecide?(state:S,id:string):S;
  journal?(state:S):{id:string;title:string;text:string;detail:string;pinned:boolean}[];
  /** Local player reminders stored without calling the AI. */
  addReminder?(state:S,text:string):{state:S;ok:boolean;message:string};
  closeReminder?(state:S,query:string):{state:S;ok:boolean;message:string};
  /** Optional campaign-specific engine slash commands. */
  slashCommands?():readonly SlashCustomCommand<S>[];
}
/** The tavern keeps the same record as a campaign; it has one scene and no notebook. */
function kept(before:TavernState,after:TavernState):TavernState {
  // The reply is already in the log here; the manner was offered before it was written.
  const told=before.log.at(-1)?.kind==='dm'?before.log.length-1:before.log.length;
  const {state,vows}=remember(before,after,{turn:tavernTurn(after),scene:TAVERN_WORLD.sceneId!,npcs:NPCS,stranger:strangerSpeech(told)});
  return vows.length?{...state,notes:[...state.notes,...vows.map(v=>`${v.hero} promised: "${v.text}"`)].slice(-14)}:state;
}
export const TAVERN_GAME:LiveGame<TavernState>={
  key:'live-dm-tavern',canRestart:true,allNpcs:NPCS,victory:'The last of them goes down among the broken stools.',
  title:()=>'The Tilted Keg',subtitle:s=>`Live DM · ${s.clues.length} of ${CLUES.length} clues`,image:()=>FUTURE_SESSION_BATTLEMAPS.tavernCommonroomMap,
  fresh:(party,run)=>queueSceneNotices({...newTavern(exploringParty(party),OPENING,run),chronicle:newChronicle(TAVERN_WORLD.sceneId!)},TAVERN_WORLD),world:()=>TAVERN_WORLD,
  facts:s=>CLUES.filter(c=>s.clues.includes(c.id)).map(c=>c.known),
  wantsFollowUp:s=>!!(s.interpretationReply||s.settled),turns:dmTurns,apply:(s,r,after)=>kept(s,applyDmRequests(s,r,after)),settleRoll:s=>kept(s,settleRoll(s)),settleFight:(s,p)=>kept(s,settleFight(s,p)),
  history:s=>historyLines(s.chronicle),
  addReminder:(s,text)=>{
    const clean=text.trim();
    if(!clean)return {state:s,ok:false,message:'A reminder needs text.'};
    return {state:{...s,notes:[...s.notes,clean].slice(-14)},ok:true,message:`Saved reminder: ${clean}`};
  },
  closeReminder:(s,query)=>{
    const q=query.trim(),idx=/^\d+$/.test(q)?Number(q)-1:-1;
    const hit=idx>=0&&idx<s.notes.length?idx:s.notes.findIndex(n=>n.toLowerCase().includes(q.toLowerCase()));
    if(hit<0)return {state:s,ok:false,message:`No reminder matches "${q}". Type /tasks to see reminders.`};
    const removed=s.notes[hit];
    return {state:{...s,notes:s.notes.filter((_,i)=>i!==hit)},ok:true,message:`Closed: ${removed}`};
  },
  buildFight:(_,f,level)=>withStakes(buildTavernFight(f.id,f.foes,level,f.reason),f,level),
};
