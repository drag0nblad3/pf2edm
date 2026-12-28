import {CONSUMABLE_POWER,CONSUME_POWER,consumePower,reactionImpulseReady} from './classFeatsL4Kineticist';
import {noteCast} from './recentCasts';
import {ABEYANCE_TRAITS,AMULETS_ABEYANCE,abeyanceResistance,amuletAdeptResistance,exploitsWith,markLingeringAbeyance,takesUp} from './implementAdept';
import {actionDisruption} from '../effects/conditionChecks';
import {projectCombatConditions} from './combatConditionProjection';
import type {CombatEncounterData,Combatant,DamagePacket,GridTile} from '../../../types/pf2e';
import type {ReactionChoice,RuleEvent,RuleSource,StateChange} from '../core/contracts';
import type {CompiledEffectDefinition} from '../effects/compiledEffects';
import type {ReactionResistance} from './combatDamageInput';
import {reactionSpellOf,type ReactionSpellData} from '../../compendium/reactionSpells';
import {canonicalDamageType,physicalDamage} from '../../damagePackets';
import {buildCastOptions} from '../spellcasting/castOptions';
import {canPlaceFootprint,creatureDistanceFt,footprintsOverlap,getPf2eDistanceFt,getTileElevationFt,occupiedSquareKeys} from '../combat/gridGeometry';
import {applyNonTraversalPlacement,forcedMovementPermission} from '../combat/legacyBoardMovement';
import {checkCreatureLine} from '../combat/visibility';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {planCastResources} from './spellCastResources';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {rollSpellDisruption,spellActionTraits,spellCastingIssue} from './spellDisruption';
import {resolveSpellDC} from './spellChecks';
import {applyLiveCompiledEffect} from './liveCompiledEffects';

/** Spells cast as a reaction to damage: whoever could cast one is asked, the
 * spell is paid for like any other, and its resistance meets the damage that
 * set it off. The compiled entry holds what each spell does. */
export const REACTION_SPELL_WINDOW='reaction-spell';
export const REACTION_SPELL_CAST='strike.reaction-spell';
const prefix='reaction:cast-spell:';
export interface IncomingDamage {
 readonly targetId:string;
 /** Whoever deals it. */
 readonly attackerId?:string;
 /** What is left of each type after the target's own defenses. */
 readonly packets:readonly DamagePacket[];
 /** The damage comes from a Strike that hit. */
 readonly strike?:boolean;
 /** Persistent damage, not what an effect does at first. */
 readonly persistent?:boolean;
 /** The damage comes from a spell. */
 readonly spell?:boolean;
}
export interface ReactionSpellGround {
 /** The size of the battlefield, for a spell that moves its target. */
 readonly grid?:Pick<CombatEncounterData,'gridWidth'|'gridHeight'>;
 readonly tileMap?:ReadonlyMap<string,GridTile>;
 /** Whose turn it is, for a benefit that outlasts the damage. */
 readonly turnOwnerId?:string;readonly encounterId?:string;readonly nowSeconds?:number;
}
/** Amulet's Abeyance is no spell, but answers the same damage in the same way. An adept names the type that stays resisted. */
const abeyance='reaction:amulets-abeyance';
const abeyanceTypeOf=(actionId:string)=>actionId===abeyance?'':actionId.startsWith(abeyance+':')?actionId.slice(abeyance.length+1):undefined;
const mayAbey=(caster:Combatant,target:Combatant,foeId:string|undefined,g:ReactionSpellGround)=>exploitsWith(caster,'amulet',foeId)&&!hasCondition(caster,'Confused')&&target.side===caster.side&&!target.defeated&&!target.mergedFamiliar&&
 (caster.id===target.id||!!g.tileMap&&creatureDistanceFt(caster,target)<=15&&!checkCreatureLine(caster,target,g.tileMap as Map<string,GridTile>,15).blocked)&&combatReactionEligible(caster,{id:AMULETS_ABEYANCE,traits:ABEYANCE_TRAITS});
/** Consume Power: the same again, for the kineticist's own damage of one type. */
const consume='reaction:consume-power:';
const consumedTypeOf=(actionId:string)=>actionId.startsWith(consume)?CONSUMABLE_POWER.find(t=>t===actionId.slice(consume.length)):undefined;
interface Offer {readonly sourceId:string;readonly name:string;readonly book:string;readonly optionKey:string;readonly kind:string;readonly rank:number;readonly data:ReactionSpellData;readonly value:number}
const known=new WeakMap<Combatant,readonly Offer[]>();
/** Every way this creature could cast such a spell now. Combatants are never changed in place, so it is worked out once for each. */
function offersOf(c:Combatant):readonly Offer[]{
 const cached=known.get(c);
 if(cached)return cached;
 const offers=c.side!=='pc'||c.masterCombatantId?[]:buildCastOptions(c).filter(o=>o.usable&&o.spell.actions==='reaction').flatMap(o=>{
  const sourceId=o.spell.publishedSpellSourceId,data=reactionSpellOf(sourceId)?.data,ranks=o.kind==='prepared'||o.kind==='spontaneous'?o.ranks.filter(r=>r.free>0).map(r=>r.rank):[o.defaultRank??o.spell.rank];
  return data&&sourceId?ranks.flatMap(rank=>{
   const value=data.ranks.find(r=>r.rank===rank)?.value;
   return value===undefined?[]:[{sourceId,name:o.spell.name,book:o.spell.sourceBook??'Published spell',optionKey:o.key,kind:o.kind,rank,data,value:data.equalsLevel?c.level:value+(data.plusStrength?c.playerAttributes?.str??0:0)}];
  }):[];
 }).sort((a,b)=>a.rank-b.rank)
  // A higher slot that protects no better is no choice worth asking about.
  .filter((o,i,all)=>o.value>0&&!all.slice(0,i).some(p=>p.sourceId===o.sourceId&&p.kind===o.kind&&p.value===o.value));
 known.set(c,offers);
 return offers;
}
const resistsType=(resisted:string,type:string)=>resisted==='all'||resisted==='physical'&&physicalDamage(type)||canonicalDamageType(type)===resisted;
function mayCast(state:readonly Combatant[],caster:Combatant,target:Combatant,offer:Offer,g:ReactionSpellGround):boolean{
 if(caster.defeated||caster.currentHp<=0||target.defeated||target.mergedFamiliar||cannotAct(caster)||hasCondition(caster,'Confused')||hasCondition(caster,'Fleeing')||!combatReactionEligible(caster))return false;
 if(caster.id===target.id&&offer.data.target==='ally')return false;
 if(caster.id!==target.id&&(offer.data.target==='self'||target.side!==caster.side||!g.tileMap||creatureDistanceFt(caster,target)>offer.data.rangeFt||checkCreatureLine(caster,target,g.tileMap as Map<string,GridTile>,offer.data.rangeFt).blocked))return false;
 // It would add nothing to what an earlier casting still gives.
 if(target.compiledEffects?.damageDefenses?.some(d=>d.source.id===offer.sourceId&&d.member.value>=offer.value))return false;
 const cast=planCastResources(caster,{actorId:caster.id,optionKey:offer.optionKey,rank:offer.rank});
 return cast.ok&&!spellCastingIssue(caster,cast.spell,g.tileMap as Map<string,GridTile>|undefined)&&combatReactionEligible(caster,{id:offer.sourceId,traits:spellActionTraits(cast.spell)});
}
/** Whether anyone at all holds such a spell and a reaction, asked before the damage is worked out. */
export const mayCastReactionSpell=(state:readonly Combatant[]):boolean=>state.some(c=>c.side==='pc'&&c.reactionAvailable&&!c.defeated&&(c.thaumaturgeImplement==='amulet'||c.thaumaturgeFirstImplement==='amulet'||c.secondImplement?.kind==='amulet'||reactionImpulseReady(c,'consumePower')||offersOf(c).length>0));
export interface Square {readonly x:number;readonly y:number}
/** The squares a spell that teleports its target can take it to. A level, open, unoccupied one in line with it. */
function squaresOf(state:readonly Combatant[],caster:Combatant,target:Combatant,{teleport}:ReactionSpellData,g:ReactionSpellGround):Square[]{
 const {grid,tileMap}=g,tiles=tileMap as Map<string,GridTile>|undefined;
 // A hold ends when its holder can no longer reach; other bonds keep the target where it is.
 const free={...target,conditions:target.conditions.filter(c=>c.holdingReachFt===undefined&&!c.combatGrabHold&&!c.endsOutsideSourceHandReach)};
 if(!teleport||!grid||!tiles||forcedMovementPermission(state,free).status!=='allowed'||target.conditions.some(c=>c.name==='Teleport Blocked')||target.zFt!==getTileElevationFt(target.x,target.y,tiles))return [];
 const reach=Math.floor(teleport.feet/5),from=creatureDistanceFt(caster,target),squares:Square[]=[];
 for(let y=target.y-reach;y<=target.y+reach;y++)for(let x=target.x-reach;x<=target.x+reach;x++){
  const next={...target,x,y};
  if(x===target.x&&y===target.y||getPf2eDistanceFt(target.x,target.y,x,y)>teleport.feet||teleport.closer&&creatureDistanceFt(caster,next)>=from||!canPlaceFootprint(next,grid,tiles,state)||state.some(c=>c.id!==target.id&&!c.defeated&&!c.mergedFamiliar&&footprintsOverlap(c,next))||
   occupiedSquareKeys(next).some(k=>{const tile=tiles.get(k);return (tile?.elevationFt??0)!==target.zFt||!!tile&&!['open','difficult','greater_difficult'].includes(tile.terrain);})||checkCreatureLine(target,next,tiles).blocked)continue;
  squares.push({x,y});
 }
 return squares;
}
const idOf=(o:Offer,resists:string,to?:Square)=>prefix+o.rank+':'+resists+(to?'@'+to.x+','+to.y:'')+':'+o.optionKey;
/** Each reactor with what they could cast at this damage, in board order. */
export function reactionSpellChoices(state:readonly Combatant[],damage:IncomingDamage,g:ReactionSpellGround):{reactorId:string;actionIds:string[]}[]{
 const target=state.find(c=>c.id===damage.targetId),types=[...new Set(damage.packets.filter(p=>p.amount>0).map(p=>canonicalDamageType(p.type)))];
 if(!target||!types.length)return [];
 return state.flatMap(caster=>{
  if(!caster.reactionAvailable)return [];
  const actionIds=offersOf(caster).flatMap(o=>{
   const {data}=o;
   if(data.strike&&!damage.strike||data.attackOrSpell&&(damage.persistent||!damage.strike&&!damage.spell)||data.initialOnly&&damage.persistent||data.damageTypes&&!types.some(t=>data.damageTypes!.some(d=>resistsType(d,t))))return [];
   // One choice for each type of damage the caster could pick here.
   const resists=data.chooses?data.resists.filter(r=>types.includes(r)):data.resists;
   return resists.length&&mayCast(state,caster,target,o,g)?resists.flatMap(r=>data.teleport?squaresOf(state,caster,target,data,g).map(to=>idOf(o,r,to)):[idOf(o,r)]):[];
  });
  if(mayAbey(caster,target,damage.attackerId,g))actionIds.push(...(amuletAdeptResistance(takesUp(caster,'amulet'))?types.map(t=>abeyance+':'+t):[abeyance]));
  if(caster.id===target.id&&reactionImpulseReady(caster,'consumePower'))actionIds.push(...types.filter(t=>CONSUMABLE_POWER.includes(t)).map(t=>consume+t));
  return actionIds.length?[{reactorId:caster.id,actionIds}]:[];
 });
}
function offerOf(caster:Combatant|undefined,actionId:string):{offer:Offer;resists:string;to?:Square}|undefined{
 const m=/^reaction:cast-spell:(\d+):([a-z]+)(?:@(\d+),(\d+))?:(.+)$/.exec(actionId),offer=m&&caster?offersOf(caster).find(o=>o.rank===Number(m[1])&&o.optionKey===m[5]&&o.data.resists.includes(m[2])&&!!o.data.teleport===(m[3]!==undefined)):undefined;
 return offer&&{offer,resists:m![2],...(m![3]===undefined?{}:{to:{x:Number(m![3]),y:Number(m![4])}})};
}
/** The square a choice teleports its target to, and what the choice says of all its squares. */
export function reactionSpellSquare(state:readonly Combatant[],choice:Pick<ReactionChoice,'actionId'|'reactorId'>,trigger:RuleEvent|undefined):(Square&{group:string})|undefined{
 const to=offerOf(state.find(c=>c.id===choice.reactorId),choice.actionId)?.to;
 return to&&{...to,group:labelOf(state,choice,trigger)!};
}
export const isReactionSpell=(actionId:string)=>actionId.startsWith(prefix)||abeyanceTypeOf(actionId)!==undefined||consumedTypeOf(actionId)!==undefined;
const words=(o:Offer,resists:string)=>'resistance '+o.value+' to '+(resists==='all'?'all':resists)+' damage';
/** What the prompt says about one choice. */
export function reactionSpellLabel(state:readonly Combatant[],choice:Pick<ReactionChoice,'actionId'|'reactorId'>,trigger:RuleEvent|undefined):string|undefined{
 const to=offerOf(state.find(c=>c.id===choice.reactorId),choice.actionId)?.to,label=labelOf(state,choice,trigger);
 return label&&to?label+' — to square '+(to.x+1)+', '+(to.y+1):label;
}
function labelOf(state:readonly Combatant[],choice:Pick<ReactionChoice,'actionId'|'reactorId'>,trigger:RuleEvent|undefined):string|undefined{
 const reactor=state.find(c=>c.id===choice.reactorId),target=state.find(c=>c.id===trigger?.targetIds[0]),kept=abeyanceTypeOf(choice.actionId);
 if(kept!==undefined&&reactor)return "Amulet's Abeyance ↺ — "+(target&&target.id!==reactor.id?target.name+' gains ':'')+'resistance '+abeyanceResistance(reactor)+' to all damage'+(kept?', then '+amuletAdeptResistance(takesUp(reactor,'amulet'))+' to '+kept+' until your next turn':'')+(typeof trigger?.data.amount==='number'?' ('+trigger.data.amount+' damage is coming)':'');
 const eaten=consumedTypeOf(choice.actionId);
 if(eaten&&reactor)return 'Consume Power ↺ — resistance '+reactor.level+' to '+eaten+' damage, then +'+Math.floor(reactor.level/2)+' damage with your next metal impulse'+(typeof trigger?.data.amount==='number'?' ('+trigger.data.amount+' damage is coming)':'');
 const found=offerOf(reactor,choice.actionId);
 if(!found)return;
 const {offer:o,resists}=found,cost=o.kind==='focus'?'1 Focus Point':o.kind==='prepared'||o.kind==='spontaneous'?'a rank '+o.rank+' slot':o.kind==='innate'?'an innate casting':'your '+o.kind;
 const other=!!target&&target.id!==choice.reactorId;
 return o.name+' ↺ — '+(o.data.teleport?other?target!.name+' teleports up to '+o.data.teleport.feet+' feet toward you and gains ':'teleport up to '+o.data.teleport.feet+' feet and gain ':other?target!.name+' gains ':'')+words(o,resists)+(o.data.lasting?' until the target’s next turn':'')+' ('+cost+(typeof trigger?.data.amount==='number'?'; '+trigger.data.amount+' damage is coming':'')+')';
}
/** What the combat log says about a casting. */
export function reactionSpellResult({data,source}:{readonly data:StateChange['data'];readonly source:{readonly id:string}},targetName?:string):string{
 if(data.success!==true)return (source.id===AMULETS_ABEYANCE||source.id===CONSUME_POWER?'The reaction is':'The spell is')+' lost: a flat check of '+data.natural+' fails.';
 return (data.toX===undefined?'':(targetName?targetName+' teleports':'Teleports')+' to square '+(Number(data.toX)+1)+', '+(Number(data.toY)+1)+'. ')+(targetName?targetName+' gains r':'R')+'esistance '+data.value+' to '+(data.resists==='all'?'all':data.resists)+' damage '+(reactionSpellOf(source.id)?.data.lasting?'until their next turn starts.':'against this.');
}
export interface ReactionSpellCast {readonly targetId:string;readonly eventId:string;readonly actionId:string;readonly natural:number}
/** Pays for the spell and casts it. A flat check to cast it can still fail. */
export function castReactionSpell(state:readonly Combatant[],casterId:string,cast:ReactionSpellCast,g:ReactionSpellGround):{state:Combatant[];resistance?:ReactionResistance;source:RuleSource;resists:string;value:number;success:boolean;to?:Square}{
 const caster=state.find(c=>c.id===casterId),target=state.find(c=>c.id===cast.targetId),found=offerOf(caster,cast.actionId);
 const kept=abeyanceTypeOf(cast.actionId);
 if(kept!==undefined){
  if(!caster||!target||!mayAbey(caster,target,caster.exploitedVulnerability?.targetId,g)||!!kept!==amuletAdeptResistance(takesUp(caster,'amulet'))>0||!Number.isInteger(cast.natural)||cast.natural<1||cast.natural>20)throw Error("Amulet's Abeyance unavailable");
  const flat=actionDisruption(projectCombatConditions(caster),{id:AMULETS_ABEYANCE,traits:ABEYANCE_TRAITS}),success=!flat||cast.natural>=flat.dc,value=abeyanceResistance(caster);
  const paid=spendCombatReaction(takesUp(caster,'amulet'),{id:AMULETS_ABEYANCE,traits:ABEYANCE_TRAITS}),next=success&&kept?markLingeringAbeyance(paid,target.id,kept):paid;
  return {source:{id:AMULETS_ABEYANCE,kind:'class',name:"Amulet's Abeyance"},state:state.map(c=>c.id===casterId?next:c),...(success?{resistance:{type:'all',value}}:{}),resists:'all',value,success};
 }
 const eaten=consumedTypeOf(cast.actionId);
 if(eaten){
  if(!caster||caster.id!==cast.targetId||!reactionImpulseReady(caster,'consumePower')||!Number.isInteger(cast.natural)||cast.natural<1||cast.natural>20)throw Error('Consume Power unavailable');
  const {actor,success}=consumePower(caster,cast.natural,g.turnOwnerId),value=caster.level;
  return {source:{id:CONSUME_POWER,kind:'feat',name:'Consume Power'},state:state.map(c=>c.id===casterId?actor:c),...(success?{resistance:{type:eaten,value}}:{}),resists:eaten,value,success};
 }
 if(!caster||!target||!found||!mayCast(state,caster,target,found.offer,g)||found.to&&!squaresOf(state,caster,target,found.offer.data,g).some(s=>s.x===found.to!.x&&s.y===found.to!.y)||!Number.isInteger(cast.natural)||cast.natural<1||cast.natural>20)throw Error('Reaction spell unavailable');
 const {offer:{sourceId,name,book,optionKey,rank,data,value},resists,to}=found,plan=planCastResources(caster,{actorId:casterId,optionKey,rank});
 if(!plan.ok)throw Error('Reaction spell cannot be paid for');
 const success=rollSpellDisruption(caster,plan.spell,()=>cast.natural).success,paid:Combatant={...spendCombatReaction(caster,{id:sourceId,traits:spellActionTraits(plan.spell)}),...plan.resources};
 let next=noteCast(state.map(c=>c.id===casterId?paid:c),casterId);
 const source:RuleSource={id:sourceId,kind:'spell',name};
 if(!success)return {source,state:next,resists,value,success};
 if(to)next=applyNonTraversalPlacement(next,target.id,{...to,zFt:target.zFt});
 if(!data.lasting)return {source,...(to?{to}:{}),state:next,resistance:{type:resists,value,...(data.initialOnly?{initialOnly:true as const}:{})},resists,value,success};
 if(!g.encounterId||!g.turnOwnerId)throw Error('A lasting reaction spell needs the encounter');
 const statistic=caster.spellcasters?.[plan.option.casterIndex];
 const definition:CompiledEffectDefinition={source:{id:sourceId,kind:'spell',name,origin:book},...(statistic?{counteractTarget:{kind:'spell',rank,dc:resolveSpellDC(caster,statistic.spellDC,statistic.ability).total}}:{}),duration:{kind:'next-turn-boundary',subject:'recipient',boundary:'start'},
  members:[{id:sourceId+'/rule:0',kind:'damage-defense',defense:'resistance',damageType:resists,value,...(data.exceptMaterials?{exceptMaterials:data.exceptMaterials}:{})}]};
 next=applyLiveCompiledEffect(next,definition,{id:cast.eventId+':'+casterId+':'+sourceId,originId:casterId,recipientId:target.id,encounterId:g.encounterId,turnOwnerId:g.turnOwnerId,offTurn:true,...(g.nowSeconds===undefined?{}:{nowSeconds:g.nowSeconds})});
 return {source,state:next,resists,value,success};
}

/** The battlefield of a Strike, as these spells read it. */
export const strikeSpellGround=(g:{readonly encounter:{readonly id:string;readonly gridWidth?:number;readonly gridHeight?:number};readonly tileMap:ReadonlyMap<string,GridTile>;readonly turnOwnerId:string;readonly nowSeconds?:number}|undefined):ReactionSpellGround=>
 g?{encounterId:g.encounter.id,...(g.encounter.gridWidth&&g.encounter.gridHeight?{grid:{gridWidth:g.encounter.gridWidth,gridHeight:g.encounter.gridHeight}}:{}),tileMap:g.tileMap,turnOwnerId:g.turnOwnerId,...(g.nowSeconds===undefined?{}:{nowSeconds:g.nowSeconds})}:{};
/** The Strike driver's side: its window, its receipt, and what the receipt gives. */
export const strikeReactionSpellChoices=(state:readonly Combatant[],trigger:RuleEvent,g:ReactionSpellGround):ReactionChoice[]=>
 !Array.isArray(trigger.data.packets)?[]:reactionSpellChoices(state,{targetId:trigger.targetIds[0],attackerId:trigger.actorId,packets:trigger.data.packets as unknown as DamagePacket[],strike:true},g)
  .flatMap(({reactorId,actionIds})=>actionIds.map(actionId=>({id:JSON.stringify([trigger.id,reactorId,actionId.slice(9)]),eventId:trigger.id,reactorId,actionId})));
export function reactionSpellChange(state:readonly Combatant[],choice:ReactionChoice,trigger:RuleEvent,natural:number,g:ReactionSpellGround):StateChange{
 const cast={targetId:trigger.targetIds[0],eventId:trigger.id,actionId:choice.actionId,natural},{source,resists,value,success,to}=castReactionSpell(state,choice.reactorId,cast,g);
 return {id:choice.id+':cast',type:REACTION_SPELL_CAST,entityId:choice.reactorId,source,data:{...cast,resists,value,success,...(to?{toX:to.x,toY:to.y}:{})}};
}
function castOf(change:StateChange):ReactionSpellCast{
 const {targetId,eventId,actionId,natural}=change.data;
 if(change.type!==REACTION_SPELL_CAST||typeof targetId!=='string'||typeof eventId!=='string'||typeof actionId!=='string'||typeof natural!=='number'||change.id!==JSON.stringify([eventId,change.entityId,actionId.slice(9)])+':cast')throw Error('Invalid reaction spell receipt');
 return {targetId,eventId,actionId,natural};
}
export function applyReactionSpellChange(state:readonly Combatant[],change:StateChange,g:ReactionSpellGround):Combatant[]{
 const cast=castOf(change),done=castReactionSpell(state,change.entityId,cast,g);
 if(change.source.id!==done.source.id||change.data.resists!==done.resists||change.data.value!==done.value||change.data.success!==done.success)throw Error('Reaction spell receipt does not match its cast');
 return done.state;
}
/** The resistances these casts give against the damage that set them off. One that lasts is already on its target. */
export function reactionSpellResistances(changes:readonly StateChange[],eventId:string,targetId:string):ReactionResistance[]{
 return changes.filter(c=>c.type===REACTION_SPELL_CAST).flatMap(c=>{
  const cast=castOf(c),data=reactionSpellOf(c.source.id)?.data;
  if(cast.eventId!==eventId||cast.targetId!==targetId||!data&&c.source.id!==AMULETS_ABEYANCE&&c.source.id!==CONSUME_POWER)throw Error('Invalid reaction spell receipt');
  return c.data.success===true&&!data?.lasting?[{type:String(c.data.resists),value:Number(c.data.value),...(data?.initialOnly?{initialOnly:true as const}:{})}]:[];
 });
}

/** What the shared damage windows need to ask about these spells. */
export interface ReactionSpellOffer {
 readonly ground:ReactionSpellGround;readonly attackerId?:string;readonly strike?:boolean;readonly persistent?:boolean;readonly spell?:boolean;
 /** Resistance already given against this same effect. */
 readonly given?:readonly ReactionResistance[];
 /** What the target would take with this much resistance. */
 readonly left:(state:readonly Combatant[],given:readonly ReactionResistance[])=>{total:number;mitigatedPackets:readonly DamagePacket[]};
}
/** Asks each reactor once, casting what they choose before the damage lands. */
export function offerReactionSpells(state:readonly Combatant[],targetId:string,offer:ReactionSpellOffer,ask:(reactorId:string,actionIds:readonly string[],amount:number)=>{actionId:string;eventId:string}|undefined,roll:(sides:number)=>number,settled:(casterId:string,eventId:string,cast:ReturnType<typeof castReactionSpell>&{natural:number})=>void):{state:Combatant[];given:readonly ReactionResistance[];amount:number}{
 const asked=new Set<string>();
 let working=[...state],given=offer.given??[],left=offer.left(working,given);
 for(;;){
  const next=reactionSpellChoices(working,{targetId,attackerId:offer.attackerId,packets:left.mitigatedPackets,strike:offer.strike,persistent:offer.persistent,spell:offer.spell},offer.ground).find(r=>!asked.has(r.reactorId));
  if(!next)return {state:working,given,amount:left.total};
  asked.add(next.reactorId);
  const chosen=ask(next.reactorId,next.actionIds,left.total);
  if(!chosen)continue;
  const natural=roll(20),cast=castReactionSpell(working,next.reactorId,{targetId,...chosen,natural},offer.ground);
  settled(next.reactorId,chosen.eventId,{...cast,natural});
  working=cast.state;
  if(cast.resistance)given=[...given,cast.resistance];
  left=offer.left(working,given);
 }
}
