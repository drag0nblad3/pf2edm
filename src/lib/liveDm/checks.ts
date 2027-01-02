import type {CharacterSheet} from '../../types/pf2e';
import {lookupCreature} from '../bestiary';
import {checkDistribution} from '../rules/resolution/checks';
import {levelBasedDC} from '../rules/resolution/levelBasedDC';
import {words} from './notebook';
import {npcDefenseDc} from './socialInterpretation';
import type {CheckSkill,Ease,TavernState} from './referee';
import type {World} from './tavernStory';

/** How hard things are. The DM says what something is like; the game turns that into a number once and keeps to it. */
export const EASE:Record<Ease,number>={easy:-2,standard:0,hard:2,extreme:5};
/** GM Core's simple DCs: how well a thing is made has nothing to do with who is trying. */
export const QUALITY={crude:10,ordinary:15,fine:20,superb:30,legendary:40} as const;
export type Quality=keyof typeof QUALITY;
export const isQuality=(v:unknown):v is Quality=>typeof v==='string'&&Object.hasOwn(QUALITY,v);

/** Something the party has tried its hand at. `base` is its quality; `dcs` are the numbers already shown to the player. */
export interface Measured {scene:string;name:string;level:number;base?:number;dcs:Record<string,number>}
export interface Failed {scene:string;skill:CheckSkill;/** A thing, a person, or nobody in particular. */on:string;why:string;mark:string}
/** Kept in the save. `people` holds the party's level when each person without written defenses was first tested. */
export interface CheckMemory {things:Measured[];people:Record<string,number>;failed:Failed[]}
export const noChecks=():CheckMemory=>({things:[],people:{},failed:[]});
const memoryOf=(state:TavernState)=>state.checks??noChecks();
const sceneOf=(world:World)=>world.sceneId??'';

/** "the lock" finds "cellar lock", unless there are two locks here. */
export function findThing(memory:CheckMemory,scene:string,name:string):Measured|undefined {
  const here=memory.things.filter(t=>t.scene===scene),mine=words(name),same=here.find(t=>t.name.toLowerCase()===name.toLowerCase());
  if(same||!mine.length)return same;
  const close=here.filter(t=>{const theirs=words(t.name),[few,many]=theirs.length<=mine.length?[theirs,mine]:[mine,theirs];return few.length>0&&few.every(w=>many.includes(w));});
  return close.length===1?close[0]:undefined;
}

const AGAINST:Partial<Record<CheckSkill,'perception'|'will'>>={stealth:'perception',thievery:'perception',deception:'perception',diplomacy:'will',intimidation:'will',performance:'will'};
/** Whose defense this check is against, if it is against somebody. */
export const defenseFor=(skill:CheckSkill)=>AGAINST[skill];
/** The person's own defense. Somebody without written ones keeps the number they had when first tested. */
export function personDc(state:TavernState,world:World,id:string,kind:'will'|'perception',level:number):number {
  const npc=world.npcs.find(n=>n.id===id),foe=npc?undefined:world.foes[id]&&lookupCreature(world.foes[id].id);
  return foe?10+(kind==='will'?foe.saves.will:foe.perception):npcDefenseDc(npc,kind,memoryOf(state).people[id]??level);
}
export const levelDc=(ease:Ease,level:number)=>levelBasedDC(level)+EASE[ease];

/** The DC for a thing. Circumstances can make another try easier than the first, never harder. */
export function thingDc(state:TavernState,world:World,name:string,quality:Quality|undefined,skill:CheckSkill,ease:Ease,level:number):number {
  const old=findThing(memoryOf(state),sceneOf(world),name),base=old?.base??(quality&&QUALITY[quality])??levelBasedDC(old?.level??level);
  return Math.min(old?.dcs[skill]??Infinity,base+EASE[ease]);
}
/** Remembers what was measured, once the check has really been offered. */
export function measured(state:TavernState,world:World,check:{skill:CheckSkill;dc:number;thing?:string;quality?:Quality;npc?:string},level:number):CheckMemory {
  const memory=memoryOf(state),scene=sceneOf(world),{npc,thing}=check;
  const people=npc&&memory.people[npc]===undefined?{...memory.people,[npc]:level}:memory.people;
  if(!thing)return {...memory,people};
  const old=findThing(memory,scene,thing),next:Measured=old?{...old,base:old.base??(check.quality&&!Object.keys(old.dcs).length?QUALITY[check.quality]:undefined),dcs:{...old.dcs,[check.skill]:old.dcs[check.skill]??check.dc}}
    :{scene,name:thing,level,...(check.quality?{base:QUALITY[check.quality]}:{}),dcs:{[check.skill]:check.dc}};
  return {...memory,people,things:[...memory.things.filter(t=>t!==old),next].slice(-80)};
}

/** What would make a second try a different matter: something learned, a fight, time, or a change of heart. */
const markOf=(state:TavernState,npc?:string)=>[state.clues.length,state.fightsDone,state.restClock?.totalMinutes??0,state.breakMinutes??0,npc?state.attitudes[npc]??'':''].join('|');
const alike=(a:string,b:string)=>{const x=words(a),y=words(b),few=Math.min(x.length,y.length);return few>0&&x.filter(w=>y.includes(w)).length*2>=few;};
export function alreadyFailed(state:TavernState,world:World,check:{skill:CheckSkill;thing?:string;npc?:string;reason:string}):Failed|undefined {
  const memory=memoryOf(state),scene=sceneOf(world),name=check.thing&&(findThing(memory,scene,check.thing)?.name??check.thing);
  return memory.failed.find(f=>f.scene===scene&&f.skill===check.skill&&f.mark===markOf(state,check.npc)&&(name?f.on===name:f.on===(check.npc??'')&&alike(f.why,check.reason)));
}
export function withFailure(state:TavernState,world:World,check:{skill:CheckSkill;thing?:string;npc?:string;reason:string}):CheckMemory {
  const memory=memoryOf(state),scene=sceneOf(world),on=check.thing?findThing(memory,scene,check.thing)?.name??check.thing:check.npc??'';
  return {...memory,failed:[...memory.failed,{scene,skill:check.skill,on,why:check.reason,mark:markOf(state,check.npc)}].slice(-30)};
}

/** Chance of at least a success, from 0 to 1. */
export function chance(modifier:number,dc:number):number {
  const {counts,denominator}=checkDistribution({baseModifier:modifier,dc});
  return (counts.success+counts.criticalSuccess)/denominator;
}
/** Only a natural 20 would do, or only a natural 1 would fail. */
export const HOPELESS=.05,CERTAIN=.95;
export const bestChance=(party:readonly CharacterSheet[],dc:number,modifier:(pc:CharacterSheet)=>number)=>Math.max(0,...party.map(pc=>chance(modifier(pc),dc)));

/** For the DM: what is already measured here, so it is called by the same name. */
export function measuredLine(state:TavernState,world:World):string {
  const scene=sceneOf(world),memory=memoryOf(state),things=memory.things.filter(t=>t.scene===scene).slice(-8).map(t=>t.name);
  return things.length?`Things already sized up here (use the same target name): ${things.join('; ')}.\n`:'';
}
export const CHECK_RULES=`  "target" names the thing a check is against, such as "cellar lock", and "quality" says how well it is made or how tough it is: crude, ordinary, fine, superb or legendary. Judge the thing, never the party. Against a person, give npc instead: an id, or a key from the foes you may use. The engine keeps to the first number, and refuses a check nobody could pass or one that has just failed.
  "lore":["Undead"] on any check of knowledge or expertise names each Lore subject it is about, so a hero with that Lore rolls it at an easier DC. Look over the heroes' Lores every time, and name only what truly fits; give "skill" as usual for everyone else.
  "risky":true when failing would bring harm, alarm or loss. Without it, whatever a hero can hardly fail simply works. After a failure, "changed":"..." says what the heroes have done to make a new try different.`;
