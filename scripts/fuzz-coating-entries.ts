// Headless execution of compiled oils (slice 3.2). A real owner coats weapons
// and armor through the native action. What each oil must grant comes from the
// pinned Foundry effect item, never from engine output.
import {dispatchCombatAction,initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {applyCoatingRequest} from '../src/lib/rules/integration/itemCoating';
import {projectAffixedWeaponRunes} from '../src/lib/rules/integration/affixedWeaponActivation';
import {projectCombatReadState} from '../src/lib/rules/integration/combatReadProjection';
import {reviewedOrdinaryDoseStock} from '../src/lib/rules/integration/healingConsumableAdmission';
import {getEffectiveAC,getEffectiveSave} from '../src/lib/combatEngine';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import wornSaves from '../src/data/compendium/runtime-worn-save-rules.json';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import {linkedEffect} from './fuzz-dose-grants';
import type {ReactionResult} from './fuzz-reaction-entries';

/** What the pinned effect item changes on the chosen weapon or armor. */
export interface PinnedCoating {rounds:number;types:string[];potency?:number;striking?:number;resilient?:number;rune?:string;trait?:string}
/** The pinned rules still use the runes' names from before the remaster. */
const renamed:Readonly<Record<string,string>>={disrupting:'vitalizing'};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw=Record<string,any>;
export function pinnedCoating(item:SourceDoc,effect:SourceDoc):PinnedCoating{
 const slug=item.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),{unit,value}=effect.system.duration as Raw;
 const out:PinnedCoating={rounds:value*({rounds:1,minutes:10,hours:600} as Record<string,number>)[unit],types:[]};
 for(const r of (effect.system.rules??[]) as Raw[]){
  if(r.key==='ChoiceSet'){if(r.choices?.types)out.types=r.choices.types;continue;}
  const variant=(r.predicate??[]).filter((p:string)=>!p.startsWith('item:type:'));
  if(!variant.every((p:unknown)=>typeof p==='string'&&p.endsWith(':'+slug)))continue;
  if(r.key==='ItemAlteration'&&r.mode==='upgrade'&&r.property==='runes-potency')out.potency=r.value;
  else if(r.key==='ItemAlteration'&&r.mode==='upgrade'&&r.property==='runes-striking')out.striking=r.value;
  else if(r.key==='ItemAlteration'&&r.mode==='upgrade'&&r.property==='runes-resilient')out.resilient=r.value;
  else if(r.key==='ItemAlteration'&&r.mode==='add'&&r.property==='traits')out.trait=r.value;
  else if(r.key==='AdjustStrike'&&r.mode==='add'&&r.property==='property-runes')out.rune=renamed[r.value]??r.value;
  else throw Error('No oracle for rule '+r.key);
 }
 return out;
}
const person=(over:Partial<Combatant>)=>({name:'Fuzz creature',side:'pc',size:'Medium',x:0,y:4,zFt:0,level:5,actionsRemaining:3,currentHp:50,maxHp:50,tempHp:0,
 conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:false,defeated:false,heroPoints:0,speedFt:25,vision:'normal',initiative:1,...over}) as Combatant;
/** Worn armor whose total is exactly its published parts. */
const armored=(id:string,potency:number,resilient:number):Partial<Combatant>=>({id,sourceCharacterId:id+'-sheet',playerAttributes:{str:0,dex:2,con:0,int:0,wis:0,cha:0},ac:21+potency,
 armorClassBasis:{ownerId:id+'-sheet',level:5,rank:2,dexterity:2,armorSource:'equipment:armor',armorItemBonus:2,potency,dexterityCap:3},saves:{fortitude:9+resilient,reflex:9+resilient,will:9+resilient},
 wornSaveState:{resilient,sourceIds:[]},wornSaveAcquisition:{actorId:id,characterId:id+'-sheet',revision:wornSaves.revision,resilient,sourceIds:[]}} as unknown as Partial<Combatant>);

/** `expect` differs from the pinned effect only in the harness's own tests. */
export function checkCoatingEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=96,effects:readonly SourceDoc[]=[],expect?:PinnedCoating):ReactionResult{
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]};
 const effect=linkedEffect(doc,effects),stock=reviewedOrdinaryDoseStock(lookupEquipment(entry.sourceId),'oil',2);
 if(!stock)return {...none,gaps:['item has no live stock']};
 if(!effect&&!expect)return {...none,gaps:['no pinned effect item to compare with']};
 const pinned=expect??pinnedCoating(doc,effect!),armorToo=pinned.types.includes('armor');
 const encounter={id:'fuzz',name:'Fuzz',gridWidth:9,gridHeight:9,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap=new Map();
 const geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'owner',nowSeconds:6,defensiveWindows:true,outcomeWindows:true}} as unknown as Parameters<typeof dispatchCombatAction>[3];
 const failures:string[]=[],pick=(n:number)=>Math.floor(random.next()*n);
 let ran=0,accepted=0;
 for(let trial=0;trial<trials;trial++){
  const used=pick(3),held=random.next()<0.85,actions=pick(4),other=random.next()<0.5,near=random.next()<0.8,otherHand=random.next()<0.8,potency=pick(3),striking=potency?pick(2):0,resilient=pick(2);
  const armor=random.next()<0.4,unarmed=!armor&&random.next()<0.15,to=other?'ally':'owner',id='fuzz-'+trial;
  const weapon={id:'blade',name:unarmed?'Fist':'Longsword',group:'sword',attackBonus:12+potency,potency,striking,damageDice:1+striking,damageDie:'d8',damageBonus:4,damageType:'slashing',traits:unarmed?['unarmed']:[],propertyRunes:[],isRanged:false,reachFt:5,reload:0,weaponCategory:unarmed?'unarmed':'martial'};
  const spare={...weapon,id:'spare',name:'Mace',traits:[]};
  const gear={weapons:[weapon,spare] as unknown as Combatant['weapons']};
  const owner=person({...armored('owner',potency,resilient),...gear,x:4,actionsRemaining:actions,consumables:[{...stock,usedThisSession:used}],heldItemHands:held?{carry:1}:{},heldWeaponHands:otherHand?{}:{spare:1},
   carriedItems:[{id:'carry',name:stock.name,hands:1,drawAllowed:true,consumableId:stock.id}]}),ally=person({...armored('ally',potency,resilient),...gear,x:near?5:7,heldWeaponHands:{blade:1}});
  const better=armor?(pinned.potency??0)>potency||(pinned.resilient??0)>resilient:(pinned.potency??0)>potency||(pinned.striking??0)>striking||!!pinned.rune||!!pinned.trait;
  const legal=used<2&&held&&otherHand&&actions>=1&&(!other||near)&&(armor?armorToo:!unarmed)&&better;
  const label=entry.sourceId+' #'+trial+' used '+used+(held?'':' not held')+(otherHand?'':' no free hand')+' actions '+actions+(other?near?' to ally':' to distant ally':'')+(armor?' armor':unarmed?' fist':' weapon')+' +'+potency+'/'+striking+'/'+resilient;
  try{
   const run=dispatchCombatAction(initialCombatantSnapshot([owner,ally]),applyCoatingRequest(id,'owner','oil',{ownerId:to,...(armor?{}:{weaponId:'blade'})}),0,geometry,random);
   ran++;
   const done=run.route.route==='resolver'&&run.route.result.status==='completed';
   if(done!==legal)throw Error(legal?'legal use was refused':'illegal use was allowed');
   if(!done)continue;
   const state=run.snapshot.state,after=(who:string)=>state.find(c=>c.id===who)!;
   const marker=after(to).conditions[0];
   if(after(to).conditions.length!==1||(marker.durationRounds??(marker.expiresAtSeconds!-6)/6)!==pinned.rounds)throw Error('duration is wrong');
   if(after(other?'owner':'ally').conditions.length)throw Error('someone else gained the benefit');
   if(after('owner').actionsRemaining!==actions-1)throw Error('action cost is wrong');
   if(after('owner').consumables![0].usedThisSession!==used+1||after('owner').heldItemHands?.carry!==undefined)throw Error('exactly one copy was not spent');
   // Both views that a Strike can read must agree with the published rune.
   for(const view of [projectAffixedWeaponRunes(state),projectCombatReadState(state,tileMap)])for(const who of ['owner','ally'])for(const w of view.find(c=>c.id===who)!.weapons){
    const coated=who===to&&!armor&&w.id==='blade',plus=coated?Math.max(potency,pinned.potency??0):potency,dice=1+(coated?Math.max(striking,pinned.striking??0):striking);
    if(w.attackBonus!==12+plus||w.damageDice!==dice)throw Error(w.name+' strikes at +'+w.attackBonus+' for '+w.damageDice+' dice, published +'+(12+plus)+' for '+dice);
    if(JSON.stringify(w.propertyRunes.map(r=>r.name.toLowerCase()))!==JSON.stringify(coated&&pinned.rune?[pinned.rune]:[]))throw Error('property runes are wrong');
    if(w.traits.includes('nonlethal')!==(coated&&pinned.trait==='nonlethal'))throw Error('traits are wrong');
   }
   for(const who of ['owner','ally']){
    const c=after(who),coated=who===to&&armor,ac=21+(coated?Math.max(potency,pinned.potency??0):potency),save=9+(coated?Math.max(resilient,pinned.resilient??0):resilient);
    if(getEffectiveAC(c,null,state,tileMap).ac!==ac)throw Error('AC is '+getEffectiveAC(c,null,state,tileMap).ac+', published '+ac);
    for(const s of ['fortitude','reflex','will'] as const)if(getEffectiveSave(c,s)!==save)throw Error(s+' is '+getEffectiveSave(c,s)+', published '+save);
   }
   accepted++;
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {trials:ran,accepted,disrupted:0,gaps:accepted?[]:['never used'],failures};
}
