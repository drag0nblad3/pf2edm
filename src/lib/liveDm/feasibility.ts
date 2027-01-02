import {dmInterpretedEntry,listDmInterpreted} from '../compendium/contentDni';
import {lookupCompendiumFeat,lookupCompendiumSpell} from '../pf2eRulesCompendium';
import type {CharacterSheet} from '../../types/pf2e';
import {canParticipate} from '../campaigns/challengeChecks';
import type {CastOption} from '../rules/spellcasting/castOptions';
import {ALL_SKILLS} from '../pf2eRules';
import {castable} from './supplies';
import {words} from './notebook';
import type {LogEntry} from './referee';
import {ownsInterpretedFeat} from './socialInterpretation';
import {effectiveSpellRank} from '../rules/integration/spellChecks';

/** How the DM judges what a hero tries, and what it is told about each hero so the judgement is fair. Shared by every live story. */
export const FEASIBILITY_RULES=`CAN THEY DO IT?
Before you narrate anything a hero tries, decide which of these it is, from the hero's line, the place and what has already happened. Do this silently.
- Trivial for this party: narrate briefly without a roll or battle. Keep required costs and secrets. Warn before overwhelming danger and offer a viable route. Never gate progress on extreme odds.
- Uncertain: it could go either way and it matters. Request a check. easy means the approach or tools suit it well, standard is a fair attempt, hard is a long shot, extreme is barely possible. A clever idea or the right tool lowers it one step; bad conditions raise it one.
- Needs something: a spell, item, tool, language or training. Look for it on the hero's line. If they have it, go on. If not, it cannot be done that way. Never lend a hero something that is not listed, though they may find, buy or borrow ordinary things in the scene.
- Too big for one step: a plan with several parts. Play the first part, then stop.
- Impossible: beyond what this hero could do at their level, or contrary to what is established. No check, however well it is argued.
LIMITS. Heroes are capable people bound by the Pathfinder rules, not by what sounds impressive.
- Anything beyond an ordinary body needs a listed spell, feat or item that does exactly that: flying, vanishing, reading minds, breaking stone barehanded, catching arrows, killing with one blow, being in two places. A high roll does not replace it, and a spell or feat does only what its rules say.
- Bodies: a standing leap covers about 10 feet, or 15 with a Speed of 30 or more. A running jump is an Athletics check and never goes farther than the hero's Speed. Falls hurt. Climbing and swimming are slow.
- Words have limits too. A check can win a hearing, a favour or a doubt. It cannot make people act against their nature, give away what they hold dear, or forget what they saw.
- Against a present NPC, name its id in npc and set action to lie, make-impression or coerce when applicable.
- Perception checks: set "action":"seek" for searching or "sense-motive" for reading someone. Otherwise omit action.
- Below budget, narrate minor opposition without tactical combat. Never invent casualties, rewards or damage. Warn and offer escape above budget. No surprise kills.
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

/** Only what can be cast now: a spellbook is not a prepared spell. Scrolls and wands are listed with the gear. */
function spellsOf(pc:CharacterSheet,readyOptions:readonly CastOption[]):string[] {
  const options=readyOptions.filter(o=>!dmInterpretedEntry(o.spell.publishedSpellSourceId,o.spell.name)),names=(rows:readonly CastOption[])=>[...new Set(rows.map(o=>o.spell.name))],out:string[]=[];
  const cantrips=names(options.filter(o=>o.kind==='cantrip'));
  if(cantrips.length)out.push('cantrips: '+listed(cantrips,10));
  const ready=options.filter(o=>o.kind==='prepared'&&!o.bondedRecall);
  if(ready.length)out.push('prepared: '+listed(ready.map(o=>`${o.spell.name} (rank ${o.spell.rank}${o.remaining>1?', ×'+o.remaining:''})`),12));
  const ranks=new Map<number,{free:number;names:string[]}>();
  for(const o of options)if(o.kind==='spontaneous')for(const r of o.ranks)if(r.free>0){const row=ranks.get(r.rank)??{free:r.free,names:[]};ranks.set(r.rank,{free:Math.max(row.free,r.free),names:[...new Set([...row.names,o.spell.name])]});}
  for(const [rank,row] of [...ranks].sort((a,b)=>a[0]-b[0]))out.push(`rank ${rank} (${row.free} left, any of): ${listed(row.names,10)}`);
  const innate=names(options.filter(o=>o.kind==='innate'||o.kind==='item')),staff=names(options.filter(o=>o.kind==='staff'));
  if(innate.length)out.push('innate: '+listed(innate,8));
  if(staff.length)out.push(`staff (${pc.daily?.staff?.charges??0} charges): ${listed(staff,8)}`);
  if(pc.focusSpells?.length)out.push(`focus (${pc.focusPointsCurrent??0} of ${pc.focusPointsMax??0} points left): ${listed(pc.focusSpells.map(s=>s.name),6)}`);
  const caster=(pc.spellcasters??[]).filter(c=>c.castingType==='prepared'&&c.preparationAccess==='known'),have=new Set(options.map(o=>o.spell.name));
  const book=[...new Set(caster.flatMap(c=>c.spells).filter(x=>!have.has(x.name)).map(x=>x.name))];
  if(book.length)out.push('known but not ready today: '+listed(book,8));
  return out;
}
function gearOf(pc:CharacterSheet):string[] {
  const left=new Map<string,number>();
  for(const i of pc.inventory??[])if(i.quantity>0)left.set(i.name,(left.get(i.name)??0)+i.quantity);
  if(!pc.inventory?.length)for(const name of [...(pc.weapons??[]).map(w=>w.name),...(pc.equipment??[])])left.set(name,1);
  for(const c of pc.consumables??[])left.set(c.name,Math.max(0,c.quantity-(c.usedThisSession??0)));
  return [...left].filter(([,n])=>n>0).map(([name,n])=>n>1?`${name} ×${n}`:name);
}
/** Everybody has these, or they only matter once somebody reaches for them. */
const ORDINARY=/^(backpack|bedroll|torch|rations|waterskin|spellbook|writing set|soap|chalk|arrows|bolts|sling bullets|.*clothing|adventurer['’]s kit|shield boss)$/i;
/** Who a hero is at a glance: what they are best at, what is ready, and what sets them apart. Counts and limits stay on the full sheet. */
function highlightsOf(pc:CharacterSheet,first:string,ready:readonly CastOption[],interpreted:readonly string[]):string {
  const skills=ALL_SKILLS.filter(s=>(pc.skills?.[s.key]?.profRank??0)>0).map(s=>({name:s.label as string,n:pc.skills![s.key]!.modifier})).sort((a,b)=>b.n-a.n),best=skills.slice(0,3),rest=skills.slice(3);
  const spells=[...new Set(ready.filter(o=>!['scroll','wand'].includes(o.kind)&&!dmInterpretedEntry(o.spell.publishedSpellSourceId,o.spell.name)).sort((a,b)=>Number(a.kind==='cantrip')-Number(b.kind==='cantrip')||b.spell.rank-a.spell.rank).map(o=>o.spell.name))];
  const armor=new Set((pc.inventory??[]).filter(i=>i.category==='armor').map(i=>i.name));
  const gear=gearOf(pc).filter(name=>{const plain=name.replace(/ ×\d+$/,'');return !ORDINARY.test(plain)&&!armor.has(plain);});
  const feats=[...new Set((pc.feats??[]).filter(f=>f.category!=='Class'&&f.category!=='Feature').map(f=>f.name))].filter(n=>!interpreted.includes(n));
  // The usual Speed and sight go without saying.
  return [first.replace(' Speed 25 ft, normal vision.','').replace(' Speed 25 ft,','').replace(', normal vision.','.')+' [highlights]',
    `  Best at: ${[...best.map(s=>`${s.name} ${signed(s.n)}`),`Perception ${signed(pc.perception)}`].join(', ')}.${rest.length?` Also trained: ${rest.map(s=>s.name).join(', ')}.`:''}${pc.lores?.length?` Lore: ${listed(pc.lores.map(l=>l.name.replace(/ Lore$/,'')),8)}.`:''}`,
    ...(spells.length?[`  Ready spells: ${listed(spells,7)}.`]:[]),
    ...(gear.length?[`  Gear: ${listed(gear,7)}.`]:[]),
    ...(feats.length||interpreted.length?[`  Known for: ${[...interpreted.map(n=>n+' (DM Interpreted)'),...(feats.length?[listed(feats,3)]:[])].join(', ')}.`]:[]),
  ].join('\n');
}
/** The full sheet is for whoever is acting: they spoke, were named, or something only the full sheet tells about came up. */
function inPlay(pc:CharacterSheet,highlights:string,interpreted:readonly string[],focus:Focus):boolean {
  if(!canParticipate(pc))return false;
  const first=words(pc.name)[0];
  if(focus.heroes.includes(pc.id)||focus.heroes.includes(pc.name)||first&&focus.said.has(first))return true;
  const shown=new Set(words(highlights)),owned=[...gearOf(pc),...(pc.feats??[]).map(f=>f.name),...(pc.focusSpells??[]).map(s=>s.name),...(pc.spellcasters??[]).flatMap(c=>c.spells.map(s=>s.name)),...(pc.lores??[]).map(l=>l.name.replace(/ Lore$/,''))];
  return owned.flatMap(words).some(w=>w.length>3&&!shown.has(w)&&focus.said.has(w))||interpreted.flatMap(words).some(w=>w.length>3&&focus.said.has(w));
}
/** What the last two messages from the player, and anything the engine answered since, were about. */
export interface Focus {heroes:readonly string[];said:ReadonlySet<string>}
export function focusOf(log:readonly LogEntry[],extra=''):Focus {
  const asked=log.flatMap((e,i)=>e.kind==='player'?[i]:[]).slice(-2),from=asked[0]??log.length;
  const rows=log.slice(from).filter(e=>e.kind!=='dm');
  return {heroes:rows.flatMap(e=>e.kind==='player'?[e.hero,...(e.heroId?[e.heroId]:[])]:[]),said:new Set(words(rows.map(e=>e.text).join(' ')+' '+extra))};
}
/** Everything the DM needs to judge an attempt, on a few short lines. */
function heroProfile(pc:CharacterSheet,focus?:Focus){
  const ready=castable(pc);
  const trained=ALL_SKILLS.filter(s=>(pc.skills?.[s.key]?.profRank??0)>0).map(s=>`${s.label} ${signed(pc.skills![s.key]!.modifier)}`);
  const lores=(pc.lores??[]).map(l=>`${l.name} ${signed(l.modifier)}`),spells=spellsOf(pc,ready),conditions=(pc.persistentConditions??[]).map(c=>c.name);
  const interpreted=new Map<string,string>(),mechanics=new Set<string>();
  const mentioned=(name:string)=>!focus||words(name).some(w=>w.length>3&&focus.said.has(w));
  for(const e of listDmInterpreted().filter(e=>e.id.startsWith('feats:'))){
    if(e.mechanic==='notice'){if(ownsInterpretedFeat(pc,e))mechanics.add('notice');continue;}
    if(!ownsInterpretedFeat(pc,e))continue;
    const rule=lookupCompendiumFeat(e.name);
    if(rule?.sourceId===e.id){
      if(e.mechanic)mechanics.add(e.mechanic);
      interpreted.set(e.id,mentioned(e.name)?`${e.name} [${e.id}]: ${rule.d} Boundary: ${e.guidance}`:`${e.name} [${e.id}]: Boundary: ${e.guidance}`);
    }
  }
  for(const o of ready){
    const e=dmInterpretedEntry(o.spell.publishedSpellSourceId,o.spell.name),rule=e&&lookupCompendiumSpell(e.name);
    if(e&&rule?.sourceId===e.id&&!interpreted.has(e.id)){
      const ranks=ready.filter(c=>c.spell.publishedSpellSourceId===e.id).flatMap(c=>c.ranks.length?c.ranks.filter(r=>r.free>0).map(r=>r.rank):[effectiveSpellRank(c.spell,pc.level)]);
      const limits=[`casting: ${rule.a}`,rule.rng&&'range: '+rule.rng,rule.tg&&'targets: '+rule.tg,rule.du&&'duration: '+rule.du,rule.su&&'sustained',`ready rank(s): ${[...new Set(ranks)].sort((a,b)=>a-b).join(', ')}`].filter(Boolean).join('; ');
      interpreted.set(e.id,mentioned(e.name)?`${e.name} [${e.id}] (${limits}): ${rule.d} Boundary: ${e.guidance}`:`${e.name} [${e.id}] (${limits}): Boundary: ${e.guidance}`);
    }
  }
  const full=[
    `- ${pc.name}, ${pc.ancestry} ${pc.className} ${pc.level}, ${pc.currentHp}/${pc.maxHp} HP${canParticipate(pc)?(pc.explorationActivity?', '+pc.explorationActivity:''):', cannot act'}${conditions.length?', '+conditions.join(', '):''}. Speed ${pc.speedFt} ft, ${pc.vision} vision. Speaks ${listed(pc.languages??['Common'],8)}.`,
    `  Trained: ${[...trained,...lores].join(', ')||'nothing'}. Perception ${signed(pc.perception)}.`,
    ...(spells.length?[`  Spells: ${spells.join('; ')}.`]:['  No ordinary spells ready.']),
    `  Carries: ${listed(gearOf(pc),24)||'nothing'}.`,
    ...(interpreted.size?['  DM Interpreted (narrative only): '+[...interpreted.values()].join(' | ')]:[]),
    ...(pc.feats?.length?[`  Feats: ${listed(pc.feats.map(f=>f.name),16)}.`]:[]),
  ].join('\n');
  const names=[...interpreted.values()].map(row=>row.slice(0,row.indexOf(' ['))),first=full.slice(0,full.indexOf('\n'));
  const highlights=highlightsOf(pc,first,ready,names),short=!!focus&&!inPlay(pc,highlights,names,focus)&&highlights.length<full.length;
  return {text:short?highlights:full,short,first,interpreted:interpreted.size>0,interpretMechanics:mechanics,casts:ready.some(o=>o.kind!=='cantrip')};
}
export const heroLine=(pc:CharacterSheet)=>heroProfile(pc).text;
/** With a focus, heroes who are not acting get highlights instead of their full sheet. */
export function partyProfile(party:readonly CharacterSheet[],focus?:Focus){
  const profiles=party.map(pc=>heroProfile(pc,focus));
  const note=profiles.some(p=>p.short)?'\nHeroes marked [highlights] have more than is shown, and the full sheet comes when they act. Never say they lack something; if it matters, ask who does it and how.':'';
  const interpretMechanics=new Set<string>();
  for(const p of profiles)for(const m of p.interpretMechanics)interpretMechanics.add(m);
  return {text:profiles.map(p=>p.text).join('\n')+note,/** Who they are and how they are doing, without what they can do. */brief:profiles.map(p=>p.first).join('\n'),
    interpreted:profiles.some(p=>p.interpreted),interpretMechanics,casts:profiles.some(p=>p.casts)};
}
/** Whether this hero may attempt a check at all. */
export function canTry(pc:CharacterSheet,check:{skill:string;trained?:boolean}):boolean {
  if(!canParticipate(pc))return false;
  if(check.skill==='perception')return true;
  // The shared challenge resolver needs a skill record even for an untrained attempt.
  const skill=pc.skills?.[check.skill as keyof CharacterSheet['skills']];
  return !!skill&&(!check.trained||skill.profRank>0);
}
