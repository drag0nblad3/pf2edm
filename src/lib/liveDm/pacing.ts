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

/** A local objective is independent of the campaign's occasional plot reminder.
 * Only player exchanges count; system receipts, recaps and rest don't eat the grace period. */
export const PURPOSE_WITHIN=3;
export interface ScenePurpose {
  scene:string;
  prompts:number;
  lastPlayerIndex?:number;
  active?:string;
  previous?:string;
  /** At most one automatic correction during an unframed interval. */
  repair?:'pending'|'attempted';
}
type PurposeRun={scene:string;purpose?:ScenePurpose};
export const purposeOf=(run:PurposeRun):ScenePurpose=>run.purpose?.scene===run.scene?run.purpose:{scene:run.scene,prompts:0};
export function resetPurpose(run:PurposeRun,scene=run.scene):ScenePurpose {
  const old=purposeOf(run);
  return {scene,prompts:0,...(old.lastPlayerIndex!==undefined?{lastPlayerIndex:old.lastPlayerIndex}:{}),...(scene===run.scene&&(old.active||old.previous)?{previous:old.active??old.previous}:{})};
}
export function countPurposeReply(run:PurposeRun,after:'player'|'result',log:readonly LogEntry[]):ScenePurpose {
  const p=purposeOf(run),index=log.findLastIndex(e=>e.kind==='player');
  if(after!=='player'||index<0||index<=(p.lastPlayerIndex??-1))return p;
  return {...p,lastPlayerIndex:index,prompts:p.active?0:Math.min(PURPOSE_WITHIN,p.prompts+1)};
}
export function shiftPurposeLog(run:PurposeRun,drop:number):ScenePurpose {
  const p=purposeOf(run);
  return p.lastPlayerIndex===undefined?p:{...p,lastPlayerIndex:Math.max(-1,p.lastPlayerIndex-drop)};
}

export const PURPOSE_RULES=`PURPOSE OF THE SCENE (separate from the occasional overarching plot reminder)
- Within three player exchanges of entering a scene or completing/abandoning a local objective, communicate a concrete, actionable purpose. Offer it sooner when natural. An NPC's request, an investigation, an interesting exploration target, a meaningful choice or the party's own declared aim all count. Make clear what the heroes could do and why it matters to them or the situation. A vague oddity, repeated atmosphere or an unexplained hint is not a goal.
- This is NOT permission to lecture about the main plot, manufacture an emergency, reveal a locked clue or force a choice. A local objective can be a quiet one. Allow small talk, exploration and genuine lulls; accept alternate approaches and a player who explicitly wants to rest or linger. If a goal is rejected, don't keep selling it. Offer another direction when appropriate.
- Once a purpose is established, let the player pursue it at their own pace without restating it each reply. Keep it until the party resolves, abandons or changes it. On a meaningful resolution, acknowledge the outcome and connect it to a genuinely available next step or choice. Don't conflate each incremental check or clue with completing the whole objective.
- Record a communicated purpose using {"do":"purpose","text":"a short exact phrase from visible player or DM dialogue/narration that expresses the goal"}. If the existing dialogue/opening already makes it clear, record that phrase without repeating it. When the active goal is completed, declined or superseded, use {"do":"purpose","done":true}; include "text" in that same request only if a new purpose was also communicated. These bookkeeping requests grant no mechanical effects. Never pair one with an interpretation, recall, travel or downtime request, or use one on a private observation receipt.
- Stay grounded in the scene, established player knowledge, actually available exits and what people here want. Never read out internal scene goals, hidden plans or locked clue topics as if the heroes know them.`;

export const purposeNeedsRepair=(run:PurposeRun)=>{const p=purposeOf(run);return !p.active&&p.prompts>=PURPOSE_WITHIN&&!p.repair;};
export const purposeRepairPending=(run:PurposeRun)=>purposeOf(run).repair==='pending';
export function purposeLine(run:PurposeRun,after:'player'|'result',privateReply=false):string {
  if(privateReply)return 'Local purpose: defer this to an ordinary reply; resolve the private interpretation or observation only.';
  const p=purposeOf(run);
  if(p.repair==='pending')return 'Local purpose repair: check the recent visible dialogue for an already-communicated objective. If one exists, record its exact phrase with no repeated prose. Otherwise add one short, grounded in-world direction or choice (not a new danger or secret), and record the phrase. This is narration only; no other requests.';
  if(p.active)return `Local purpose already communicated: "${p.active}". Let the party pursue it without repeating it. If the latest events truly resolved or changed it, close it and communicate an available next direction when natural.`;
  const n=Math.min(PURPOSE_WITHIN,p.prompts+Number(after==='player'));
  const previous=p.previous?` Prior purpose no longer active: "${p.previous}". Do not simply repeat it.`:'';
  return n>=PURPOSE_WITHIN
    ?`Local purpose DUE NOW (${PURPOSE_WITHIN} player exchanges): communicate a concrete available objective in this reply and record its exact visible phrase, or record an already-established goal without repeating it. If the party explicitly wants a lull, give a low-pressure direction for afterwards, not a demand.${previous}`
    :`Local purpose not yet recorded (${n}/${PURPOSE_WITHIN} player exchanges): establish a concrete goal by exchange ${PURPOSE_WITHIN}, or record one already communicated without repetition.${previous}`;
}

/** The marker is only a memory aid; it cannot reveal secrets, award anything or
 * manufacture a goal that was never communicated in the current scene. */
export function recordPurpose(run:PurposeRun,log:readonly LogEntry[],raw:Record<string,unknown>):{purpose:ScenePurpose;issue?:string} {
  const p=purposeOf(run),done=raw.done===true;
  if(!done&&typeof raw.text!=='string')return {purpose:p,issue:'A purpose needs a visible goal phrase or done: true.'};
  if(raw.text===undefined)return {purpose:p.active?resetPurpose(run):p};
  const text=typeof raw.text==='string'?raw.text.trim().replace(/\s+/g,' '):'';
  const norm=(s:string)=>s.toLowerCase().replace(/\s+/g,' ').trim();
  const arrival=log.findLastIndex(e=>e.kind==='engine'&&e.text.startsWith('Scene: '));
  const seen=log.slice(arrival+1).slice(-18).some(e=>e.kind!=='engine'&&norm(e.text).includes(norm(text)));
  if(text.length<12||text.length>180||text.includes('@@')||!seen)
    return {purpose:done&&p.active?resetPurpose(run):p,issue:'Record a short exact goal phrase already visible in this scene, not an internal goal or clue.'};
  if(p.active&&norm(p.active)===norm(text)&&!done)return {purpose:p};
  const previous=done?p.active??p.previous:p.previous;
  const lastPlayer=log.slice(arrival+1).findLast(e=>e.kind==='player');
  if(previous&&norm(previous)===norm(text)&&(!lastPlayer||!norm(lastPlayer.text).includes(norm(text))))
    return {purpose:done&&p.active?resetPurpose(run):p,issue:'That purpose was just closed. Offer a different direction unless the player explicitly chooses it again.'};
  if(p.active&&norm(p.active)!==norm(text)&&!done)return {purpose:p,issue:'Close the old purpose before replacing it.'};
  return {purpose:{...p,active:text,prompts:0,...(done&&p.active?{previous:p.active}:{})}};
}
