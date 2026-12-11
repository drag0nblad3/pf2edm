import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest} from '../core/contracts';
import {ownsClassChoice} from '../imports/classChoiceAuthority';
import {exclusiveScopedEffect,replaceExclusiveScopedEffect} from '../effects/sourceScopedEffects';
import type {StrikeGeometry} from './atomicStrike';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {combatLightsForState} from './wispAbilities';

export const TEN_PACES_MOVE='actions:EeM0Czaep7G5ZSh5';
export const INTO_FRAY_MOVE='actions:Uq2qy9aGNQ5JcPI1';
const profiles=[{id:TEN_PACES_MOVE,choice:'class-features:qRLRrHf0kzaJ7xt0',name:'Ten Paces',mode:'step' as const,stepDistance:10},
 {id:INTO_FRAY_MOVE,choice:'class-features:a3pSIKkDVTvvNSRO',name:'Into the Fray',mode:'stride' as const,stepDistance:undefined}];
export const openingMoveProfile=(id:string)=>profiles.find(p=>p.id===id);
const owns=(a:Combatant,id:string)=>{const p=openingMoveProfile(id);return !!p&&a.side==='pc'&&!a.masterCombatantId&&ownsClassChoice(a,{className:'Gunslinger',level:1,parentId:'class-features:LDqVxLKrwEqSegiu',choiceId:p.choice,action:{id,cost:'free'}});};
export const openingMoveDefinitions:ActionDefinition[]=profiles.map(p=>({id:p.id,source:{id:p.id,kind:'class',name:p.name},automation:'automated',traits:{action:[{id:'move'}]},costs:[],target:{kind:'self',min:0,max:0},effects:[{id:p.id+':movement',type:'ground.move',data:{}}]}));
/** Initiative grants the movement independent of the optional weapon draw. */
export function grantGunslingerOpeningMove(actor:Combatant):Combatant{
 const p=profiles.find(p=>owns(actor,p.id));
 if(!p||actor.defeated)return actor;
 return {...actor,sourceScopedEffects:replaceExclusiveScopedEffect(actor.sourceScopedEffects??[],actor.id,p.id,{targetId:actor.id,option:'opening-movement',duration:{kind:'turns',actorId:actor.id,boundary:'end',remaining:1}})};
}
export function expireGunslingerOpeningMove(actor:Combatant):Combatant{
 if(!actor.sourceScopedEffects?.some(e=>openingMoveProfile(e.sourceId)&&e.option==='opening-movement'))return actor;
 return {...actor,sourceScopedEffects:actor.sourceScopedEffects.filter(e=>!openingMoveProfile(e.sourceId)||e.option!=='opening-movement')};
}
export function openingMoveReady(actor:Combatant,id:string,g:StrikeGeometry|undefined):boolean{
 if(!g||g.round!==1||g.turnOwnerId!==actor.id||actor.defeated||!owns(actor,id))return false;
 const mark=exclusiveScopedEffect(actor.sourceScopedEffects??[],actor.id,id);
 return !!mark&&mark.targetId===actor.id&&mark.option==='opening-movement'&&mark.duration.kind==='turns'&&mark.duration.actorId===actor.id&&mark.duration.boundary==='end'&&mark.duration.remaining===1;
}
export function openingMoveDestination(state:readonly Combatant[],actor:Combatant,id:string,g:StrikeGeometry,x:number,y:number,zFt:number):boolean{
 if(!openingMoveReady(actor,id,g)||x===actor.x&&y===actor.y)return false;
 if(id===TEN_PACES_MOVE)return true;
 const lights=combatLightsForState(g.lightSources,state);
 return state.some(foe=>foe.side==='enemy'&&!foe.defeated&&!checkCreatureLine(actor,foe,g.tileMap).blocked&&getTargetVisibilityState(actor,foe,g.encounter,g.tileMap,lights,g.darknessZones).state!=='hidden'&&creatureDistanceFt({...actor,x,y,zFt},foe)<creatureDistanceFt(actor,foe));
}
export function openingMoveRequest(id:string,actorId:string,actionId:string,x:number,y:number,path?:readonly string[]):ActionRequest{
 return {id,actorId,actionId,targetIds:[],choices:{x,y,...(path?{path:[...path]}:{})}};
}
