import {distinct,sameName,words} from './notebook';
import type {LogEntry,TavernState} from './referee';
import {speechLine,type Speech} from './speech';
import type {StoryNpc} from './tavernStory';

/**
 * What the game remembers by itself. The referee already announces everything that happens, so this files those
 * lines by place and person, and keeps track of whom the party has met. None of it depends on the DM taking notes.
 */
export const DEED_KINDS=['scene','clue','milestone','fight','challenge','bond','loot','rest','check','decision','other'] as const;
export type DeedKind=typeof DEED_KINDS[number];
export interface Deed {turn:number;scene:string;kind:DeedKind;text:string;/** Keys of the people it concerns. */who?:string[]}
export interface Acquaintance {
  name:string;
  /** Somebody the DM made up. Campaign people are known by their own id. */
  invented?:true;
  scene:string;turn:number;
  /** The manner this person was given when they first spoke. */
  manner?:Speech;
  said?:string;
}
export interface Chronicle {
  /** How much of the log has been filed, and which scene that point was in. */
  upto:number;scene:string;
  /** The turn it was begun; an older save starts late. */
  since:number;
  deeds:Deed[];people:Record<string,Acquaintance>;
}
/** Where play stands, as the story describes it. */
export interface Setting {
  turn:number;scene:string;npcs:readonly StoryNpc[];
  /** The manner offered to the DM for the next stranger when it wrote its last reply. */
  stranger?:Speech;
  /** Whom the challenge that just ended was about. */
  rival?:string;
  /** Which scene an arrival line belongs to. */
  arrival?(text:string):string|undefined;
}
const MAJOR=300,MINOR=60,CAST=160;
const minor=(d:Deed)=>d.kind==='check'||d.kind==='loot'||d.kind==='other'||d.kind==='rest'||d.kind==='scene';
const clip=(s:string,n:number)=>{const t=s.trim().replace(/\s+/g,' ');return t.length<=n?t:t.slice(0,n-1).replace(/\s+\S*$/,'')+'…';};

/** The referee's own wording tells what kind of event a line is. Null for lines that only matter at the table. */
export function deedKind(text:string):DeedKind|null {
  if(/^Session \d+ (ended|begins)|^Downtime ends|^Each hero gains \d+ XP/.test(text)||/^.{1,80}? (rolls [A-Z]|rerolls with a Hero Point|Aids:)|^(Taken back, |That has already failed|As things stand)/.test(text))return null;
  if(text.startsWith('Decision: ')||text.startsWith('Settled early: '))return 'decision';
  if(text.startsWith('Learned: '))return 'clue';
  if(text.startsWith('Milestone: '))return 'milestone';
  if(text.startsWith('Scene: '))return 'scene';
  if(/^The party (won|lost) the fight/.test(text))return 'fight';
  if(/ is now (hostile|unfriendly|indifferent|friendly|helpful)\.$/.test(text))return 'bond';
  if(/^(Found|Received): /.test(text))return 'loot';
  if(/^The party sleeps|^\d+ day\(s\) pass/.test(text))return 'rest';
  if(/: (success|it goes badly)\. /.test(text))return 'challenge';
  return 'other';
}
/** A promise in the player's own words. Kept strict, so that an oath at a card table is not filed as a debt. */
const VOW=/\b(?:i|we)(?:'ll| will| do)?\s+(?:promise|vow)\b|\b(?:i|we)\s+swear\s+(?:to|that)\b|\byou have (?:my|our) word\b|\bgive you (?:my|our) word\b|\b(?:i|we)\s+owe you\b/i;
export const vowIn=(text:string):string|undefined=>text.replace(/[’‘]/g,"'").split(/(?<=[.!?])\s+|\n/).find(s=>VOW.test(s)&&!s.trim().endsWith('?'));

const npcNamed=(npcs:readonly StoryNpc[],speaker:string)=>{const s=speaker.toLowerCase();return npcs.find(n=>n.name.toLowerCase()===s||n.name.split(' ')[0].toLowerCase()===s);};
const keyOf=(name:string)=>'~'+name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-');
/** "Guard" or "the old woman" means somebody different in every town. */
export const nameless=(name:string)=>distinct(name).length===0;
/** A first name counts however it is typed. The rest of a name may be an ordinary word, so it counts only with its capital. */
const saidIn=(text:string,name:string)=>{
  const [first,...rest]=name.split(/\s+/).filter(w=>w&&distinct(w).length>0).map(w=>w.replace(/[^\p{L}\p{N}'-]/gu,''));
  const has=(w:string,flags:string)=>new RegExp(`(?<![\\p{L}\\p{N}])${w}(?![\\p{L}\\p{N}])`,'u'+flags).test(text);
  return !!first&&(has(first,'i')||rest.some(w=>/^\p{Lu}/u.test(w)&&has(w,'')));
};

export const newChronicle=(scene:string):Chronicle=>({upto:0,since:0,scene,deeds:[],people:{}});
/** Files everything new in the log. Safe to call at any time: what has been filed is never filed twice. */
export function remember<S extends TavernState>(before:S,after:S,at:Setting):{state:S;vows:{text:string;hero:string}[]} {
  const old=after.chronicle,first=!old;
  // An older save starts with whatever its log still shows. Where its first lines took place is unknown once it has moved.
  let scene=old?.scene??(after.log.some(e=>e.kind==='engine'&&e.text.startsWith('Scene: '))?'':at.scene);
  const people={...old?.people},deeds=[...old?.deeds??[]],vows:{text:string;hero:string}[]=[],turn=at.turn;
  const heroes=new Set(after.party.flatMap(p=>[p.name.toLowerCase(),p.name.split(' ')[0].toLowerCase()]));
  const concerned=(text:string)=>[...at.npcs.filter(n=>saidIn(text,n.name)).map(n=>n.id),...Object.entries(people).filter(([,p])=>p.invented&&saidIn(text,p.name)).map(([k])=>k)];
  const file=(kind:DeedKind,text:string,who:readonly string[]=[])=>{
    const all=[...new Set([...who,...concerned(text)])];
    deeds.push({turn,scene,kind,text:clip(text,kind==='fight'?420:220),...(all.length?{who:all}:{})});
  };
  const roll=before.lastRoll;
  if(roll&&!after.lastRoll){
    const hero=after.party.find(p=>p.id===roll.heroId)?.name??'A hero',won=roll.degree==='success'||roll.degree==='criticalSuccess';
    file('check',`${hero} tried ${roll.check.skill}: "${roll.check.reason}". ${won?'It worked.':'It failed.'}`,roll.check.npc?[roll.check.npc]:[]);
  }
  const from=Math.min(old?.upto??0,after.log.length),spoke=after.log.findLastIndex(e=>e.kind==='player'),reply=after.log.findIndex((e,i)=>i>=from&&i>spoke&&e.kind==='dm');
  after.log.slice(from).forEach((e,i)=>{
    if(e.kind==='engine'){
      if(e.local)return;
      const kind=deedKind(e.text);
      if(kind==='scene')scene=at.arrival?.(e.text)??at.scene;
      if(kind)file(kind,e.text,kind==='challenge'&&at.rival?[at.rival]:[]);
      return;
    }
    if(e.kind==='player'){const vow=!first&&vowIn(e.text);if(vow)vows.push({text:clip(vow,200),hero:e.hero});return;}
    let manner=from+i===reply?at.stranger:undefined;
    for(const m of e.text.matchAll(/^\s*\[([^\]\n]{1,60})\]\s*(.*)$/gm)){
      const name=m[1].trim(),npc=npcNamed(at.npcs,name);
      if(!npc&&(heroes.has(name.toLowerCase())||/^the (party|heroes)$/i.test(name)))continue;
      let key=npc?.id??Object.entries(people).find(([,p])=>p.invented&&(nameless(name)?p.scene===scene&&p.name.toLowerCase()===name.toLowerCase():sameName(p.name,name)))?.[0];
      if(!key)key=nameless(name)?keyOf(name+' '+scene):keyOf(name);
      const known=people[key],fresh=!npc&&!known?manner:undefined;
      // Only one manner was on offer, so only the first newcomer can have been given it.
      if(fresh)manner=undefined;
      people[key]={...known,name:npc?.name??(known&&known.name.length>=name.length?known.name:name),...(npc?{}:{invented:true as const}),scene,turn,...(fresh?{manner:fresh}:{}),said:clip(m[2],110)};
    }
  });
  const spare=new Set(deeds.filter(minor).slice(0,-MINOR)),cast=Object.entries(people);
  const kept=cast.length<=CAST?people:Object.fromEntries(cast.filter(([,p])=>!p.invented).concat(cast.filter(([,p])=>p.invented).sort((a,b)=>b[1].turn-a[1].turn).slice(0,CAST)));
  return {vows,state:{...after,chronicle:{upto:after.log.length,since:old?.since??turn,scene:at.scene,deeds:deeds.filter(d=>!spare.has(d)).slice(-MAJOR),people:kept}}};
}
/** The log is trimmed after a write-up; what was filed stays filed. */
export const shiftChronicle=(c:Chronicle|undefined,drop:number):Chronicle|undefined=>c&&{...c,upto:Math.max(0,c.upto-drop)};

/** Somebody's words say more than the weather: the last thing said, or else how the passage began. */
const gist=(text:string)=>text.split('\n').findLast(l=>/^\s*\[[^\]]+\]/.test(l))??text;
/** Play that has left the conversation but is not in any recap yet, boiled down to what was said, done and decided. */
export function bridge(log:readonly LogEntry[],from:number,to:number,budget=1100):string[] {
  const rows:string[]=[];let used=0;
  for(const e of log.slice(Math.max(0,from),Math.max(0,to)).reverse()){
    if(e.kind==='engine'&&e.local)continue;
    const row=e.kind==='player'?`${e.hero}: ${clip(e.text,120)}`:e.kind==='engine'?clip(e.text,120):`DM: ${clip(gist(e.text),90)}`;
    if(used+row.length>budget)break;
    used+=row.length+1;rows.unshift('- '+row);
  }
  return rows;
}
/** Turns still covered by the conversation itself. */
export const IN_VIEW=8;
export interface Lookback {
  scene:string;turn:number;here:readonly string[];text:string;
  /** Words that name each scene already visited. */
  places?:Record<string,string>;
}
/** Earlier events that touch this place, the people in it, or whoever and whatever is being talked about. */
export function recordLines(c:Chronicle|undefined,m:Lookback,limit=6):string[] {
  if(!c)return [];
  const said=new Set(words(m.text)),named=Object.entries(c.people).filter(([,p])=>!nameless(p.name)&&saidIn(m.text,p.name)).map(([k])=>k),who=new Set([...m.here,...named]);
  const spoken=new Set(Object.entries(m.places??{}).filter(([,name])=>{const own=distinct(name);return own.length>0&&own.every(w=>said.has(w));}).map(([id])=>id));
  return c.deeds.map((d,i)=>({d,i,score:d.turn>m.turn-IN_VIEW||d.kind==='clue'||d.kind==='scene'||d.kind==='rest'?0
    :(d.who?.some(w=>who.has(w))?3:0)+(d.scene===m.scene||spoken.has(d.scene)?2:0)}))
    .filter(x=>x.score>0).map(x=>({...x,score:x.score+(minor(x.d)?0:1.5)})).sort((a,b)=>b.score-a.score||b.i-a.i).slice(0,limit).sort((a,b)=>a.i-b.i)
    .map(({d})=>`- ${d.scene!==m.scene&&m.places?.[d.scene]?`(${m.places[d.scene]}) `:''}${d.text}`);
}
/** People the DM made up, with the manner they were given, when they are around or being talked about. */
export function inventedLines(c:Chronicle|undefined,m:Lookback,limit=3):string[] {
  if(!c)return [];
  return Object.values(c.people).filter(p=>p.invented&&(p.scene===m.scene&&p.turn>m.turn-12||!nameless(p.name)&&saidIn(m.text,p.name)))
    .sort((a,b)=>b.turn-a.turn).slice(0,limit)
    .map(p=>`- ${p.name}${p.scene===m.scene?'':`, last seen ${m.places?.[p.scene]?'at '+m.places[p.scene]:'elsewhere'}`}. ${p.manner?speechLine(p.manner):''}${p.turn<=m.turn-IN_VIEW&&p.said?` Last said: ${p.said}`:''}`.trim());
}
/** Campaign people who are being talked about but are somewhere else. */
export function absentLines(c:Chronicle|undefined,m:Lookback,everyone:readonly StoryNpc[],attitudes:TavernState['attitudes'],limit=4):string[] {
  return everyone.filter(n=>!m.here.includes(n.id)&&saidIn(m.text,n.name)).slice(0,limit).map(n=>{
    const met=c?.people[n.id];
    return `- ${n.name}, ${n.role}. ${met?`${attitudes[n.id]} to the party, last seen ${m.places?.[met.scene]?'at '+m.places[met.scene]:'elsewhere'}`:'No conversation with the party on record'}. Not here now.`;
  });
}
/** The story so far for the player and for recaps: only what was announced at the table. */
export const historyLines=(c:Chronicle|undefined,since=-Infinity):string[]=>(c?.deeds??[]).filter(d=>d.turn>=since&&d.kind!=='check'&&d.kind!=='other').map(d=>d.text);
