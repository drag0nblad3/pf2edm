import {sameName,words} from './notebook';
import type {CampaignRun,LiveCampaign,SceneFile} from './campaign';
import {ATTITUDES,type Attitude,type FoePick,type World} from './tavernStory';
import {lookupEquipment} from '../equipmentCompendium';
import type {FoeOutcome} from '../rules/integration/encounterSettlement';

/** What the party has decided for good, and how the written adventure changes with it.
 * The decisions are the only record: what has become of each person is always worked out from them. */
export const STATUSES=['dead','captured','gone','ally','enemy','free'] as const;
export type Status=typeof STATUSES[number];
const isStatus=(v:unknown):v is Status=>STATUSES.includes(v as Status);
export interface Decision {id:string;text:string;turn:number;scene:string;/** An authored choice and what was chosen. */choice?:string;option?:string;people?:Record<string,Status>;/** Attitudes before this, so that taking it back restores them. */was?:Record<string,Attitude>;/** Optional faction reputation deltas applied by this decision. */factions?:Record<string,number>}
export interface AuthoredChoice {id:string;/** What is being decided, for the DM. */when:string;options:Record<string,{text:string;people?:Record<string,Status>;factions?:Record<string,number>}>}
/** Extra words for a scene when its conditions hold. Openings and settings are added to the scene's own; a goal replaces it. */
export interface SceneVariant {if:string[];opening?:string;setting?:string;goal?:string}
export type Told=Partial<Pick<CampaignRun,'decisions'|'clues'|'solved'|'won'|'visited'|'played'|'party'|'factions'>>;

/** What has become of somebody, as far as the party's decisions go. Nobody comes back from the dead. */
export function statusOf(run:Told,npc:string):{is:Status;decision:Decision}|undefined {
  const all=(run.decisions??[]).filter(d=>d.people?.[npc]),last=all.find(d=>d.people![npc]==='dead')??all.at(-1);
  return last&&last.people![npc]!=='free'?{is:last.people![npc],decision:last}:undefined;
}
const AWAY:readonly Status[]=['dead','captured','gone'];
/** Somebody who can no longer be met in the ordinary way. A prisoner is still there in the scene where they were taken. */
export function isAway(run:Told,npc:string,scene?:string):boolean {
  const s=statusOf(run,npc);
  return !!s&&AWAY.includes(s.is)&&!(s.is==='captured'&&s.decision.scene===scene);
}
export function factionTier(score=0):Attitude {
  return ATTITUDES[Math.max(0,Math.min(ATTITUDES.length-1,2+Math.max(-2,Math.min(2,score))))];
}

/** One condition: a clue id, `choice:<id>[=<option>]`, `npc:<id>=<status>`, `won:<scene>`, `visited:<scene>`,
 * `played:<activity>[=won|lost]`, `has:<equipmentId>`, or `faction:<id>=<attitude>`, each with an optional `!` in front. */
export function holds(run:Told,condition:string):boolean {
  if(condition.startsWith('!'))return !holds(run,condition.slice(1));
  const m=/^(choice|npc|won|visited|played|has|faction):([^=]+)(?:=(.+))?$/.exec(condition);
  if(!m)return !!run.clues?.includes(condition);
  const [,kind,id,value]=m;
  if(kind==='npc')return statusOf(run,id)?.is===value;
  if(kind==='won')return !!run.won?.includes(id);
  if(kind==='visited')return !!run.visited?.includes(id);
  if(kind==='played'){
    if(!run.played||!(id in run.played))return false;
    return value==='won'?run.played[id]===true:value==='lost'?run.played[id]===false:true;
  }
  if(kind==='has')return !!run.party?.some(p=>(p.inventory??[]).some(i=>i.equipmentSourceId===id&&i.quantity>0));
  if(kind==='faction')return factionTier(run.factions?.[id]??0)===value;
  const taken=run.decisions?.find(d=>d.choice===id);
  return !!taken&&(!value||taken.option===value);
}
const all=(run:Told,conditions?:readonly string[])=>(conditions??[]).every(c=>holds(run,c));

/** The scene as it stands after everything the party has decided. */
export function sceneNow(c:LiveCampaign,run:Told,id:string):SceneFile {
  const s=c.scenes[id],solved=run.solved?.[id],added=(s?.variants??[]).filter(v=>all(run,v.if));
  if(!s||!run.decisions?.length&&!run.solved&&!run.won?.length&&!run.visited?.length&&!Object.keys(run.played??{}).length&&!Object.keys(run.factions??{}).length&&!s.variants&&!s.peopleIf&&!hasConditions(s))return s;
  const extra=(s.peopleIf??[]).filter(p=>all(run,p.if)).map(p=>p.id),people=[...new Set([...s.people.filter(p=>!isAway(run,p,id)),...extra])];
  // What lies beyond a scene that is already settled can be reached without playing it.
  const exits=s.exits.filter(e=>all(run,e.if)),seen=new Set([id,...exits.map(e=>e.to)]);
  // Bypass the resolved story beat only. Keep every gate and travel leg.
  // A waypoint needs its own player decision, so leave that route in separate legs.
  for(let i=0;i<exits.length;i++){
    const via=exits[i];
    if(via.waypoint||run.solved?.[via.to]===undefined)continue;
    for(const e of c.scenes[via.to]?.exits??[]){
      if(seen.has(e.to)||e.waypoint||!all(run,e.if))continue;
      seen.add(e.to);
      exits.push({...e,needs:[...new Set([...via.needs??[],...e.needs??[]])],via});
    }
  }
  const join=(own:string,more:(string|undefined)[])=>[own,...more.filter(Boolean)].join(' ');
  return {...s,people,exits,
    opening:join(without(s.opening,c.npcs.filter(n=>s.people.includes(n.id)&&!people.includes(n.id)).map(n=>n.name)),added.map(v=>v.opening)),setting:join(s.setting,[...added.map(v=>v.setting),solved!==undefined?`The party has already settled what this scene was about: ${solved}. Play only what is left of it.`:'']),
    goal:added.findLast(v=>v.goal)?.goal??s.goal,clues:s.clues.filter(k=>all(run,k.if)),loot:s.loot?.filter(l=>all(run,l.if)),
    activities:s.activities?.filter(a=>all(run,a.if)&&(!('npcs' in a.scene)||!a.scene.npcs?.some(n=>isAway(run,n.id,id)))),choices:s.choices?.filter(x=>all(run,x.if)),
    foes:s.foes&&Object.fromEntries(Object.entries(s.foes).filter(([,f])=>all(run,f.if))),
    ...(s.encounters?{encounters:s.encounters.filter(e=>all(run,e.if))}:{}),
    ...(solved!==undefined?{maxFights:0}:{})};
}
/** Leaves out the lines and sentences of an opening that show somebody who is no longer there. */
function without(text:string,names:readonly string[]):string {
  const gone=names.map(n=>words(n)).filter(w=>w.length);
  const shows=(t:string)=>{const said=words(t);return gone.some(w=>w.some(x=>said.includes(x)));};
  return !gone.length?text:text.split('\n').flatMap(line=>/^\s*\[/.test(line)?shows(line)?[]:[line]:[line.split(/(?<=[.!?]["”]?)\s+/).filter(t=>!shows(t)).join(' ')]).filter(Boolean).join('\n');
}
const hasConditions=(s:SceneFile)=>[...s.exits,...s.clues,...s.loot??[],...s.activities??[],...s.choices??[],...s.encounters??[],...Object.values(s.foes??{})].some(x=>x.if?.length);

/** Files a decision, or says why not. */
export function decide(c:LiveCampaign,run:CampaignRun,r:Record<string,unknown>,here:readonly string[]):CampaignRun|string {
  const scene=sceneNow(c,run,run.scene),authored=typeof r.choice==='string'?scene.choices?.find(x=>x.id===r.choice):undefined;
  if(r.choice!==undefined&&!authored)return 'There is no such choice here.';
  const option=authored&&Object.hasOwn(authored.options,String(r.option))?authored.options[String(r.option)]:undefined;
  if(authored&&!option)return `That choice has these options: ${Object.keys(authored.options).join(', ')}.`;
  const past=run.decisions??[];
  if(authored&&past.some(d=>d.choice===authored.id))return 'The party has already decided that.';
  const text=(typeof r.text==='string'?r.text.trim().replace(/\s+/g,' ').slice(0,220):'')||option?.text||'';
  if(text.length<8)return 'A decision needs one sentence saying what the party did.';
  const mine=words(text),same=!authored&&past.find(d=>{const w=words(d.text);return mine.filter(x=>w.includes(x)).length>=.7*Math.max(w.length,mine.length);});
  if(same)return 'That decision is already recorded.';
  const people:Record<string,Status>={};
  for(const [id,is] of Object.entries({...(r.people&&typeof r.people==='object'&&!Array.isArray(r.people)?r.people as Record<string,unknown>:{}),...option?.people})){
    const npc=c.npcs.find(n=>n.id===id);
    if(!npc||!isStatus(is))return 'people takes ids of named people, each with one of: '+STATUSES.join(', ')+'.';
    if(statusOf(run,id)?.is==='dead')return npc.name+' is dead, and that does not change.';
    if(!option?.people?.[id]&&!here.includes(id)&&!statusOf(run,id))return npc.name+' is not here, so nothing can be decided about them now.';
    people[id]=is;
  }
  const factions=option?.factions&&Object.keys(option.factions).length?{...option.factions}:undefined;
  return file(run,{text:/[.!?]$/.test(text)?text:text+'.',...(authored?{choice:authored.id,option:String(r.option)}:{}),...(Object.keys(people).length?{people}:{}),...(factions?{factions}:{})});
}
function file(run:CampaignRun,d:Omit<Decision,'id'|'turn'|'scene'>):CampaignRun {
  const attitudes={...run.attitudes},was:Record<string,Attitude>={},past=run.decisions??[];
  for(const [id,is] of Object.entries(d.people??{})){
    const now=attitudes[id],next:Attitude=is==='enemy'?'hostile':is==='ally'&&now!=='helpful'?'friendly':now;
    if(next!==now){was[id]=now;attitudes[id]=next;}
  }
  const factions=d.factions?{...run.factions}:run.factions;
  if(factions&&d.factions)for(const [id,delta] of Object.entries(d.factions))factions[id]=Math.max(-2,Math.min(2,(factions[id]??0)+delta));
  const id='d'+(Math.max(0,...past.map(p=>Number(p.id.slice(1))))+1);
  return {...run,attitudes,...(factions?{factions}:{}),decisions:[...past,{...d,id,turn:run.turn,scene:run.scene,...(Object.keys(was).length?{was}:{})}],log:[...run.log,{kind:'engine',tone:'plain',text:'Decision: '+d.text}]};
}
/** The player's correction. Everything that followed from the decision falls away with it. */
export function undecide(run:CampaignRun,id:string):CampaignRun {
  const d=run.decisions?.find(x=>x.id===id);
  if(!d)return run;
  const line='Decision: '+d.text,rest=run.decisions!.filter(x=>x!==d),later=run.decisions!.slice(run.decisions!.indexOf(d)+1);
  // A newer decision about the same person still stands.
  const back=Object.fromEntries(Object.entries(d.was??{}).filter(([who])=>!later.some(x=>x.people?.[who])));
  const factions=d.factions&&run.factions?{...run.factions}:run.factions;
  if(factions&&d.factions)for(const [fid,delta] of Object.entries(d.factions))factions[fid]=Math.max(-2,Math.min(2,(factions[fid]??0)-delta));
  return {...run,decisions:rest,attitudes:{...run.attitudes,...back},...(factions?{factions}:{}),log:[...run.log,{kind:'engine',tone:'plain',text:'Taken back, it did not happen: '+d.text}],
    ...(run.chronicle?{chronicle:{...run.chronicle,deeds:run.chronicle.deeds.filter(x=>x.text!==line)}}:{})};
}
/** A named person killed on the battle map stays dead. Uses explicit npcId when authored, falling back to name matching. */
export function fallen(c:LiveCampaign,run:CampaignRun,foes:readonly FoeOutcome[]=[],pickedFoes?:readonly FoePick[],worldFoes?:World['foes']):CampaignRun {
  return foes.filter(f=>f.fate==='dead').reduce((r,f)=>{
    const idxMatch=/-foe-(\d+)$/.exec(f.id),pick=idxMatch?pickedFoes?.[Number(idxMatch[1])-1]:undefined;
    const explicitId=pick?.npcId??(pick?worldFoes?.[pick.kind]?.npcId:undefined);
    const npc=(explicitId?c.npcs.find(n=>n.id===explicitId):undefined)??c.npcs.find(n=>sameName(n.name,f.name));
    return npc&&statusOf(r,npc.id)?.is!=='dead'?file(r,{text:`${npc.name} was killed in the fight.`,people:{[npc.id]:'dead'}}):r;
  },run);
}

/** Clues the story cannot go on without. */
export function essential(c:LiveCampaign):Set<string> {
  const scenes=Object.values(c.scenes);
  return new Set([...c.milestones.flatMap(m=>m.needs),...scenes.flatMap(s=>s.exits.flatMap(e=>e.needs??[])),...scenes.flatMap(s=>s.clues.flatMap(k=>k.needs?[k.needs]:[]))]);
}
/** The engine announced a success since the DM last spoke. */
const justWon=(run:CampaignRun)=>{const before=run.log.findLastIndex(e=>e.kind==='dm'&&e!==run.log.at(-1));return run.log.slice(before+1).some(e=>e.kind==='engine'&&e.tone==='good');};
/** Scenes ahead that a clever success could settle before the party ever gets there. */
export function solvable(c:LiveCampaign,run:CampaignRun):SceneFile[] {
  return justWon(run)?sceneNow(c,run,run.scene).exits.filter(e=>(e.needs??[]).every(k=>holds(run,k))&&!run.visited.includes(e.to)&&run.solved?.[e.to]===undefined).flatMap(e=>{const s=c.scenes[e.to];return s&&!s.ending&&!s.mustPlay?[sceneNow(c,run,e.to)]:[];}):[];
}
/** What settling a scene early uncovers: only what the rest of the story stands on. Its treasure stays where it is. */
export function solvedClues(c:LiveCampaign,run:CampaignRun,id:string):string[] {
  const vital=essential(c),clues=sceneNow(c,run,id).clues.filter(k=>vital.has(k.id)&&!run.clues.includes(k.id)),out:string[]=[];
  for(let grew=true;grew;){grew=false;for(const k of clues)if(!out.includes(k.id)&&(!k.needs||run.clues.includes(k.needs)||out.includes(k.needs))){out.push(k.id);grew=true;}}
  return out;
}

const KEEP=4;
/** The decisions that bear on this moment, and who can no longer simply turn up. */
export function decisionLines(c:LiveCampaign,run:CampaignRun,talk:string):string {
  const past=run.decisions??[];
  if(!past.length)return '';
  const scene=c.scenes[run.scene],said=new Set(words(talk)),uses=JSON.stringify([scene.variants,scene.peopleIf,scene.exits,scene.clues.map(k=>k.if)]);
  const score=(d:Decision,i:number)=>(d.choice&&uses.includes('choice:'+d.choice)?4:0)+Object.keys(d.people??{}).filter(p=>scene.people.includes(p)||uses.includes('npc:'+p)).length*3+Math.min(3,words(d.text).filter(w=>said.has(w)).length)+(i>=past.length-2?1.5:0);
  const rows=past.map((d,i)=>({d,i,s:score(d,i)})).filter(x=>x.s>1).sort((a,b)=>b.s-a.s||b.i-a.i).slice(0,KEEP).sort((a,b)=>a.i-b.i).map(x=>'- '+x.d.text);
  const lost=c.npcs.filter(n=>isAway(run,n.id,run.scene)&&!sceneNow(c,run,run.scene).people.includes(n.id)&&(scene.people.includes(n.id)||words(n.name).some(w=>said.has(w)))).map(n=>`${n.name} (${statusOf(run,n.id)!.is})`);
  return `${rows.length?'What the party decided, which stays true:\n'+rows.join('\n')+'\n':''}${lost.length?`Cannot appear here: ${lost.join(', ')}. People may speak of them.\n`:''}`;
}
/** Somebody who would have told a clue is out of reach, so it has to come another way. */
export const lostTeller=(c:LiveCampaign,run:Told,teller:string|undefined,scene:string)=>{
  const npc=teller&&isAway(run,teller,scene)&&c.npcs.find(n=>n.id===teller);
  return npc?` ${npc.name} can no longer tell it: let a letter, a witness or something left behind hold it, found with a check.`:'';
};
export const choiceLines=(c:LiveCampaign,run:CampaignRun)=>(sceneNow(c,run,run.scene).choices??[]).filter(x=>!run.decisions?.some(d=>d.choice===x.id))
  .map(x=>`Choice ${x.id}: ${x.when} Options: ${Object.entries(x.options).map(([k,o])=>`${k} (${o.text})`).join('; ')}\n`).join('');

export const ASK_DECIDE=`{"do":"decide","text":"The party let Brann go in exchange for the ledger","people":{"brann":"ally"}}  when the player has made a choice that changes the story for good: who is spared, killed, freed, betrayed, backed or handed over. One sentence on what they did. people is optional, with dead, captured, gone, ally, enemy or free. For a choice listed for the scene add "choice" and "option". Only after the player has clearly chosen; never for plans, offers or small matters.`;
export const askSolve=(scenes:readonly SceneFile[])=>`{"do":"solve","scene":"id","how":"..."}  only if what the party has just achieved fully settles what a scene ahead is about, so that playing it would be pointless: ${scenes.map(s=>`${s.id} (${s.goal})`).join('; ')}`;

/** Conditions an author wrote that mean nothing. */
export function conditionErrors(c:LiveCampaign):string[] {
  const scenes=Object.values(c.scenes),sceneIds=new Set(Object.keys(c.scenes));
  const clues=new Set(scenes.flatMap(s=>s.clues.map(k=>k.id))),choices=new Map(scenes.flatMap(s=>(s.choices??[]).map(x=>[x.id,x] as const))),npcs=new Set(c.npcs.map(n=>n.id));
  const activities=new Set(scenes.flatMap(s=>(s.activities??[]).map(a=>a.id))),factions=new Set((c.factions??[]).map(f=>f.id)),out:string[]=[];
  const check=(at:string,list?:readonly string[])=>{for(const raw of list??[]){
    const t=raw.replace(/^!/,''),m=/^(choice|npc|won|visited|played|has|faction):([^=]+)(?:=(.+))?$/.exec(t);
    const bad=!m?!clues.has(t)
      :m[1]==='npc'?!npcs.has(m[2])||!isStatus(m[3])||m[3]==='free'
      :m[1]==='won'||m[1]==='visited'?!sceneIds.has(m[2])||!!m[3]
      :m[1]==='played'?!activities.has(m[2])||!!m[3]&&m[3]!=='won'&&m[3]!=='lost'
      :m[1]==='has'?!lookupEquipment(m[2])||!!m[3]
      :m[1]==='faction'?!factions.has(m[2])||!ATTITUDES.includes(m[3] as Attitude)
      :!choices.has(m[2])||!!m[3]&&!Object.hasOwn(choices.get(m[2])!.options,m[3]);
    if(bad)out.push(`${at}: unknown condition "${raw}".`);
  }};
  for(const s of scenes){
    const at=`Scene ${s.id}`;
    for(const x of [...s.exits,...s.clues,...s.loot??[],...s.activities??[],...s.choices??[],...s.variants??[],...s.peopleIf??[],...s.encounters??[],...Object.values(s.foes??{})])check(at,x.if);
    for(const p of s.peopleIf??[])if(!npcs.has(p.id))out.push(`${at}: unknown person "${p.id}".`);
    for(const x of s.choices??[]){
      if(!x.when||Object.keys(x.options??{}).length<2)out.push(`${at}: choice ${x.id} needs "when" and at least two options.`);
      for(const [k,o] of Object.entries(x.options??{})){
        if(!o.text)out.push(`${at}: choice ${x.id}, option ${k} needs text.`);
        for(const [p,is] of Object.entries(o.people??{}))if(!npcs.has(p)||!isStatus(is))out.push(`${at}: choice ${x.id}, option ${k}: unknown person or status.`);
        for(const [fid,delta] of Object.entries(o.factions??{}))if(!factions.has(fid)||!Number.isSafeInteger(delta))out.push(`${at}: choice ${x.id}, option ${k}: unknown faction or delta "${fid}".`);
      }
    }
  }
  const ids=scenes.flatMap(s=>(s.choices??[]).map(x=>x.id));
  if(new Set(ids).size!==ids.length)out.push('Two choices share an id.');
  for(const t of c.threats??[])check(`Threat ${t.id}`,t.if);
  for(const t of c.threats??[])check(`Threat ${t.id}`,t.stoppedBy);
  return out;
}
/** Every state worth walking: nothing decided, each option of each choice alone, and each person lost. */
export const branches=(c:LiveCampaign):{name:string;decisions:Decision[]}[]=>{
  const one=(name:string,d:Partial<Decision>)=>({name,decisions:[{id:'d1',text:name,turn:0,scene:'',...d}]});
  return [{name:'nothing decided',decisions:[]},...Object.values(c.scenes).flatMap(s=>(s.choices??[]).flatMap(x=>Object.entries(x.options).map(([k,o])=>one(`${x.id}=${k}`,{choice:x.id,option:k,people:o.people,factions:o.factions})))),
    ...c.npcs.map(n=>one(n.id+' dead',{people:{[n.id]:'dead'}}))];
};
