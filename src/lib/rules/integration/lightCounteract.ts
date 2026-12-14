import type {Combatant,GridTile,MapLightSource} from '../../../types/pf2e';
import {checkLineAndCover} from '../combat/visibility';
import {getPf2eDistanceFt,footprintWidth} from '../combat/gridGeometry';
import {illuminationGrant,brightsoulApplicationId,brightsoulCounteractProof,BRIGHTSOUL_SOURCE} from './illumination';
import type {ConditionInstance} from '../../../types/pf2e';
import {combatLightsForState} from './wispAbilities';
import {counteract} from '../effects/counteract';
import {evaluateCheckDegree,checkedDie,type DieRoller} from '../resolution/checks';

/** Same integer ray and light occlusion policy as the board. Larger footprints
 * require an explicit ray endpoint rather than silently choosing a square. */
function ray(a:{x:number;y:number},b:{x:number;y:number}){
 const points=[{x:a.x,y:a.y}];let x=a.x,y=a.y;const dx=Math.abs(b.x-x),dy=Math.abs(b.y-y),sx=x<b.x?1:-1,sy=y<b.y?1:-1;let err=dx-dy;
 while(x!==b.x||y!==b.y){const e=2*err;if(e>-dy){err-=dy;x+=sx;}if(e<dx){err+=dx;y+=sy;}points.push({x,y});}return points;
}
export function planRayLightCounteract(state:readonly Combatant[],origin:Combatant,target:Combatant,lights:readonly MapLightSource[],tiles:Map<string,GridTile>){
 const magical=combatLightsForState(lights,state).filter(l=>l.magical===true);
 if(!magical.length)return [];
 if(footprintWidth(origin)!==1||footprintWidth(target)!==1)throw Error('Magical light ray needs a reviewed footprint endpoint');
 if(![origin.x,origin.y,target.x,target.y].every(Number.isSafeInteger)||checkLineAndCover(origin.x,origin.y,target.x,target.y,tiles).blocked)throw Error('Invalid counteract ray');
 const points=ray(origin,target),result:{bearerId:string;applicationId:string;rank:number;dc:number;brightsoul?:true}[]=[];
 for(const light of magical){
  const intersects=light.attachedToCombatantId===target.id||points.some(p=>{const distance=getPf2eDistanceFt(light.x,light.y,p.x,p.y);return distance<=light.dimRadiusFt&&(!checkLineAndCover(light.x,light.y,p.x,p.y,tiles,true).blocked||!!light.unoccludedBright&&distance<=light.brightRadiusFt);});
  if(!intersects)continue;
  const bearer=state.find(a=>a.id===light.attachedToCombatantId);
  if(bearer&&light.id==='owned-light:'+brightsoulApplicationId(bearer)){
   const proof=brightsoulCounteractProof(bearer),applicationId=brightsoulApplicationId(bearer);
   if(!proof||result.some(c=>c.applicationId===applicationId))throw Error('Brightsoul lacks exact counteract authority');
   result.push({bearerId:bearer.id,applicationId,...proof,brightsoul:true});continue;
  }
  const matches=bearer?.conditions.filter(c=>light.id==='owned-light:'+c.applicationId&&illuminationGrant(c)?.magical)??[];
  const condition=matches.length===1?matches[0]:undefined,proof=condition&&illuminationGrant(condition)?.counteract;
  if(!bearer||!condition?.applicationId||!proof)throw Error('Intersected magical light lacks original cast rank/DC or exact removal authority');
  if(result.some(c=>c.applicationId===condition.applicationId))throw Error('Duplicate magical light application');
  result.push({bearerId:bearer.id,applicationId:condition.applicationId,...proof});
 }
 return result.sort((a,b)=>a.applicationId.localeCompare(b.applicationId));
}
export function settleRayLightCounteract(state:readonly Combatant[],targets:ReturnType<typeof planRayLightCounteract>,rank:number,modifier:number,roll:DieRoller){
 if(!Number.isSafeInteger(rank)||rank<1||rank>10||!Number.isSafeInteger(modifier))throw Error('Invalid counteract casting statistic');
 const outcomes=targets.map(t=>{const natural=checkedDie(roll,20),total=natural+modifier,degree=evaluateCheckDegree(natural,total,t.dc);return {...t,natural,total,degree,...counteract(rank,{kind:'spell',rank:t.rank,dc:t.dc},degree)};});
 const next=state.map(a=>{
  const removals=outcomes.filter(o=>o.counteracted&&o.bearerId===a.id);
  if(!removals.length)return a;
  const conditions=a.conditions.filter(c=>!removals.some(o=>!o.brightsoul&&o.applicationId===c.applicationId&&illuminationGrant(c)?.magical));
  const suppression=removals.find(o=>o.brightsoul);
  if(suppression){
   const proof=brightsoulCounteractProof(a);
   if(!proof||suppression.applicationId!==brightsoulApplicationId(a)||proof.rank!==suppression.rank||proof.dc!==suppression.dc)throw Error('Stale Brightsoul counteract target');
   const condition:ConditionInstance={name:'Brightsoul Suppressed',sourceId:BRIGHTSOUL_SOURCE,applicationId:suppression.applicationId,durationRounds:checkedDie(roll,4),expiresOnId:a.id,expiresAt:'start'};
   conditions.push(condition);
  }
  return {...a,conditions};
 });
 return {state:next,outcomes};
}
