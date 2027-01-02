import {cushionLanding} from './ridingOrders';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {reviewedFlySpeed} from '../combat/reachability';
import {getEffectiveSave,getEffectiveSkill} from '../combat/statistics';
import {evaluateDegreeOfSuccess} from '../../pf2eRules';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {availableHands} from '../../playerEquipmentRules';
import type {Combatant,CombatEncounterData,GridTile,RaisedSection} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import type {TemporaryTerrainGrant} from './temporaryBattlefieldTerrain';
import {creatureDistanceFt,footprintCells,footprintWidth,getTileElevationFt,tileKey,LEDGE_FT,PERCH,perchOf,type Perch} from '../combat/gridGeometry';
import {ancestryFallingDamage} from '../../ancestryHeritageRules';
import {applyCombatDamage} from './combatDamage';
import {markLanding} from './conditionResponses';
import {isAirborne} from '../combat/groundContact';
import type {DieRoller} from '../resolution/checks';
import {checkCreatureLine} from '../combat/visibility';
import {safeFromAura} from './safeElements';
import {exclusiveScopedEffect,removeScopedSource,replaceExclusiveScopedEffect} from '../effects/sourceScopedEffects';

/** Ground a stance changes throughout its owner's kinetic aura. It is derived from
 * the stance and never stored as a zone: it is there while its owner keeps the
 * stance and the aura. Thorns stay where they grew; ice goes where its owner goes. */
export const RAVEL_OF_THORNS='feats:mHvkBdBN4gs6CH1g',WINTER_SLEET='feats:xn6EaAbQlAB5ZGe6';
type AuraGround=typeof RAVEL_OF_THORNS|typeof WINTER_SLEET;
const isGround=(id:string|undefined):id is AuraGround=>id===RAVEL_OF_THORNS||id===WINTER_SLEET;
const HINDERED=RAVEL_OF_THORNS+':hindered';
interface Growth {readonly x:number;readonly y:number;readonly zFt:number;readonly wet:boolean;readonly cells:readonly (readonly [number,number])[]}

/** The ground the creature's stance keeps up now. */
function keptGround(c:Combatant):AuraGround|undefined{
 const id=c.stanceState?.active?.id;
 return isGround(id)&&!c.defeated&&c.currentHp>0&&!!c.kineticAuraActive&&!c.conditions.some(k=>k.name==='Unconscious')?id:undefined;
}
const own=(c:Combatant,sourceId:string)=>c.sourceScopedEffects?.some(e=>e.sourceId===sourceId)?exclusiveScopedEffect(c.sourceScopedEffects,c.id,sourceId):undefined;
function growthOf(c:Combatant,ground:AuraGround):Growth|undefined{
 const mark=own(c,ground);
 if(!mark)return;
 try{const g=JSON.parse(mark.option) as Growth;return Number.isSafeInteger(g.x)&&Number.isSafeInteger(g.y)&&Number.isFinite(g.zFt)&&typeof g.wet==='boolean'&&Array.isArray(g.cells)?g:undefined;}catch{return;}
}
/** 2 piercing damage at 4th level and 1 more every 4 levels, doubled if any thorns grow on water or soil. */
export const ravelDamage=(level:number,wet:boolean)=>(2+Math.floor((level-4)/4))*(wet?2:1);

export const JAGGED_BERMS='feats:9L6c9sxweM4IdOse';
const PLACED_IMPULSE_ZONES=new Set([JAGGED_BERMS,'feats:KdKkLGcUYOpI0deP']);
interface PlacedZone{readonly cells:readonly (readonly [number,number,number])[];readonly difficult:boolean;readonly concealment?:true;readonly damage?:{readonly formula:string;readonly type:string;readonly trigger:'enter-square'};readonly barriers?:{readonly clearedBy:'interact';readonly fliers:boolean};readonly traits:readonly string[]}
function placedImpulseZones(owner:Combatant,encounterId:string):TemporaryTerrainGrant[]{
 const out:TemporaryTerrainGrant[]=bermGround(owner,encounterId);
 for(const e of owner.sourceScopedEffects??[]){
  if(e.ownerId!==owner.id||e.sourceId===JAGGED_BERMS||!PLACED_IMPULSE_ZONES.has(e.sourceId))continue;
  try{
   const z=JSON.parse(e.option) as PlacedZone;
   if(!Array.isArray(z.cells)||!z.cells.length)continue;
   out.push({id:'placed:'+owner.id+':'+e.sourceId,sourceId:e.sourceId,originId:owner.id,encounterId,difficult:z.difficult,
    ...(z.concealment?{concealment:true as const}:{}),...(z.damage?{damage:z.damage}:{}),...(z.barriers?{barriers:z.barriers}:{}),
    cells:z.cells.map(([x,y,elevationFt])=>({x,y,elevationFt})),sourceTraits:z.traits,duration:{kind:'turns',actorId:owner.id,boundary:'end',remaining:1}});
  }catch{continue;}
 }
 return out;
}
/** Walls an impulse raises: sections with Hit Points of their own, along the lines between squares. They are an inch thick at most, so they take up no square. */
export const SCRAP_BARRICADE='feats:f01ieQOcJFY7Ta7m',WOODEN_PALISADE='feats:zwxRIi0qqmyWlaTd';
export const WALL_AC=10,WALL_HARDNESS=10,WALL_ROUNDS=10;
/** A side of a square: 0 its north side, 1 its west side. Its other sides are its neighbors'. */
export type WallEdge=readonly [x:number,y:number,side:0|1];
export interface RaisedWall {readonly edges:readonly WallEdge[];readonly hp:readonly number[];readonly maxHp:number;readonly raised:number;readonly renewed:number;/** The square under the ledge along each edge, 4 feet below the top, with ladders up to it. */readonly ledges?:readonly (readonly [x:number,y:number])[]}
/** Mounds that fill their squares, and the stakes each one points into the squares beside it. */
export interface Berms {readonly cells:readonly Cell3[];readonly hp:readonly number[];readonly maxHp:number;readonly stakes:readonly (readonly Cell3[])[];readonly formula:string;readonly traits:readonly string[]}
type Cell3=readonly [x:number,y:number,elevationFt:number];
const raisedNames:Readonly<Record<string,{name:string;heightFt:number}>>={
 [SCRAP_BARRICADE]:{name:'Scrap Barricade',heightFt:15},[WOODEN_PALISADE]:{name:'Wooden Palisade',heightFt:20},[JAGGED_BERMS]:{name:'Jagged Berm',heightFt:5},
};
const wallSources=[SCRAP_BARRICADE,WOODEN_PALISADE];
export const raisedHeightFt=(sourceId:string)=>raisedNames[sourceId].heightFt;
export const wallName=(sourceId:string)=>raisedNames[sourceId]?.name??'Wall';
const whole=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const cell3=(c:unknown):c is Cell3=>Array.isArray(c)&&c.length===3&&whole(c[0])&&whole(c[1])&&Number.isFinite(c[2]);
function stored<T>(owner:Combatant,sourceId:string,key:'wall'|'berms',valid:(v:T)=>boolean):T|undefined{
 const mark=own(owner,sourceId);
 if(!mark)return;
 try{const v=(JSON.parse(mark.option) as Record<string,T|undefined>)[key];return v&&valid(v)?v:undefined;}catch{return;}
}
/** The squares on both sides of an edge: the one it belongs to, and the one beyond the line. */
export const edgeSquares=([x,y,side]:WallEdge):readonly [readonly [number,number],readonly [number,number]]=>[[x,y],side?[x-1,y]:[x,y-1]];
export const raisedWall=(owner:Combatant,sourceId:string):RaisedWall|undefined=>!wallSources.includes(sourceId)?undefined:stored<RaisedWall>(owner,sourceId,'wall',w=>
 Array.isArray(w.edges)&&Array.isArray(w.hp)&&w.hp.length>0&&w.edges.length%w.hp.length===0&&w.edges.every(e=>Array.isArray(e)&&whole(e[0])&&whole(e[1])&&(e[2]===0||e[2]===1))&&w.hp.every(whole)&&whole(w.maxHp)&&whole(w.raised)&&whole(w.renewed)&&
 (w.ledges===undefined||Array.isArray(w.ledges)&&w.ledges.length===w.edges.length&&w.ledges.every((l,i)=>Array.isArray(l)&&l.length===2&&edgeSquares(w.edges[i]).some(([x,y])=>x===l[0]&&y===l[1]))));
export const raisedBerms=(owner:Combatant):Berms|undefined=>stored<Berms>(owner,JAGGED_BERMS,'berms',b=>
 Array.isArray(b.cells)&&Array.isArray(b.hp)&&Array.isArray(b.stakes)&&b.cells.length===b.hp.length&&b.stakes.length===b.hp.length&&b.cells.every(cell3)&&b.stakes.every(s=>Array.isArray(s)&&s.every(cell3))&&b.hp.every(whole)&&whole(b.maxHp)&&typeof b.formula==='string'&&Array.isArray(b.traits));
/** Which section an edge belongs to. */
export const sectionOf=(wall:RaisedWall,index:number)=>Math.floor(index*wall.hp.length/wall.edges.length);
function keep(owner:Combatant,sourceId:string,option:string,remaining?:number):Combatant{
 const mark=own(owner,sourceId),duration=remaining!==undefined?{kind:'turns' as const,actorId:owner.id,boundary:'end' as const,remaining}:mark?.duration;
 if(!duration)throw Error('What is raised needs a duration');
 return {...owner,sourceScopedEffects:replaceExclusiveScopedEffect(owner.sourceScopedEffects??[],owner.id,sourceId,{targetId:owner.id,option,duration})};
}
/** Keeps, mends or, without one, removes the wall. The effect's own duration ends it when nobody Sustains it. */
export const setRaisedWall=(owner:Combatant,sourceId:string,wall:RaisedWall|undefined,remaining?:number):Combatant=>
 !wall||!wall.hp.some(n=>n>0)?{...owner,sourceScopedEffects:removeScopedSource(owner.sourceScopedEffects??[],owner.id,sourceId)}:keep(owner,sourceId,JSON.stringify({wall}),remaining);
/** A destroyed mound leaves difficult ground, so the mounds stay on record until the impulse ends. */
export const setBerms=(owner:Combatant,berms:Berms,remaining?:number):Combatant=>keep(owner,JAGGED_BERMS,JSON.stringify({berms}),remaining);
/** The ground around the mounds: stakes beside those that stand, rubble where one was. */
function bermGround(owner:Combatant,encounterId:string):TemporaryTerrainGrant[]{
 const b=raisedBerms(owner);
 if(!b)return [];
 const zone=(part:string,cells:Iterable<Cell3>)=>({id:'placed:'+owner.id+':'+JAGGED_BERMS+':'+part,sourceId:JAGGED_BERMS,originId:owner.id,encounterId,cells:[...cells].map(([x,y,elevationFt])=>({x,y,elevationFt})),
  sourceTraits:b.traits,duration:{kind:'turns' as const,actorId:owner.id,boundary:'end' as const,remaining:1}});
 const standing=new Set(b.cells.filter((_,i)=>b.hp[i]>0).map(([x,y])=>tileKey(x,y))),rubble=b.cells.filter((_,i)=>b.hp[i]<=0);
 const stakes=new Map(b.stakes.flatMap((cells,i)=>b.hp[i]>0?cells:[]).filter(([x,y])=>!standing.has(tileKey(x,y))).map(c=>[tileKey(c[0],c[1]),c] as const));
 return [...(stakes.size?[{...zone('stakes',stakes.values()),difficult:false,damage:{formula:b.formula,type:'piercing',trigger:'enter-square' as const}}]:[]),...(rubble.length?[{...zone('rubble',rubble),difficult:true}]:[])];
}
/** Whoever stood on mounds that are gone is on the ground again: 5 feet, which hurts nobody. */
export const offMounds=(state:readonly Combatant[],cells:readonly Cell3[]):Combatant[]=>state.map(c=>{
 const cell=cells.find(([x,y,groundFt])=>c.x===x&&c.y===y&&c.zFt===groundFt+raisedNames[JAGGED_BERMS].heightFt);
 return cell?{...c,zFt:cell[2]}:c;
});
/** Whether a ledge runs over this square, or over part of a wider space, on a section that stands. */
export const ledgeOver=(state:readonly Combatant[],ownerId:string,x:number,y:number,width=1)=>{
 const owner=state.find(c=>c.id===ownerId),wall=owner&&raisedWall(owner,WOODEN_PALISADE);
 return !!wall?.ledges?.some((l,i)=>l[0]>=x&&l[0]<x+width&&l[1]>=y&&l[1]<y+width&&wall.hp[sectionOf(wall,i)]>0);
};
/** Puts a creature on a ladder or ledge, or back on the ground. */
export function setPerch(c:Combatant,perch:Perch|undefined,encounterId:string):Combatant{
 const rest=(c.sourceScopedEffects??[]).filter(e=>e.sourceId!==PERCH),groundFt=perchOf(c)?.groundFt;
 if(!perch)return {...c,sourceScopedEffects:rest,...(groundFt!==undefined?{zFt:groundFt}:{})};
 return {...c,x:perch.x,y:perch.y,zFt:perch.groundFt+perch.feet,sourceScopedEffects:replaceExclusiveScopedEffect(rest,c.id,PERCH,{targetId:c.id,option:JSON.stringify(perch),duration:{kind:'encounter',encounterId}})};
}
/** Whoever's ledge is gone, or who can no longer hold on to a ladder, falls. */
export function dropFromLedges(state:readonly Combatant[],encounterId:string,turnOwnerId:string|undefined,roll:DieRoller,tell?:(c:Combatant,feet:number,damage:number)=>void,nowSeconds?:number):Combatant[]{
 let next=[...state];
 for(const {id} of state){
  const c=next.find(a=>a.id===id)!,p=perchOf(c);
  if(!p||ledgeOver(next,p.ownerId,c.x,c.y,footprintWidth(c))&&(p.feet===LEDGE_FT||!c.conditions.some(k=>k.name==='Unconscious'||k.name==='Prone'))&&!c.defeated)continue;
  next=fallFrom(next,c,encounterId,turnOwnerId,roll,tell,nowSeconds);
 }
 return next;
}
/** A d20 for a reaction in the middle of a push. Pushes are worked out more than once, for the look of it and again for each receipt,
 * so the die comes from where the fight stands: the same every time it is asked about one fall, and different for the next. */
function fallDie(state:readonly Combatant[],id:string,feet:number):number{
 const at=JSON.stringify([id,feet,state.map(c=>[c.id,c.x,c.y,c.currentHp,c.actionsRemaining,c.attacksThisTurn,c.lastFall?.count??0,c.conditions.length])]);
 let h=2166136261;
 for(let i=0;i<at.length;i++)h=Math.imul(h^at.charCodeAt(i),16777619)>>>0;
 h=Math.imul(h^h>>>15,2246822507)>>>0;h=Math.imul(h^h>>>13,3266489909)>>>0;
 return ((h^h>>>16)>>>0)%20+1;
}
type FallCheck={natural:number;total:number;dc:number;statistic:'Acrobatics'|'Reflex'|'Athletics'};
const ARREST={id:'basic:arrest-a-fall',traits:[] as string[]},EDGE={id:'basic:grab-an-edge',traits:['manipulate']},EDGE_DC=15,LADDER_EDGE_DC=10;
/** The better of the two checks both reactions allow. */
function fallCheck(state:readonly Combatant[],c:Combatant,feet:number,dc:number,mantels=false):FallCheck{
 const acrobatics=getEffectiveSkill(c,'acrobatics'),reflex=getEffectiveSave(c,'reflex'),natural=fallDie(state,c.id,feet);
 const athletics=mantels?getEffectiveSkill(c,'athletics'):-Infinity;
 if(athletics>Math.max(acrobatics,reflex))return {natural,total:natural+athletics,dc,statistic:'Athletics'};
 return {natural,total:natural+Math.max(acrobatics,reflex),dc,statistic:acrobatics>reflex?'Acrobatics':'Reflex'};
}
const fallNote=(c:Combatant,fall:Omit<NonNullable<Combatant['lastFall']>,'count'>):Combatant=>({...c,lastFall:{...fall,count:(c.lastFall?.count??0)+1}});
/** Rapid Mantel (skill feat 2): Athletics may hold the edge, and its owner pulls up and stands at once. */
const RAPID_MANTEL='feats:FJK7JTLSgugRIlvS';
/** Grab an Edge: whoever is pushed off somewhere, could be hurt and has a reaction tries to hold on. It keeps its square at the edge and lies there;
 * on a ladder it just holds on. Without a free hand only a critical success will do. */
function grabEdge(state:readonly Combatant[],c:Combatant,feet:number):{held?:Combatant[];check:FallCheck}|undefined{
 if(c.currentHp<=0||ancestryFallingDamage(c,feet)<=0||!combatReactionEligible(c,EDGE)||c.conditions.some(k=>['Restrained','Paralyzed','Unconscious'].includes(k.name)))return;
 const mantels=ownsPublishedFeat(c,RAPID_MANTEL,['Skill','General','Archetype']);
 const ladder=!!perchOf(c)&&perchOf(c)!.feet<LEDGE_FT,check=fallCheck(state,c,feet,ladder?LADDER_EDGE_DC:EDGE_DC,mantels),degree=evaluateDegreeOfSuccess(check.natural,check.total,check.dc);
 if(degree!=='criticalSuccess'&&(degree!=='success'||availableHands(c)<1))return {check};
 const held=state.map(a=>a.id===c.id?fallNote(spendCombatReaction(a,EDGE),{feet:0,damage:0,saved:'edge',check}):a);
 return {check,held:ladder||mantels?held:settleCombatConditionGrants(held,c.id,[{name:'Prone'}])};
}
/** Rider and mount each take what is left of the fall, and neither lands prone. */
const hurtInSaddle=(state:readonly Combatant[],ids:readonly string[],feet:number,turnOwnerId:string|undefined,roll:DieRoller,nowSeconds?:number):Combatant[]=>ids.reduce<Combatant[]>((next,id)=>{
 const c=next.find(a=>a.id===id)!,raw=feet>0?ancestryFallingDamage(c,feet):0;
 return raw>0?applyCombatDamage(next,{targetId:id,rawDamage:raw,damageType:'bludgeoning',isCrit:false,extra:{nowSeconds}},turnOwnerId,roll).state:next;
},[...state]);
/** What a fall does once the creature is down: damage by the height it fell, less whatever its feats take off, and prone if any got through. */
export function hurtByFall(state:readonly Combatant[],id:string,feet:number,turnOwnerId?:string,roll:DieRoller=()=>1,nowSeconds?:number,missed?:FallCheck):Combatant[]{
 const c=state.find(a=>a.id===id);
 if(!c||c.defeated||feet<=0)return [...state];
 const caught=cushionLanding(state,id,feet);
 if(caught){
  const left=feet-15,upright=hurtInSaddle(caught.state,[id,caught.mountId],left,turnOwnerId,roll,nowSeconds);
  return upright.map(a=>a.id===id?fallNote(a,{feet:left,damage:Math.max(0,c.currentHp+c.tempHp-a.currentHp-a.tempHp)}):a);
 }
 const raw=ancestryFallingDamage(c,feet);
 // Arrest a Fall, for whoever can Fly and has a reaction left.
 const wings=raw>0&&c.currentHp>0&&reviewedFlySpeed(c,nowSeconds)!==undefined&&combatReactionEligible(c,ARREST)&&!c.conditions.some(k=>['Paralyzed','Unconscious'].includes(k.name))?fallCheck(state,c,feet,15):undefined;
 if(wings){
  const slowed=['success','criticalSuccess'].includes(evaluateDegreeOfSuccess(wings.natural,wings.total,wings.dc));
  state=state.map(a=>a.id===id?spendCombatReaction(a,ARREST):a);
  if(slowed)return state.map(a=>a.id===id?fallNote(a,{feet,damage:0,saved:'arrest',check:wings}):a);
 }
 const hit=raw>0?applyCombatDamage([...state],{targetId:id,rawDamage:raw,damageType:'bludgeoning',isCrit:false,extra:{falling:true,nowSeconds}},turnOwnerId,roll):undefined;
 return (hit?.state??markLanding(state,id,feet)).map(a=>a.id===id?{...a,lastFall:{feet,damage:hit?.damage??0,count:(c.lastFall?.count??0)+1,...(wings??missed?{check:wings??missed}:{})}}:a);
}
export function fallFrom(state:readonly Combatant[],c:Combatant,encounterId:string,turnOwnerId:string|undefined,roll:DieRoller,tell?:(c:Combatant,feet:number,damage:number)=>void,nowSeconds?:number):Combatant[]{
 const feet=perchOf(c)?.feet??0,next=hurtByFall(state.map(a=>a.id===c.id?setPerch(a,undefined,encounterId):a),c.id,feet,turnOwnerId,roll,nowSeconds);
 if(!tell)return next;
 tell(c,feet,c.defeated?0:next.find(a=>a.id===c.id)!.lastFall?.damage??0);
 // Told already: the board announces only the falls it finds.
 return next.map(a=>{if(a.id!==c.id)return a;const {lastFall:_,...rest}=a;return c.lastFall?{...rest,lastFall:c.lastFall}:rest;});
}
/** One square of being pushed, pulled or carried. Along a ledge the creature stays on it; off a ledge, a ladder or any edge it falls to the ground there, unless it holds on. */
export function forcedStep(state:readonly Combatant[],id:string,point:{x:number;y:number;zFt:number},place:(state:readonly Combatant[],point:{x:number;y:number;zFt:number})=>Combatant[],tiles?:Map<string,GridTile>,turnOwnerId?:string,roll?:DieRoller,nowSeconds?:number):Combatant[]{
 const c=state.find(a=>a.id===id);
 if(!c)return [...state];
 const perch=perchOf(c),mark=c.sourceScopedEffects?.find(e=>e.sourceId===PERCH);
 if(perch&&mark&&perch.feet===LEDGE_FT&&point.zFt===c.zFt&&ledgeOver(state,perch.ownerId,point.x,point.y,footprintWidth(c))){
  const kept={...mark,option:JSON.stringify({...perch,x:point.x,y:point.y})};
  return place(state,point).map(a=>a.id===id?{...a,sourceScopedEffects:[...(a.sourceScopedEffects??[]),kept]}:a);
 }
 const ground=tiles?getTileElevationFt(point.x,point.y,tiles):perch?.groundFt??point.zFt;
 if(!perch&&(isAirborne(c)||c.zFt-ground<=0||point.zFt!==ground))return place(state,point);
 const edge=grabEdge(state,c,c.zFt-ground);
 if(edge?.held)return edge.held;
 const from=edge?state.map(a=>a.id===id?spendCombatReaction(a,EDGE):a):state;
 return hurtByFall(place(from,{...point,zFt:ground}),id,c.zFt-ground,turnOwnerId,roll,nowSeconds,edge?.check);
}
/** The map with everything raised on it. It is read from the owners, so the ground comes back when it goes. */
export function projectRaisedWalls(tiles:Map<string,GridTile>,state:readonly Combatant[]):Map<string,GridTile>{
 const owners=state.filter(o=>o.sourceScopedEffects?.some(e=>e.ownerId===o.id&&Object.hasOwn(raisedNames,e.sourceId)));
 const old=[...tiles].filter(([,t])=>t.raised||t.mound);
 if(!owners.length&&!old.length)return tiles;
 const next=new Map(tiles);
 for(const [key,t] of old){
  const ground=t.mound?t.mound.over:t;
  if(!ground||ground.raised?.bare)next.delete(key);else{const bare={...ground};delete bare.raised;next.set(key,bare);}
 }
 for(const owner of owners){
  const part=(sourceId:string,section:number,hp:number,maxHp:number):RaisedSection=>({ownerId:owner.id,sourceId,section,hp,maxHp,...raisedNames[sourceId]});
  const b=raisedBerms(owner);
  b?.cells.forEach(([x,y],i)=>{
   const key=tileKey(x,y),over=next.get(key);
   if(b.hp[i]<=0||over?.terrain==='wall'||over?.mound)return;
   const name=raisedNames[JAGGED_BERMS];
   next.set(key,{x,y,terrain:'cover',floorMaterial:'earth',label:name.name+' ('+b.hp[i]+'/'+b.maxHp+' HP)',elevationFt:(over?.elevationFt??0)+name.heightFt,...(over?.raised?{raised:over.raised}:{}),
    mound:{...part(JAGGED_BERMS,i,b.hp[i],b.maxHp),...(over?{over}:{})}});
  });
  for(const sourceId of wallSources){
   const wall=raisedWall(owner,sourceId);
   wall?.edges.forEach(([x,y,side],i)=>{
    const section=sectionOf(wall,i),hp=wall.hp[section],key=tileKey(x,y),tile=next.get(key);
    if(hp>0)next.set(key,{...(tile??{x,y,terrain:'open' as const}),raised:{...(tile?tile.raised:{bare:true as const}),[side?'west':'north']:{...part(sourceId,section,hp,wall.maxHp),...(wall.ledges?{ledge:wall.ledges[i][0]===x&&wall.ledges[i][1]===y?'near' as const:'far' as const}:{})}}});
   });
  }
 }
 return next;
}
/** The thorns, ice, or placed impulse terrain owned by this creature right now, as the same kind of ground a spell leaves. */
export function stanceTerrain(owner:Combatant,encounterId:string):TemporaryTerrainGrant[]{
 const placed=placedImpulseZones(owner,encounterId);
 const ground=keptGround(owner),g=ground&&growthOf(owner,ground);
 if(!g||!g.cells.length||owner.x!==g.x||owner.y!==g.y)return placed;
 const zone={id:'stance:'+owner.id+':'+ground,sourceId:ground,originId:owner.id,encounterId,difficult:false,cells:g.cells.map(([x,y])=>({x,y,elevationFt:g.zFt}))};
 // Whoever walks onto the ice falls unless it Balances, against the impulse DC - 2.
 if(ground===WINTER_SLEET)return [...placed,...(owner.classDC&&owner.classDC>2?[{...zone,balance:{statistic:'reflex' as const,alternativeSkill:'acrobatics' as const},saveDC:owner.classDC-2,
  sourceTraits:['cold','impulse','kineticist','primal','stance','water'],duration:{kind:'turns' as const,actorId:owner.id,boundary:'end' as const,remaining:1}}]:[])];
 return [...placed,{...zone,damage:{formula:String(ravelDamage(owner.level,g.wet)),type:'piercing',trigger:'enter-square'},
  sourceTraits:['impulse','kineticist','plant','primal','stance','wood'],duration:{kind:'turns',actorId:owner.id,boundary:'end',remaining:1}}];
}
export const hasStanceTerrain=(c:Combatant)=>!!c.sourceScopedEffects?.some(e=>isGround(e.sourceId)||PLACED_IMPULSE_ZONES.has(e.sourceId))&&stanceTerrain(c,'').length>0;

/** Unspecified open ground is earth, the board's default. */
const soil=(tile:GridTile|undefined)=>tile?.terrain==='water'||tile?.floorMaterial==='earth'||tile?.floorMaterial===undefined&&(!tile||tile.terrain==='open');
/** Thorns or ice cover the ground of the 10-foot aura, around where its owner stands now. */
export function growStanceTerrain(state:readonly Combatant[],ownerId:string,board:Pick<CombatEncounterData,'gridWidth'|'gridHeight'>,tiles:Map<string,GridTile>):Combatant[]{
 return state.map(c=>{
  const ground=c.id===ownerId?keptGround(c):undefined;
  if(!ground)return c;
  const cells:[number,number][]=[],floor=getTileElevationFt(c.x,c.y,tiles),reach=5;
  for(let y=Math.max(0,c.y-reach);y<Math.min(board.gridHeight,c.y+reach+1);y++)for(let x=Math.max(0,c.x-reach);x<Math.min(board.gridWidth,c.x+reach+1);x++){
   const at={x,y,zFt:getTileElevationFt(x,y,tiles)};
   if(tiles.get(tileKey(x,y))?.terrain==='wall'||at.zFt!==floor||creatureDistanceFt(c,at)>10||checkCreatureLine(c,at,tiles).blocked)continue;
   cells.push([x,y]);
  }
  const growth:Growth={x:c.x,y:c.y,zFt:floor,wet:cells.some(([x,y])=>soil(tiles.get(tileKey(x,y)))),cells};
  return {...c,sourceScopedEffects:replaceExclusiveScopedEffect(c.sourceScopedEffects??[],c.id,ground,{targetId:c.id,option:JSON.stringify(growth),duration:{kind:'until-removed'}})};
 });
}
const stands=(c:Combatant,owner:Combatant)=>c.id!==owner.id&&!safeFromAura(owner,c.id)&&stanceTerrain(owner,'').some(z=>{const under=new Set(footprintCells(c).map(p=>tileKey(p.x,p.y)));return z.cells.some(p=>p.elevationFt===c.zFt&&under.has(tileKey(p.x,p.y)));});
/** Whoever starts a turn in the thorns is slowed until it leaves them. */
export function hinderInStanceTerrain(state:readonly Combatant[],startIds:readonly string[]):Combatant[]{
 const owners=state.filter(c=>keptGround(c)===RAVEL_OF_THORNS&&hasStanceTerrain(c));
 if(!owners.length&&!state.some(c=>startIds.includes(c.id)&&own(c,HINDERED)))return [...state];
 return state.map(c=>{
  if(!startIds.includes(c.id))return c;
  const owner=c.defeated?undefined:owners.find(o=>stands(c,o));
  if(!owner&&!own(c,HINDERED))return c;
  return {...c,sourceScopedEffects:owner?replaceExclusiveScopedEffect(c.sourceScopedEffects??[],c.id,HINDERED,{targetId:owner.id,option:'speed',duration:{kind:'until-removed'}}):removeScopedSource(c.sourceScopedEffects??[],c.id,HINDERED)};
 });
}
export function stanceTerrainSpeedModifiers(actor:Combatant,state:readonly Combatant[]):NumericModifier[]{
 const mark=own(actor,HINDERED),owner=mark&&state.find(c=>c.id===mark.targetId);
 return owner&&keptGround(owner)===RAVEL_OF_THORNS&&stands(actor,owner)?[{source:RAVEL_OF_THORNS,type:'circumstance',value:-10}]:[];
}
/** After anyone is placed elsewhere: thorns whose owner moved are gone, ice has moved along (its edge is
 * measured again at the end of the turn), and whoever left the thorns is no longer slowed. */
export function reconcileStanceTerrain(state:Combatant[]):Combatant[]{
 if(!state.some(c=>c.sourceScopedEffects?.some(e=>isGround(e.sourceId)||e.sourceId===HINDERED)))return state;
 const settled=state.map(c=>{
  const thorns=growthOf(c,RAVEL_OF_THORNS),ice=growthOf(c,WINTER_SLEET);
  if(thorns&&(thorns.x!==c.x||thorns.y!==c.y))c={...c,sourceScopedEffects:removeScopedSource(c.sourceScopedEffects!,c.id,RAVEL_OF_THORNS)};
  if(!ice||ice.x===c.x&&ice.y===c.y)return c;
  const dx=c.x-ice.x,dy=c.y-ice.y,moved:Growth={...ice,x:c.x,y:c.y,zFt:c.zFt??0,cells:ice.cells.map(([x,y])=>[x+dx,y+dy] as const).filter(([x,y])=>x>=0&&y>=0)};
  return {...c,sourceScopedEffects:replaceExclusiveScopedEffect(c.sourceScopedEffects!,c.id,WINTER_SLEET,{targetId:c.id,option:JSON.stringify(moved),duration:{kind:'until-removed'}})};
 });
 return settled.map(c=>own(c,HINDERED)&&!stanceTerrainSpeedModifiers(c,settled).length?{...c,sourceScopedEffects:removeScopedSource(c.sourceScopedEffects!,c.id,HINDERED)}:c);
}
