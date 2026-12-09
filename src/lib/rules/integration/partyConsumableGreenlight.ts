import type {Combatant,CombatEncounterData} from '../../../types/pf2e';
import {initialCombatantSnapshot} from './basicCombatActions';
import {routeNativeBomb} from './nativeBomb';
import {routeNativeAuthoredDamageItem} from './nativeAuthoredDamageItem';
import {routeNativeDamageRequest} from './nativeDamageRequest';
import {lookupEquipment} from '../../equipmentCompendium';

export interface ConsumableProbe {itemId:string;sourceId?:string;route:string;activationVerified:boolean;issues:string[]}
const rng={next:()=>0.999999};
/** Exercise the actual board-routed native damage activation, including
 * expenditure. Compatibility damage items are not equivalent to RAW scroll
 * casting; successful settlement earns scoped evidence only. */
export function probePartyConsumables(actorIn:Combatant,encounter:CombatEncounterData):ConsumableProbe[]{
 if(actorIn.side!=='pc'||!actorIn.sourceCharacterId)return [];
 const actor={...actorIn,x:0,y:0,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[],heroPoints:0} as Combatant;
 const target={id:'consumable-probe-target',name:'Probe target',side:'enemy',x:2,y:0,zFt:0,level:actor.level,
  actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,
  reactionAvailable:false,defeated:false,heroPoints:0,ac:10,speedFt:25,vision:'normal',initiative:1} as unknown as Combatant;
 const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,defensiveWindows:true,outcomeWindows:true};
 return (actor.consumables??[]).filter(i=>!i.infused&&!i.quickAlchemyExpiry).map(item=>{
  const issues:string[]=[];
  const bomb=item.category==='bomb',result:ConsumableProbe={itemId:item.id,sourceId:item.equipmentSourceId,
   route:bomb?'native-bomb':item.damageFormula?'native-authored-damage-item':'native-consumable-activation',activationVerified:false,issues};
  const source=item.equipmentSourceId&&lookupEquipment(item.equipmentSourceId);
  if(!source||source.type!=='consumable'||actor.consumables?.filter(i=>i.id===item.id).length!==1){
   issues.push('bind:consumable-source-or-instance-unverified');return result;
  }
  if(!item.damageFormula){issues.push('bind:no-native-route:'+(item.healFormula?'consumable-healing':'consumable-effect'));return result;}
  if(item.quantity<=item.usedThisSession){issues.push('bind:consumable-stock-exhausted');return result;}
  const invoke=(s:ReturnType<typeof initialCombatantSnapshot>,id:string)=>bomb?
   routeNativeBomb(s,id,actor.id,target.id,{kind:'held',itemId:item.id},g,rng):
   routeNativeAuthoredDamageItem(s,id,actor.id,target.id,item.id,g,rng);
  try{
   const initial=initialCombatantSnapshot([actor,target]);
   let native=invoke(initial,'consumable-probe');
   for(let i=0;native.kind==='native'&&native.result.snapshot.pending&&i<20;i++){
    const s=native.result.snapshot,p=s.pending!;
    const resumed=routeNativeDamageRequest(s,p.request,g,rng,{id:'consumable-probe:decision:'+i,transactionId:p.request.id,windowId:p.windowId,choiceId:null});
    if(!resumed)throw Error('Native item resume unavailable');
    native=resumed.route;
   }
   if(native.kind!=='native'||native.result.status!=='completed'){issues.push('probe:consumable:'+ (native.kind==='unsupported'?native.reason:native.result.status));return result;}
   const snapshot=native.result.snapshot,a=snapshot.state.find(c=>c.id===actor.id)!,t=snapshot.state.find(c=>c.id===target.id)!;
   const after=a.consumables?.find(i=>i.id===item.id);
   if(!after||after.usedThisSession!==item.usedThisSession+1||after.quantity!==item.quantity)issues.push('probe:consumable-stock-debit');
   if(a.actionsRemaining!==2||a.attacksThisTurn!==Number(!item.autoHit))issues.push('probe:consumable-action-or-map-debit');
   if(t.currentHp>=target.currentHp)issues.push('probe:consumable-no-damage');
   const replay=invoke(snapshot,'consumable-probe');
   if(replay.kind!=='native'||replay.result.status!=='replayed'||replay.result.snapshot.revision!==snapshot.revision)issues.push('probe:consumable-replay');
   const spent=initialCombatantSnapshot([{...actor,consumables:actor.consumables?.map(i=>i.id===item.id?{...i,usedThisSession:i.quantity}:i)},target]);
   const unavailable=invoke(spent,'consumable-probe:spent');
   if(unavailable.kind==='native'&&unavailable.result.status==='completed')issues.push('probe:consumable-exhaustion');
   result.activationVerified=issues.length===0;
  }catch(e){issues.push('probe:consumable:'+ (e instanceof Error?e.message:String(e)));}
  issues.push(bomb?'bind:consumable-source-payload-and-reaction-verification-required':'bind:published-consumable-activation-not-bound');
  return result;
 });
}
