import {creatureTemplateModifier,validCreatureTemplate} from '../core/creatureTemplate';
import {noteCast} from './recentCasts';
import {containedById} from '../effects/internalContainment';
import {heldBy} from './conditionDependencies';
import type {Combatant,CombatEncounterData,GridTile,MapLightSource,DarknessZone} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange,RuleIssue} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {abilityResourceIssue,spendAbilityResource,type AbilityClock,type AbilityFrequency} from './abilityResources';
import {combatActionRestrictions} from './combatConditionProjection';
import {getPf2eDistanceFt,getPf2eDistanceFt3D,getTileElevationFt,tileKey} from '../combat/gridGeometry';
import {occupiedSquareKeys,sizeSquares} from '../combat/areaGeometry';
import {checkLineAndCover,computeSquareLightLevel} from '../combat/visibility';
import {applyNonTraversalPlacement} from '../combat/legacyBoardMovement';
import {equalJson,isJson} from '../core/predicates';
import {ownedEnemyPlacement} from '../../bestiary';
import {publishedInnateSpellFact,publishedEnemyInnateTeleport} from '../../monsterSpells';
import {spellCastingIssue} from './spellDisruption';
import {combatLightsForState} from './wispAbilities';
import {rootManipulateReactionIssue} from './manipulateReactionDriver';
import type {PreparedAction} from '../core/actionResolver';
import type {InnateCastBinding,InnateCastStock} from './rootInnateCastStart';

export const ASTRAL_POUNCE='creature:stalker-astral-pounce';
export const ASTRAL_BLINK='creature:stalker-astral-blink';
export const INNATE_TRANSLOCATE='spell:innate-translocate-rank-4';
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
const pounceDescription="Published rule (manual unless separately automated): Requirements The stalker hasn't used Astral Blink this round\nEffect The stalker Astral Blinks or Strides and makes a Strike at the end of that movement. If the stalker began this action @UUID[Compendium.pf2e.conditionitems.Item.Hidden], it remains hidden until after this ability's Strike. The stalker then Astral Blinks or Strides again, whichever it did not already do.";
export function ownsAstralPounce(actor:Combatant):boolean{
 return ownsAstralBlink(actor)&&actor.abilities?.filter(a=>a.name==='Astral Pounce'&&a.actions===2&&a.description===pounceDescription&&!(a.traits?.length)).length===1;
}
// Only the first movement of this source-owned activity retains Hidden.
// Request choices cannot grant this exception; the parent builds its child.
export function preservesActivityHidden(actor:Combatant,i:EffectInvocation):boolean{
 const ctx=i.action.context;
 return ctx.parentActionId===ASTRAL_POUNCE&&ctx.instance?.mode==='subordinate'&&!!ctx.instance.parentId&&ctx.instance.actorId===actor.id&&ctx.facts['movement.preserveHidden']===true&&ownsAstralPounce(actor);
}
const innateSource={id:'spells:VlNcjmYyu95vOUe8',kind:'spell' as const,name:'Translocate'};
const innatePolicy={rangeFt:120,visible:true,sameElevation:false,frequency:'owned-innate'} as const;
const teleportSpell={id:INNATE_TRANSLOCATE,traits,isSpellAttack:false};
export function ownedInnateTeleport(actor:Combatant){
 const root=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||!root||root.revision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'||root.actorId!==actor.id||!root.placementId||root.placementId!==actor.sourceEnemyId)return;
 const rows=actor.abilities?.filter(a=>a.name==='Translocate'||a.name==='Translocate (At Will)')??[];
 if(rows.length!==1)return;
 const row=rows[0],fact=publishedInnateSpellFact(root.parentId,row.name);
 const expected=publishedEnemyInnateTeleport(root.parentId,row.name);
 if(!fact||!expected||!equal(JSON.parse(JSON.stringify(row)),expected))return;
 const frequency:AbilityFrequency=fact.dailyUses===null?'unlimited':{kind:'scope',scope:'day',limit:fact.dailyUses};
 return {key:'innate:'+fact.itemId,frequency,row,dc:fact.dc+(validCreatureTemplate(actor.effectiveCreatureTemplate)?creatureTemplateModifier(actor.effectiveCreatureTemplate):0)};
}
type BlinkGeometry={encounter:CombatEncounterData;tileMap:Map<string,GridTile>;lightSources:readonly MapLightSource[];darknessZones:readonly DarknessZone[];round:number;nowSeconds?:number};
export function astralBlinkActorIssue(actor:Combatant,clock:AbilityClock,preserveHidden=false):string|undefined{
 if(!ownsAstralBlink(actor))return 'Exact Stalker Astral Blink source unavailable';
 if(actor.defeated||actor.currentHp<=0||actor.burrowDepthFt||containedById(actor)||sizeSquares(actor.size)!==1||actor.mountedOnId||actor.mountedRiderId||actor.conditions.some(c=>['Blinded','Grabbed','Restrained','Confused','Fleeing','Controlled','Raging','Undetected','Invisible'].includes(c.name)||c.name==='Hidden'&&!preserveHidden)||combatActionRestrictions(actor,{id:ASTRAL_BLINK,traits,relatedToFascination:false}).length)return 'Unsupported teleport actor state';
 return abilityResourceIssue(actor.abilityResources,actor.id,ASTRAL_BLINK,policy,clock);
}
function teleportActorIssue(actor:Combatant,clock:AbilityClock,innate:boolean,preserveHidden=false):string|undefined{
 if(!innate)return astralBlinkActorIssue(actor,clock,preserveHidden);
 const owned=ownedInnateTeleport(actor);
 if(!owned)return 'Exact rank-four innate spell source unavailable';
 if(actor.defeated||actor.currentHp<=0||actor.burrowDepthFt||containedById(actor)||actor.mountedOnId||actor.mountedRiderId||actor.conditions.some(c=>['Blinded','Grabbed','Restrained','Confused','Fleeing','Controlled','Hidden','Undetected','Invisible'].includes(c.name))||spellCastingIssue(actor,teleportSpell))return 'Unsupported teleport casting state';
 return abilityResourceIssue(actor.abilityResources,actor.id,owned.key,owned.frequency,clock);
}
function destinationClear(actor:Combatant,state:readonly Combatant[],x:number,y:number){
 return !occupiedSquareKeys({...actor,x,y}).some(key=>state.some(c=>c.id!==actor.id&&!c.defeated&&occupiedSquareKeys(c).includes(key)));
}
function teleportIssue(actor:Combatant,state:readonly Combatant[],g:BlinkGeometry,x:number,y:number,innate:boolean,preserveHidden=false):string|undefined{
 const issue=teleportActorIssue(actor,{encounterId:g.encounter.id,round:g.round,nowSeconds:g.nowSeconds},innate,preserveHidden);
 if(issue)return issue;
 const {encounter,tileMap}=g;
 if(innate){
  const placed=ownedEnemyPlacement(actor,encounter),owned=ownedInnateTeleport(actor);
  if(!placed||placed.compendiumId!==actor.monsterSaveRoot?.parentId||!owned||placed.abilities.filter(a=>a.name===owned.row.name&&equal(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(owned.row)))).length!==1)return 'Innate spell differs from encounter acquisition';
 }
 const range=innate?innatePolicy.rangeFt:teleportPolicy.rangeFt;
 const destinationZ=innate?getTileElevationFt(x,y,tileMap):actor.zFt;
 if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||!Number.isFinite(destinationZ)||getPf2eDistanceFt3D(actor.x,actor.y,actor.zFt,x,y,destinationZ)>range||(x===actor.x&&y===actor.y))return 'Destination outside teleport range';
 for(const key of occupiedSquareKeys({...actor,x,y})){
  const [cx,cy]=key.split(',').map(Number),tile=tileMap.get(key);
  if(cx<0||cy<0||cx>=encounter.gridWidth||cy>=encounter.gridHeight||(tile&&!['open','difficult','greater_difficult'].includes(tile.terrain))||tile?.objectKind||getTileElevationFt(cx,cy,tileMap)!==destinationZ)return 'Destination is not a supported unoccupied space';
 }
 if(!destinationClear(actor,state,x,y)||actor.zFt!==getTileElevationFt(actor.x,actor.y,tileMap))return 'Destination is not a supported unoccupied space';
 if(state.some(c=>c.conditions.some(k=>heldBy(k,actor.id))))return 'Teleporting a grappler requires separate release handling';
 if(checkLineAndCover(actor.x,actor.y,x,y,tileMap,true).blocked)return 'Destination cannot be seen';
 const illumination=computeSquareLightLevel(x,y,encounter,tileMap,combatLightsForState(g.lightSources,state),[...g.darknessZones]);
 if(illumination==='dark'&&actor.vision!=='darkvision')return 'Destination is not visible in darkness';
 if(innate&&'turnOwnerId' in g){
  return rootManipulateReactionIssue(state,actor,{encounter,tileMap,strike:g as StrikeGeometry});
 }
}
export function innateTeleportStock(actor:Combatant):InnateCastStock|undefined{
 const owned=ownedInnateTeleport(actor);
 return owned&&{source:innateSource,key:owned.key,frequency:owned.frequency};
}
/** What a Counterspell against it is measured by. */
export const innateTeleportCounter=(actor:Combatant)=>({name:'Translocate',rank:4,dc:ownedInnateTeleport(actor)!.dc});
export function innateTeleportCast(state:readonly Combatant[],action:PreparedAction,g:StrikeGeometry):InnateCastBinding|undefined{
 const c=action.context,actor=state.find(a=>a.id===c.actorId),stock=actor&&innateTeleportStock(actor);
 if(c.actionId!==INNATE_TRANSLOCATE||!stock)return;
 return {spell:teleportSpell,stock,cast:innateTeleportCounter(actor),ready:(working,prepared)=>{
  const context=prepared.context,a=working.find(p=>p.id===context.actorId),x=context.facts['blink.x'],y=context.facts['blink.y'];
  return !!a&&typeof x==='number'&&typeof y==='number'&&!teleportIssue(a,working,g,x,y,true);
 }};
}
export function astralBlinkIssue(actor:Combatant,state:readonly Combatant[],g:BlinkGeometry,x:number,y:number,preserveHidden=false){return teleportIssue(actor,state,g,x,y,false,preserveHidden);}
/** For an activity that casts the spell as part of it (landingStrike.ts). */
export const innateTeleportSpell=teleportSpell;
export const innateTeleportIssue=(actor:Combatant,state:readonly Combatant[],g:StrikeGeometry,x:number,y:number)=>teleportIssue(actor,state,g,x,y,true);
export function chooseInnateTeleport(actor:Combatant,state:readonly Combatant[],g:BlinkGeometry,target:Combatant){
 if(actor.actionsRemaining<2||teleportActorIssue(actor,{encounterId:g.encounter.id,round:g.round,nowSeconds:g.nowSeconds},true))return;
 const current=getPf2eDistanceFt3D(actor.x,actor.y,actor.zFt,target.x,target.y,target.zFt);
 // Two actions must improve on two ordinary strides; do not burn a daily cast for a small gain.
 let bestGain=actor.speedFt*2,best:{x:number;y:number}|undefined;
 for(let y=Math.max(0,actor.y-24);y<Math.min(g.encounter.gridHeight,actor.y+25);y++)for(let x=Math.max(0,actor.x-24);x<Math.min(g.encounter.gridWidth,actor.x+25);x++){
  const floor=getTileElevationFt(x,y,g.tileMap);
  const gain=current-getPf2eDistanceFt3D(x,y,floor,target.x,target.y,target.zFt)+(actor.zFt!==target.zFt&&floor===target.zFt?actor.speedFt*2:0);
  if(gain<=bestGain||teleportIssue(actor,state,g,x,y,true))continue;
  bestGain=gain;best={x,y};
 }
 return best;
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
export const innateTeleportDefinition:ActionDefinition={id:INNATE_TRANSLOCATE,source:innateSource,automation:'automated',traits:{action:traits.map(id=>({id}))},costs:[{id:INNATE_TRANSLOCATE+':cost',resource:'actions',amount:2}],target:{min:0,max:0,kind:'self'},effects:[{id:INNATE_TRANSLOCATE+':effect',type:TELEPORT_EFFECT,data:innatePolicy}]};
export function innateTeleportRequest(id:string,actorId:string,x:number,y:number):ActionRequest{return {id,actorId,actionId:INNATE_TRANSLOCATE,targetIds:[],choices:{x,y}};}
export function createTeleportHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],i:Parameters<EffectHandler<Combatant[]>['validate']>[1])=>{
  const actor=state.find(c=>c.id===i.action.context.actorId),f=i.action.context.facts,x=f['blink.x'],y=f['blink.y'];
  const ctx=i.action.context,instance=ctx.instance,innate=instance?.actionId===INNATE_TRANSLOCATE,definition=innate?innateTeleportDefinition:astralBlinkDefinition;
  if(!actor||actor.id!==g.turnOwnerId||typeof x!=='number'||typeof y!=='number'||!instance||instance.actorId!==actor.id||instance.actionId!==definition.id||ctx.targetIds.length||i.targetId!==undefined||!equal(i.action.definition,definition)||!equal(i.effect,definition.effects[0])||i.occurrenceId!==JSON.stringify([instance.id,i.effect.id]))return {issue:'Invalid acting teleport source or destination',definition,innate};
  const preserveHidden=!innate&&preservesActivityHidden(actor,i)&&actor.conditions.some(c=>c.name==='Hidden');
  return {actor,x,y,definition,innate,preserveHidden,issue:teleportIssue(actor,state,g,x,y,innate,preserveHidden)};
 };
 return {type:TELEPORT_EFFECT,validate(state,i):RuleIssue[]{const {issue,definition}=read(state,i);return issue?[{code:'blink-unavailable',ruleId:definition.id,message:issue,source:definition.source}]:[];},
 begin(state,i){
  const {actor,x,y,issue,definition,innate,preserveHidden}=read(state,i);
  if(!actor||x===undefined||y===undefined||issue)throw Error(issue??'Invalid teleport');
  const toZFt=innate?getTileElevationFt(x,y,g.tileMap):actor.zFt;
  return {status:'continue',changes:[{id:i.occurrenceId,type:TELEPORT_EFFECT,entityId:actor.id,source:definition.source,data:{x,y,fromX:actor.x,fromY:actor.y,zFt:actor.zFt,...(toZFt!==actor.zFt?{toZFt}:{}),encounterId:g.encounter.id,round:g.round,...(innate?{nowSeconds:g.nowSeconds??null}:preserveHidden?{preserveHidden:true}:{})}}],events:[],trace:[{phase:'effect',ruleId:definition.id,outcome:'applied',detail:'Teleported without traversing intervening squares',source:definition.source}]};
 }};
}
export function applyTeleportChange(state:readonly Combatant[],change:StateChange,geometry?:BlinkGeometry):Combatant[]{
 const d=change.data,actor=state.find(c=>c.id===change.entityId),innate=equal(change.source,innateSource);
 const preserveHidden=d.preserveHidden===true&&!innate&&!!actor&&ownsAstralPounce(actor)&&actor.conditions.some(c=>c.name==='Hidden');
 const owned=actor&&innate?ownedInnateTeleport(actor):undefined;
 const elevated=d.toZFt!==undefined,toZFt=elevated?d.toZFt:d.zFt;
 if(elevated&&(!innate||!geometry||typeof toZFt!=='number'||!Number.isFinite(toZFt)||toZFt===d.zFt||typeof d.x!=='number'||typeof d.y!=='number'||getTileElevationFt(d.x,d.y,geometry.tileMap)!==toZFt||!actor||teleportIssue(actor,state,geometry,d.x,d.y,true)))throw Error('Invalid elevated teleport delta');
 if(change.type!==TELEPORT_EFFECT||(!innate&&!equal(change.source,source))||!actor||(innate&&!owned)||Object.keys(d).length!==(innate||preserveHidden?8:7)+(elevated?1:0)||typeof d.x!=='number'||typeof d.y!=='number'||!Number.isSafeInteger(d.x)||!Number.isSafeInteger(d.y)||d.x<0||d.y<0||typeof d.encounterId!=='string'||typeof d.round!=='number'||(innate&&d.nowSeconds!==null&&typeof d.nowSeconds!=='number')||actor.x!==d.fromX||actor.y!==d.fromY||actor.zFt!==d.zFt||typeof toZFt!=='number'||getPf2eDistanceFt3D(actor.x,actor.y,actor.zFt,d.x,d.y,toZFt)>(innate?innatePolicy.rangeFt:teleportPolicy.rangeFt)||getPf2eDistanceFt(actor.x,actor.y,d.x,d.y)===0||teleportActorIssue(actor,{encounterId:d.encounterId,round:d.round,nowSeconds:typeof d.nowSeconds==='number'?d.nowSeconds:undefined},innate,preserveHidden)||!destinationClear(actor,state,d.x,d.y)||state.some(c=>c.conditions.some(k=>heldBy(k,actor.id))))throw Error('Invalid teleport delta');
 const resources=spendAbilityResource(actor.abilityResources,actor.id,owned?.key??ASTRAL_BLINK,owned?.frequency??policy,{encounterId:d.encounterId,round:d.round,nowSeconds:typeof d.nowSeconds==='number'?d.nowSeconds:undefined});
 return applyNonTraversalPlacement(innate?noteCast(state,actor.id):state,actor.id,{x:d.x,y:d.y,zFt:toZFt}).map(c=>c.id===actor.id?{...c,abilityResources:resources}:c);
}
