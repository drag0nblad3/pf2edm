import {words} from './notebook';
import type {LogEntry} from './referee';

/** How hard the DM pulls towards the plot. Shared by every live story, so none of them nags. */
export const REMINDER_EVERY=6;
export const PACING_RULES=`WHO LEADS
- The player sets the pace and the direction. Whatever they are doing is the scene. Let small talk, a drink, a joke or a side interest be worth having for its own sake, and do not turn it back to the plot.
- Most replies contain no unsolicited pointer to the overarching plot. A local scene purpose is distinct from a plot reminder. RIGHT NOW tells you when a reminder is allowed. Even then it is optional: one passing detail, never a question, a plea or a warning.
- Show a lead once, clearly, then leave it alone. Do not repeat a worried glance, a strange noise, a look at a door, or a line about time running out. The player saw it.
- People in the scene have their own business. They do not keep asking what the party will do, or urging them to look into something.
- When the player follows a lead or asks what they could do, help them fully and at once. That is not a reminder.
- The list of locked clues is for your reference. It is not a list of things to bring up.
- If your earlier replies pushed the plot, do not copy them.`;
/** Counted by the game, because a model asked only to remind "less often" still does it every time. */
export function pacingLine(log:readonly LogEntry[]):string {
  const said=log.filter(e=>e.kind==='player').length;
  return said>0&&said%REMINDER_EVERY===0
    ?'Reminder: you may slip in one light detail that points to the plot, if the player is not already following it and it fits.'
    :'Reminder: not in this reply. Do not point to the overarching plot unless the player is following it or asks what to do.';
}

/** A scene's purpose is independent of the campaign's occasional plot reminder.
 * Only player exchanges count; system receipts, recaps and rest don't eat the grace period. */
export const PURPOSE_WITHIN=3;
export interface ScenePurpose {
  scene:string;
  prompts:number;
  lastPlayerIndex?:number;
  /** The direction that has been made clear to the player. */
  active?:string;
}
type PurposeRun={scene:string;purpose?:ScenePurpose};
export const purposeOf=(run:PurposeRun):ScenePurpose=>run.purpose?.scene===run.scene?run.purpose:{scene:run.scene,prompts:0};
export function resetPurpose(run:PurposeRun,scene=run.scene):ScenePurpose {
  const old=purposeOf(run);
  return {scene,prompts:0,...(old.lastPlayerIndex!==undefined?{lastPlayerIndex:old.lastPlayerIndex}:{})};
}
export function shiftPurposeLog(run:PurposeRun,drop:number):ScenePurpose {
  const p=purposeOf(run);
  return p.lastPlayerIndex===undefined?p:{...p,lastPlayerIndex:Math.max(-1,p.lastPlayerIndex-drop)};
}
/** Somebody has put this direction into words: one passage shares enough of what it is about. */
export function raises(text:string,target:string):boolean {
  const own=words(target),has=new Set(words(text)),hits=own.filter(w=>has.has(w)).length;
  return hits>=2&&hits>=own.length*.4;
}
/** The party has an aim of its own, so it needs no other for now. */
const OWN_AIM=/\b(?:let's|(?:i|we)(?:'re| are|'m| am)? (?:want|need|plan|going|mean|intend|aim) to|our (?:goal|plan) is)\b/i;
/** Follows the purpose from what was said, so the DM never has to report on it. `target` is what the scene offers now. */
export function trackPurpose(run:PurposeRun,log:readonly LogEntry[],target:string,after:'player'|'result'):ScenePurpose {
  let p=purposeOf(run);
  // The old direction is settled: a new one gets its own grace period.
  if(p.active!==undefined&&p.active!==target)p=resetPurpose(run);
  if(p.active!==undefined)return p;
  const arrival=log.findLastIndex(e=>e.kind==='engine'&&e.text.startsWith('Scene: ')),seen=log.slice(arrival+1).slice(-18);
  if(seen.some(e=>e.kind!=='engine'&&raises(e.text,target)))return {...p,prompts:0,active:target};
  const index=log.findLastIndex(e=>e.kind==='player');
  if(after!=='player'||index<0||index<=(p.lastPlayerIndex??-1))return p;
  const said=log[index],prompts=p.prompts+1;
  if(OWN_AIM.test(said.text.replace(/[’‘]/g,"'")))return {...p,lastPlayerIndex:index,prompts:0};
  // This reply was told to make it clear. Asking once is enough; no second call checks on it.
  return prompts>=PURPOSE_WITHIN?{...p,lastPlayerIndex:index,prompts:0,active:target}:{...p,lastPlayerIndex:index,prompts};
}

export const PURPOSE_RULES=`PURPOSE OF THE SCENE (separate from the plot reminder)
- The party should soon know one concrete thing they could do here and why it matters. RIGHT NOW says whether they do; the game keeps track of it, so report nothing.
- Make it clear once, in the world's own terms: a request, something to examine, a choice. Never read out an internal goal, invent an emergency, reveal a locked clue or force a choice.
- After that, do not restate it. If the player turns it down or wants a lull, follow them. When something is truly settled, show the outcome and what is open next.`;

/** `target` is named only where the DM cannot already see it among its goals. */
export function purposeLine(run:PurposeRun,target:string,isGoal:boolean):string {
  const p=purposeOf(run),what=isGoal?'the Short goal below':target,left=PURPOSE_WITHIN-p.prompts-1;
  if(p.active===target)return 'Scene purpose: already clear to the player. Do not restate it.';
  return left<=0?`Scene purpose DUE NOW: in this reply, make this clear in your own words: ${what}. If the party is set on something else or wants a lull, mention it lightly as something for afterwards.`
    :`Scene purpose: not clear yet. Make it clear within ${left+1} replies, when it comes naturally: ${what}.`;
}
