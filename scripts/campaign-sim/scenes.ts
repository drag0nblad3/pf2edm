import type {CharacterSheet,ConversationScene,ExplorationHotspot,OptionalPuzzle} from '../../src/types/pf2e';
import {squeezeEligibility,resolveSqueeze} from '../../src/lib/rules/exploration/squeeze';
import {buildCastOptions} from '../../src/lib/spellcasting';
import {planCastResources} from '../../src/lib/rules/integration/spellCastResources';
import {resolveDialogueAttempt,resolvePuzzleBypass,resolveExplorationCheck,resolveExplorationAttempt} from '../../src/lib/campaignExploration';
import {melodySolved,transferPressure,pressureSolved,triangulationSolved,decodeCipher,cipherSolved,routeProgress,routeSolved,puzzleAttemptBudget,bypassOutcome} from '../../src/lib/optionalPuzzleMechanics';
import {SeededRandom} from '../../src/lib/rules/core/transactionSupport';
import {dieRollerFromRandom} from '../../src/lib/rules/resolution/checks';

export function probeDialogue(scene:ConversationScene,party:CharacterSheet[],seed:number){
 const roll=dieRollerFromRandom(new SeededRandom(seed));
 return Object.values(scene.turns).flatMap(turn=>turn.options.map(option=>{
  if(!option.skill&&!option.isSecret&&!option.checkAction&&option.dc===undefined)return {turnId:turn.id,optionId:option.id,status:'no-roll'};
  try{
   const result=resolveDialogueAttempt(option,party,'auto',roll);
   return {turnId:turn.id,optionId:option.id,status:result?'resolved':'blocked',actor:result?.actor.id,degree:result?.check.degree,succeeded:result?.succeeded};
  }catch(e){return {turnId:turn.id,optionId:option.id,status:'blocked',reason:String(e)};}
 }));
}
/** Exercise actual authored puzzle validation with a legal constructed solution.
 * This is a mechanics diagnostic, not evidence of player-facing clue quality. */
export function probePuzzle(puzzle:OptionalPuzzle,party:CharacterSheet[],seed:number){
 const budget=puzzleAttemptBudget(puzzle.id,puzzle.maxAttempts,[]),m=puzzle.mechanic;
 let solved=false,steps=0,reason:string|undefined;
 try{
  if(!budget.remaining)reason='No direct mechanism attempts available';
  else if(!m)solved=puzzle.dials.length>0&&puzzle.dials.every(d=>d.options.includes(d.correctOption));
  else if(m.kind==='melody')solved=m.target.every(id=>m.notes.some(n=>n.id===id))&&melodySolved(m,[...m.target]);
  else if(m.kind==='pressure'){
   let values=[...m.initial];
   while(steps<m.maxMoves&&!pressureSolved(m,values,steps)){
    const from=values.findIndex((v,i)=>v>m.target[i]),to=values.findIndex((v,i)=>v<m.target[i]);
    if(from<0||to<0)break;
    const next=transferPressure(values,from,to);if(next===values)break;
    values=next;steps++;
   }
   solved=pressureSolved(m,values,steps);
  }else if(m.kind==='triangulation'){
   for(let y=0;y<m.size&&!solved;y++)for(let x=0;x<m.size&&!solved;x++){steps++;solved=triangulationSolved(m,x,y);}
  }else if(m.kind==='cipher')solved=cipherSolved(m,decodeCipher(m));
  else{
   // Time/cached state is sufficient for a route search; the live validator
   // independently checks each edge, closing time and return to start.
   const queue:string[][]=[[m.start]],seen=new Set<string>();
   while(queue.length&&steps<20000){
    const path=queue.shift()!,state=routeProgress(m,path);steps++;
    if(!state.valid)continue;
    if(routeSolved(m,path)){solved=true;break;}
    const current=path.at(-1)!,key=JSON.stringify([current,state.time,state.cache]);if(seen.has(key))continue;seen.add(key);
    for(const edge of m.passages)if(edge.from===current||edge.to===current)queue.push([...path,edge.from===current?edge.to:edge.from]);
   }
   if(!solved&&steps>=20000)reason='Route-search budget exhausted';
  }
 }catch(e){reason=String(e);}
 let bypass:unknown;
 try{
  const check=resolvePuzzleBypass(puzzle,party,dieRollerFromRandom(new SeededRandom(seed)));
  bypass=check?{actor:check.actor.id,degree:check.check.degree,...bypassOutcome(check.check.degree,puzzle.failureHint)}:{status:'not available'};
 }catch(e){bypass={status:'blocked',reason:String(e)};}
 return {puzzleId:puzzle.id,kind:m?.kind??'dials',status:solved?'solvable':'blocked',steps,reason,bypass,attemptsRemaining:budget.remaining,attemptFlag:budget.nextFlag};
}

/** Special exploration approaches through their production rules: a squeeze
 * passage (Acrobatics), a utility spell cast from a hero's real resources,
 * or Ranger Animal Empathy. "unavailable" means no hero can legally try it. */
export function probeSpecialHotspot(h:ExplorationHotspot,party:CharacterSheet[]):{status:'resolved'|'unavailable'|'blocked';detail?:string}{
 try{
  if(h.squeeze){
   const pc=party.find(p=>squeezeEligibility(p,h.squeeze!).ok);
   if(!pc)return {status:'unavailable',detail:'no hero fits'};
   const e=squeezeEligibility(pc,h.squeeze);
   const r=resolveSqueeze(pc,h.squeeze,undefined,e.ok&&e.requiresCheck?10:undefined);
   return r.ok?{status:'resolved',detail:pc.id+(r.crossed?' crossed':r.stuck?' stuck':' no progress')}:{status:'blocked',detail:r.reason};
  }
  if(h.utilitySpell){
   const spec=h.utilitySpell;
   if(spec.maxTargets!==undefined&&party.length>spec.maxTargets)return {status:'unavailable',detail:'party exceeds targets'};
   for(const pc of party)for(const option of buildCastOptions(pc)){
    const rank=option.defaultRank??option.spell.rank;
    if(!option.usable||rank<spec.minRank||!spec.names.some(n=>n.toLowerCase()===option.spell.name.toLowerCase())||option.kind==='innate'&&option.spell.innateUsesPerDay===undefined)continue;
    const plan=planCastResources(pc,{actorId:pc.id,optionKey:option.key,rank});
    return plan.ok?{status:'resolved',detail:pc.id+' casts '+plan.spell.name}:{status:'blocked',detail:plan.reason};
   }
   return {status:'unavailable',detail:'no hero has '+spec.names.join('/')};
  }
  const check=resolveExplorationCheck(h,party,'auto');
  if(!check)return {status:'unavailable',detail:'no Animal Empathy'};
  const result=resolveExplorationAttempt(h,check,()=>10);
  return result?{status:'resolved',detail:check.actor.id+' '+(result.check?.degree??'no-roll')}:{status:'blocked'};
 }catch(e){return {status:'blocked',detail:String(e)};}
}
