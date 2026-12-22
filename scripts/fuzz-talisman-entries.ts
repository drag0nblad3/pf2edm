// Headless execution of compiled weapon talismans (slice 3.2). An owner makes
// real Strikes with the affixed weapon and answers every prompt. The same dice
// are played once accepting and once declining, so the difference between the
// two is exactly what the talisman did.
import {effectiveRunicWeapon} from '../src/lib/playerRules';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {buildTileMap} from '../src/lib/combatEngine';
import {dispatchCombatAction,initialCombatantSnapshot,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {combatPromptDecision,pendingCombatPrompt} from '../src/lib/rules/integration/combatPrompt';
import {resolveDamagePackets} from '../src/lib/damagePackets';
import {talismanFits,affixedTalismanStock} from '../src/lib/rules/integration/talismanStock';
import type {CompiledEntry,RandomSource,StateChange} from '../src/lib/rules/core/contracts';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import {linkedEffects} from './fuzz-dose-grants';
import type {SourceDoc} from './compile-entries';
import type {ReactionResult} from './fuzz-reaction-entries';

/** What the pinned Foundry effect item says for this very talisman. */
export interface PinnedTalisman {potency?:number;striking?:number;precision?:readonly [number,number];bleedPerDie?:true;extra?:readonly [number,number,string];weakness?:readonly [string,number];specialization?:true;traits?:readonly string[]}
// Raw upstream rules; each field is checked where it is read.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw=Record<string,any>;
export function pinnedTalisman(item:SourceDoc,...effects:readonly SourceDoc[]):PinnedTalisman{
 const slug=item.name.toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),out:{-readonly [K in keyof PinnedTalisman]:PinnedTalisman[K]}={};
 for(const r of effects.flatMap(e=>(e.system.rules??[]) as Raw[])){
  if(r.key==='ChoiceSet')continue;
  if(r.predicate&&!r.predicate.every((p:unknown)=>typeof p==='string'&&(p.endsWith(':'+slug)||p.startsWith('item:id:'))))continue;
  if(r.key==='ItemAlteration'&&r.mode==='upgrade'&&r.property==='runes-potency')out.potency=r.value;
  else if(r.key==='ItemAlteration'&&r.mode==='upgrade'&&r.property==='runes-striking')out.striking=r.value;
  else if(r.key==='DamageDice'&&r.category==='precision')out.precision=[r.diceNumber,Number(String(r.dieSize).slice(1))];
  else if(r.key==='DamageDice'&&r.category===undefined&&r.damageType)out.extra=[r.diceNumber,Number(String(r.dieSize).slice(1)),r.damageType];
  else if(r.key==='DamageAlteration'&&r.mode==='upgrade'&&r.property==='dice-number'&&out.extra)out.extra=[r.value,out.extra[1],out.extra[2]];
  else if(r.key==='Weakness')out.weakness=[r.type,r.value];
  else if(r.key==='CriticalSpecialization')out.specialization=true;
  else if(r.key==='ItemAlteration'&&r.mode==='add'&&r.property==='traits')out.traits=[...out.traits??[],r.value];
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
 const linked=linkedEffects(doc,effects),source=lookupEquipment(entry.sourceId),stock=affixedTalismanStock(source,'talisman',1);
 if(!stock)return {...none,gaps:['item has no live stock']};
 if(!linked.length&&!expect)return {...none,gaps:['no pinned effect item to compare with']};
 const pinned=expect??pinnedTalisman(doc,...linked),text=String(doc.system.description.value),before=/haven't rolled|<\/strong> You Strike with/.test(text),criticalOnly=/You critically succeed/.test(text),holy=/damage with the holy trait/.test(text),needsOffGuard=/hit an [^<]*Off-Guard/i.test(text),sneakBleed=/sneak attack damage[^.]*@Damage\[(\d+)d(\d+)\[bleed\]\]/.exec(text);
 const encounter={id:'talisman',name:'Talisman',gridWidth:9,gridHeight:9,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap=buildTileMap([]);
 const geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'owner',nowSeconds:6,defensiveWindows:true,outcomeWindows:true}} as unknown as Parameters<typeof dispatchCombatAction>[3];
 const failures:string[]=[];
 let ran=0,accepted=0;
 for(let trial=0;trial<trials;trial++){
  const dice=1+Math.floor(random.next()*3),slashing=random.next()<0.7,offGuard=random.next()<0.6,rogue=random.next()<0.5,held=random.next()<0.9,spent=random.next()<0.1,ac=12+Math.floor(random.next()*22),group=(['sword','knife','spear','club'] as const)[Math.floor(random.next()*4)],specialist=random.next()<0.15&&criticalOnly,holyWeakness=random.next()<0.4?3:0,earlier=Math.floor(random.next()*3),elsewhere=random.next()<0.5,rolls=Array.from({length:40},()=>random.next());
  const weapon={id:'blade',name:'Shortsword',attackBonus:14,damageBonus:2,damageDice:dice,damageDie:6,damageType:slashing?'slashing':'piercing',traits:['agile','finesse'],isRanged:false,group,reachFt:5,reload:0,propertyRunes:[],potency:dice>1?1:0,weaponCategory:'martial',attackEffects:[]} as unknown as Combatant['weapons'][number];
  const owner=person({id:'owner',name:'Owner',x:1,weapons:[weapon],heldWeaponHands:held?{blade:1}:{},freeHands:held?1:2,...(specialist?{hasCritSpecialization:true}:{}),weaponAttemptsThisTurn:Array.from({length:earlier},(_,i)=>({id:'earlier-'+i,turnId:JSON.stringify([1,'owner']),weaponId:'blade',targetId:elsewhere?'other':'foe',outcome:'failure'})),...(rogue?{sneakAttackDice:1,className:'Rogue'}:{}),consumables:[{...stock,usedThisSession:spent?1:0}],heldItemHands:{},
   carriedItems:[{id:'link',name:stock.name,hands:1,drawAllowed:false,consumableId:stock.id,affixedToWeaponId:'blade',affixedSourceId:entry.sourceId}]});
  const foe=person({id:'foe',name:'Foe',side:'enemy',x:2,ac,...(holyWeakness?{weaknesses:[{type:'holy',value:holyWeakness}]}:{}),conditions:offGuard?[{name:'Off-Guard'}]:[]} as Partial<Combatant>);
  const label=entry.sourceId+' #'+trial+' dice '+dice+(slashing?' slashing':'')+(offGuard?' off-guard':'')+(rogue?' rogue':'')+' '+group+(specialist?' specialist':'')+(spent?' spent':'')+' AC '+ac;
  const play=(take:boolean)=>{
   let i=0,offered=0;
   const next=()=>rolls[i++%rolls.length];
   let run=dispatchCombatAction(initialCombatantSnapshot([owner,foe]),strikeRequest('s'+trial,'owner','foe','blade'),0,geometry,{next});
   for(let n=0;run.snapshot.pending&&n<6;n++){
    const prompt=pendingCombatPrompt(run.snapshot)!,mine=prompt.choices.find(c=>c.actionId===entry.sourceId);
    if(mine){offered++;if(!mine.label.includes(doc.name))throw Error('prompt does not name the talisman');}
    run=resumeCombatAction(JSON.parse(JSON.stringify(run.snapshot)),combatPromptDecision(prompt,mine&&take?mine.id:prompt.requiredChoice?prompt.choices.find(c=>c.label==='Push 10 feet')!.id:null),run.snapshot.revision,geometry,{next});
   }
   const settled=(run.route as {result?:{status?:string;issues?:unknown}}).result;
   const changes=(run.snapshot.receipts.at(-1)?.changes??[]) as readonly StateChange[],packets=changes.find(c=>c.type==='strike.damage')?.data.packets as readonly {type:string;tags?:readonly string[]}[]|undefined,check=changes.find(c=>c.type==='strike.check')?.data,after=(id:string)=>run.snapshot.state.find(c=>c.id===id)!;
   return {completed:settled?.status==='completed',offered,check,packets,owner:after('owner'),foe:after('foe'),lost:900-after('foe').currentHp,bleed:after('foe').conditions.filter(c=>c.name==='Persistent Damage'&&c.damageType==='bleed').map(c=>String(c.damageFormula))};
  };
  try{
   ran++;
   const plain=play(false),used=play(true),fits=talismanFits(entry.sourceId,weapon),usage=doc.system.usage?.value;
   if(fits!==(usage==='affixed-to-weapon'||usage==='affixed-to-a-slashing-weapon'&&slashing))throw Error('wrong weapons are accepted');
   if(plain.completed!==held||used.completed!==held)throw Error(held?'Strike did not settle':'an unheld weapon made a Strike');
   if(!held)continue;
   const degree=plain.check?.degree,hit=degree==='success'||degree==='criticalSuccess',critical=degree==='criticalSuccess',due=fits&&!spent&&(before||(criticalOnly?critical&&!specialist:hit)&&(!needsOffGuard||offGuard));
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
   if(pinned.traits){
    if(pinned.traits.join()!=='forceful,sweep')throw Error('no check for '+pinned.traits.join());
    // Forceful adds the weapon dice on the second attack and twice that after; sweep helps against another target.
    const sweep=earlier&&elsewhere?1:0,forceful=Math.min(2,earlier)*dice,total=Number(used.check?.total)-Number(plain.check?.total),marker=used.owner.conditions[0];
    if(total!==sweep)throw Error('attack rose by '+total+', sweep gives '+sweep);
    if(used.check?.degree===degree&&hit&&used.lost-plain.lost!==forceful*(critical?2:1))throw Error('dealt '+(used.lost-plain.lost)+' more, forceful gives '+forceful);
    if(used.owner.conditions.length!==1||marker.weaponId!=='blade'||marker.durationRounds!==10||marker.expiresAt!=='start'||marker.expiresOnId!=='owner')throw Error('does not last 1 minute on this weapon');
    accepted++;continue;
   }
   if(pinned.specialization){
    const gained=used.foe.conditions.filter(c=>!plain.foe.conditions.some(p=>p.name===c.name&&p.sourceId===c.sourceId)).map(c=>c.name+(c.value??'')).join();
    const wanted=group==='sword'?'Off-Guard':group==='spear'?'Clumsy1':group==='knife'?'Persistent Damage':'';
    if(gained!==wanted)throw Error(group+' specialization gave '+(gained||'nothing'));
    if(group==='knife'&&average(used.bleed[0].replace(/\+\d$/,''))!==3.5)throw Error('knife bleed is '+used.bleed.join());
    if(group==='club'&&(plain.foe.x!==2||used.foe.x!==4))throw Error('club left the target at '+used.foe.x);
    if(used.lost!==plain.lost||used.owner.conditions.length)throw Error('changed more than the specialization');
    accepted++;continue;
   }
   const cost=pinned.weakness;
   if(used.owner.conditions.length!==(cost?1:0))throw Error('extra damage left an effect on the owner');
   if(cost){
    const [mark]=used.owner.conditions,against=(sanctification:'holy'|'unholy')=>resolveDamagePackets(used.owner,[{amount:5,type:'slashing'}],undefined,{sanctification}).total-5;
    if(cost[0]!=='unholy'||against('unholy')!==cost[1]||against('holy'))throw Error('weakness is '+against('unholy')+', published '+cost.join(' '));
    if(!/until the end of your next turn/.test(text)||mark.durationRounds!==2||mark.expiresAt!=='end'||mark.expiresOnId!=='owner')throw Error('weakness has the wrong duration');
   }
   const extra=used.lost-plain.lost,times=critical?2:1;
   if(pinned.precision){
    const [count,sides]=pinned.precision;
    // Sneak attack dice follow the talisman's, so only a rogue's total can shift with them.
    const slack=rogue&&offGuard?5*times:0;
    if(extra<count*times-slack||extra>count*sides*times+slack)throw Error('dealt '+extra+' more, published '+count+'d'+sides+(critical?' doubled':''));
   }else if(pinned.extra){
    const [count,sides,type]=pinned.extra,weak=holy?holyWeakness:0,packets=(used.check&&used.packets)??[];
    if(extra<count*times+weak||extra>count*sides*times+weak)throw Error('dealt '+extra+' more, published '+count+'d'+sides+(critical?' doubled':'')+(weak?' and a weakness of '+weak:''));
    if(!packets.some(p=>p.type===type&&(p.tags??[]).includes('holy')===holy))throw Error('no '+type+' damage of its own');
   }else if(extra)throw Error('dealt '+extra+' more at once');
   const bleed=pinned.bleedPerDie?dice*times:sneakBleed&&rogue&&offGuard?average(sneakBleed[1]+'d'+sneakBleed[2])*times:0;
   if((used.bleed.length?average(used.bleed[0]):0)!==bleed)throw Error('bleed is '+used.bleed.join()+', published '+bleed);
   accepted++;
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {trials:ran,accepted,disrupted:0,gaps:accepted||failures.length?[]:['never used'],failures};
}
