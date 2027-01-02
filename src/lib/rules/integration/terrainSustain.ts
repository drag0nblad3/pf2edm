import {mayCastReactionSpell} from './reactionSpells';
import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,Json,RandomSource,RuleEvent,RuleIssue,StateChange,RuleSource} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {GroundGeometry} from './groundMovement';
import {equalJson,isRecord} from '../core/predicates';
import {creatureDistanceFt,footprintFits,getTileElevationFt} from '../combat/gridGeometry';
import {getBurstCells} from '../combat/areaGeometry';
import {settleAuraContact,sustainedAreaContacts} from './creatureSaveAuras';
import type {StrikeGeometry} from './atomicStrike';
import {dieRollerFromRandom} from '../resolution/checks';
import {basicSaveMultiplier,scaleDamage} from '../resolution/damage';
import {resolveRolledEffectSave} from '../combat/statistics';
import {isAirborne} from '../combat/groundContact';
import {boundSpellArea} from '../imports/compiledSpellAreas';
import {areaMoves,areaReach,combatTerrainRoster,planTemporaryTerrainDamage,renewTerrainSustain,TERRAIN_DISMISS_CHANGE,TERRAIN_SUSTAIN_CHANGE,terrainGround,terrainLabel,type TerrainMove,type TemporaryTerrainGrant,type TerrainDamageContact} from './temporaryBattlefieldTerrain';
import {terrainContactDamageContext,terrainContactImmune} from './terrainContactResolution';
import {rollReviewedFormula} from './reviewedPrimitiveValues';
import {canSustainCombatEffect} from './combatSustain';
import {saveResponsePossible,resolveNativeSaveResponses,applyNativeSaveResponses,saveResponseData} from './nativeSaveResponses';
import {damageReactionCandidate} from './damageReactionEligibility';
import {applyCombatDamage,resolveCombatDamageMitigation} from './combatDamage';
import {createDamageWindows,damagePhase,type DamageDecision} from './nativeDamageWindows';
import {nativeRegenerationIssue,directRegenerationDamageAuthority} from './nativeRegenerationAuthority';
import {planDamageTriggeredRetaliation} from './ruggedTravel';

/** Sustain a cast area: renew its window and, the first time this round, ask
 * its save again of every creature in it with one shared damage roll (Animated
 * Assault). A spell's own area can also be moved then, where its text allows. */
export const SUSTAIN_TERRAIN='basic:sustain-terrain';
export {TERRAIN_SUSTAIN_CHANGE};
const source:RuleSource={id:SUSTAIN_TERRAIN,kind:'basic',name:'Sustain'};
export const sustainTerrainDefinition:ActionDefinition={
 id:SUSTAIN_TERRAIN,source,automation:'automated',traits:{action:[{id:'concentrate'}]},
 costs:[{id:SUSTAIN_TERRAIN+':action',resource:'actions',amount:1}],
 target:{min:0,max:0,kind:'self'},
 effects:[{id:SUSTAIN_TERRAIN+':effect',type:SUSTAIN_TERRAIN,data:{}}],
};
/** What the caster does with an area as they Sustain it: `to` is the grid corner it is moved to (it can stay where it is), `asks` calls for its save. */
export interface SustainChoice {readonly to?:{readonly x:number;readonly y:number};readonly asks?:true}
export function sustainTerrainRequest(id:string,actorId:string,grantId:string,{to,asks}:SustainChoice={}):ActionRequest{
 return {id,actorId,actionId:SUSTAIN_TERRAIN,targetIds:[],choices:{grantId,...(to?{to:{x:to.x,y:to.y}}:{}),...(asks?{asks}:{})}};
}
type Board=GroundGeometry['encounter'];
/** Zones this creature can Sustain, for the board and the simulator. One Sustain a round already
 * keeps a spell's area and moves it as far as it goes, so it isn't offered twice. */
export function sustainableTerrain(state:readonly Combatant[],board:Board,ownerId:string):TemporaryTerrainGrant[]{
 if(!state.some(a=>a.temporaryTerrain?.some(g=>g.sustain||g.place)))return [];
 return combatTerrainRoster(state,board).filter(g=>g.originId===ownerId&&(g.sustain?!((g.contact||g.lens||g.ward)&&g.sustain.spent)||!!areaMoves(g)?.flies:g.place&&!g.place.used));
}
type Square={x:number;y:number};
/** Every shortest way from one square to another, both ends included, past no wall. */
function flights(from:Square,to:Square,g:Pick<GroundGeometry,'tileMap'>):Square[][]{
 const left=Math.max(Math.abs(to.x-from.x),Math.abs(to.y-from.y));
 if(!left)return [[from]];
 const next:Square[]=[];
 for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
  const p={x:from.x+dx,y:from.y+dy};
  if(Math.max(Math.abs(to.x-p.x),Math.abs(to.y-p.y))===left-1&&g.tileMap.get(p.x+','+p.y)?.terrain!=='wall')next.push(p);
 }
 return next.flatMap(p=>flights(p,to,g).map(rest=>[from,...rest]));
}
/** Whom a Sustained area asks: everyone in it, and for one that flies also whoever it passes on its way. */
function asked(state:readonly Combatant[],g:GroundGeometry,grant:TemporaryTerrainGrant,way?:readonly Square[]){
 const strike=g.strike!;
 if(!way)return sustainedAreaContacts(state,grant.id,strike);
 const at=(p:Square)=>sustainedAreaContacts(state.map(c=>c.id!==grant.originId?c:{...c,temporaryTerrain:c.temporaryTerrain!.map(z=>z.id!==grant.id?z:{...z,place:{x:p.x,y:p.y},cells:terrainGround([p],g.tileMap)})}),grant.id,strike);
 const met=new Map(way.flatMap(at).map(c=>[c.recipientId,c]));
 return state.flatMap(c=>met.get(c.id)??[]);
}
/** The way a flying area takes. Of several of the same length its caster takes the one that meets the most foes, then the fewest friends. */
function wayOf(state:readonly Combatant[],g:GroundGeometry,grant:TemporaryTerrainGrant,move:TerrainMove|undefined):readonly Square[]|undefined{
 if(!move||!grant.place||!areaMoves(grant)?.flies)return;
 const caster=state.find(c=>c.id===grant.originId)!,ways=flights({x:grant.place.x,y:grant.place.y},move.to,g);
 const worth=(way:readonly Square[])=>asked(state,g,grant,way).reduce((n,c)=>n+((state.find(a=>a.id===c.recipientId)!.side==='enemy')===(caster.side==='enemy')?-1:100),0);
 return ways.map(way=>({way,worth:worth(way)})).reduce((best,w)=>w.worth>best.worth?w:best).way;
}
function owned(state:readonly Combatant[],g:GroundGeometry,actorId:string,grantId:unknown){
 return typeof grantId==='string'?sustainableTerrain(state,g.encounter,actorId).find(z=>z.id===grantId):undefined;
}
/** Contacts in roster order: grounded, not defeated, standing in the zone's cells. */
function sustainContacts(state:readonly Combatant[],g:GroundGeometry,grant:TemporaryTerrainGrant):TerrainDamageContact[]{
 const roster=combatTerrainRoster(state,g.encounter).filter(z=>z.id===grant.id);
 return state.filter(a=>!a.defeated&&!isAirborne(a)).flatMap(actor=>planTemporaryTerrainDamage(roster,g.encounter,g.tileMap,{kind:'sustain',actor}));
}
/** Where the caster's choice puts the area, or why it can't go there. */
export function moveTerrain(state:readonly Combatant[],g:Pick<GroundGeometry,'encounter'|'tileMap'>,grant:TemporaryTerrainGrant,to:{x:number;y:number}):TerrainMove|string{
 const moves=areaMoves(grant),area=areaReach(grant),caster=state.find(a=>a.id===grant.originId),floor=(p:{x:number;y:number})=>({x:p.x,y:p.y,zFt:getTileElevationFt(p.x,p.y,g.tileMap)});
 if(!moves||!area||!caster||!grant.place)return 'This area cannot be moved';
 if(![to.x,to.y].every(Number.isSafeInteger)||to.x<0||to.y<0||to.x>=g.encounter.gridWidth||to.y>=g.encounter.gridHeight||!footprintFits(floor(to),g.encounter,g.tileMap))return 'The area cannot be moved there';
 if(moves.ft!==undefined&&creatureDistanceFt(floor(grant.place),floor(to))>moves.ft)return 'It can move up to '+moves.ft+' ft';
 if(moves.inRange&&creatureDistanceFt({...caster,zFt:caster.zFt??getTileElevationFt(caster.x,caster.y,g.tileMap)},floor(to))>area.rangeFt)return 'It has to stay within '+area.rangeFt+' ft of you';
 if(moves.flies&&!flights(grant.place,{x:to.x,y:to.y},g).length)return 'A wall is in its way';
 const cells=[...(grant.contact&&boundSpellArea(grant.contact)?.data.target.square?new Set([to.x+','+to.y]):getBurstCells(to.x,to.y,area.sizeFt,g.encounter,g.tileMap))].filter(k=>g.tileMap.get(k)?.terrain!=='wall').map(k=>{const [x,y]=k.split(',').map(Number);return {x,y};});
 return cells.length?{to:{x:to.x,y:to.y},cells:terrainGround(cells,g.tileMap)}:'The area cannot be moved there';
}
/** An area whose Sustain asks everyone in it for a new save. */
export const repeats=(grant:TemporaryTerrainGrant)=>!!grant.contact&&!!boundSpellArea(grant.contact)?.data.repeats;
/** What a Sustain does now to those the area holds. */
export const squeezes=(grant:TemporaryTerrainGrant)=>grant.contact&&grant.sustain&&!grant.sustain.spent?boundSpellArea(grant.contact)?.rank.squeezes:undefined;
const gripped=(state:readonly Combatant[],grant:TemporaryTerrainGrant,name:'Grabbed'|'Restrained')=>state.filter(c=>!c.defeated&&c.conditions.some(k=>k.name===name&&k.sourceId===grant.originId&&k.applicationId===grant.id));
/** A legal Sustain of this area: where it goes and whether it asks its save. */
function chosen(state:readonly Combatant[],g:GroundGeometry,grant:TemporaryTerrainGrant,to:unknown,asks:unknown):{move?:TerrainMove;asks:boolean}|string{
 // There is nothing to choose in one that asks again where it is.
 if(repeats(grant))return to===undefined&&(asks===undefined||asks===true)?{asks:true}:'Everyone in it attempts its save';
 if(to===undefined&&asks===undefined)return grant.place&&!grant.sustain?'Choose where it moves':{asks:false};
 const rule=areaMoves(grant)?.asks;
 if(!isRecord(to)||Object.keys(to).length!==2||typeof to.x!=='number'||typeof to.y!=='number'||asks!==undefined&&asks!==true)return 'Choose where it moves';
 if(asks?!rule:rule==='moved')return asks?'It asks no save when it moves':'Everyone where it now is attempts its save';
 const move=moveTerrain(state,g,grant,{x:to.x,y:to.y});
 return typeof move==='string'?move:{move,asks:asks===true};
}
/** Everyone the moved area would reach, for the map. */
export function movedAreaTargets(state:readonly Combatant[],g:GroundGeometry&{strike:StrikeGeometry},grant:TemporaryTerrainGrant,move:TerrainMove):string[]{
 const moved=renew(state,grant.originId,grant.id,move);
 return asked(moved,g,grant,wayOf(moved,g,grant,move)).map(c=>c.recipientId);
}
function issue(state:readonly Combatant[],g:GroundGeometry|undefined,actorId:string,grantId:unknown,to?:unknown,asks?:unknown):string|undefined{
 const turn=g?.strike?.turnOwnerId,actor=state.find(a=>a.id===actorId);
 if(!g||!turn||!actor)return 'Sustain requires battlefield geometry and an active turn';
 let grant:TemporaryTerrainGrant|undefined;
 try{grant=owned(state,g,actorId,grantId);}catch(e){return String(e);}
 if(!grant)return 'No sustained area of yours to Sustain';
 if(!canSustainCombatEffect(actor,turn))return 'You cannot Sustain right now';
 const plan=chosen(state,g,grant,to,asks);if(typeof plan==='string')return plan;
 const tight=squeezes(grant);
 if(tight?false:grant.lens||grant.ward||(grant.contact?!plan.asks:grant.sustain!.spent))return;
 const regen=nativeRegenerationIssue(state,g.encounter.id,g.strike?.regeneration);if(regen)return regen;
 // Reactions and save responses run through the ordinary damage windows
 // when the board grants them; without that authority, refuse rather than skip them.
 const met=tight?(['Grabbed','Restrained'] as const).flatMap(name=>gripped(state,grant,name)).map(c=>({recipientId:c.id,hurts:true,save:undefined,sourceTraits:grant.sourceTraits})):grant.contact?asked(renew(state,actorId,grant.id,plan.move),g,grant,wayOf(renew(state,actorId,grant.id,plan.move),g,grant,plan.move)).map(c=>({recipientId:c.recipientId,sourceTraits:c.aura.traits,save:{statistic:c.aura.save},hurts:c.aura.damage.length>0})):sustainContacts(state,g,grant).map(hit=>({...hit,hurts:true}));
 for(const hit of met){
  const target=state.find(a=>a.id===hit.recipientId)!;
  if(hit.hurts&&!g.strike?.defensiveWindows&&damageReactionCandidate(state,target.id,true)||!g.strike?.outcomeWindows&&hit.save&&saveResponsePossible(target,{save:hit.save.statistic,traits:hit.sourceTraits??[],magical:true,spell:!(hit.sourceTraits??[]).includes('impulse')}))
   return target.name+' has a reaction or save response that needs reaction windows';
 }
}
/** Why this Sustain can't be used now, for the map. */
export const sustainIssue=(state:readonly Combatant[],g:GroundGeometry,actorId:string,grantId:string,{to,asks}:SustainChoice)=>issue(state,g,actorId,grantId,to&&{x:to.x,y:to.y},asks);
/** Renew the owner's window, spend the round's repeat and move the area. */
function renew(state:readonly Combatant[],ownerId:string,grantId:string,move?:TerrainMove){
 return state.map(a=>a.id===ownerId?{...a,temporaryTerrain:a.temporaryTerrain!.map(z=>z.id===grantId?renewTerrainSustain(z,move):z)}:a);
}
/** One Sustain: renew, then (first time this round) the basic save for each
 * creature in the zone against one shared damage roll. Save responses and
 * damage reactions open the same windows as turn-boundary terrain damage. */
function settle(state:readonly Combatant[],g:GroundGeometry,request:ActionRequest,grantId:unknown,random:RandomSource,decisions:readonly DamageDecision[]){
 const actorId=request.actorId,{to,asks}=request.choices??{},why=issue(state,g,actorId,grantId,to,asks);if(why)throw Error(why);
 const grant=owned(state,g,actorId,grantId)!,strike=g.strike!,nowSeconds=strike.nowSeconds;
 const plan=chosen(state,g,grant,to,asks);if(typeof plan==='string')throw Error(plan);
 let working:Combatant[]=renew(state,actorId,grant.id,plan.move);
 combatTerrainRoster(working,g.encounter);
 const events:RuleEvent[]=[];
 const emit=(type:RuleEvent['type'],targetId:string,data:RuleEvent['data'])=>events.push({id:request.id+':sustain:'+events.length,type,transactionId:request.id,actorId,actionId:SUSTAIN_TERRAIN,targetIds:[targetId],data});
 if(grant.contact&&plan.asks){
  const windows=createDamageWindows(request,decisions,0,nowSeconds),roll=dieRollerFromRandom(random),way=wayOf(working,g,grant,plan.move),met=asked(working,g,grant,way);
  const shared=met[0]?.aura.damage.map(p=>({type:p.type,amount:rollReviewedFormula(p.formula,roll)}));
  for(const contact of met){
   const live=asked(working,g,grant,way).find(c=>c.recipientId===contact.recipientId);
   if(!live)continue;
   const result=settleAuraContact(working,live,strike,request.id+':sustain:'+live.recipientId,roll,windows,shared);
   working=result.state;emit('check.degree',live.recipientId,{...result.facts.save,grantId:grant.id});
   if(result.facts.damage)emit('damage.after',live.recipientId,result.facts.damage);
  }
  windows.finish();
 }
 if(!grant.sustain||grant.sustain.spent||!squeezes(grant)&&grant.damage?.trigger!=='sustain')return {state:working,events,move:plan.move,asks:plan.asks};
 const windows=createDamageWindows(request,decisions,0,nowSeconds),roll=dieRollerFromRandom(random),label=terrainLabel(state,grant);
 const tight=squeezes(grant),hits=tight?[]:sustainContacts(state,g,grant);
 // Area spells roll damage once for every creature in the area.
 const shared=hits.length?rollReviewedFormula(hits[0].formula,roll):0;
 const due:{hit:TerrainDamageContact;amount:number;critical:boolean}[]=[];
 // Those it holds take their damage without a save; each amount is rolled once.
 for(const name of tight?['Restrained','Grabbed'] as const:[]){
  const held=gripped(working,grant,name),{formula,type}=tight![name];
  if(!held.length)continue;
  const amount=rollReviewedFormula(formula,roll);
  for(const c of held)due.push({hit:{grantId:grant.id,sourceId:grant.sourceId,originId:grant.originId,recipientId:c.id,formula,damageType:type,cells:[],...(grant.sourceTraits?{sourceTraits:grant.sourceTraits}:{})},amount,critical:false});
 }
 for(const hit of hits){
  const target=working.find(a=>a.id===hit.recipientId);
  if(!target||target.defeated||terrainContactImmune(target,hit))continue;
  const {statistic,dc}=hit.save!,traits=hit.sourceTraits??[],context={save:statistic,traits,magical:true,spell:!traits.includes('impulse')};
  const check=resolveNativeSaveResponses(target,context,(subject,natural,extra)=>({...resolveRolledEffectSave(subject,statistic,natural,dc,traits,extra,undefined,{damaging:true,magical:true,effectClock:{nowSeconds}}),natural,dc}),roll,windows,strike.outcomeWindows===true,working,strike.tileMap);
  working=[...applyNativeSaveResponses(working,target.id,context,saveResponseData(check),strike.outcomeWindows===true)];
  emit('check.degree',target.id,{label,natural:check.natural,total:check.rollTotal,dc,saveType:statistic,degree:check.degree,grantId:grant.id});
  const multiplier=basicSaveMultiplier(check.degree,target,statistic),amount=multiplier===0?0:scaleDamage(shared,multiplier);
  if(amount>0)due.push({hit,amount,critical:check.degree==='criticalFailure'});
 }
 // A summoner and eidolon share Hit Points; the damage owner applies one effect to the pair once (sharedPoolEffect).
 const inputOf=(d:typeof due[number])=>({targetId:d.hit.recipientId,rawDamage:d.amount,damageType:d.hit.damageType,isCrit:d.critical,extra:{nowSeconds,sharedPoolEffect:JSON.stringify([request.id,grant.id]),...terrainContactDamageContext(d.hit)}});
 for(const d of due){
  const {hit,amount}=d,target=working.find(a=>a.id===hit.recipientId);
  if(!target||target.defeated)continue;
  const packets=[{type:hit.damageType,amount}],input=inputOf(d);
  if(!strike.defensiveWindows&&damageReactionCandidate(working,target.id,true,amount))throw Error('Damage reaction unavailable');
  const protection=windows.protect(working,target.id,true,packets,label,roll,resolveCombatDamageMitigation(working,target,input).total,{critical:d.critical},strike.defensiveWindows&&mayCastReactionSpell(working)?{spell:true,ground:{tileMap:g.tileMap,grid:g.encounter,turnOwnerId:strike.turnOwnerId,nowSeconds},left:(now,given)=>resolveCombatDamageMitigation(now,now.find(c=>c.id===target.id)!,{...input,extra:{...input.extra,reactionResistances:given}})}:undefined);
  working=protection.state;
  const boneArmor=planDamageTriggeredRetaliation(working,target.id,packets,g.tileMap);
  const result=applyCombatDamage(working,{...input,extra:{...input.extra,boneArmor,lifelinkOwnerId:protection.lifelinkOwnerId,...(protection.reactionResistances?{reactionResistances:protection.reactionResistances}:{}),phaseFamiliarResistance:protection.phaseFamiliarResistance,...(protection.magicShieldHardness!==undefined?{magicShieldHardness:protection.magicShieldHardness}:{}),...('orcFerocity' in protection&&protection.orcFerocity?{orcFerocity:protection.orcFerocity}:{}),...('sacrifice' in protection?{sacrifice:protection.sacrifice}:{})}},strike.turnOwnerId,roll,directRegenerationDamageAuthority(strike.regeneration,target.id,!!boneArmor));
  const before=working;working=result.state;
  if(result.hpDamage>0&&!boneArmor&&!strike.regeneration?.grants.length)working=windows.afterDeath(before,working,target.id,{encounter:g.encounter,tileMap:g.tileMap});
  emit('damage.after',protection.lifelinkOwnerId??target.id,{label,amount:result.damage,hpLost:result.hpDamage,damageType:hit.damageType});
 }
 windows.finish();
 return {state:working,events,move:plan.move,asks:plan.asks};
}
const PHASE='terrain-sustain-v1';
const choicesOf=(i:{action:EffectInvocation['action']})=>{const {'sustain.to':to,'sustain.asks':asks}=i.action.context.facts;return {...(to!==undefined?{to}:{}),...(asks!==undefined?{asks}:{})};};
const requestOf=(i:{action:EffectInvocation['action']}):ActionRequest=>({id:i.action.context.instance!.rootId,actorId:i.action.context.actorId,actionId:SUSTAIN_TERRAIN,targetIds:[],choices:choicesOf(i)});
/** Replay a recorded Sustain from its dice tape and window decisions. */
export function applyTerrainSustain(state:readonly Combatant[],change:StateChange,g:GroundGeometry|undefined){
 const d=change.data;
 if(change.type!==TERRAIN_SUSTAIN_CHANGE||!g||!isRecord(d)||Object.keys(d).some(k=>!['grantId','tape','decisions','move','asks'].includes(k))||d.move!==undefined&&!isRecord(d.move)||d.asks!==undefined&&d.asks!==true||typeof d.grantId!=='string'||!Array.isArray(d.tape)||!Array.isArray(d.decisions)||!change.id.endsWith(':sustain'))throw Error('Invalid terrain sustain');
 const tape=[...d.tape] as number[],rootId=change.id.slice(0,-':sustain'.length);
 const result=settle(state,g,{id:rootId,actorId:change.entityId,actionId:SUSTAIN_TERRAIN,targetIds:[],choices:{...(d.move?{to:(d.move as {to:Json}).to}:{}),...(d.asks?{asks:true}:{})}},d.grantId,{next:()=>{const v=tape.shift();if(v===undefined)throw Error('Missing sustain dice');return v;}},d.decisions as unknown as DamageDecision[]);
 if(tape.length)throw Error('Unused sustain dice');
 if(d.move&&!equalJson(d.move as Json,JSON.parse(JSON.stringify(result.move)) as Json))throw Error('The area moved elsewhere');
 return result.state;
}
export function createSustainTerrainHandler(geometry:GroundGeometry|undefined):EffectHandler<Combatant[]>{
 const grantOf=(i:EffectInvocation)=>i.action.context.facts['sustain.grantId'];
 const run=(state:readonly Combatant[],i:EffectInvocation,rng:RandomSource,decisions:readonly DamageDecision[])=>{
  const request=requestOf(i),result=settle(state,geometry!,request,grantOf(i),rng,decisions);
  return {changes:[{id:request.id+':sustain',type:TERRAIN_SUSTAIN_CHANGE,entityId:request.actorId,source,data:{grantId:String(grantOf(i)),...(result.move?{move:JSON.parse(JSON.stringify(result.move)) as Json}:{}),...(result.asks?{asks:true}:{})}}],events:result.events,trace:[]};
 };
 return {type:SUSTAIN_TERRAIN,
  validate(state,i):RuleIssue[]{
   const {to,asks}=choicesOf(i),message=issue(state,geometry,i.action.context.actorId,grantOf(i),to,asks);
   return message?[{code:'sustain-terrain-unavailable',ruleId:SUSTAIN_TERRAIN,message,source}]:[];
  },
  begin:(state,i,random)=>damagePhase(PHASE,random,(rng,decisions)=>run(state,i,rng,decisions)),
  resume(state,i,value,decision,random){
   const saved=value as unknown as {kind:string;tape:number[];decisions:DamageDecision[]};
   if(saved?.kind!==PHASE||!Array.isArray(saved.tape)||!Array.isArray(saved.decisions)||decision.transactionId!==requestOf(i).id)throw Error('Invalid Sustain continuation');
   return damagePhase(PHASE,random,(rng,decisions)=>run(state,i,rng,decisions),saved.tape,[...saved.decisions,{windowId:decision.windowId,choiceId:decision.choiceId}]);
  }};
}
/** Dismiss a cast area whose text permits it (1 action, concentrate). */
export const DISMISS_TERRAIN='basic:dismiss-terrain';
export {TERRAIN_DISMISS_CHANGE};
const dismissSource:RuleSource={id:DISMISS_TERRAIN,kind:'basic',name:'Dismiss'};
export const dismissTerrainDefinition:ActionDefinition={
 id:DISMISS_TERRAIN,source:dismissSource,automation:'automated',traits:{action:[{id:'concentrate'}]},
 costs:[{id:DISMISS_TERRAIN+':action',resource:'actions',amount:1}],
 target:{min:0,max:0,kind:'self'},
 effects:[{id:DISMISS_TERRAIN+':effect',type:DISMISS_TERRAIN,data:{}}],
};
export function dismissTerrainRequest(id:string,actorId:string,grantId:string):ActionRequest{
 return {id,actorId,actionId:DISMISS_TERRAIN,targetIds:[],choices:{grantId}};
}
export function dismissibleTerrain(state:readonly Combatant[],board:Board,ownerId:string):TemporaryTerrainGrant[]{
 if(!state.some(a=>a.temporaryTerrain?.some(g=>g.dismissible)))return [];
 return combatTerrainRoster(state,board).filter(g=>g.originId===ownerId&&g.dismissible===true);
}
function dismissIssue(state:readonly Combatant[],g:GroundGeometry|undefined,actorId:string,grantId:unknown):string|undefined{
 const turn=g?.strike?.turnOwnerId,actor=state.find(a=>a.id===actorId);
 if(!g||!turn||!actor)return 'Dismiss requires battlefield geometry and an active turn';
 if(!canSustainCombatEffect(actor,turn,'dismiss'))return 'You cannot Dismiss right now';
 let grant:TemporaryTerrainGrant|undefined;
 try{grant=typeof grantId==='string'?dismissibleTerrain(state,g.encounter,actorId).find(z=>z.id===grantId):undefined;}catch(e){return String(e);}
 if(!grant)return 'No dismissible area of yours to Dismiss';
}
export function applyTerrainDismiss(state:readonly Combatant[],change:StateChange,g:GroundGeometry|undefined):Combatant[]{
 const d=change.data;
 if(change.type!==TERRAIN_DISMISS_CHANGE||!g||!isRecord(d)||Object.keys(d).length!==1||typeof d.grantId!=='string'||!change.id.endsWith(':dismiss'))throw Error('Invalid terrain dismiss');
 const grant=dismissibleTerrain(state,g.encounter,change.entityId).find(z=>z.id===d.grantId);
 if(!grant)throw Error('No dismissible area of yours to Dismiss');
 return state.map(a=>{
  if(a.id!==change.entityId)return a;
  const left=(a.temporaryTerrain??[]).filter(z=>z.id!==d.grantId);
  return {...a,temporaryTerrain:left.length?left:undefined};
 });
}
export function createDismissTerrainHandler(geometry:GroundGeometry|undefined):EffectHandler<Combatant[]>{
 const grantOf=(i:EffectInvocation)=>i.action.context.facts['dismiss.grantId'];
 return {type:DISMISS_TERRAIN,
  validate(state,i):RuleIssue[]{
   const message=dismissIssue(state,geometry,i.action.context.actorId,grantOf(i));
   return message?[{code:'dismiss-terrain-unavailable',ruleId:DISMISS_TERRAIN,message,source:dismissSource}]:[];
  },
  begin(state,i){
   const actorId=i.action.context.actorId,grantId=grantOf(i),why=dismissIssue(state,geometry,actorId,grantId);
   if(why)throw Error(why);
   return {status:'continue',changes:[{id:i.action.context.instance!.rootId+':dismiss',type:TERRAIN_DISMISS_CHANGE,entityId:actorId,source:dismissSource,data:{grantId:String(grantId)}}],events:[],trace:[]};
  }};
}
