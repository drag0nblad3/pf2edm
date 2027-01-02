import {afterEncounter,checkParty} from './effects';
import type {PartyCompiledEffects} from '../rules/integration/portableCompiledEffects';
import {spendFightSupplies} from './rewards';
import type {CharacterSheet,SkillKey} from '../../types/pf2e';
import type {DieRoller} from '../rules/resolution/checks';
import {dieRollerFromRandom,resolveCheck,evaluateCheckDegree} from '../rules/resolution/checks';
import {aftermath,readStakes,type FightStakes} from './stakes';
import {levelBasedDC} from '../rules/resolution/levelBasedDC';
import {CERTAIN,EASE,HOPELESS,alreadyFailed,bestChance,chance,defenseFor,isQuality,measured,personDc,thingDc,withFailure,type CheckMemory} from './checks';
import {rollChallengeAid} from '../campaigns/challengeAid';
import type {NumericModifier} from '../rules/resolution/modifiers';
import {challengeModifier,challengePerceptionModifier,resolveChallengeCheck} from '../campaigns/challengeChecks';
import {ALL_SKILLS} from '../pf2eRules';
import type {CombatCompletionPayload} from '../rules/integration/encounterSettlement';
import {applyCombatCarrySettlement} from '../combatCarriedItems';
import {creatureXp} from '../pf2eRules';
import {hasSupportedCombatAction,lookupCreature,searchCreatures,type CreatureRecord} from '../bestiary';
import {canTry} from './feasibility';
import {fittingLore,knowledgeStat,type KnowledgeStat} from '../campaigns/fittingLore';
import {advanceLiveTime,recoverLive} from './recovery';
import {encounterMinutes,type RestClock} from '../restTracking';
import {spend} from './supplies';
import {planSocialInterpretation,settleSocialInterpretation,socialModifier,ownsInterpretedFeat,type SocialCheck,type SocialOutcome,type CoercionAftermath,type CoercionImmunity} from './socialInterpretation';
import {dmInterpretedEntry} from '../compendium/contentDni';
import {SeededRandom} from '../rules/core/transactionSupport';
import type {Chronicle} from './chronicle';
import {ATTITUDES,TAVERN_WORLD,foeCreatureId,foeName,type Attitude,type FoePick,type World} from './tavernStory';
import {holds,type Told} from './choices';

/** The DM proposes in this vocabulary; everything below decides. Nothing the DM writes changes the game any other way. */
export type CheckSkill=SkillKey|'perception';
export type Degree='criticalSuccess'|'success'|'failure'|'criticalFailure';
export type Ease='easy'|'standard'|'hard'|'extreme';
export interface PendingCheck {perceptionAction?:'seek'|'sense-motive';skill:CheckSkill;dc:number;ease:Ease;reason:string;clue?:string;npc?:string;heroId?:string;/** Only heroes trained in the skill may try. */trained?:true;social?:SocialCheck;/** The thing it is against, as the DM named it. */thing?:string;/** Lore subjects the DM says it is about. */lore?:string[]}
export interface PendingFight extends FightStakes {activities?:Record<string,CharacterSheet['explorationActivity']>;id:string;foes:FoePick[];reason:string;xp:number;/** The battle map chosen for it. Older saves lack it and use the scene's own. */mapId?:string;/** Optional printed AP encounter id compiled via a LiveCampaignExtension. */authoredEncounterId?:string}
export type LogEntry=
  |{kind:'dm';text:string;raw:string}
  |{kind:'player';hero:string;heroId?:string;text:string}
  |{kind:'engine';text:string;tone:'good'|'bad'|'plain';/** Local-only engine output (e.g. slash commands); never sent to the AI or filed in chronicle. */local?:true};
export const isStoryLog=(e:LogEntry):boolean=>!(e.kind==='engine'&&e.local);
export interface TavernState {
  version:1;
  /** Tells one playthrough's fights from the next one's. */
  run:string;
  log:LogEntry[];
  notes:string[];
  attitudes:Record<string,Attitude>;
  clues:string[];
  tried:string[];
  /** What has been measured and what has failed, so that numbers hold and a failure counts. */
  checks?:CheckMemory;
  /** The engine settled something without a roll, and the DM has yet to tell it. */
  settled?:boolean;
  /** Attitude steps earned by a successful check and not used yet. */
  goodwill:{npc:string;steps:number}|null;
  pendingCheck:PendingCheck|null;
  pendingFight:PendingFight|null;
  /** A roll that failed and may still be rerolled with a Hero Point. */
  lastRoll:{check:PendingCheck;heroId:string;text:string;degree:Degree;rerolled:boolean;outcomes?:SocialOutcome[];/** Aid given to this check. */help?:{text:string;modifier:NumericModifier}}|null;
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
  portableEffects?:PartyCompiledEffects;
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
/** GM Core: a level-based DC with the difficulty adjustment. The DM names the difficulty, never the number. */
export const checkDc=(ease:Ease,level:number)=>levelBasedDC(level)+EASE[ease];
export const skillLabel=(skill:CheckSkill)=>skill==='perception'?'Perception':ALL_SKILLS.find(s=>s.key===skill)?.label??skill;
export const isCheckSkill=(v:unknown):v is CheckSkill=>v==='perception'||ALL_SKILLS.some(s=>s.key===v);
export function heroModifier(pc:CharacterSheet,skill:CheckSkill,action?:PendingCheck['perceptionAction'],extra:readonly NumericModifier[]=[]):number {
  return skill==='perception'?challengePerceptionModifier(pc,action,extra):challengeModifier(pc,skill,extra);
}
/** What the check is about, for finding a Lore that fits. */
const knowledgeOf=(check:PendingCheck)=>check.social||check.skill==='perception'?undefined:{skill:check.skill,dc:check.dc,about:[check.reason,check.thing].filter(Boolean).join('. '),named:check.lore};
export const canRollLiveCheck=(pc:CharacterSheet,check:PendingCheck)=>{
  const entry=check.social&&dmInterpretedEntry(check.social.source);
  const about=check.trained&&knowledgeOf(check);
  return (canTry(pc,check)||!!about&&!!fittingLore(pc,about))&&(!check.social||pc.id===check.heroId&&!!entry&&ownsInterpretedFeat(pc,entry));
};
export const liveCheckModifier=(pc:CharacterSheet,check:PendingCheck,extra:readonly NumericModifier[]=[])=>check.social?socialModifier(pc,check):heroModifier(pc,check.skill,check.perceptionAction,extra);
/** What this hero rolls: the skill, or a Lore of theirs that fits the task better. */
export function liveCheckStat(pc:CharacterSheet,check:PendingCheck,extra:readonly NumericModifier[]=[]):KnowledgeStat {
  const about=knowledgeOf(check);
  if(about)return canTry(pc,check)?knowledgeStat(pc,about,extra):fittingLore(pc,about,extra)??knowledgeStat(pc,about,extra);
  return {label:skillLabel(check.skill),modifier:liveCheckModifier(pc,check,extra),dc:check.dc};
}
/** The hero with the best odds, whichever statistic each would use. */
export const bestRoller=(party:readonly CharacterSheet[],check:PendingCheck)=>{
  const odds=(pc:CharacterSheet)=>{const s=liveCheckStat(pc,check);return s.modifier-s.dc;};
  return party.filter(p=>canRollLiveCheck(p,check)).sort((a,b)=>odds(b)-odds(a))[0] as CharacterSheet|undefined;
};
/** Who could Aid this hero. Social feats settle several people with one die and take no help. */
export const aiders=(party:readonly CharacterSheet[],heroId:string,check:PendingCheck)=>check.social?[]:party.filter(p=>p.id!==heroId&&canTry(p,{skill:check.skill}));
export const bestHero=(party:readonly CharacterSheet[],skill:CheckSkill,trained?:boolean,action?:PendingCheck['perceptionAction'])=>
  party.filter(p=>canTry(p,{skill,trained})).sort((a,b)=>heroModifier(b,skill,action)-heroModifier(a,skill,action))[0] as CharacterSheet|undefined;

const str=(v:unknown,max=160)=>typeof v==='string'?v.trim().slice(0,max):'';
// Authored clue IDs are identifiers, not display text. Never truncate them into another ID.
const clueId=(v:unknown)=>typeof v==='string'?v.trim():'';
export const clueOpen=(world:World,state:TavernState,id:string)=>{const c=world.clues.find(x=>x.id===id);return !!c&&!state.clues.includes(id)&&(!c.needs||holds(state as Told,c.needs));};
const attitudeAt=(state:TavernState,npc:string)=>ATTITUDES.indexOf(state.attitudes[npc]);
const EASE_ORDER:readonly Ease[]=['easy','standard','hard','extreme'];
export const worldFoesXp=(world:World,foes:readonly FoePick[],level:number)=>foes.reduce((sum,f)=>sum+creatureXp(lookupCreature(foeCreatureId(world,f))?.level??level,level),0);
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

/** Brings a fight within `cap`, as close to it as the foes allow. Named foes always stay. Any other may be left out,
 * and the scene's weakest foe may stand in for a stronger listed one, never for a bestiary creature.
 * Between equally close groups, the one that keeps most of the foes asked for wins, then the larger. */
export function fitBudget(world:World,foes:readonly FoePick[],level:number,cap:number):FoePick[] {
  const xp=(f:FoePick)=>worldFoesXp(world,[f],level);
  if(worldFoesXp(world,foes,level)<=cap)return [...foes];
  const standIn:FoePick={kind:world.weakest},least=world.weakest?xp(standIn):0;
  type Group={foes:FoePick[];kept:number};
  // The best group for every total that can be reached, one foe at a time.
  let totals=new Map<number,Group>([[0,{foes:[],kept:0}]]);
  for(const f of foes){
    const next=new Map<number,Group>(),own=xp(f);
    const add=(total:number,g:Group)=>{
      const old=next.get(total);
      if(total<=cap&&(!old||g.kept>old.kept||g.kept===old.kept&&g.foes.length>old.foes.length))next.set(total,g);
    };
    for(const [total,g] of totals){
      add(total+own,{foes:[...g.foes,f],kept:g.kept+1});
      if(f.name)continue;
      if(!f.compendiumId&&least>0&&own>least)add(total+least,{foes:[...g.foes,standIn],kept:g.kept});
      add(total,g);
    }
    totals=next;
  }
  // The named foes alone can be too much. Then nothing fits, and the caller refuses the fight.
  return totals.get(Math.max(...totals.keys()))?.foes??[...foes];
}

/** Each listed foe must fit at least one legal group, allowing repeats. */
export function fightChoices(world:World,level:number,size:number){
  const b=fightBudget(size);
  const candidates=Object.entries(world.foes).flatMap(([key,f])=>{
    const foe=lookupCreature(f.id);
    if(!foe||foe.level>level+4)return [];
    const xp=creatureXp(foe.level,level);
    return xp>0&&xp<=b.extreme?[{key,name:f.name,level:foe.level,xp}]:[];
  });
  let sums=new Set([0]);
  for(let slot=1;slot<world.maxFoes;slot++){
    const previous=[...sums];
    for(const {xp} of candidates)for(const sum of previous)if(sum+xp<=b.extreme)sums.add(sum+xp);
  }
  return candidates.filter(({xp})=>world.maxFoes>0&&[...sums].some(n=>xp+n>=b.low&&xp+n<=b.extreme));
}
export function fightOptions(world:World,party:readonly CharacterSheet[]){
  const b=fightBudget(party.length);
  const choices=fightChoices(world,partyLevel(party),party.length).map(f=>`${f.key} (${f.name}, L${f.level}, ${f.xp} XP)`);
  if(world.allowBestiaryFoes){
    const level=partyLevel(party);
    return `${choices.length?choices.join(', ')+' belong here. ':'the scene lists none of its own. '}For unplanned trouble you may also name other PF2e creatures of level ${Math.max(-1,level-4)} to ${level+4}, and ask for a map. At most ${world.maxFoes} foes. Budget ${b.low}–${b.normal} XP, dangerous up to ${b.severe}, dangerous + climax:true up to ${b.extreme} only for rare, foreshadowed finales.`;
  }
  return choices.length?`${choices.join(', ')}. At most ${world.maxFoes} foes. Budget ${b.low}–${b.normal} XP, dangerous up to ${b.severe}, dangerous + climax:true up to ${b.extreme} only for rare, foreshadowed finales.`:'none in range';
}
/** Most foes in one Live DM fight, whatever the map could hold. */
export const MOST_FOES=12;
/** A creature the scene does not list, by exact id or by name. Only those the battle map can run, near the party's level. */
export function bestiaryFoe(f:{kind?:unknown;creature?:unknown;compendiumId?:unknown},level:number):CreatureRecord|undefined {
  const minLevel=Math.max(-1,level-4),maxLevel=level+4,fits=(c:CreatureRecord|undefined)=>c&&c.level>=minLevel&&c.level<=maxLevel&&hasSupportedCombatAction(c)?c:undefined;
  const asked=[f.compendiumId,f.creature,f.kind].map(v=>str(v,80)).filter(Boolean);
  for(const id of asked)if(lookupCreature(id))return fits(lookupCreature(id));
  const near=searchCreatures({minLevel,maxLevel}).filter(fits);
  for(const text of asked)for(const query of new Set([text.toLowerCase(),text.toLowerCase().replace(/s$/,'')])){
    // The full name, then a word of the name, then a kind such as "undead", then the start of a word.
    // A one-of-a-kind creature is only meant when it is named in full.
    const rank=(c:CreatureRecord)=>{
      const name=' '+c.name.toLowerCase().replace(/[^a-z0-9'-]+/g,' ')+' ';
      return c.name.toLowerCase()===query?0:c.rarity==='unique'?9:name.includes(` ${query} `)?1:c.traits.some(t=>t.toLowerCase()===query)?2:name.includes(' '+query)?3:9;
    };
    const found=near.map(c=>({c,at:rank(c)})).filter(x=>x.at<9)
      .sort((a,b)=>a.at-b.at||Math.abs(a.c.level-level)-Math.abs(b.c.level-level)||Number(b.c.remaster)-Number(a.c.remaster))[0];
    if(found)return found.c;
  }
}
export const npcPresent=(state:TavernState,id:string,world:World=TAVERN_WORLD)=>{const n=world.npcs.find(x=>x.id===id);return !!n&&(!n.hiddenUntil||holds(state as Told,n.hiddenUntil));};

/** Opens a clue the engine has decided is earned. */
export function learn(world:World,state:TavernState,id:string):TavernState {
  const clue=world.clues.find(c=>c.id===id)!;
  return {...state,clues:[...state.clues,id],log:[...state.log,{kind:'engine',tone:'good',text:'Learned: '+clue.known}]};
}

export const takeLiveBreak=recoverLive;

/** Applies what the DM asked for, in order. Anything outside the rules is dropped and explained to the DM next turn. */
export function applyDmRequests(input:TavernState,requests:readonly unknown[],after:'player'|'result',world:World=TAVERN_WORLD,die:DieRoller=dieRollerFromRandom(new SeededRandom(crypto.getRandomValues(new Uint32Array(1))[0]))):TavernState {
  let state:TavernState={...input,refusals:[],interpretationReply:false,observationReply:undefined,settled:false};
  const refuse=(why:string)=>{state={...state,refusals:[...state.refusals,why]};};
  /** The story has stopped at the moment of truth, so the player is told why no roll follows. */
  const stop=(text:string,why=text)=>{state={...state,log:[...state.log,{kind:'engine',tone:'plain',text}]};refuse(why);};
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
        const named=String(r.npc),someone=world.npcs.some(n=>n.id===named)&&npcPresent(state,named,world),npc=someone?named:undefined;
        const clue=clueId(r.clue)||undefined,skill=r.skill,against=defenseFor(skill),foe=!npc&&against&&Object.hasOwn(world.foes,named)?named:undefined;
        const defense=r.action==='lie'&&skill==='deception'?'perception':
          (r.action==='make-impression'&&skill==='diplomacy'||r.action==='coerce'&&skill==='intimidation')?'will':undefined;
        if(defense&&!npc&&!foe){refuse('That social action needs a present NPC.');break;}
        if(clue&&!clueOpen(world,state,clue)){refuse('Clue "'+clue+'" is not available yet or is already known. Ask for the check without it, or let the story lead there first.');break;}
        const clueObj=clue?world.clues.find(c=>c.id===clue):undefined;
        if(clueObj?.skills?.length&&!clueObj.skills.includes(skill)){
          refuse(`Clue "${clue}" requires one of: ${clueObj.skills.join(', ')}.`);break;
        }
        const reason=str(r.reason)||'See how it goes',thing=str(r.target,60)||undefined,quality=isQuality(r.quality)?r.quality:undefined;
        const again='That has already failed. It needs another approach, or something to change first.';
        if(clue&&state.tried.includes(clue+':'+skill)){stop(again,'The party already failed '+skill+' for "'+clue+'". They need a different approach.');break;}
        if(!clue&&!str(r.changed)&&alreadyFailed(state,world,{skill,thing,npc:npc??foe,reason})){stop(again,`The party already failed ${skill} at this${thing?' ("'+thing+'")':''}. They need a different approach, or to change the situation.`);break;}
        // A hostile listener is harder to move, a friendly one easier (one step either way).
        if(!defense&&npc&&['diplomacy','deception','performance'].includes(skill)){
          const shift=attitudeAt(state,npc)<=1?1:attitudeAt(state,npc)>=3?-1:0;
          ease=EASE_ORDER[Math.max(0,Math.min(3,EASE_ORDER.indexOf(ease)+shift))];
        }
        // Apply the authored floor (or fixed authored DC) last so goodwill cannot bypass it.
        const least=clueObj?.ease,kind=defense??against;
        if(defense)ease='standard';
        // A person resists with their own defenses, a thing with its quality. Anything else goes by level.
        const person=kind&&(npc??foe),open=person?personDc(state,world,person,kind,level)+EASE[ease]:thing?thingDc(state,world,thing,quality,skill,ease,level):checkDc(ease,level);
        const fixedDc=clueObj?.dc&&Number.isSafeInteger(clueObj.dc)&&clueObj.dc>0?clueObj.dc:undefined;
        const dc=fixedDc??Math.max(open,least?checkDc(least,level):0);
        if(least&&EASE_ORDER.indexOf(ease)<EASE_ORDER.indexOf(least))ease=least;
        const trained=(r.trained===true||clueObj?.trained===true)&&r.skill!=='perception';
        const perceptionAction=r.skill==='perception'&&(r.action==='seek'||r.action==='sense-motive')?r.action:undefined;
        const lore=(Array.isArray(r.lore)?r.lore:[r.lore]).map(l=>str(l,60)).filter(Boolean).slice(0,4);
        const asked:PendingCheck={skill,perceptionAction,ease,dc,reason,clue,npc:npc??foe,...(trained?{trained:true as const}:{}),...(thing&&!person?{thing}:{}),...(lore.length?{lore}:{})};
        const may=checkParty(state).filter(p=>canRollLiveCheck(p,asked));
        if(!may.length){
          const why=trained?'Nobody in the party who can act is trained in '+skillLabel(r.skill)+'.':'Nobody can roll '+skillLabel(r.skill)+' right now.';
          stop(why+' This needs another way.',why+' It cannot be tried like that.');break;
        }
        const hero=may.find(p=>p.name.toLowerCase()===str(r.hero,60).toLowerCase());
        const check:PendingCheck={...asked,heroId:hero?.id};
        // A Lore's easier DC counts as that much more on the roll.
        const odds=(pc:CharacterSheet)=>{const s=liveCheckStat(pc,check);return s.modifier+dc-s.dc;};
        // A number the player has not seen yet is still remembered: it must not change because nobody could meet it.
        state={...state,checks:measured(state,world,{skill,dc:open,thing:check.thing,quality,npc:person||undefined},level)};
        if(bestChance(may,dc,odds)<=HOPELESS){stop('As things stand, this is beyond everyone here. It needs leverage, preparation or another way.','Nobody in the party has a real chance at that check. Offer leverage, preparation, help or another route.');break;}
        const sure=hero??bestRoller(may,check)!;
        if(r.risky!==true&&chance(odds(sure),dc)>=CERTAIN){
          state={...settleRoll({...state,lastRoll:{check,heroId:sure.id,text:'',degree:'success',rerolled:false}},world),settled:true};
          const text=`${sure.name} manages it without a roll: ${reason}.`,learned=state.log.at(-1);
          // What it uncovered is announced after the deed itself.
          state={...state,log:clue&&state.clues.includes(clue)&&learned?.kind==='engine'?[...state.log.slice(0,-1),{kind:'engine',tone:'good',text},learned]:[...state.log,{kind:'engine',tone:'good',text}]};
          break;
        }
        state={...state,pendingCheck:check};
        break;
      }
      case 'fight':{
        if(waiting){refuse('Only one check or fight at a time.');break;}
        if(state.fightsDone>=world.maxFights){refuse('This scene has no room for another fight. Resolve it by talking.');break;}
        const encId=typeof r.encounter==='string'?r.encounter.trim():'';
        const enc=encId?world.encounters?.find(e=>e.id===encId):undefined;
        if(encId&&!enc){refuse('There is no encounter called "'+encId.slice(0,40)+'" here.');break;}
        const fightReq:Record<string,unknown>=enc?{...r,dangerous:enc.dangerous??r.dangerous,climax:enc.climax??r.climax,toTheDeath:enc.toTheDeath??r.toTheDeath,goal:enc.goal??r.goal,prize:enc.prize??r.prize,skills:enc.skills??r.skills}:r;
        const wanted=str(r.map,80);
        if(wanted&&!world.allowBestiaryFoes&&world.resolveMap?.(wanted)===undefined){refuse('The battle map is fixed for this scene. Ask for the fight again without "map".');break;}
        const place=world.resolveMap?.(wanted||undefined);
        if(world.resolveMap&&!place){refuse(wanted?`No battle map matches "${wanted}". Use one or two plain words for the setting, such as "forest", "tavern" or "sewers", or leave "map" out.`:'There is no battle map for a fight here. Resolve it without one.');break;}
        const maxFoes=place?Math.min(MOST_FOES,place.maxFoes||4):world.maxFoes,unknown:string[]=[];
        let foes:FoePick[]=enc
          ?enc.foes.flatMap(f=>{
            if(!Object.hasOwn(world.foes,f.kind))return [];
            const n=Math.max(1,Math.min(maxFoes,f.count??1));
            const npcId=f.npcId??world.foes[f.kind].npcId;
            return Array.from({length:n},()=>({kind:f.kind,...(f.name?{name:f.name}:{}),...(npcId?{npcId}:{})}));
          })
          :(Array.isArray(r.foes)?r.foes as unknown[]:[]).flatMap((f):FoePick[]=>{
            const pick:{kind?:unknown;creature?:unknown;compendiumId?:unknown}=typeof f==='string'?{kind:f}:f&&typeof f==='object'?f:{};
            // The scene's own foes always come first.
            const kind=[pick.kind,pick.creature].find((k):k is string=>typeof k==='string'&&Object.hasOwn(world.foes,k));
            const name=f&&typeof f==='object'?str((f as {name?:unknown}).name,28):'';
            if(kind===undefined){
              const found=world.allowBestiaryFoes?bestiaryFoe(pick,level):undefined;
              if(found)return [{kind:found.id,compendiumId:found.id,creatureName:found.name,...(name?{name}:{})}];
              unknown.push(str(pick.creature,40)||str(pick.kind,40)||str(pick.compendiumId,40)||'?');
              return [];
            }
            const npcId=world.foes[kind].npcId;
            return [{kind,...(name?{name}:{}),...(npcId?{npcId}:{})}];
          });
        if(foes.slice(maxFoes).some(f=>f.name)){
          refuse('A named opponent would be left off the map. Choose a smaller group.');break;
        }
        foes=foes.slice(0,maxFoes);
        const missing=world.allowBestiaryFoes&&unknown.length?`The battle map has no creature of level ${Math.max(-1,level-4)} to ${level+4} for: ${[...new Set(unknown)].join(', ')}.`:'';
        if(!foes.length){refuse(missing?missing+' Use a listed foe or another published PF2e creature.':'A fight needs foes from the list.');break;}
        const size=state.party.length,b=fightBudget(size);
        if(!size||foes.some(f=>(lookupCreature(foeCreatureId(world,f))?.level??Infinity)>level+4)){
          refuse('Overwhelming threat. Offer a way around it without starting combat.');break;
        }
        // Reserve the upper band for an explicitly dangerous climax.
        const cap=fightReq.dangerous!==true?b.normal:fightReq.climax===true?b.extreme:b.severe;
        foes=fitBudget(world,foes,level,cap);
        // Even the weakest available foe can exceed the budget. Never force that encounter.
        const total=worldFoesXp(world,foes,level);
        if(total>cap){refuse('This fight exceeds the party budget. Signal the danger and offer a safe way around it.');break;}
        if(total<b.low&&!enc?.authoredEncounterId){refuse('No tactical fight needed. Resolve minor opposition in narration. Preserve costs, secrets and separate objectives.');break;}
        if(missing)refuse(missing+' The fight goes on without them.');
        state={...state,pendingFight:{activities:Object.fromEntries(state.party.map(p=>[p.id,p.explorationActivity])),
          id:`live-dm-${world.sceneId??'tavern'}-${state.run}-${state.fightsDone+1}`,foes,reason:str(r.reason)||enc?.title||'The room erupts',xp:fightAward(total,size),...(place?{mapId:place.id}:{}),...(enc?.authoredEncounterId?{authoredEncounterId:enc.authoredEncounterId}:{}),...readStakes(fightReq)}};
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
export function rollCheck(state:TavernState,heroId:string,die:DieRoller,reroll=false,helperId?:string):TavernState {
  const check=reroll?state.lastRoll?.check:state.pendingCheck,pc=checkParty(state).find(p=>p.id===heroId);
  if(!check||!pc||!canRollLiveCheck(pc,check)||(reroll&&(pc.heroPoints<1||state.lastRoll!.rerolled||state.lastRoll!.heroId!==heroId)))return state;
  // A Hero Point rerolls the check; the help already given still counts.
  const helper=reroll?undefined:aiders(checkParty(state),heroId,check).find(p=>p.id===helperId),aid=helper&&rollChallengeAid(helper,pc,check.skill,die);
  const help=reroll?state.lastRoll!.help:aid&&{text:`${helper!.name} Aids: ${aid.total} against DC 15, ${DEGREE[aid.degree as Degree]}. ${aid.modifier.value?`${aid.modifier.value>0?'+':'−'}${Math.abs(aid.modifier.value)} to the check.`:'No help this time.'}`,modifier:aid.modifier},extra=help?.modifier.value?[help.modifier]:[];
  const stat=liveCheckStat(pc,check,extra),mod=stat.modifier;
  const result=check.social||check.skill==='perception'||stat.lore?resolveCheck({baseModifier:mod,dc:stat.dc},die):resolveChallengeCheck(pc,check.skill,check.dc,die,undefined,extra);
  if(!result)return state;
  const outcomes=check.social?.targets.map(t=>({...t,degree:evaluateCheckDegree(result.natural,result.total,t.dc) as Degree}));
  // One die, multiple defenses; allow a Hero Point if any target was failed.
  const order:Degree[]=['criticalFailure','failure','success','criticalSuccess'];
  const degree=outcomes?.length?order[Math.min(...outcomes.map(o=>order.indexOf(o.degree)))]:result.degree as Degree;
  const text=`${pc.name} ${reroll?'rerolls with a Hero Point':'rolls '+stat.label}: ${result.natural} ${mod<0?'−':'+'} ${Math.abs(mod)} = ${result.total}`+(outcomes?` — ${outcomes.map(o=>o.name+' (DC '+o.dc+'): '+DEGREE[o.degree]).join('; ')}.`:` against DC ${stat.dc}. ${DEGREE[degree][0].toUpperCase()+DEGREE[degree].slice(1)}.`);
  return {...state,pendingCheck:null,lastRoll:{check,heroId,text,degree,rerolled:reroll,...(outcomes?{outcomes}:{}),...(help?{help}:{})},
    party:reroll?state.party.map(p=>p.id===heroId?{...p,heroPoints:p.heroPoints-1}:p):state.party,
    log:[...state.log,...(aid?[{kind:'engine' as const,tone:aid.modifier.value>0?'good' as const:'plain' as const,text:help!.text}]:[]),{kind:'engine',tone:degree==='success'||degree==='criticalSuccess'?'good':'bad',text}]};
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
    if(check.npc&&world.npcs.some(n=>n.id===check.npc))next={...next,goodwill:{npc:check.npc,steps:roll.degree==='criticalSuccess'?2:1}};
    if(check.clue&&clueOpen(world,next,check.clue))next=learn(world,next,check.clue);
  }else if(check.clue)next={...next,tried:[...next.tried,check.clue+':'+check.skill]};
  else next={...next,checks:withFailure(next,world,check)};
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
  const names=fight.foes.map(f=>foeName(world,f)).join(', ');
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
  if(payload.compiledEffectsByPc)next={...next,portableEffects:afterEncounter(next,payload.compiledEffectsByPc)};
  // Losing moves the story on instead of ending it.
  if(!payload.victory)for(const id of world.defeatClues)if(!next.clues.includes(id))next=learn(world,next,id);
  return next;
}
