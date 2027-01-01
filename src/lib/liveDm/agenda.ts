import type {CampaignRun,LiveCampaign,Plan,SceneFile} from './campaign';
import {holds,sceneNow} from './choices';
import {words,type Note} from './notebook';

/** Planning the game can do for itself: where the story can go next, when a saved plan is due, and how play has been paced. */

type Exit=SceneFile['exits'][number];
type Known=Pick<CampaignRun,'scene'|'clues'|'milestones'>&Partial<Pick<CampaignRun,'decisions'|'solved'|'won'|'visited'|'played'|'party'|'factions'>>;
const isOpen=(run:Known,e:Exit)=>(e.needs??[]).every(k=>holds(run,k));
const isCondition=(k:string)=>/^!|^(choice|npc|won|visited|played|has|faction):/.test(k);
export type Step={learn:string}|{go:string;label:string};
/** Plays ahead from here, learning whatever can be learned, and notes what first made each scene and clue possible. */
function playAhead(c:LiveCampaign,run:Known) {
  const clues=new Map<string,{scene:string;needs:string[]}>(),scenes=new Map<string,{from?:string;needs:string[]}>([[run.scene,{needs:[]}]]);
  const sim=():Known=>({...run,clues:[...run.clues,...clues.keys()],visited:[...new Set([...run.visited??[],...scenes.keys()])],
    won:[...new Set([...run.won??[],...[...scenes.keys()].filter(id=>!!c.scenes[id]?.map&&c.scenes[id]?.maxFights!==0)])],
    played:{...Object.fromEntries([...scenes.keys()].flatMap(id=>(c.scenes[id]?.activities??[]).map(a=>[a.id,true]))),...run.played}});
  const has=(ids:readonly string[]=[])=>{const s=sim();return ids.every(k=>holds(s,k));};
  for(let grew=true;grew;){
    grew=false;
    // Map order is arrival order, so nearer scenes are settled first.
    for(const id of scenes.keys())for(const e of sceneNow(c,run,id).exits)if(c.scenes[e.to]&&!scenes.has(e.to)&&has(e.needs)){scenes.set(e.to,{from:id,needs:(e.needs??[]).filter(k=>!isCondition(k))});grew=true;}
    for(const id of scenes.keys())for(const k of sceneNow(c,run,id).clues)if(!run.clues.includes(k.id)&&!clues.has(k.id)&&has(k.needs?[k.needs]:[])){clues.set(k.id,{scene:id,needs:k.needs&&!isCondition(k.needs)?[k.needs]:[]});grew=true;}
  }
  return {clues,scenes};
}
/** The first exit on the shortest way through exits that are open now. */
function firstExit(c:LiveCampaign,run:Known,to:string):Exit|undefined {
  const seen=new Set([run.scene]),queue:{at:string;first?:Exit}[]=[{at:run.scene}];
  for(let i=0;i<queue.length;i++){
    const {at,first}=queue[i];
    if(at===to)return first;
    for(const e of sceneNow(c,run,at).exits)if(!seen.has(e.to)&&c.scenes[e.to]&&isOpen(run,e)){seen.add(e.to);queue.push({at:e.to,first:first??e});}
  }
  return undefined;
}
export function nextStep(c:LiveCampaign,run:Known):{step:Step;title:string}|null {
  if(!c.scenes[run.scene])return null;
  const ahead=playAhead(c,run);
  const goal=c.milestones.find(m=>!run.milestones.includes(m.id)&&m.needs.some(k=>!holds(run,k))&&m.needs.every(k=>holds(run,k)||ahead.clues.has(k)));
  if(!goal)return null;
  // Everything still to be learned for the milestone, including what opens the way there.
  const wanted=new Set<string>(),want=(id:string)=>{
    const found=ahead.clues.get(id);
    if(!found||wanted.has(id))return;
    wanted.add(id);found.needs.forEach(want);
    for(let at:string|undefined=found.scene;at;){const way:{from?:string;needs:string[]}=ahead.scenes.get(at)!;way.needs.forEach(want);at=way.from;}
  };
  goal.needs.forEach(want);
  const ready=[...wanted].filter(id=>ahead.clues.get(id)!.needs.every(k=>run.clues.includes(k)));
  const here=ready.find(id=>ahead.clues.get(id)!.scene===run.scene);
  if(here)return {step:{learn:here},title:goal.title};
  for(const id of ready){const exit=firstExit(c,run,ahead.clues.get(id)!.scene);if(exit)return {step:{go:exit.to,label:exit.label},title:goal.title};}
  return null;
}
export function stepLine(c:LiveCampaign,run:Known):string {
  const next=nextStep(c,run);
  if(!next)return '';
  return `Where the story can move next (worked out by the game, never announced): "${next.title}" ${'learn' in next.step?`needs clue ${next.step.learn}, which can be learned here.`:`lies through the open exit ${next.step.go} (${next.step.label}).`}`;
}
/** What a locked clue here is good for, so the DM need not guess which ones matter. */
export function clueUse(c:LiveCampaign,run:Known,id:string):string {
  const scene=sceneNow(c,run,run.scene),uses=[
    ...c.milestones.filter(m=>!run.milestones.includes(m.id)&&m.needs.includes(id)).map(()=>'a milestone'),
    ...scene.exits.filter(e=>e.needs?.includes(id)).map(e=>'exit '+e.to),
    ...(scene.loot??[]).filter(l=>l.needs?.includes(id)).map(l=>'treasure '+l.id),
    ...scene.clues.filter(k=>k.needs===id).map(k=>'clue '+k.id)];
  return uses.length?` Leads to ${[...new Set(uses)].join(', ')}.`:'';
}

/** What the scene offers the party now: its own goal while something here still leads somewhere, and after that the way on. */
export function scenePurpose(c:LiveCampaign,run:Known):{target:string;isGoal:boolean} {
  const scene=sceneNow(c,run,run.scene),next=nextStep(c,run);
  const open=scene.clues.some(k=>!run.clues.includes(k.id)&&clueUse(c,run,k.id));
  return next&&'go' in next.step&&!open&&scene.clues.some(k=>run.clues.includes(k.id))?{target:'the way on: '+next.step.label,isGoal:false}:{target:scene.goal,isGoal:true};
}

const SHORT_LIFE=20;
/** A plan with a trigger waits for it. Others lapse by themselves: short ones with time, medium ones with their arc. */
export function tidyPlans(c:LiveCampaign,run:CampaignRun):CampaignRun {
  const arc=c.scenes[run.scene]?.arc,plans=run.plans.filter(p=>p.when||p.horizon==='long'||(p.horizon==='short'?run.turn-p.turn<SHORT_LIFE:!p.arc||p.arc===arc||run.turn-p.turn<SHORT_LIFE));
  return plans.length===run.plans.length?run:{...run,plans};
}
/** True once the person, place, clue or words a plan waits for have come up. */
export function planDue(c:LiveCampaign,run:Known,p:Plan,moment:{present:readonly string[];text:string;here:readonly string[]}):boolean {
  if(!p.when)return false;
  const id=p.when.trim();
  if(c.scenes[id])return run.scene===id;
  if(c.npcs.some(n=>n.id===id))return moment.here.includes(id);
  if(Object.values(c.scenes).some(s=>s.clues.some(k=>k.id===id)))return run.clues.includes(id);
  const need=words(id),has=new Set(words(moment.text+' '+moment.present.join(' ')));
  return need.length>0&&need.every(w=>has.has(w));
}
/** Said only when play has leaned one way for a while. */
export function rhythmLine(run:Pick<CampaignRun,'turn'|'chronicle'>):string {
  if(!run.chronicle)return '';
  const active=run.chronicle.deeds.filter(d=>['fight','challenge','check'].includes(d.kind));
  if(active.filter(d=>d.kind==='fight'&&run.turn-d.turn<=14).length>=2)return 'Rhythm: two fights close together. Leave room for relief before any more danger.';
  const quiet=run.turn-(active.at(-1)?.turn??run.chronicle.since);
  return quiet>=14?`Rhythm: ${quiet} replies without a check, challenge or fight. Fine if the player is enjoying it; otherwise something to do, find or decide would be welcome.`:'';
}
export const CALLBACK_EVERY=7;
/** Now and then one unfinished matter that nobody has mentioned lately, oldest first, each in its turn. */
export function callback(run:Pick<CampaignRun,'turn'|'notebook'>,shown:ReadonlySet<Note>):Note|undefined {
  if(run.turn===0||run.turn%CALLBACK_EVERY)return undefined;
  const open=run.notebook.filter(n=>n.open&&!shown.has(n)&&run.turn-n.turn>=12).sort((a,b)=>a.turn-b.turn);
  return open[(run.turn/CALLBACK_EVERY)%open.length];
}
