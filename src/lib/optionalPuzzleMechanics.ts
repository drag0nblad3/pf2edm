import type { PuzzleMechanic } from '../types/pf2e';

type Melody = Extract<PuzzleMechanic, {kind:'melody'}>;
type Pressure = Extract<PuzzleMechanic, {kind:'pressure'}>;
type Triangulation = Extract<PuzzleMechanic, {kind:'triangulation'}>;
type Cipher = Extract<PuzzleMechanic, {kind:'cipher'}>;
type Route = Extract<PuzzleMechanic, {kind:'route'}>;

export function melodySolved(p: Melody, notes: string[]) {
  return notes.length === p.target.length && notes.every((note,i)=>note===p.target[i]);
}
export function transferPressure(values: number[], from: number, to: number): number[] {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from===to || from<0 || to<0 || from>=values.length || to>=values.length || values[from]<=0) return values;
  return values.map((v,i)=>v+(i===to?1:i===from?-1:0));
}
export function pressureSolved(p: Pressure, values: number[], moves: number) {
  return moves>=0 && moves<=p.maxMoves && values.length===p.target.length && values.every((v,i)=>v===p.target[i]);
}
export function onBearing(b: Triangulation['bearings'][number], x: number, y: number) {
  const dx=x-b.x, dy=y-b.y;
  return (dx!==0 || dy!==0) && dx*b.dy===dy*b.dx && dx*b.dx+dy*b.dy>0;
}
export function triangulationSolved(p: Triangulation, x: number, y: number) {
  return Number.isInteger(x) && Number.isInteger(y) && x>=0 && y>=0 && x<p.size && y<p.size && p.bearings.every(b=>onBearing(b,x,y));
}
export function decodeCipher(p: Cipher) {
  return p.ciphertext.toUpperCase().replace(/[A-Z]/g,c=>String.fromCharCode(65+((c.charCodeAt(0)-65-p.shift)%26+26)%26));
}
export function cipherSolved(p: Cipher, answer: string) {
  return answer.trim().toUpperCase()===decodeCipher(p);
}
export function routeProgress(p: Route, path: string[]) {
  let time=0, cache=false;
  if(path[0]!==p.start)return {valid:false,time,cache};
  for(let i=1;i<path.length;i++){
    const a=path[i-1], b=path[i];
    const edge=p.passages.find(e=>(e.from===a&&e.to===b)||(e.to===a&&e.from===b));
    if(!edge)return {valid:false,time,cache};
    time+=edge.cost;
    if(time>p.budget || time>edge.closesAt)return {valid:false,time,cache};
    if(b===p.cache)cache=true;
  }
  return {valid:true,time,cache};
}
export function routeSolved(p: Route, path: string[]) {
  const result=routeProgress(p,path);
  return result.valid && result.cache && path[path.length-1]===p.start;
}
export function bypassOutcome(degree: string, hint?: string) {
  return {solved:degree==='success'||degree==='criticalSuccess',hint:degree==='failure'?hint:undefined};
}

/** Persist direct mechanism attempts in the existing session flag ledger.
 * Only canonical ordinal flags for this puzzle count; duplicates do not. */
export function puzzleAttemptFlag(id:string,ordinal:number){return 'puzzle-mechanism-attempt:'+id+':'+ordinal;}
export function puzzleAttemptBudget(id:string,maximum:number|undefined,flags:readonly string[]){
 const limit=maximum===undefined?3:Number.isSafeInteger(maximum)&&maximum>=0?maximum:0;
 const prefix='puzzle-mechanism-attempt:'+id+':';
 const used=new Set<number>();
 for(const flag of flags){
  if(!flag.startsWith(prefix))continue;
  const raw=flag.slice(prefix.length),ordinal=Number(raw);
  if(Number.isSafeInteger(ordinal)&&ordinal>=1&&ordinal<=limit&&String(ordinal)===raw)used.add(ordinal);
 }
 let next=1;while(used.has(next))next++;
 return {limit,remaining:limit-used.size,nextFlag:used.size<limit?puzzleAttemptFlag(id,next):undefined};
}
