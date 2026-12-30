import type {CharacterSheet} from '../../types/pf2e';
import {canParticipate} from '../campaigns/challengeChecks';
import {ALL_SKILLS} from '../pf2eRules';

/** How the DM judges what a hero tries, and what it is told about each hero so the judgement is fair. Shared by every live story. */
export const FEASIBILITY_RULES=`CAN THEY DO IT?
Before you narrate anything a hero tries, decide which of these it is, from the hero's line, the place and what has already happened. Do this silently.
- Simple: anyone could. It just happens. No check.
- Uncertain: it could go either way and it matters. Request a check. easy means the approach or tools suit it well, standard is a fair attempt, hard is a long shot, extreme is barely possible. A clever idea or the right tool lowers it one step; bad conditions raise it one.
- Needs something: a spell, item, tool, language or training. Look for it on the hero's line. If they have it, go on. If not, it cannot be done that way. Never lend a hero something that is not listed, though they may find, buy or borrow ordinary things in the scene.
- Too big for one step: a plan with several parts. Play the first part, then stop.
- Impossible: beyond what this hero could do at their level, or contrary to what is established. No check, however well it is argued.
LIMITS. Heroes are capable people bound by the Pathfinder rules, not by what sounds impressive.
- Anything beyond an ordinary body needs a listed spell, feat or item that does exactly that: flying, vanishing, reading minds, breaking stone barehanded, catching arrows, killing with one blow, being in two places. A high roll does not replace it, and a spell or feat does only what its rules say.
- Bodies: a standing leap covers about 10 feet, or 15 with a Speed of 30 or more. A running jump is an Athletics check and never goes farther than the hero's Speed. Falls hurt. Climbing and swimming are slow.
- Words have limits too. A check can win a hearing, a favour or a doubt. It cannot make people act against their nature, give away what they hold dear, or forget what they saw.
- Fighting, wounding or killing is settled by a fight, never by description or a single check. No surprise kills.
TIME. One message covers one stretch of action, and everybody else is moving too.
- In a tense moment a hero gets a few seconds: about three quick acts, such as move up to their Speed, draw something and speak. Someone in the way can react before a longer plan is finished.
- Realistic lengths: a try at a lock, seconds; searching a room properly, several minutes; treating wounds, 10 minutes; reading a ledger, an hour; making an item, days; a night's rest, 8 hours. Say when time passes, and let the world use it.
- If the player packs too much into one message, or does something slow in an instant, play what fits, stop there, and say what is still to do.
When the answer is no, say why in one short sentence before the attempt costs anything, and mention what is close and possible, if anything is. Do not scold and do not play out a failure.
When an act has an obvious price the hero would see coming (it starts a fight, breaks a law, burns a friend), let them see it and give the player a chance to think again, once. If they still mean it, it happens.
What the player states about other people, the place or the past is an attempt or a belief, not a fact. "I find a key" means they search.
If several heroes act, judge each one. If the player says "the party", use whoever is best suited.
Add "trained":true to a check that needs training, such as picking a lock, disabling a device, treating wounds, forging papers, deciphering a text or identifying magic. The engine then allows only trained heroes.
An Adventurer's Kit holds a bedroll, chalk, flint and steel, 50 feet of rope, rations, soap, torches and a waterskin.`;

const listed=(rows:readonly string[],max:number)=>rows.length>max?rows.slice(0,max).join(', ')+` and ${rows.length-max} more`:rows.join(', ');
const signed=(n:number)=>(n<0?'':'+')+n;

function spellsOf(pc:CharacterSheet):string[] {
  const names=new Set<string>(),out:string[]=[],cantrips:string[]=[];
  for(const c of pc.spellcasters??[]){
    for(const s of c.spells??[])if(s.isCantrip||s.rank===0)cantrips.push(s.name);
    for(const [rank,max] of Object.entries(c.slotsMax??{})){
      const left=Math.max(0,(max??0)-((c.slotsUsed as Record<string,number>|undefined)?.[rank]??0)),known=[...new Set((c.spells??[]).filter(s=>!s.isCantrip&&s.rank===Number(rank)).map(s=>s.name))];
      if(max&&known.length&&!names.has(c.name+rank)){names.add(c.name+rank);out.push(`rank ${rank} (${left} of ${max} casts left): ${listed(known,10)}`);}
    }
  }
  if(cantrips.length)out.unshift('cantrips: '+listed([...new Set(cantrips)],10));
  if(pc.focusSpells?.length)out.push(`focus (${pc.focusPointsCurrent??0} of ${pc.focusPointsMax??0} points left): ${listed(pc.focusSpells.map(s=>s.name),6)}`);
  return out;
}
function gearOf(pc:CharacterSheet):string[] {
  const left=new Map<string,number>();
  for(const i of pc.inventory??[])if(i.quantity>0)left.set(i.name,(left.get(i.name)??0)+i.quantity);
  if(!pc.inventory?.length)for(const name of [...(pc.weapons??[]).map(w=>w.name),...(pc.equipment??[])])left.set(name,1);
  for(const c of pc.consumables??[])left.set(c.name,Math.max(0,c.quantity-(c.usedThisSession??0)));
  return [...left].filter(([,n])=>n>0).map(([name,n])=>n>1?`${name} ×${n}`:name);
}
/** Everything the DM needs to judge an attempt, on a few short lines. */
export function heroLine(pc:CharacterSheet):string {
  const trained=ALL_SKILLS.filter(s=>(pc.skills?.[s.key]?.profRank??0)>0).map(s=>`${s.label} ${signed(pc.skills![s.key]!.modifier)}`);
  const lores=(pc.lores??[]).map(l=>`${l.name} ${signed(l.modifier)}`),spells=spellsOf(pc),conditions=(pc.persistentConditions??[]).map(c=>c.name);
  return [
    `- ${pc.name}, ${pc.ancestry} ${pc.className} ${pc.level}, ${pc.currentHp}/${pc.maxHp} HP${canParticipate(pc)?'':', cannot act'}${conditions.length?', '+conditions.join(', '):''}. Speed ${pc.speedFt} ft, ${pc.vision} vision. Speaks ${listed(pc.languages??['Common'],8)}.`,
    `  Trained: ${[...trained,...lores].join(', ')||'nothing'}. Perception ${signed(pc.perception)}.`,
    ...(spells.length?[`  Spells: ${spells.join('; ')}.`]:['  No spells.']),
    `  Carries: ${listed(gearOf(pc),24)||'nothing'}.`,
    ...(pc.feats?.length?[`  Feats: ${listed(pc.feats.map(f=>f.name),16)}.`]:[]),
  ].join('\n');
}
/** Whether this hero may attempt a check at all. */
export function canTry(pc:CharacterSheet,check:{skill:string;trained?:boolean}):boolean {
  return canParticipate(pc)&&(!check.trained||check.skill==='perception'||(pc.skills?.[check.skill as keyof CharacterSheet['skills']]?.profRank??0)>0);
}
