import type {Combatant,CombatEncounterData,GridTile,MapLightSource,DarknessZone} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange,RuleIssue} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {abilityResourceIssue,spendAbilityResource,type AbilityClock,type AbilityFrequency} from './abilityResources';
import {combatActionRestrictions} from './combatConditionProjection';
import {npcRangedThreat} from './guardWeapons';
import {getPf2eDistanceFt,getTileElevationFt,tileKey} from '../combat/gridGeometry';
import {occupiedSquareKeys,sizeSquares} from '../combat/areaGeometry';
import {checkLineAndCover,computeSquareLightLevel} from '../combat/visibility';
import {applyNonTraversalPlacement} from '../combat/legacyBoardMovement';
import {equalJson,isJson} from '../core/predicates';
import {combatLightsForState} from './wispAbilities';

export const ASTRAL_BLINK='creature:stalker-astral-blink';
export const TELEPORT_EFFECT='movement.teleport';
const teleportPolicy={rangeFt:15,visible:true,sameElevation:true,frequency:'once-per-round'} as const;
const equal=(a:unknown,b:unknown)=>isJson(a)&&isJson(b)&&equalJson(a,b);
const source={id:ASTRAL_BLINK,kind:'creature' as const,name:'Astral Blink'};
const traits=['concentrate','manipulate','teleportation'];
const description="Published rule (manual unless separately automated): Frequency once per round\nEffect The stalker steps sideways into the astral realm, reappearing nearby. The stalker teleports to an unoccupied space within 15 feet that they can see.";
const policy:AbilityFrequency={kind:'scope',scope:'round',limit:1};
export function ownsAstralBlink(actor:Combatant):boolean{
 const root=actor.monsterSaveRoot;
 return actor.side==='enemy'&&root?.parentId==='pathfinder-monster-core-2:DPPATAIrZ7rJJtJG'&&root.revision==='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'&&root.actorId===actor.id&&root.placementId===actor.sourceEnemyId&&actor.abilities?.filter(a=>a.name==='Astral Blink'&&a.actions===1&&a.description===description&&a.traits?.length===traits.length&&traits.every(t=>a.traits!.includes(t))).length===1;
}
type BlinkGeometry={encounter:CombatEncounterData;tileMap:Map<string,GridTile>;lightSources:readonly MapLightSource[];darknessZones:readonly DarknessZone[];round:number};
export function astralBlinkActorIssue(actor:Combatant,clock:AbilityClock):string|undefined{
 if(!ownsAstralBlink(actor))return 'Exact Stalker Astral Blink source unavailable';
 if(actor.defeated||actor.currentHp<=0||sizeSquares(actor.size)!==1||actor.mountedOnId||actor.mountedRiderId||actor.conditions.some(c=>['Blinded','Grabbed','Restrained','Confused','Fleeing','Controlled','Raging','Hidden','Undetected','Invisible'].includes(c.name))||combatActionRestrictions(actor,{id:ASTRAL_BLINK,traits,relatedToFascination:false}).length)return 'Unsupported teleport actor state';
 return abilityResourceIssue(actor.abilityResources,actor.id,ASTRAL_BLINK,policy,clock);
}
export function astralBlinkIssue(actor:Combatant,state:readonly Combatant[],g:BlinkGeometry,x:number,y:number):string|undefined{
 const issue=astralBlinkActorIssue(actor,{encounterId:g.encounter.id,round:g.round});
 if(issue)return issue;
 const {encounter,tileMap}=g;
 if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||x<0||y<0||x>=encounter.gridWidth||y>=encounter.gridHeight||getPf2eDistanceFt(actor.x,actor.y,x,y)>teleportPolicy.rangeFt||(x===actor.x&&y===actor.y))return 'Destination outside 15-foot blink range';
 const tile=tileMap.get(tileKey(x,y));
 if((tile&&!['open','difficult','greater_difficult'].includes(tile.terrain))||tile?.objectKind||getTileElevationFt(x,y,tileMap)!==actor.zFt||actor.zFt!==getTileElevationFt(actor.x,actor.y,tileMap)||state.some(c=>c.id!==actor.id&&!c.defeated&&occupiedSquareKeys(c).includes(tileKey(x,y))))return 'Destination is not a supported unoccupied space';
 if(state.some(c=>c.conditions.some(k=>['Grabbed','Restrained'].includes(k.name)&&k.sourceId===actor.id)))return 'Teleporting a grappler requires separate release handling';
 if(checkLineAndCover(actor.x,actor.y,x,y,tileMap,true).blocked)return 'Destination cannot be seen';
 const illumination=computeSquareLightLevel(x,y,encounter,tileMap,combatLightsForState(g.lightSources,state),[...g.darknessZones]);
 if(illumination==='dark'&&actor.vision!=='darkvision')return 'Destination is not visible in darkness';
 if(npcRangedThreat(actor,state,tileMap))return 'Manipulate reaction window not migrated';
}
export function chooseAstralBlink(actor:Combatant,state:readonly Combatant[],g:BlinkGeometry,target:Combatant,reachable:ReadonlyMap<string,unknown>){
 if(actor.actionsRemaining<1||astralBlinkActorIssue(actor,{encounterId:g.encounter.id,round:g.round}))return;
 const distance=(x:number,y:number)=>getPf2eDistanceFt(x,y,target.x,target.y);
 const score=(x:number,y:number)=>-distance(x,y)-(checkLineAndCover(x,y,target.x,target.y,g.tileMap).blocked?50:0);
 let bestScore=score(actor.x,actor.y),best:{x:number;y:number}|undefined;
 for(const k of reachable.keys()){const [x,y]=k.split(',').map(Number);bestScore=Math.max(bestScore,score(x,y));}
 for(let y=actor.y-3;y<=actor.y+3;y++)for(let x=actor.x-3;x<=actor.x+3;x++){
  const s=score(x,y);
  if(s<=bestScore||astralBlinkIssue(actor,state,g,x,y))continue;
  bestScore=s;best={x,y};
 }
 return best;
}
export const astralBlinkDefinition:ActionDefinition={id:ASTRAL_BLINK,source,automation:'automated',traits:{action:traits.map(id=>({id}))},costs:[{id:ASTRAL_BLINK+':cost',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[{id:ASTRAL_BLINK+':effect',type:TELEPORT_EFFECT,data:teleportPolicy}]};
export function astralBlinkRequest(id:string,actorId:string,x:number,y:number):ActionRequest{return {id,actorId,actionId:ASTRAL_BLINK,targetIds:[],choices:{x,y}};}
export function createTeleportHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],i:Parameters<EffectHandler<Combatant[]>['validate']>[1])=>{
  const actor=state.find(c=>c.id===i.action.context.actorId),f=i.action.context.facts,x=f['blink.x'],y=f['blink.y'];
  const ctx=i.action.context,instance=ctx.instance;
  if(!actor||actor.id!==g.turnOwnerId||typeof x!=='number'||typeof y!=='number'||!instance||instance.actorId!==actor.id||instance.actionId!==ASTRAL_BLINK||ctx.targetIds.length||i.targetId!==undefined||!equal(i.action.definition,astralBlinkDefinition)||!equal(i.effect,astralBlinkDefinition.effects[0])||i.occurrenceId!==JSON.stringify([instance.id,i.effect.id]))return {issue:'Invalid acting teleport source or destination'};
  return {actor,x,y,issue:astralBlinkIssue(actor,state,g,x,y)};
 };
 return {type:TELEPORT_EFFECT,validate(state,i):RuleIssue[]{const {issue}=read(state,i);return issue?[{code:'blink-unavailable',ruleId:ASTRAL_BLINK,message:issue,source}]:[];},
 begin(state,i){
  const {actor,x,y,issue}=read(state,i);
  if(!actor||x===undefined||y===undefined||issue)throw Error(issue??'Invalid Astral Blink');
  return {status:'continue',changes:[{id:i.occurrenceId,type:TELEPORT_EFFECT,entityId:actor.id,source,data:{x,y,fromX:actor.x,fromY:actor.y,zFt:actor.zFt,encounterId:g.encounter.id,round:g.round}}],events:[],trace:[{phase:'effect',ruleId:ASTRAL_BLINK,outcome:'applied',detail:'Teleported without traversing intervening squares',source}]};
 }};
}
export function applyTeleportChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data,actor=state.find(c=>c.id===change.entityId);
 if(change.type!==TELEPORT_EFFECT||!equal(change.source,source)||!actor||Object.keys(d).length!==7||typeof d.x!=='number'||typeof d.y!=='number'||!Number.isSafeInteger(d.x)||!Number.isSafeInteger(d.y)||d.x<0||d.y<0||typeof d.encounterId!=='string'||typeof d.round!=='number'||actor.x!==d.fromX||actor.y!==d.fromY||actor.zFt!==d.zFt||getPf2eDistanceFt(actor.x,actor.y,d.x,d.y)>teleportPolicy.rangeFt||getPf2eDistanceFt(actor.x,actor.y,d.x,d.y)===0||astralBlinkActorIssue(actor,{encounterId:d.encounterId,round:d.round})||state.some(c=>c.id!==actor.id&&!c.defeated&&occupiedSquareKeys(c).includes(tileKey(Number(d.x),Number(d.y))))||state.some(c=>c.conditions.some(k=>['Grabbed','Restrained'].includes(k.name)&&k.sourceId===actor.id)))throw Error('Invalid Astral Blink delta');
 const resources=spendAbilityResource(actor.abilityResources,actor.id,ASTRAL_BLINK,policy,{encounterId:d.encounterId,round:d.round});
 return applyNonTraversalPlacement(state,actor.id,{x:d.x,y:d.y,zFt:actor.zFt}).map(c=>c.id===actor.id?{...c,abilityResources:resources}:c);
}
