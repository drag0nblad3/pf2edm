import type {CharacterSheet,ExplorationActivity} from '../../types/pf2e';
import {formatDuration} from '../restTracking';
import {canChooseActivity,chooseActivity,type LiveGame} from './liveGame';
import {npcPresent,partyLevel,type TavernState} from './referee';

export interface SlashCommandSpec {
  name:string;
  aliases?:readonly string[];
  usage:string;
  summary:string;
}

export interface SlashContext<S extends TavernState> {
  game:LiveGame<S>;
  state:S;
  purse?:string;
}

export interface SlashOutcome<S extends TavernState> {
  state:S;
  reply?:string;
  tone?:'good'|'bad'|'plain';
  /** Set when the command already appended a canonical story log entry (e.g. travel, rest, wait). */
  alreadyLogged?:boolean;
}

export interface SlashCustomCommand<S extends TavernState> extends SlashCommandSpec {
  run(args:string,ctx:SlashContext<S>):SlashOutcome<S>;
}

export const isSlashCommand=(input:string):boolean=>input.trimStart().startsWith('/');

const EXPLORATION_ACTIVITIES:readonly ExplorationActivity[]=[
  'Avoid Notice',
  'Defend',
  'Detect Magic',
  'Follow the Expert',
  'Hustle',
  'Investigate',
  'Repeat a Spell',
  'Scout',
  'Search',
  'Solo Dancer Initiative',
  'Gladiator Performance Initiative',
  'None',
];

const BUILT_INS:readonly SlashCommandSpec[]=[
  {name:'help',aliases:['?'],usage:'/help [command]',summary:'Explain engine slash commands and list what is available.'},
  {name:'status',aliases:['party'],usage:'/status',summary:'Scene, time awake, purse, and each hero’s HP, Focus, Hero Points, activity and conditions.'},
  {name:'tasks',aliases:['todo','clues'],usage:'/tasks',summary:'Known clues, milestones, and open reminders or threads to follow up on.'},
  {name:'npcs',aliases:['factions'],usage:'/npcs',summary:'People present here with attitudes, plus faction standings.'},
  {name:'exits',usage:'/exits',summary:'Open exits from this scene with travel times.'},
  {name:'notes',usage:'/notes [search]',summary:'List pinned/recent notes or search the notebook.'},
  {name:'history',aliases:['log'],usage:'/history',summary:'Recent events recorded by the engine.'},
  {name:'remind',aliases:['note'],usage:'/remind <text>',summary:'Save a pinned reminder/task locally.'},
  {name:'done',usage:'/done <number or text>',summary:'Close an open reminder or thread.'},
  {name:'go',aliases:['travel'],usage:'/go <exit or #>',summary:'Travel immediately by an open exit without narration.'},
  {name:'rest',usage:'/rest',summary:'Take an overnight rest in a safe scene.'},
  {name:'wait',usage:'/wait <minutes>',summary:'Pass time in a safe scene (e.g. /wait 10 or /wait 1h).'},
  {name:'explore',aliases:['activity'],usage:'/explore [hero] [activity]',summary:'View or set a hero’s exploration activity.'},
];

const clean=(s:string)=>s.trim().toLowerCase();

function busyReason<S extends TavernState>(state:S,game:LiveGame<S>):string|null {
  if(state.finished)return 'This story has already ended.';
  if(state.pendingCheck)return 'Finish or cancel the pending check first.';
  if(state.lastRoll)return 'Accept or reroll the current check first.';
  if(state.pendingFight)return 'Finish the pending fight first.';
  if(game.activity?.(state))return 'Finish or decline the pending challenge first.';
  if(game.journey?.(state))return 'Finish the current journey choice first.';
  return null;
}

function parseMinutes(raw:string):number|null {
  const s=raw.trim().toLowerCase();
  if(!s)return null;
  const h=/^(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)$/.exec(s);
  if(h){const n=Math.round(Number(h[1])*60);return n>0&&n<=1440?n:null;}
  const m=/^(\d+)\s*(?:m|min|mins|minute|minutes)?$/.exec(s);
  if(m){const n=Number(m[1]);return n>0&&n<=1440?n:null;}
  return null;
}

function heroSummary(pc:CharacterSheet):string {
  const conds=(pc.persistentConditions??[]).map(c=>c.value?`${c.name} ${c.value}`:c.name);
  const focus=pc.focusPointsMax>0?` · Focus ${pc.focusPointsCurrent}/${pc.focusPointsMax}`:'';
  const act=pc.explorationActivity&&pc.explorationActivity!=='None'?` · ${pc.explorationActivity}`:'';
  const status=conds.length?` · [${conds.join(', ')}]`:'';
  return `• ${pc.name} (L${pc.level}): HP ${pc.currentHp}/${pc.maxHp}${focus} · Hero Pts ${pc.heroPoints}${act}${status}`;
}

function matchHero(party:readonly CharacterSheet[],query:string):CharacterSheet|undefined {
  const q=clean(query);
  if(!q)return undefined;
  return party.find(p=>clean(p.name)===q)
    ??party.find(p=>clean(p.name).startsWith(q))
    ??party.find(p=>clean(p.name).includes(q));
}

function matchActivity(query:string):ExplorationActivity|undefined {
  const q=clean(query);
  if(!q)return undefined;
  return EXPLORATION_ACTIVITIES.find(a=>clean(a)===q)
    ??EXPLORATION_ACTIVITIES.find(a=>clean(a).startsWith(q))
    ??EXPLORATION_ACTIVITIES.find(a=>clean(a).includes(q));
}

function availableBuiltIns<S extends TavernState>(game:LiveGame<S>):SlashCommandSpec[] {
  return BUILT_INS.filter(c=>{
    if(c.name==='exits'||c.name==='go')return !!game.openExits&&!!game.travelDirect;
    if(c.name==='rest')return !!game.restInSafety;
    if(c.name==='wait')return !!game.wait;
    if(c.name==='history')return !!game.history;
    if(c.name==='remind')return !!game.addReminder;
    if(c.name==='done')return !!game.closeReminder;
    return true;
  });
}

function appendLocal<S extends TavernState>(state:S,command:string,reply:string,tone:'good'|'bad'|'plain'='plain'):S {
  return {...state,log:[...state.log,{kind:'engine',tone,text:`> ${command}\n${reply}`,local:true}]};
}

function runBuiltIn<S extends TavernState>(name:string,args:string,ctx:SlashContext<S>):SlashOutcome<S>|null {
  const {game,state,purse}=ctx;
  const world=game.world(state);
  const custom=game.slashCommands?.()??[];
  const allSpecs=[...availableBuiltIns(game),...custom];

  if(name==='help'||name==='?'){
    const q=clean(args);
    if(q){
      const hit=allSpecs.find(c=>c.name===q||c.aliases?.includes(q));
      if(!hit)return {state,tone:'bad',reply:`No slash command named "/${q}". Type /help to see all commands.`};
      const aka=hit.aliases?.length?` (aliases: ${hit.aliases.map(a=>'/'+a).join(', ')})`:'';
      return {state,reply:`${hit.usage}${aka}\n${hit.summary}`};
    }
    const lines=[
      'Engine slash commands run locally — instant, offline, and never sent to the AI.',
      ...allSpecs.map(c=>`• ${c.usage} — ${c.summary}`),
    ];
    return {state,reply:lines.join('\n')};
  }

  if(name==='status'||name==='party'){
    const days=state.elapsedDays??0;
    const awake=formatDuration(state.restClock?.minutesSinceDailyPrep??0);
    const safe=game.safeBreak?.(state)?'Safe to rest':'Not a safe rest site';
    const header=`${game.title(state)} · ${game.subtitle(state)}\nDay ${days+1} · Awake ${awake} · ${safe}${purse?` · ${purse}`:''}\nParty (level ${partyLevel(state.party)}):`;
    return {state,reply:[header,...state.party.map(heroSummary)].join('\n')};
  }

  if(name==='tasks'||name==='todo'||name==='clues'){
    const lines:string[]=[];
    const journal=game.journal?.(state)??[];
    const open=journal.filter(n=>n.detail.includes('open')||n.pinned);
    if(open.length){
      lines.push('Open reminders & threads:');
      open.forEach((n,i)=>lines.push(`${i+1}. ${n.title}${n.text&&n.text!==n.title?` — ${n.text}`:''}${n.pinned?' [pinned]':''}`));
    }else if(!game.journal&&state.notes.length){
      lines.push('Notes & reminders:');
      state.notes.forEach((n,i)=>lines.push(`${i+1}. ${n}`));
    }
    const facts=game.facts(state);
    if(facts.length){
      lines.push(lines.length?'\nMilestones & clues:':'Milestones & clues:');
      facts.forEach(f=>lines.push(`• ${f}`));
    }
    if(!lines.length)lines.push('No active clues, milestones, or open reminders yet. Use /remind <text> to add a task.');
    return {state,reply:lines.join('\n')};
  }

  if(name==='npcs'||name==='factions'){
    const here=world.npcs.filter(n=>npcPresent(state,n.id,world));
    const lines:string[]=[];
    lines.push('People here:');
    if(here.length)here.forEach(n=>lines.push(`• ${n.name} (${n.role}) — ${state.attitudes[n.id]??'indifferent'}`));
    else lines.push('• Nobody named here.');
    const factions=game.factions?.(state)??[];
    if(factions.length){
      lines.push('\nFactions:');
      factions.forEach(f=>lines.push(`• ${f.name} — ${f.standing}`));
    }
    return {state,reply:lines.join('\n')};
  }

  if(name==='exits'){
    if(!game.openExits)return {state,tone:'bad',reply:'This scene has no travel exits.'};
    const exits=game.openExits(state);
    if(!exits.length)return {state,reply:'No exits are open right now.'};
    const lines=[
      'Open exits:',
      ...exits.map((e,i)=>`${i+1}. ${e.label} (${e.to})${e.minutes?` · ${formatDuration(e.minutes)}`:''}${e.fatigue?' · fatigue risk':''}`),
      'Use /go <number or name> to travel.',
    ];
    return {state,reply:lines.join('\n')};
  }

  if(name==='notes'){
    const q=clean(args);
    if(game.journal){
      const all=game.journal(state);
      const hits=q?all.filter(n=>clean(`${n.title} ${n.text} ${n.detail}`).includes(q)):all.slice(0,12);
      if(!hits.length)return {state,reply:q?`No notes match "${args.trim()}".`:'No notes recorded yet.'};
      const lines=hits.map((n,i)=>`${i+1}. ${n.title}${n.pinned?' [pinned]':''} — ${n.text}`);
      return {state,reply:lines.join('\n')};
    }
    const hits=q?state.notes.filter(n=>clean(n).includes(q)):state.notes;
    if(!hits.length)return {state,reply:q?`No notes match "${args.trim()}".`:'No notes recorded yet.'};
    return {state,reply:hits.map((n,i)=>`${i+1}. ${n}`).join('\n')};
  }

  if(name==='history'||name==='log'){
    const rows=game.history?.(state)??[];
    if(!rows.length)return {state,reply:'Nothing recorded in the chronicle yet.'};
    return {state,reply:rows.slice(-12).map(r=>`• ${r}`).join('\n')};
  }

  if(name==='remind'||name==='note'){
    if(!game.addReminder)return {state,tone:'bad',reply:'Reminders are not supported in this scene.'};
    const text=args.trim();
    if(!text)return {state,tone:'bad',reply:'Usage: /remind <what to follow up on>'};
    const res=game.addReminder(state,text);
    return {state:res.state,tone:res.ok?'good':'bad',reply:res.message};
  }

  if(name==='done'){
    if(!game.closeReminder)return {state,tone:'bad',reply:'Closing reminders is not supported in this scene.'};
    const query=args.trim();
    if(!query)return {state,tone:'bad',reply:'Usage: /done <number from /tasks or matching words>'};
    const res=game.closeReminder(state,query);
    return {state:res.state,tone:res.ok?'good':'bad',reply:res.message};
  }

  if(name==='go'||name==='travel'){
    if(!game.openExits||!game.travelDirect)return {state,tone:'bad',reply:'Direct travel is not available here.'};
    const blocked=busyReason(state,game);
    if(blocked)return {state,tone:'bad',reply:blocked};
    const exits=game.openExits(state);
    if(!exits.length)return {state,tone:'bad',reply:'No exits are open right now.'};
    const q=clean(args);
    if(!q)return {state,tone:'bad',reply:'Usage: /go <number or exit name>. Type /exits to see open routes.'};
    const idx=/^\d+$/.test(q)?Number(q)-1:-1;
    const hit=idx>=0&&idx<exits.length?exits[idx]
      :exits.find(e=>clean(e.to)===q||clean(e.label)===q)
      ??exits.find(e=>clean(e.label).includes(q)||clean(e.to).includes(q));
    if(!hit)return {state,tone:'bad',reply:`No open exit matches "${args.trim()}". Type /exits to list open routes.`};
    const next=game.travelDirect(state,hit.to);
    return next===state
      ?{state,tone:'bad',reply:`Could not travel to ${hit.label} right now.`}
      :{state:next,alreadyLogged:true};
  }

  if(name==='rest'){
    if(!game.restInSafety)return {state,tone:'bad',reply:'Resting is not available in this scene.'};
    const blocked=busyReason(state,game);
    if(blocked)return {state,tone:'bad',reply:blocked};
    if(!game.safeBreak?.(state))return {state,tone:'bad',reply:'This is not a safe place for an overnight rest.'};
    const next=game.restInSafety(state);
    return next===state
      ?{state,tone:'bad',reply:'Cannot rest right now.'}
      :{state:next,alreadyLogged:true};
  }

  if(name==='wait'){
    if(!game.wait)return {state,tone:'bad',reply:'Waiting is not available in this scene.'};
    const blocked=busyReason(state,game);
    if(blocked)return {state,tone:'bad',reply:blocked};
    if(!game.safeBreak?.(state))return {state,tone:'bad',reply:'You can only wait quietly in a safe scene.'};
    const mins=parseMinutes(args);
    if(!mins)return {state,tone:'bad',reply:'Usage: /wait <minutes> (e.g. /wait 10 or /wait 1h, up to 24h).'};
    const next=game.wait(state,mins);
    return next===state
      ?{state,tone:'bad',reply:'Cannot wait right now.'}
      :{state:next,alreadyLogged:true};
  }

  if(name==='explore'||name==='activity'){
    const raw=args.trim();
    if(!raw){
      const lines=[
        'Current exploration activities:',
        ...state.party.map(p=>`• ${p.name}: ${p.explorationActivity??'None'}`),
        'Usage: /explore <hero> <activity> (e.g. /explore Merisiel Search).',
      ];
      return {state,reply:lines.join('\n')};
    }
    const blocked=busyReason(state,game);
    if(blocked)return {state,tone:'bad',reply:blocked};
    // Match the longest hero prefix first so multi-word hero names work too.
    let pc:CharacterSheet|undefined;
    let rest='';
    for(const candidate of state.party){
      const lower=clean(candidate.name);
      if(clean(raw).startsWith(lower+' ')){pc=candidate;rest=raw.slice(candidate.name.length).trim();break;}
    }
    if(!pc){
      const space=raw.indexOf(' ');
      if(space<0)return {state,tone:'bad',reply:'Usage: /explore <hero> <activity>'};
      pc=matchHero(state.party,raw.slice(0,space));
      rest=raw.slice(space+1).trim();
    }
    if(!pc)return {state,tone:'bad',reply:`No hero matches "${raw.split(/\s+/)[0]}".`};
    const activity=matchActivity(rest);
    if(!activity)return {state,tone:'bad',reply:`Unknown activity "${rest}". Choices: ${EXPLORATION_ACTIVITIES.join(', ')}.`};
    if(!canChooseActivity(pc,activity,state.party))return {state,tone:'bad',reply:`${pc.name} is not eligible for ${activity} right now.`};
    const next=chooseActivity(state,pc.id,activity);
    return {state:next,tone:'good',reply:`${pc.name} is now set to ${activity}.`};
  }

  return null;
}

/** Runs an engine-only slash command locally without calling the AI. */
export function runSlashCommand<S extends TavernState>(input:string,ctx:SlashContext<S>):{state:S;handled:boolean} {
  const trimmed=input.trim();
  if(!trimmed.startsWith('/'))return {state:ctx.state,handled:false};
  const body=trimmed.slice(1).trim();
  if(!body)return {state:appendLocal(ctx.state,trimmed,'Type /help to see available engine commands.'),handled:true};
  const space=body.search(/\s/);
  const name=(space<0?body:body.slice(0,space)).toLowerCase();
  const args=space<0?'':body.slice(space+1).trim();

  const custom=ctx.game.slashCommands?.().find(c=>c.name===name||c.aliases?.includes(name));
  const outcome=custom?custom.run(args,ctx):runBuiltIn(name,args,ctx);
  if(!outcome){
    return {state:appendLocal(ctx.state,trimmed,`Unknown command "/${name}". Type /help to see engine commands.`,'bad'),handled:true};
  }
  if(outcome.alreadyLogged||!outcome.reply)return {state:outcome.state,handled:true};
  return {state:appendLocal(outcome.state,trimmed,outcome.reply,outcome.tone),handled:true};
}
