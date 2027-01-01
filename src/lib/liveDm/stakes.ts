import type {CombatEncounterData,CombatObjective,SkillKey} from '../../types/pf2e';
import type {CombatCompletionPayload,FoeFate} from '../rules/integration/encounterSettlement';
import {reviewedRegenerationEncounter} from '../rules/integration/nativeRegenerationAuthority';
import {ALL_SKILLS} from '../pf2eRules';
import {levelBasedDC} from '../rules/resolution/levelBasedDC';

/** What a Live DM fight is about, beyond leaving nobody standing, and what became of everyone in it.
 * The DM names the stakes. The battle map's own objectives carry them out. */
export type FightGoal='hold'|'reach';
export interface FightStakes {/** Missing: the foes have to be beaten. */goal?:FightGoal;/** For 'reach': what the heroes are trying to do. */prize?:string;skills?:SkillKey[];
  /** The foes strike from hiding. */ambush?:true;/** These foes never give up. */toTheDeath?:true}

/** They hold out through this many full rounds. */
export const HOLD_ROUNDS=4;
/** Foes lose heart once this much of their side's strength is left. */
export const NERVE=50;
const REACH_SKILLS:SkillKey[]=['athletics','thievery','acrobatics'];
const YIELD='fight:yield',HOLD='fight:hold',REACH='fight:reach';

export function readStakes(r:Record<string,unknown>):FightStakes {
  const prize=typeof r.prize==='string'?r.prize.trim().replace(/[.\s]+$/,'').slice(0,80):'';
  // Without something to reach, the fight is an ordinary one.
  const goal=r.goal==='hold'?'hold':r.goal==='reach'&&prize?'reach':undefined;
  const skills=(Array.isArray(r.skills)?r.skills:[]).filter((s):s is SkillKey=>ALL_SKILLS.some(x=>x.key===s)).slice(0,3);
  return {...(goal?{goal}:{}),...(goal==='reach'?{prize,skills:skills.length?skills:REACH_SKILLS}:{}),...(r.ambush===true?{ambush:true}:{}),...(r.toTheDeath===true?{toTheDeath:true}:{})};
}

/** Adds the stakes to a compiled encounter. */
export function withStakes(encounter:CombatEncounterData,stakes:FightStakes,level:number):CombatEncounterData {
  const objectives:CombatObjective[]=[...encounter.objectives??[]],foes=encounter.enemies,end=(id:string)=>({id,endsCombatOnComplete:true as const,setsFlagOnComplete:id});
  if(stakes.goal==='hold')objectives.push({...end(HOLD),kind:'survive_rounds',title:'Hold out',description:`Keep at least one hero standing for ${HOLD_ROUNDS} full rounds, or beat every foe.`,requiredSuccesses:HOLD_ROUNDS+1,completionText:'The party has held out.'});
  if(stakes.goal==='reach'&&foes.length){
    // It lies where the foes are: beside the one farthest from where the party comes in.
    const near=(f:{spawnX:number;spawnY:number})=>Math.min(...encounter.pcSpawns.map(p=>Math.max(Math.abs(p.x-f.spawnX),Math.abs(p.y-f.spawnY)))),spot=foes.reduce((a,b)=>near(b)>near(a)?b:a);
    const what=stakes.prize!;
    objectives.push({...end(REACH),kind:'interact_check',title:what[0].toUpperCase()+what.slice(1),description:`Get within 10 feet and ${what}. Two successes do it, and a critical success counts as two. The fight ends when it is done.`,
      x:spot.spawnX,y:spot.spawnY,rangeFt:10,skills:stakes.skills??REACH_SKILLS,dc:levelBasedDC(level),requiredSuccesses:2,completionText:'It is done.'});
  }
  // The reviewed regeneration mode runs only without objectives.
  if(foes.length&&!stakes.toTheDeath&&reviewedRegenerationEncounter(foes,[])==='none'&&!foes.some(f=>f.traits.some(t=>t.toLowerCase()==='mindless'))){
    const beasts=foes.every(isBeast);
    objectives.push({...end(YIELD),kind:'morale_surrender',title:beasts?'Drive them off':'Call on them to yield',
      description:`Once the foes are down to half their strength, a hero can ${beasts?'frighten or calm the rest into leaving':'offer them their lives'}. Each hero can try once a round.`,
      skills:beasts?['intimidation','nature']:['intimidation','diplomacy'],dc:10+Math.max(...foes.map(f=>f.saves.will)),unlockWhenEnemyHpPctBelow:NERVE,oncePerRoundGroup:'fight-yield',requiredSuccesses:1,
      completionText:beasts?'They break and run.':'They throw down their weapons.'});
  }
  return {...encounter,...(stakes.ambush?{isAmbush:true}:{}),...(objectives.length?{objectives}:{})};
}
const isBeast=(f:{traits:readonly string[]})=>f.traits.some(t=>t.toLowerCase()==='animal');

/** One line for the player before they go to the map. */
export const stakesLine=(s:FightStakes)=>[s.goal==='hold'?`Hold out for ${HOLD_ROUNDS} full rounds, or beat them all.`:s.goal==='reach'?`To win: ${s.prize}, or beat them all.`:'',s.ambush?'They strike from hiding.':''].filter(Boolean).join(' ');

/** Who ended up how, in the referee's words. Beaten is not the same as dead. */
export function aftermath(stakes:FightStakes,payload:CombatCompletionPayload):string {
  const foes=payload.foes??[],flags=payload.completedObjectiveFlags??[],out:string[]=[];
  const say=(label:string,rows:readonly {name:string}[])=>{if(rows.length)out.push(`${label}: ${rows.map(f=>f.name).join(', ')}.`);};
  const of=(fate:FoeFate)=>foes.filter(f=>f.fate===fate),up=of('standing'),yielded=payload.victory&&flags.includes(YIELD);
  if(payload.victory&&!yielded&&flags.includes(REACH)&&stakes.prize)out.push(`They managed to ${stakes.prize}.`);
  else if(payload.victory&&!yielded&&flags.includes(HOLD))out.push('They held out long enough.');
  say('Destroyed',of('destroyed'));say('Killed',of('dead'));say('Knocked out, alive',of('unconscious'));say('Beaten and down',of('down'));
  if(yielded){say('Driven off',up.filter(f=>f.beast));say('Surrendered',up.filter(f=>!f.beast));}
  else if(up.length)out.push(`Still standing: ${up.map(f=>f.name+(f.hpPercent<=NERVE?' (badly hurt)':'')).join(', ')}.`);
  return out.join(' ');
}

/** Told to the DM only with the reply that follows a fight. */
export function aftermathNote(log:readonly {kind:string;text:string}[]):string {
  const text=log.slice(log.findLastIndex(e=>e.kind==='dm')+1).find(e=>e.kind==='engine'&&/^The party (won|lost) the fight/.test(e.text))?.text;
  if(!text)return '';
  const rows=[
    text.includes('Beaten and down:')&&'"Beaten and down" means out of the fight, not dead. They may be groaning, bleeding, fainted or dying. Unless the player has said they mean to kill, do not declare them dead: leave their fate in the heroes\' hands.',
    /Knocked out, alive:|Surrendered:/.test(text)&&'Prisoners can talk, bargain, lie or be let go. What they know stays behind the usual clues.',
    text.includes('Driven off:')&&'Those driven off got away and could return.',
    text.includes('Still standing:')&&(text.startsWith('The party won')?'Those still standing break off or are left behind. They could return.':'Those still standing now have the upper hand.'),
  ].filter(Boolean);
  return rows.length?'AFTER THE FIGHT: '+rows.join(' ')+'\n':'';
}
