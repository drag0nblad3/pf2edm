import type {CharacterSheet,ChaseScene,InfiltrationScene,InfluenceScene,SaveKey,SceneTrap,SkillKey} from '../../types/pf2e';
import type {SavedSessionProgress} from '../campaigns/sessionProgress';
import {describeSprungTrap,springSceneTrap,trapAttemptOutcome} from '../campaigns/sceneTraps';
import {resolveChallengeCheck} from '../campaigns/challengeChecks';
import {knowledgeStat} from '../campaigns/fittingLore';
import {resolveCheck} from '../rules/resolution/checks';
import type {DieRoller} from '../rules/resolution/checks';
import {newRestClock,type RestClock} from '../restTracking';
import {ALL_SKILLS} from '../pf2eRules';
import {npcDefenseDc} from './socialInterpretation';
import {checkDc,degreeLabel,skillLabel,type Degree,type Ease} from './referee';

/** The normal game's own challenge scenes, playable in the middle of a live one. */
export type ActivityKind='influence'|'chase'|'infiltration'|'hazard';
export interface HazardOption {id:string;label:string;skill:SkillKey;dc:number}
export interface HazardScene {id:string;type:'hazard';title:string;narration:string;trap:SceneTrap;options:HazardOption[]}
export type ActivityScene=InfluenceScene|ChaseScene|InfiltrationScene|HazardScene;
/** Ready to play. Stored whole, so an invented one survives a reload like an authored one. */
export interface Activity {id:string;kind:ActivityKind;title:string;scene:ActivityScene;win:string[];lose:string[];npc?:string;xp:number;ownIdea?:true}

type Plumbing='id'|'type'|'title'|'location'|'nextNodeId'|'winFlag'|'loseFlag'|'cleanInfiltrationFlag'|'blownCoverFlag'|'cleanNextNodeId'|'blownNextNodeId';
/** What an author writes. `scene` is the ordinary scene of that kind without its ids, flags and links, which are filled in. */
export interface ActivityFile {
  id:string;kind:ActivityKind;title:string;
  /** Tells the DM when it begins. Shown while it is locked away, so no secrets. */
  when:string;
  needs?:string[];
  /** Offered only after certain decisions. See `choices.ts`. */
  if?:string[];
  /** Clues opened by success or by failure. */win?:string[];lose?:string[];xp?:number;
  scene:Partial<Omit<InfluenceScene,Plumbing>>&Partial<Omit<ChaseScene,Plumbing>>&Partial<Omit<InfiltrationScene,Plumbing>>&Partial<Omit<HazardScene,'id'|'type'|'title'>>;
}
const XP:Record<ActivityKind,number>={influence:30,chase:30,infiltration:60,hazard:20};
export const KINDS:readonly ActivityKind[]=['influence','chase','infiltration','hazard'];

export function authoredActivity(a:ActivityFile,place:string,portraits:(id:string)=>string|undefined):Activity {
  const base={...a.scene,id:a.id,title:a.title,location:place,nextNodeId:''},win='win:'+a.id,lose='lose:'+a.id;
  const scene=(a.kind==='influence'?{...base,type:'influence',npcs:(a.scene.npcs??[]).map(n=>({...n,portraitUrl:n.portraitUrl??portraits(n.id)}))}
    :a.kind==='chase'?{...base,type:'chase',winFlag:win,loseFlag:lose}
    :a.kind==='infiltration'?{...base,type:'infiltration',cleanInfiltrationFlag:win,blownCoverFlag:lose,cleanNextNodeId:'',blownNextNodeId:''}
    :{...base,type:'hazard'}) as ActivityScene;
  return {id:a.id,kind:a.kind,title:a.title,scene,win:a.win??[],lose:a.lose??[],npc:a.kind==='influence'?a.scene.npcs?.[0]?.id:undefined,xp:a.xp??XP[a.kind]};
}

const text=(v:unknown,max:number,otherwise='')=>typeof v==='string'&&v.trim()?v.trim().replace(/\s+/g,' ').slice(0,max):otherwise;
const EASES:readonly Ease[]=['easy','standard','hard'];
const ease=(v:unknown):Ease=>v==='extreme'?'hard':EASES.includes(v as Ease)?v as Ease:'standard';
const isSkill=(v:unknown):v is SkillKey=>ALL_SKILLS.some(s=>s.key===v);
const DAMAGE=['acid','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','void'];
interface Idea {label:string;skill:SkillKey;dc:number;text:string}
/** Builds a challenge from the DM's own idea. It supplies words, skills and rough difficulty; every number is set here. */
export function inventActivity(id:string,r:Record<string,unknown>,level:number,npc?:{id:string;name:string;role:string;portraitUrl?:string;perceptionDc?:number;willDc?:number}):Activity|string {
  const kind=r.kind as ActivityKind;
  if(!KINDS.includes(kind))return 'A challenge must be influence, chase, infiltration or hazard.';
  const ideas=(v:unknown):Idea[]=>(Array.isArray(v)?v:[]).flatMap(o=>{
    const x=(o??{}) as Record<string,unknown>;
    return isSkill(x.skill)&&text(x.label,90)?[{label:text(x.label,90),skill:x.skill,dc:checkDc(ease(x.difficulty),level),text:text(x.text,200)}]:[];
  }).slice(0,kind==='influence'?6:4);
  const stages=(Array.isArray(r.stages)?r.stages:[]).map(s=>{const x=(s??{}) as Record<string,unknown>;return {title:text(x.title,60,'Obstacle'),text:text(x.text,300),options:ideas(x.options)};}).filter(s=>s.options.length>=2).slice(0,5);
  // Only improvised content. Leave a standard route through every mandatory stage.
  const standard=checkDc('standard',level);
  for(const stage of stages)if(stage.options.every(o=>o.dc>standard))stage.options[0].dc=standard;
  const all=stages.flatMap(s=>s.options),title=text(r.title,70,'A sudden challenge'),narration=text(r.intro,500,title),common={id,title,location:'',narration,nextNodeId:''};
  const done=(scene:ActivityScene,who?:string):Activity=>({id,kind,title,scene,win:[],lose:[],npc:who,xp:XP[kind],ownIdea:true});
  if(kind==='chase'||kind==='infiltration'){
    if(stages.length<2)return `A ${kind} needs 2 to 5 stages, each with at least 2 options that name a real skill.`;
    if(kind==='chase'){
      const quarry=text(r.quarry,60,'the quarry');
      return done({...common,type:'chase',quarryName:quarry,maxRounds:stages.length+1,quarryLeadStart:1,winFlag:'win:'+id,loseFlag:'lose:'+id,winSummary:'The party wins the chase.',loseSummary:'The chase is lost.',
        obstacles:stages.map((s,i)=>({id:`${id}-${i}`,stageNumber:i+1,title:s.title,description:s.text,chasePointsRequired:3,approaches:s.options.map((o,j)=>({id:`${id}-${i}-${j}`,label:o.label,skill:o.skill,dc:o.dc,flavor:o.text}))}))});
    }
    return done({...common,type:'infiltration',maxAwareness:stages.length*3,targetInfiltrationPoints:stages.length*2,awarenessThresholds:[{points:Math.ceil(stages.length*1.5),title:'Suspicion',effectDescription:'Someone has noticed that something is wrong.'}],
      entryVectors:[{id:id+'-in',label:'Go in quietly',description:narration,startingAwareness:0}],cleanInfiltrationFlag:'win:'+id,blownCoverFlag:'lose:'+id,cleanSummary:'The party gets through unseen.',blownCoverSummary:'The alarm is raised.',cleanNextNodeId:'',blownNextNodeId:'',
      obstacles:stages.map((s,i)=>({id:`${id}-${i}`,stageLabel:'Stage '+(i+1),title:s.title,description:s.text,pointsRequired:2,approaches:s.options.map((o,j)=>({id:`${id}-${i}-${j}`,label:o.label,skill:o.skill,dc:o.dc,flavor:o.text}))}))});
  }
  if(kind==='influence'){
    if(!npc)return 'An influence scene needs the id of somebody who is here.';
    const skills=all.filter((o,i)=>all.findIndex(x=>x.skill===o.skill)===i);
    if(skills.length<2)return 'An influence scene needs at least 2 different skills that could sway them.';
    return done({...common,type:'influence',totalRounds:3,npcs:[{id:npc.id,name:npc.name,role:npc.role,portraitUrl:npc.portraitUrl,appearance:narration,perceptionDC:npcDefenseDc(npc,'perception',level),willDC:npcDefenseDc(npc,'will',level),discoverySkills:[],influenceSkills:skills.map(o=>({skill:o.skill,dc:o.dc,note:o.label})),biases:[],weaknesses:[],resistances:[],
      thresholds:[{points:4,rewardTitle:'Coming round',rewardDescription:npc.name+' warms to the party.',setsFlag:'win:'+id},{points:8,rewardTitle:'Won over',rewardDescription:npc.name+' is firmly on their side.',setsFlag:'great:'+id}]}]},npc.id);
  }
  if(!all.length)return 'A hazard needs at least 1 way to deal with it, using a real skill.';
  const damage=DAMAGE.includes(String(r.damage))?String(r.damage):'bludgeoning',save:SaveKey=(['fortitude','reflex','will'] as const).find(s=>s===r.save)??'reflex';
  // Invented hazards hurt, but stay well short of killing a healthy hero.
  return done({id,type:'hazard',title,narration,options:all.map((o,i)=>({id:`${id}-${i}`,label:o.label,skill:o.skill,dc:o.dc})),
    trap:{name:title,level,traits:[],group:id,catches:r.catches==='opener'?'opener':'party',save,dc:checkDc(ease(r.difficulty),level),basicSave:true,damage:[{formula:`${Math.ceil(level/2)+1}d6`,type:damage}]}});
}

export interface ActivityResult {won:boolean;great?:boolean;flags:string[];summary:string;heroPoints?:Record<string,number>;party?:CharacterSheet[];loot?:{name:string;gpValue:number;description:string;equipmentSourceId?:string}[]}
const progressFor=(sceneId:string,party:readonly CharacterSheet[],restClock:RestClock):SavedSessionProgress=>({currentNodeId:sceneId,visitedNodes:[sceneId],visitedLeadIds:[],timeSegmentsUsed:0,sessionFlags:[],noticedSeeds:[],adjudicationNotes:[],partyIds:party.map(p=>p.id),
  partyHp:Object.fromEntries(party.map(p=>[p.id,p.currentHp])),partyConditions:Object.fromEntries(party.map(p=>[p.id,p.persistentConditions??[]])),partyCasters:Object.fromEntries(party.map(p=>[p.id,p.spellcasters])),
  partyFocus:Object.fromEntries(party.map(p=>[p.id,p.focusPointsCurrent])),partyHeroPoints:Object.fromEntries(party.map(p=>[p.id,p.heroPoints])),partyDaily:Object.fromEntries(party.flatMap(p=>p.daily?[[p.id,p.daily]]:[])),
  lootFound:[],consumablesUsedByPc:{},restClock,xpLedger:[],hotspotResults:{},squeezeProgress:{},simpleHazardStates:{},simpleHazardReceipts:{},convTurnId:null,convTranscript:[],convCompleted:false,askedOptionIds:[]});

/** The trap goes off, by the same rules as traps in every other campaign. */
export function springHazard(h:HazardScene,party:readonly CharacterSheet[],openerId:string,die:DieRoller,clock=newRestClock()):ActivityResult {
  const sprung=springSceneTrap(h,progressFor(h.id,party,clock),party,openerId,die);
  if(!sprung)return {won:false,flags:[],summary:h.trap.name+' does nothing.'};
  return {won:false,flags:[],summary:describeSprungTrap(h.trap,sprung),
    party:party.map(p=>sprung.hp[p.id]===undefined?p:{...p,currentHp:Math.max(1,sprung.hp[p.id]),persistentConditions:sprung.conditions[p.id].filter(c=>!['Dying','Unconscious'].includes(c.name))})};
}
/** What a hero rolls against it: the option's skill, or a Lore that fits. */
export const hazardStat=(pc:CharacterSheet,option:HazardScene['options'][number])=>knowledgeStat(pc,{skill:option.skill,dc:option.dc,about:option.label});
/** One try at disarming or dodging it. A failure leaves it armed; a critical failure sets it off. */
export function attemptHazard(h:HazardScene,party:readonly CharacterSheet[],optionId:string,heroId:string,die:DieRoller,clock=newRestClock()):{line:string;degree:Degree;result?:ActivityResult}|undefined {
  const option=h.options.find(o=>o.id===optionId),pc=party.find(p=>p.id===heroId),stat=option&&pc&&hazardStat(pc,option);
  const roll=option&&pc&&stat&&(stat.lore?resolveCheck({baseModifier:stat.modifier,dc:stat.dc},die):resolveChallengeCheck(pc,option.skill,option.dc,die));
  if(!option||!pc||!stat||!roll)return;
  const degree=roll.degree as Degree,line=`${pc.name} tries ${stat.label}: ${roll.total} against DC ${stat.dc}, ${degreeLabel(degree)}.`;
  const outcome=trapAttemptOutcome(h,{exclusiveGroup:h.trap.group},degree);
  if(outcome==='disabled')return {line,degree,result:{won:true,flags:[],summary:line+' '+h.trap.name+' is dealt with.'}};
  if(outcome==='sprung'){const hit=springHazard(h,party,heroId,die,clock);return {line,degree,result:{...hit,summary:line+' '+hit.summary}};}
  return {line,degree};
}
