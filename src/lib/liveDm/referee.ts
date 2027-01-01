import {spendFightSupplies} from './rewards';
import type {CharacterSheet,SkillKey} from '../../types/pf2e';
import type {DieRoller} from '../rules/resolution/checks';
import {dieRollerFromRandom,resolveCheck,evaluateCheckDegree} from '../rules/resolution/checks';
import {aftermath,readStakes,type FightStakes} from './stakes';
import {levelBasedDC} from '../rules/resolution/levelBasedDC';
import {challengeModifier,challengePerceptionModifier,resolveChallengeCheck} from '../campaigns/challengeChecks';
import {ALL_SKILLS} from '../pf2eRules';
import type {CombatCompletionPayload} from '../rules/integration/encounterSettlement';
import {applyCombatCarrySettlement} from '../combatCarriedItems';
import {creatureXp} from '../pf2eRules';
import {lookupCreature} from '../bestiary';
import {canTry} from './feasibility';
import {advanceLiveTime,recoverLive} from './recovery';
import {encounterMinutes,type RestClock} from '../restTracking';
import {spend} from './supplies';
import {npcDefenseDc,planSocialInterpretation,settleSocialInterpretation,socialModifier,ownsInterpretedFeat,type SocialCheck,type SocialOutcome,type CoercionAftermath,type CoercionImmunity} from './socialInterpretation';
import {dmInterpretedEntry} from '../compendium/contentDni';
import {SeededRandom} from '../rules/core/transactionSupport';
import type {Chronicle} from './chronicle';
import {ATTITUDES,TAVERN_WORLD,type Attitude,type FoePick,type World} from './tavernStory';

/** The DM proposes in this vocabulary; everything below decides. Nothing the DM writes changes the game any other way. */
export type CheckSkill=SkillKey|'perception';
export type Degree='criticalSuccess'|'success'|'failure'|'criticalFailure';
export type Ease='easy'|'standard'|'hard'|'extreme';
export interface PendingCheck {perceptionAction?:'seek'|'sense-motive';skill:CheckSkill;dc:number;ease:Ease;reason:string;clue?:string;npc?:string;heroId?:string;/** Only heroes trained in the skill may try. */trained?:true;social?:SocialCheck}
export interface PendingFight extends FightStakes {id:string;foes:FoePick[];reason:string;xp:number}
export type LogEntry=
  |{kind:'dm';text:string;raw:string}
  |{kind:'player';hero:string;heroId?:string;text:string}
  |{kind:'engine';text:string;tone:'good'|'bad'|'plain'};
export interface TavernState {
  version:1;
  /** Tells one playthrough's fights from the next one's. */
  run:string;
  log:LogEntry[];
  notes:string[];
  attitudes:Record<string,Attitude>;
  clues:string[];
  tried:string[];
  /** Attitude steps earned by a successful check and not used yet. */
  goodwill:{npc:string;steps:number}|null;
  pendingCheck:PendingCheck|null;
  pendingFight:PendingFight|null;
  /** A roll that failed and may still be rerolled with a Hero Point. */
  lastRoll:{check:PendingCheck;heroId:string;text:string;degree:Degree;rerolled:boolean;outcomes?:SocialOutcome[]}|null;
  fightsDone:number;
  party:CharacterSheet[];
  finished:string|null;
  /** What the referee turned down, told to the DM with the next message. */
  refusals:string[];
  /** One automatic result reply for a narrative-use receipt; not a persistent permission. */
  interpretationReply?:boolean;
  /** Private recipient names for a pending passive scene observation; never a visible log entry. */
  observationReply?:string[];
  /** Scoped scene receipts; preserved on re-entry and save reload. */
  interpretedUses?:string[];
  coercionAftermath?:CoercionAftermath[];
  coercionImmunity?:CoercionImmunity[];
  socialDay?:number;
  restClock?:RestClock;
  breakMinutes?:number;
  /** What the game has filed by itself. Older saves gain it with the next reply. */
  chronicle?:Chronicle;
  calls:number;
  chars:number;
  usage?:Partial<Record<'player'|'result'|'memory'|'recap'|'session',{calls:number;input:number;output:number}>>;
  /** Token counts from the service itself, where it gives them. `cached` is the part of `input` it recognised as a repeat. */
  reported?:{calls:number;input:number;cached:number;output:number;last:{input:number;cached:number};marks:'sent'|'refused'|'none'};
}

export function newTavern(party:readonly CharacterSheet[],opening:string,run:string):TavernState {
  return {version:1,run,log:[{kind:'dm',text:opening,raw:opening}],notes:[],attitudes:Object.fromEntries(TAVERN_WORLD.npcs.map(n=>[n.id,n.start])),clues:[],tried:[],
    goodwill:null,pendingCheck:null,pendingFight:null,lastRoll:null,fightsDone:0,party:structuredClone([...party]),finished:null,refusals:[],calls:0,chars:0};
}
export const partyLevel=(party:readonly CharacterSheet[])=>Math.max(1,Math.round(party.reduce((s,p)=>s+p.level,0)/Math.max(1,party.length)));
const EASE:Record<Ease,number>={easy:-2,standard:0,hard:2,extreme:5};
/** GM Core: a level-based DC with the difficulty adjustment. The DM names the difficulty, never the number. */
export const checkDc=(ease:Ease,level:number)=>levelBasedDC(level)+EASE[ease];
export const skillLabel=(skill:CheckSkill)=>skill==='perception'?'Perception':ALL_SKILLS.find(s=>s.key===skill)?.label??skill;
export const isCheckSkill=(v:unknown):v is CheckSkill=>v==='perception'||ALL_SKILLS.some(s=>s.key===v);
export function heroModifier(pc:CharacterSheet,skill:CheckSkill,action?:PendingCheck['perceptionAction']):number {
  return skill==='perception'?challengePerceptionModifier(pc,action):challengeModifier(pc,skill);
}
export const canRollLiveCheck=(pc:CharacterSheet,check:PendingCheck)=>{
  const entry=check.social&&dmInterpretedEntry(check.social.source);
  return canTry(pc,check)&&(!check.social||pc.id===check.heroId&&!!entry&&ownsInterpretedFeat(pc,entry));
};
export const liveCheckModifier=(pc:CharacterSheet,check:PendingCheck)=>check.social?socialModifier(pc,check):heroModifier(pc,check.skill,check.perceptionAction);
export const bestHero=(party:readonly CharacterSheet[],skill:CheckSkill,trained?:boolean,action?:PendingCheck['perceptionAction'])=>
  party.filter(p=>canTry(p,{skill,trained})).sort((a,b)=>heroModifier(b,skill,action)-heroModifier(a,skill,action))[0] as CharacterSheet|undefined;

const str=(v:unknown,max=160)=>typeof v==='string'?v.trim().slice(0,max):'';
// Authored clue IDs are identifiers, not display text. Never truncate them into another ID.
const clueId=(v:unknown)=>typeof v==='string'?v.trim():'';
export const clueOpen=(world:World,state:TavernState,id:string)=>{const c=world.clues.find(x=>x.id===id);return !!c&&!state.clues.includes(id)&&(!c.needs||state.clues.includes(c.needs));};
const attitudeAt=(state:TavernState,npc:string)=>ATTITUDES.indexOf(state.attitudes[npc]);
const EASE_ORDER:readonly Ease[]=['easy','standard','hard','extreme'];
export const worldFoesXp=(world:World,foes:readonly FoePick[],level:number)=>foes.reduce((sum,f)=>sum+creatureXp(lookupCreature(world.foes[f.kind].id)!.level,level),0);
// Low and Moderate adjust by 20 per hero, Severe by 30 and Extreme by 40.
// A solo party still needs positive opposition. Keep awards on the four-hero scale.
export function fightBudget(size:number){
  const delta=size-4;
  return {low:Math.max(10,60+20*delta),normal:90+20*delta,severe:30*size,extreme:40*size};
}
function fightAward(total:number,size:number){
  if(size===4)return total;
  const {low}=fightBudget(size),moderate=20*size;
  return total>=moderate?Math.round(total*4/size):60+Math.round(20*(total-low)/(moderate-low));
}

export function fightOptions(world:World,party:readonly CharacterSheet[]){
  const level=partyLevel(party),b=fightBudget(party.length);
  const choices=Object.entries(world.foes).flatMap(([key,f])=>{
    const foe=lookupCreature(f.id);
    if(!foe||foe.level>level+4)return [];
    const xp=creatureXp(foe.level,level);
    return xp>0&&xp<=b.extreme?[`${key} (${f.name}, L${foe.level}, ${xp} XP)`]:[];
  });
  return choices.length?`${choices.join(', ')}. Budget ${b.low}–${b.normal} XP, dangerous up to ${b.severe}, dangerous + climax:true up to ${b.extreme} only for rare, foreshadowed finales.`:'none in range';
}
export const npcPresent=(state:TavernState,id:string,world:World=TAVERN_WORLD)=>{const n=world.npcs.find(x=>x.id===id);return !!n&&(!n.hiddenUntil||state.clues.includes(n.hiddenUntil));};

/** Opens a clue the engine has decided is earned. */
export function learn(world:World,state:TavernState,id:string):TavernState {
  const clue=world.clues.find(c=>c.id===id)!;
  return {...state,clues:[...state.clues,id],log:[...state.log,{kind:'engine',tone:'good',text:'Learned: '+clue.known}]};
}

export const takeLiveBreak=recoverLive;

/** Applies what the DM asked for, in order. Anything outside the rules is dropped and explained to the DM next turn. */
export function applyDmRequests(input:TavernState,requests:readonly unknown[],after:'player'|'result',world:World=TAVERN_WORLD,die:DieRoller=dieRollerFromRandom(new SeededRandom(crypto.getRandomValues(new Uint32Array(1))[0]))):TavernState {
  let state:TavernState={...input,refusals:[],interpretationReply:false,observationReply:undefined};
  const refuse=(why:string)=>{state={...state,refusals:[...state.refusals,why]};};
  if(after==='result'&&input.interpretationReply){
    if(requests.length)refuse('An interpretation result is narration only; wait for the player.');
    return state;
  }
  const interpreted=requests.some(r=>!!r&&typeof r==='object'&&(r as {do?:unknown}).do==='interpret');
  if(interpreted&&(requests.length!==1||after==='result'||state.pendingCheck||state.pendingFight||state.lastRoll)){
    refuse('A DM Interpreted use must be a single player-turn request, outside a check or fight.');
    return state;
  }
  const level=partyLevel(state.party);
  for(const raw of requests.slice(0,6)){
    if(!raw||typeof raw!=='object'){refuse('A request was not an object.');continue;}
    const r=raw as Record<string,unknown>;
    const waiting=state.pendingCheck||state.pendingFight;
    switch(r.do){
      case 'check':{
        if(waiting){refuse('Only one check or fight at a time.');break;}
        if(after==='result'){refuse('A result has just been narrated; wait for the player before asking for another check.');break;}
        if(!isCheckSkill(r.skill)){refuse('Unknown skill "'+str(r.skill,30)+'".');break;}
        let ease:Ease=EASE_ORDER.includes(r.difficulty as Ease)?r.difficulty as Ease:'standard';
        const clue=clueId(r.clue)||undefined,npc=world.npcs.some(n=>n.id===r.npc)&&npcPresent(state,String(r.npc),world)?String(r.npc):undefined;
        const defense=r.action==='lie'&&r.skill==='deception'?'perception':
          (r.action==='make-impression'&&r.skill==='diplomacy'||r.action==='coerce'&&r.skill==='intimidation')?'will':undefined;
        if(defense&&!npc){refuse('That social action needs a present NPC.');break;}
        if(clue&&!clueOpen(world,state,clue)){refuse('Clue "'+clue+'" is not available yet or is already known. Ask for the check without it, or let the story lead there first.');break;}
        if(clue){
          if(state.tried.includes(clue+':'+r.skill)){refuse('The party already failed '+r.skill+' for "'+clue+'". They need a different approach.');break;}
        }
        // A hostile listener is harder to move, a friendly one easier (one step either way).
        if(!defense&&npc&&['diplomacy','deception','performance'].includes(r.skill)){
          const shift=attitudeAt(state,npc)<=1?1:attitudeAt(state,npc)>=3?-1:0;
          ease=EASE_ORDER[Math.max(0,Math.min(3,EASE_ORDER.indexOf(ease)+shift))];
        }
        // Apply the authored floor last so goodwill cannot bypass it.
        const least=clue?world.clues.find(c=>c.id===clue)!.ease:undefined;
        if(defense)ease='standard';
        if(least&&EASE_ORDER.indexOf(ease)<EASE_ORDER.indexOf(least))ease=least;
        const dc=defense?Math.max(npcDefenseDc(world.npcs.find(n=>n.id===npc),defense,level),least?checkDc(least,level):0):checkDc(ease,level);
        const trained=r.trained===true&&r.skill!=='perception',may=state.party.filter(p=>canTry(p,{skill:String(r.skill),trained}));
        if(!may.length){
          const why=trained?'Nobody in the party who can act is trained in '+skillLabel(r.skill)+'.':'Nobody can roll '+skillLabel(r.skill)+' right now.';
          state={...state,log:[...state.log,{kind:'engine',tone:'plain',text:why+' This needs another way.'}]};refuse(why+' It cannot be tried like that.');break;
        }
        const hero=may.find(p=>p.name.toLowerCase()===str(r.hero,60).toLowerCase());
        const perceptionAction=r.skill==='perception'&&(r.action==='seek'||r.action==='sense-motive')?r.action:undefined;
        state={...state,pendingCheck:{skill:r.skill,perceptionAction,ease,dc,reason:str(r.reason)||'See how it goes',clue,npc,heroId:hero?.id,...(trained?{trained:true as const}:{})}};
        break;
      }
      case 'fight':{
        if(waiting){refuse('Only one check or fight at a time.');break;}
        if(state.fightsDone>=world.maxFights){refuse('This scene has no room for another fight. Resolve it by talking.');break;}
        let foes:FoePick[]=(Array.isArray(r.foes)?r.foes:[]).flatMap(f=>{
          const kind=typeof f==='string'?f:f&&typeof f==='object'?(f as {kind?:unknown}).kind:undefined;
          const name=f&&typeof f==='object'?str((f as {name?:unknown}).name,28):'';
          return typeof kind==='string'&&Object.hasOwn(world.foes,kind)?[{kind:kind,...(name?{name}:{})}]:[];
        }).slice(0,world.maxFoes);
        if(!foes.length){refuse('A fight needs foes from the list.');break;}
        const size=state.party.length,b=fightBudget(size);
        if(!size||foes.some(f=>lookupCreature(world.foes[f.kind].id)!.level>level+4)){
          refuse('Overwhelming threat. Offer a way around it without starting combat.');break;
        }
        // Reserve the upper band for an explicitly dangerous climax.
        // Weaker foes stand in before anyone is left out, so a crew stays a crew.
        const cap=r.dangerous!==true?b.normal:r.climax===true?b.extreme:b.severe,xp=(f:FoePick)=>worldFoesXp(world,[f],level),weakest=worldFoesXp(world,[{kind:world.weakest}],level);
        while(worldFoesXp(world,foes,level)>cap){
          const last=foes.findLastIndex(f=>!f.name&&xp(f)>weakest&&weakest>0);
          if(last>0||(last===0&&foes.length===1))foes=foes.map((f,i)=>i===last?{kind:world.weakest}:f);
          else if(foes.length>1){
            const drop=foes.findLastIndex(f=>!f.name);
            if(drop<0)break;
            foes=foes.filter((_,i)=>i!==drop);
          }
          else break;
        }
        // Even the weakest available foe can exceed the budget. Never force that encounter.
        const total=worldFoesXp(world,foes,level);
        if(total>cap){refuse('This fight exceeds the party budget. Signal the danger and offer a safe way around it.');break;}
        if(total<b.low){refuse('No tactical fight needed. Resolve minor opposition in narration. Preserve costs, secrets and separate objectives.');break;}
        state={...state,pendingFight:{id:`live-dm-tavern-${state.run}-${state.fightsDone+1}`,foes,reason:str(r.reason)||'The room erupts',xp:fightAward(total,size),...readStakes(r as Record<string,unknown>)}};
        break;
      }
      case 'break':{
        if(after!=='player'||requests.length!==1||input.interpretationReply){refuse('Take one quiet break on its own.');break;}
        const next=takeLiveBreak(state);
        if(next===state)refuse('Resolve the current action first.');
        else state=next;
        break;
      }
      case 'interpret':case 'cast':case 'use':{
        // The narration of a result must not charge the hero a second time.
        if(after==='result'){refuse('What the heroes used was already paid for when they used it.');break;}
        if(r.do==='interpret'){
          const plan=planSocialInterpretation(state,r,world,level);
          if(plan){
            if(!plan.ok){refuse(plan.reason);state={...state,interpretationReply:true};}
            else if('check' in plan)state={...state,pendingCheck:plan.check,goodwill:null};
            else if('observation' in plan)state={...state,interpretationReply:true,observationReply:[plan.observation],interpretedUses:[...(state.interpretedUses??[]),plan.use]};
            else state={...state,interpretationReply:true,interpretedUses:plan.use?[...(state.interpretedUses??[]),plan.use]:state.interpretedUses,log:[...state.log,{kind:'engine',tone:'plain',text:plan.receipt}]};
            break;
          }
        }
        const paid=spend(state.party,r,die);
        state={...state,party:paid.party,log:paid.text?[...state.log,{kind:'engine',tone:paid.refused?'bad':'plain',text:paid.text}]:state.log};
        if(paid.refused)refuse(paid.text+' It did not happen.');
        if(r.do==='interpret')state={...state,interpretationReply:true};
        break;
      }
      case 'attitude':{
        const npc=String(r.npc),change=Math.sign(Number(r.change)||0);
        if(!npcPresent(state,npc,world)||!change){refuse('Attitude needs a present NPC and +1 or -1.');break;}
        if(change>0){
          if(state.goodwill?.npc!==npc||state.goodwill.steps<1){refuse(npc+' warms up only after a successful check aimed at them.');break;}
          state={...state,goodwill:{npc,steps:state.goodwill.steps-1}};
        }
        const next=ATTITUDES[Math.max(0,Math.min(4,attitudeAt(state,npc)+change))];
        if(next===state.attitudes[npc])break;
        state={...state,attitudes:{...state.attitudes,[npc]:next},log:[...state.log,{kind:'engine',tone:change>0?'good':'bad',text:world.npcs.find(n=>n.id===npc)!.name+' is now '+next+'.'}]};
        break;
      }
      case 'reveal':{
        const id=clueId(r.clue),clue=world.clues.find(c=>c.id===id);
        if(!clue||!clueOpen(world,state,id)){refuse('Clue "'+id+'" cannot be revealed now.');break;}
        if(!clue.teller||!npcPresent(state,clue.teller,world)||attitudeAt(state,clue.teller)<3){refuse('Nobody present is friendly enough to give up "'+id+'". It takes a check.');break;}
        state=learn(world,state,id);
        break;
      }
      case 'note':{const text=str(r.text,180);if(text)state={...state,notes:[...state.notes.filter(n=>n!==text),text].slice(-14)};break;}
      case 'finish':{
        if(!world.finishClue||!state.clues.includes(world.finishClue)){refuse('The scene is not over yet.');break;}
        if(waiting){refuse('Finish after the check or fight is settled.');break;}
        state={...state,finished:str(r.summary,400)||'The scene ends.'};
        break;
      }
      default:refuse('Unknown request "'+str(r.do,30)+'".');
    }
  }
  return state;
}

const DEGREE:Record<Degree,string>={criticalSuccess:'critical success',success:'success',failure:'failure',criticalFailure:'critical failure'};
export const degreeLabel=(d:Degree)=>DEGREE[d];
export function rollCheck(state:TavernState,heroId:string,die:DieRoller,reroll=false):TavernState {
  const check=reroll?state.lastRoll?.check:state.pendingCheck,pc=state.party.find(p=>p.id===heroId);
  if(!check||!pc||!canRollLiveCheck(pc,check)||(reroll&&(pc.heroPoints<1||state.lastRoll!.rerolled||state.lastRoll!.heroId!==heroId)))return state;
  const mod=liveCheckModifier(pc,check);
  const result=check.social||check.skill==='perception'?resolveCheck({baseModifier:mod,dc:check.dc},die):resolveChallengeCheck(pc,check.skill,check.dc,die);
  if(!result)return state;
  const outcomes=check.social?.targets.map(t=>({...t,degree:evaluateCheckDegree(result.natural,result.total,t.dc) as Degree}));
  // One die, multiple defenses; allow a Hero Point if any target was failed.
  const order:Degree[]=['criticalFailure','failure','success','criticalSuccess'];
  const degree=outcomes?.length?order[Math.min(...outcomes.map(o=>order.indexOf(o.degree)))]:result.degree as Degree;
  const text=`${pc.name} ${reroll?'rerolls with a Hero Point':'rolls '+skillLabel(check.skill)}: ${result.natural} ${mod<0?'−':'+'} ${Math.abs(mod)} = ${result.total}`+(outcomes?` — ${outcomes.map(o=>o.name+' (DC '+o.dc+'): '+DEGREE[o.degree]).join('; ')}.`:` against DC ${check.dc}. ${DEGREE[degree][0].toUpperCase()+DEGREE[degree].slice(1)}.`);
  return {...state,pendingCheck:null,lastRoll:{check,heroId,text,degree,rerolled:reroll,...(outcomes?{outcomes}:{})},
    party:reroll?state.party.map(p=>p.id===heroId?{...p,heroPoints:p.heroPoints-1}:p):state.party,
    log:[...state.log,{kind:'engine',tone:degree==='success'||degree==='criticalSuccess'?'good':'bad',text}]};
}
/** Fixes the outcome of the last roll: opens its clue, or closes that approach. */
export function settleRoll(state:TavernState,world:World=TAVERN_WORLD):TavernState {
  const roll=state.lastRoll;
  if(!roll)return state;
  const won=roll.degree==='success'||roll.degree==='criticalSuccess',{check}=roll;
  let next:TavernState={...state,lastRoll:null};
  if(check.social){
    const actor=state.party.find(p=>p.id===roll.heroId);
    return actor&&roll.outcomes?settleSocialInterpretation(next,world,check.social,actor,roll.outcomes):next;
  }
  if(won){
    if(check.npc)next={...next,goodwill:{npc:check.npc,steps:roll.degree==='criticalSuccess'?2:1}};
    if(check.clue&&clueOpen(world,next,check.clue))next=learn(world,next,check.clue);
  }else if(check.clue)next={...next,tried:[...next.tried,check.clue+':'+check.skill]};
  return next;
}

/** A plain failed search or read of somebody: there is nothing to tell, so the game says it and the DM is not asked. */
export function quietLine(state:TavernState):string|undefined {
  const roll=state.lastRoll,pc=state.party.find(p=>p.id===roll?.heroId);
  if(!roll||!pc||roll.degree!=='failure'||roll.check.social)return;
  const lines=roll.check.perceptionAction==='seek'?['looks carefully, but nothing catches the eye.','searches for a while and comes up empty-handed.','takes a good look around and finds nothing yet.']
    :roll.check.perceptionAction==='sense-motive'?['watches closely, but cannot tell.','looks for a sign and gets no clear answer.','is left unsure what to make of it.']:undefined;
  return lines&&`${pc.name} ${lines[state.log.length%lines.length]}`;
}

/** Carries wounds, slots and spent items out of the fight. Nobody dies in this trial scene: the fallen are patched up to 1 HP. */
export function settleFight(state:TavernState,payload:CombatCompletionPayload,world:World=TAVERN_WORLD):TavernState {
  const fight=state.pendingFight;
  if(!fight)return state;
  const names=fight.foes.map(f=>f.name||world.foes[f.kind].name).join(', ');
  const party=state.party.map(pc=>{
    const carry=payload.carryByPc?.[pc.id],base=carry?applyCombatCarrySettlement(pc,carry):pc;
    const hp=payload.survivingHp[pc.id]??pc.currentHp;
    return {...base,currentHp:Math.max(1,Math.min(pc.maxHp,hp)),spellcasters:payload.spellcastersByPc?.[pc.id]??base.spellcasters,
      focusPointsCurrent:payload.focusByPc?.[pc.id]??base.focusPointsCurrent,daily:payload.dailyByPc?.[pc.id]??base.daily,heroPoints:payload.heroPointsByPc?.[pc.id]??base.heroPoints,
      persistentConditions:(payload.conditionsByPc?.[pc.id]??base.persistentConditions)?.filter(c=>!['Dying','Unconscious'].includes(c.name))};
  });
  const down=state.party.filter(pc=>(payload.survivingHp[pc.id]??1)<=0).map(p=>p.name);
  const text=payload.victory?`The party won the fight against ${names} in ${payload.rounds} rounds.${down.length?` ${down.join(' and ')} went down and was patched up to 1 HP.`:''}`
    :`The party lost the fight against ${names}. ${world.defeatText}`;
  const fates=aftermath(fight,payload);
  let next:TavernState={...state,party:party.map(p=>spendFightSupplies(p,payload)),pendingFight:null,fightsDone:state.fightsDone+1,log:[...state.log,{kind:'engine',tone:payload.victory?'good':'bad',text:fates?text+' '+fates:text}]};
  if(Number.isSafeInteger(payload.rounds)&&payload.rounds>0)next=advanceLiveTime(next,encounterMinutes(payload.rounds));
  // Losing moves the story on instead of ending it.
  if(!payload.victory)for(const id of world.defeatClues)if(!next.clues.includes(id))next=learn(world,next,id);
  return next;
}
