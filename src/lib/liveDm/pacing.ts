import type {LogEntry} from './referee';

/** How hard the DM pulls towards the plot. Shared by every live story, so none of them nags. */
export const REMINDER_EVERY=6;
export const PACING_RULES=`WHO LEADS
- The player sets the pace and the direction. Whatever they are doing is the scene. Let small talk, a drink, a joke or a side interest be worth having for its own sake, and do not turn it back to the plot.
- Most replies contain no pointer to the plot at all. RIGHT NOW tells you when a reminder is allowed. Even then it is optional: one passing detail, never a question, a plea or a warning.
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
    :'Reminder: not in this reply. Do not point to the plot unless the player is following it or asks what to do.';
}
