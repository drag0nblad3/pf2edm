// Headless execution of compiled weapon talismans (slice 3.2). An owner makes
// real Strikes with the affixed weapon and answers every prompt. The same dice
// are played once accepting and once declining, so the difference between the
// two is exactly what the talisman did.
import {effectiveRunicWeapon} from '../src/lib/playerRules';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {buildTileMap} from '../src/lib/combatEngine';
import {dispatchCombatAction,initialCombatantSnapshot,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {combatPromptDecision,pendingCombatPrompt} from '../src/lib/rules/integration/combatPrompt';
import {talismanFits,weaponTalismanStock} from '../src/lib/rules/integration/talismanStock';
import type {CompiledEntry,RandomSource,StateChange} from '../src/lib/rules/core/contracts';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import {linkedEffect} from './fuzz-dose-grants';
import type {SourceDoc} from './compile-entries';
import type {ReactionResult} from './fuzz-reaction-entries';

/** What the pinned Foundry effect item says for this very talisman. */
export interface PinnedTalisman {potency?:number;striking?:number;precision?:readonly [number,number];bleedPerDie?:true}
// Raw upstream rules; each field is checked where it is read.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw=Record<string,any>;
export function pinnedTalisman(item:SourceDoc,effect:SourceDoc):PinnedTalisman{
 const slug=item.name.toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),out:{-readonly [K in keyof PinnedTalisman]:PinnedTalisman[K]}={};
 for(const r of (effect.system.rules??[]) as Raw[]){
  if(r.key==='ChoiceSet')continue;
  if(r.predicate&&!r.predicate.every((p:unknown)=>typeof p==='string'&&p.endsWith(':'+slug)))continue;
  if(r.key==='ItemAlteration'&&r.mode==='upgrade'&&r.property==='runes-potency')out.potency=r.value;
  else if(r.key==='ItemAlteration'&&r.mode==='upgrade'&&r.property==='runes-striking')out.striking=r.value;
  else if(r.key==='DamageDice'&&r.category==='precision')out.precision=[r.diceNumber,Number(String(r.dieSize).slice(1))];
  else if(r.key==='FlatModifier'&&r.damageCategory==='persistent'&&r.damageType==='bleed'&&r.value==='@weapon.system.damage.dice')out.bleedPerDie=true;
  else throw Error('No oracle for rule '+r.key);
 }
 return out;
}
const person=(over:Partial<Combatant>)=>({side:'pc',level:5,size:'Medium',y:1,zFt:0,currentHp:900,maxHp:900,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,actionsRemaining:3,sneakAttackDice:0,
 reactionAvailable:false,defeated:false,heroPoints:0,ac:15,speedFt:25,vision:'normal',initiative:1,saves:{fortitude:10,reflex:10,will:10},...over}) as Combatant;
const average=(formula:string)=>{const m=/^(\d+)d(\d+)$/.exec(formula);return m?Number(m[1])*(Number(m[2])+1)/2:Number(formula);};

/** `expect` differs from the pinned effect only in the harness's own tests. */
export function checkTalismanEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=96,effects:readonly SourceDoc[]=[],expect?:PinnedTalisman):ReactionResult{
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]};
 const effect=linkedEffect(doc,effects),source=lookupEquipment(entry.sourceId),stock=weaponTalismanStock(source,'talisman',1);
 if(!stock)return {...none,gaps:['item has no live stock']};
 if(!effect&&!expect)return {...none,gaps:['no pinned effect item to compare with']};
 const pinned=expect??pinnedTalisman(doc,effect!),text=String(doc.system.description.value),before=/haven't rolled/.test(text),needsOffGuard=/hit an [^<]*Off-Guard/i.test(text),sneakBleed=/sneak attack damage[^.]*@Damage\[(\d+)d(\d+)\[bleed\]\]/.exec(text);
 const encounter={id:'talisman',name:'Talisman',gridWidth:9,gridHeight:9,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap=buildTileMap([]);
 const geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'owner',nowSeconds:6,defensiveWindows:true,outcomeWindows:true}} as unknown as Parameters<typeof dispatchCombatAction>[3];
 const failures:string[]=[];
 let ran=0,accepted=0;
 for(let trial=0;trial<trials;trial++){
  const dice=1+Math.floor(random.next()*3),slashing=random.next()<0.7,offGuard=random.next()<0.6,rogue=random.next()<0.5,held=random.next()<0.9,spent=random.next()<0.1,ac=12+Math.floor(random.next()*22),rolls=Array.from({length:40},()=>random.next());
  const weapon={id:'blade',name:'Shortsword',attackBonus:14,damageBonus:2,damageDice:dice,damageDie:6,damageType:slashing?'slashing':'piercing',traits:['agile','finesse'],isRanged:false,reachFt:5,reload:0,propertyRunes:[],potency:dice>1?1:0,weaponCategory:'martial',attackEffects:[]} as unknown as Combatant['weapons'][number];
  const owner=person({id:'owner',name:'Owner',x:1,weapons:[weapon],heldWeaponHands:held?{blade:1}:{},freeHands:held?1:2,...(rogue?{sneakAttackDice:1,className:'Rogue'}:{}),consumables:[{...stock,usedThisSession:spent?1:0}],heldItemHands:{},
   carriedItems:[{id:'link',name:stock.name,hands:1,drawAllowed:false,consumableId:stock.id,affixedToWeaponId:'blade',affixedSourceId:entry.sourceId}]});
  const foe=person({id:'foe',name:'Foe',side:'enemy',x:2,ac,conditions:offGuard?[{name:'Off-Guard'}]:[]} as Partial<Combatant>);
  const label=entry.sourceId+' #'+trial+' dice '+dice+(slashing?' slashing':'')+(offGuard?' off-guard':'')+(rogue?' rogue':'')+(spent?' spent':'')+' AC '+ac;
  const play=(take:boolean)=>{
   let i=0,offered=0;
   const next=()=>rolls[i++%rolls.length];
   let run=dispatchCombatAction(initialCombatantSnapshot([owner,foe]),strikeRequest('s'+trial,'owner','foe','blade'),0,geometry,{next});
   for(let n=0;run.snapshot.pending&&n<6;n++){
    const prompt=pendingCombatPrompt(run.snapshot)!,mine=prompt.choices.find(c=>c.actionId===entry.sourceId);
    if(mine){offered++;if(!mine.label.includes(doc.name))throw Error('prompt does not name the talisman');}
    run=resumeCombatAction(JSON.parse(JSON.stringify(run.snapshot)),combatPromptDecision(prompt,mine&&take?mine.id:null),run.snapshot.revision,geometry,{next});
   }
   const settled=(run.route as {result?:{status?:string;issues?:unknown}}).result;
   const changes=(run.snapshot.receipts.at(-1)?.changes??[]) as readonly StateChange[],check=changes.find(c=>c.type==='strike.check')?.data,after=(id:string)=>run.snapshot.state.find(c=>c.id===id)!;
   return {completed:settled?.status==='completed',offered,check,owner:after('owner'),foe:after('foe'),lost:900-after('foe').currentHp,bleed:after('foe').conditions.filter(c=>c.name==='Persistent Damage'&&c.damageType==='bleed').map(c=>String(c.damageFormula))};
  };
  try{
   ran++;
   const plain=play(false),used=play(true),fits=talismanFits(entry.sourceId,weapon),usage=doc.system.usage?.value;
   if(fits!==(usage==='affixed-to-weapon'||usage==='affixed-to-a-slashing-weapon'&&slashing))throw Error('wrong weapons are accepted');
   if(plain.completed!==held||used.completed!==held)throw Error(held?'Strike did not settle':'an unheld weapon made a Strike');
   if(!held)continue;
   const degree=plain.check?.degree,hit=degree==='success'||degree==='criticalSuccess',critical=degree==='criticalSuccess',due=fits&&!spent&&(before||hit&&(!needsOffGuard||offGuard));
   if((plain.offered===1)!==due||used.offered!==plain.offered)throw Error(due?'was not offered':'was offered without its trigger');
   if(plain.owner.consumables![0].usedThisSession!==(spent?1:0)||used.owner.consumables![0].usedThisSession!==(spent||due?1:0))throw Error('the wrong number of doses was spent');
   if(used.owner.actionsRemaining!==2||plain.owner.actionsRemaining!==2)throw Error('a free activation cost an action');
   if(!due){if(used.lost!==plain.lost||used.bleed.length!==plain.bleed.length)throw Error('an unused talisman changed the Strike');continue;}
   if(pinned.potency){
    const total=Number(used.check?.total)-Number(plain.check?.total),gain=Math.max(0,pinned.potency-(weapon.potency??0));
    if(total!==gain)throw Error('attack rose by '+total+', published '+gain);
    const rank=used.owner.conditions.find(c=>c.sourceId===entry.sourceId)?.value,now=rank===undefined?weapon:effectiveRunicWeapon(weapon,rank);
    if(now.damageDice!==Math.max(dice,1+pinned.striking!))throw Error('weapon has '+now.damageDice+' dice, published '+(1+pinned.striking!));
    accepted++;continue;
   }
   if(used.owner.conditions.length)throw Error('extra damage left an effect on the owner');
   const extra=used.lost-plain.lost,times=critical?2:1;
   if(pinned.precision){
    const [count,sides]=pinned.precision;
    // Sneak attack dice follow the talisman's, so only a rogue's total can shift with them.
    const slack=rogue&&offGuard?5*times:0;
    if(extra<count*times-slack||extra>count*sides*times+slack)throw Error('dealt '+extra+' more, published '+count+'d'+sides+(critical?' doubled':''));
   }else if(extra)throw Error('dealt '+extra+' more at once');
   const bleed=pinned.bleedPerDie?dice*times:sneakBleed&&rogue&&offGuard?average(sneakBleed[1]+'d'+sneakBleed[2])*times:0;
   if((used.bleed.length?average(used.bleed[0]):0)!==bleed)throw Error('bleed is '+used.bleed.join()+', published '+bleed);
   accepted++;
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {trials:ran,accepted,disrupted:0,gaps:accepted||failures.length?[]:['never used'],failures};
}
