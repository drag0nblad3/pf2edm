/**
 * The DM's long-term memory. Everything worth keeping is saved here for good; each reply is sent only the few
 * notes that bear on the moment. Choosing them is plain code, so remembering costs no extra AI calls.
 */
export const NOTE_KINDS=['person','place','faction','item','promise','thread','fact','recap','chapter'] as const;
export type NoteKind=typeof NOTE_KINDS[number];
export interface Note {
  id:string;kind:NoteKind;title:string;text:string;
  /** Lower-case words that should bring this note back: names, places, objects, themes. */
  tags:string[];
  /** 3 turns the campaign, 2 matters later, 1 is colour. */
  weight:1|2|3;
  /** Open threads and promises keep nudging the DM until closed. */
  open:boolean;
  scene:string;turn:number;
  /** Pinned by the player: always sent. */
  pinned?:boolean;
}
export type Notebook=readonly Note[];
export interface Moment {
  /** What is being talked about: the last few messages. */
  text:string;
  /** Names and ids in play: people here, the place, the scene's own tags. */
  present:readonly string[];
  scene:string;turn:number;
  /** The player's newest message, which counts for more than older talk. */
  latest?:string;
}
const STOP=new Set('about after again all also and any are ask back because been before but can come could did does for from get give goes going had has have her here him his how into its just know like look make man more not now off one only our out over party say says see she some take tell than that the their them then there they this through too under want was way well went were what when where which who will with would you your'.split(' '));
/** Words worth matching, with the commonest endings folded so "smugglers" finds "smuggler". */
export const words=(text:string):string[]=>[...new Set((text.toLowerCase().normalize('NFKD').match(/[a-z0-9]{3,}/g)??[]).filter(w=>!STOP.has(w)).map(w=>w.length>3?w.replace(/(ies)$/,'y').replace(/(?<!s)s$/,''):w))];
const slug=(s:string)=>s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)||'note';
const clip=(v:unknown,n:number)=>typeof v==='string'?v.trim().replace(/\s+/g,' ').slice(0,n):'';

/** Words that describe a person without naming them. */
export const NAME_FILLER=new Set('old young captain sergeant guard sailor merchant voice man woman boy girl child innkeeper barkeep bartender farmer soldier traveller traveler stranger lady lord master mistress mother father brother sister priest clerk driver fisherman fisherwoman crowd another first second third tall short hooded elderly worker villager messenger patron servant cook smith miner hunter scout dwarf elf human gnome goblin halfling orc dame sir saint doctor miss mister madam marshal warden mayor'.split(' '));
export const distinct=(name:string)=>words(name).filter(w=>!NAME_FILLER.has(w));
/** "Fenn", "Old Fenn" and "Fenn Marsh" are one person; "Tom Reed" and "Anna Reed" are two. */
export function sameName(a:string,b:string):boolean {
  const x=distinct(a),y=distinct(b),[few,many]=x.length<=y.length?[x,y]:[y,x];
  return few.length>0&&few.every(w=>many.includes(w));
}
/** Saves a note. The same title updates the old note instead of adding a second one. */
export function writeNote(book:Notebook,raw:Record<string,unknown>,at:{scene:string;turn:number}):{book:Notebook;issue?:string} {
  const title=clip(raw.title,70),text=clip(raw.text,raw.kind==='chapter'?1400:600);
  if(!title||!text)return {book,issue:'A note needs a title and text.'};
  const kind=NOTE_KINDS.includes(raw.kind as NoteKind)?raw.kind as NoteKind:'fact';
  const given=(Array.isArray(raw.tags)?raw.tags:[]).flatMap(t=>words(clip(t,40)));
  const weight=(raw.weight===1||raw.weight===3?raw.weight:2) as 1|2|3;
  const alike=book.find(n=>n.id===slug(title))??(kind==='person'?only(book.filter(n=>n.kind==='person'&&sameName(n.title,title))):undefined);
  // A person already on file under a longer or shorter name keeps one note.
  const old=alike,id=old?.id??slug(title);
  const note:Note={id,kind:old&&raw.kind===undefined?old.kind:kind,title:old?.title??title,text,weight,tags:[...new Set([...(old?.tags??[]),...given,...words(title)])].slice(0,14),
    ...(old?.pinned?{pinned:true}:{}),open:raw.open===false?false:kind==='thread'||kind==='promise',scene:at.scene,turn:at.turn};
  return {book:old?book.map(n=>n.id===id?note:n):[...book,note]};
}
const only=<T>(rows:readonly T[]):T|undefined=>rows.length===1?rows[0]:undefined;
/** Closing keeps the note: it can still be recalled, but stops asking for attention. */
export function closeNote(book:Notebook,title:string,outcome:string):{book:Notebook;issue?:string} {
  const asked=words(title),near=()=>only(book.filter(n=>{const own=words(n.title);return n.open&&asked.length>0&&asked.every(w=>own.includes(w));}));
  const id=(book.find(n=>n.id===slug(title))??near())?.id;
  if(!id)return {book,issue:'No note is called "'+title.slice(0,40)+'".'};
  return {book:book.map(n=>n.id===id?{...n,open:false,text:clip(outcome?n.text+' Outcome: '+outcome:n.text,520)}:n)};
}
export function scoreNote(n:Note,m:Moment,said=new Set(words(m.text)),present=new Set(m.present.flatMap(words)),worth:(tag:string)=>number=()=>1):number {
  const now=new Set(words(m.latest??'')),sum=(tags:string[])=>tags.reduce((s,t)=>s+worth(t)*(now.has(t)?1.6:1),0);
  const inPlay=sum(n.tags.filter(t=>present.has(t))),spoken=sum(n.tags.filter(t=>said.has(t))),body=words(n.text).filter(w=>said.has(w)).length;
  const hit=spoken*5+inPlay*3+Math.min(3,body);
  // Nothing in common with the moment: only the biggest open threads may still speak up.
  if(!hit)return n.open&&n.weight===3?2:0;
  return hit+n.weight*1.5+(n.open?2:0)+(n.scene===m.scene?1.5:0)+Math.max(0,2-(m.turn-n.turn)/40);
}
/** The notes to send, best first, within a size budget (in characters; about four to a token). */
export function recall(book:Notebook,m:Moment,budget=4800,limit=14):Note[] {
  const said=new Set(words(m.text)),present=new Set(m.present.flatMap(words)),chosen:Note[]=[];
  let used=0;
  const uses=new Map<string,number>();
  for(const n of book)for(const t of n.tags)uses.set(t,(uses.get(t)??0)+1);
  // In a big notebook a word found on every note says little, and a rare one says a lot.
  const worth=(t:string)=>book.length<8?1:Math.max(.3,Math.min(1.5,Math.log2(book.length/uses.get(t)!)/3));
  const scored=book.map(n=>({n,score:n.pinned?999:scoreNote(n,m,said,present,worth)})),order=(a:typeof scored[number],b:typeof scored[number])=>b.score-a.score||b.n.turn-a.n.turn;
  // Notes that name what the best matches are about come along too, so an indirect mention finds the whole matter.
  const best=scored.filter(x=>x.score>=6).sort(order).slice(0,3),names=best.map(x=>distinct(x.n.title)).filter(w=>w.length>0);
  const linked=(n:Note)=>{const own=new Set([...n.tags,...words(n.text)]);return names.some(name=>name.every(w=>own.has(w)));};
  const top=best.at(-1)?.score??0;
  // A linked note rises, but never above the matches that brought it in.
  const ranked=scored.map(x=>best.includes(x)||x.score>=top||!linked(x.n)?x:{...x,score:Math.min(x.score+3,top-.01)}).filter(x=>x.score>0).sort(order);
  for(const {n} of ranked){
    const size=n.title.length+n.text.length+20;
    if(chosen.length>=limit)break;
    if(used+size>budget)continue;
    chosen.push(n);used+=size;
  }
  return chosen;
}
/** A deliberate look-up by the DM: matches words anywhere in the note. */
export function search(book:Notebook,query:string,limit=6):Note[] {
  const q=words(query);
  return book.map(n=>({n,s:q.filter(w=>n.tags.includes(w)).length*3+q.filter(w=>words(n.text).includes(w)).length})).filter(x=>x.s>0).sort((a,b)=>b.s-a.s||b.n.weight-a.n.weight).slice(0,limit).map(x=>x.n);
}
/** What a small AI call needs in order to choose notes: names and tags, not the notes themselves. */
export const noteIndex=(book:Notebook,limit=240)=>[...book].sort((a,b)=>b.weight-a.weight||b.turn-a.turn).slice(0,limit).map(n=>`${n.id} | ${n.kind}${n.open?' open':''} | ${n.title} | ${n.tags.join(' ')}`).join('\n');
export const noteLine=(n:Note)=>`- [${n.kind}${n.open?', open':''}] ${n.title}: ${n.text}`;
