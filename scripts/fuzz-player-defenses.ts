// Headless execution of a player's compiled defenses against one attack (slice
// 3.2): Nimble Dodge, Reactive Shield and Shield Block. A real owner of the
// feat is attacked in the live engine; AC, degree, damage and shield damage are
// worked out again here from the printed numbers.
import {dispatchCombatAction,initialCombatantSnapshot,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {compiledDefenseEntries,hasActionGrant} from '../src/lib/rules/imports/actionGrants';
import {matchesPredicate} from '../src/lib/rules/core/predicates';
import {triggerOptions as o} from '../src/lib/rules/core/triggerOptions.mjs';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {GroundGeometry} from '../src/lib/rules/integration/groundMovement';
import type {Combatant,CombatEncounterData,WeaponAttack} from '../src/types/pf2e';
import {degreeOf} from './fuzz-defense-entries';
import {person,weapon,type ReactionResult} from './fuzz-reaction-entries';

const ac=18,hardness=5,shieldBonus=2,flat=20,die=4;
const kinds=['reaction.check-modifier','reaction.raise-shield','reaction.shield-block'];

/** `expect` differs from the entry only in the harness's own tests. */
export function checkPlayerDefense(entry:CompiledEntry,random:RandomSource,trials=120,expect:CompiledEntry=entry):ReactionResult{
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]};
 const live=compiledDefenseEntries.find(d=>d.entryId===entry.sourceId),action=expect.actions[0],[effect,...others]=action.effects;
 if(!live)return {...none,gaps:['no live action plays this defense']};
 if(others.length||!kinds.includes(effect.type)||expect.resources.length)return {...none,gaps:['no headless harness for this defense']};
 const feat={id:entry.sourceId,publishedFeatSourceId:entry.sourceId,name:entry.actions[0].source.name,level:1,actions:'reaction',category:'Class',summary:'',ruleStatus:'automated'};
 const encounter={id:'fuzz',name:'Fuzz',gridWidth:12,gridHeight:12,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap:GroundGeometry['tileMap']=new Map();
 const geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'attacker',defensiveWindows:true,outcomeWindows:true}} as GroundGeometry;
 // A +2 bonus turns about one accepted roll in ten, so run enough to see it.
 const rounds=trials*3;
 const failures:string[]=[],seen=new Set<string>(),dodging=effect.type===kinds[0],raising=effect.type===kinds[1],blocking=effect.type===kinds[2];
 let ran=0,accepted=0,turned=0;
 for(let trial=0;trial<rounds;trial++){
  const roll=(n:number)=>Math.floor(random.next()*n);
  const ranged=roll(3)===0,unseen=dodging&&roll(5)===0,encumbered=dodging&&roll(5)===0,available=roll(7)!==0,accept=roll(4)!==0,held=dodging||roll(5)!==0,broken=!dodging&&roll(6)===0,raised=blocking&&roll(4)!==0,energy=roll(4)===0;
  const shield={name:'Fuzz shield',acBonus:shieldBonus,hardness,currentHp:broken?40:100,maxHp:100,brokenThreshold:50};
  const defender=person({id:'defender',side:'pc',x:1,y:1,ac,reactionAvailable:available,actionsRemaining:0,feats:[feat] as unknown as Combatant['feats'],
   conditions:[...(encumbered?[{name:'Encumbered' as const}]:[]),...(raised?[{name:'Shield Raised' as const}]:[])],...(dodging?{}:{shield,shieldHeld:held})});
  if(!hasActionGrant(defender,live.actionId))return {...none,gaps:['owner is not granted the live action']};
  const arm:Partial<WeaponAttack>={id:'arm',attackBonus:ac-10,damageDice:1,damageDie:die,damageBonus:flat,damageType:energy?'fire':'slashing',...(ranged?{name:'Shortbow',group:'bow',attackAttribute:'dex',isRanged:true,rangeIncrementFt:60,loaded:true,handsRequired:2,attackHands:2}:{})};
  const attacker=person({id:'attacker',side:'enemy',x:ranged?6:2,y:1,ac:30,conditions:unseen?[{name:'Hidden'}]:[],weapons:[weapon(arm)]});
  const id='defense-'+trial,label=entry.sourceId+' #'+trial+[ranged?' ranged':' melee',unseen?' unseen':'',encumbered?' encumbered':'',available?'':' spent',held?'':' stowed',broken?' broken':'',raised?' raised':'',energy?' fire':'',accept?' accept':' decline'].join('');
  try{
   let run=dispatchCombatAction(initialCombatantSnapshot([attacker,defender]),strikeRequest(id,'attacker','defender','arm'),0,geometry,random),offered=false;
   for(let i=0;run.snapshot.pending;i++){
    if(i>20)throw Error('reaction windows never close');
    const pending=run.snapshot.pending,choice=pending.choices.find(c=>c.reactorId==='defender'&&c.actionId===live.actionId);
    if(choice&&offered)throw Error('offered twice for one attack');
    offered||=!!choice;
    const saved=JSON.parse(JSON.stringify(run.snapshot)) as typeof run.snapshot;
    run=resumeCombatAction(saved,{id:id+':'+i,transactionId:id,windowId:pending.windowId,choiceId:choice&&accept?choice.id:null},saved.revision,geometry,random);
   }
   if(run.route.route!=='resolver'||run.route.result.status!=='completed')throw Error('did not settle: '+JSON.stringify('result' in run.route&&'issues' in run.route.result?run.route.result.issues:run.route.route));
   ran++;
   const after=run.snapshot.state.find(c=>c.id==='defender')!,check=run.snapshot.receipts.at(-1)!.changes.find(c=>c.type==='strike.check')?.data,took=offered&&accept;
   // An attack that misses its concealment check never compares with AC.
   if(!check){if(!unseen)throw Error('no attack roll');continue;}
   const usable=held&&!broken,base=ac+(raised&&usable?shieldBonus:0)-(unseen?2:0)-(encumbered?1:0),natural=Number(check.nat),total=Number(check.total);
   const first=degreeOf(natural,total,base),hit=(d:string)=>d==='success'||d==='criticalSuccess';
   const options=[o.attack,o.targetsSelf,o.enemy,...(ranged?[o.ranged]:[o.meleeStrike]),...(unseen?[]:[o.seen]),...(encumbered?[]:[o.unencumbered]),...(usable?[o.shieldWielded]:[]),
    ...(raised&&usable?[o.shieldRaised]:[]),...(hit(first)?[o.hit]:[]),...(hit(first)&&!energy?[o.physicalAttack]:[])];
   const window=dodging?'check.before':raising?'check.degree':'damage.before';
   // Damage is only ever rolled on a hit.
   const expected=available&&(!blocking||hit(first))&&expect.triggers.some(t=>t.event===window&&matchesPredicate(t.predicate,{source:action.source,actionId:action.id,actorId:'attacker',targetIds:['defender'],traits:{},options,facts:{}}));
   if(offered!==expected)throw Error(expected?'published trigger was not offered':'offered without its published trigger');
   if(after.reactionAvailable!==(available&&!took))throw Error('reaction debit is wrong');
   const bonus=took?dodging?Number(effect.data.value):raising&&effect.data.appliesTo==='triggering-check'?shieldBonus:0:0,degree=degreeOf(natural,total,base+bonus);
   if(check.degree!==degree)throw Error('degree is '+String(check.degree)+' for '+total+' against '+(base+bonus));
   if(raising&&after.conditions.some(c=>c.name==='Shield Raised')!==took)throw Error('shield is not raised exactly when used');
   const times=degree==='criticalSuccess'?2:hit(degree)?1:0,prevented=took&&blocking&&effect.data.prevents==='hardness'?hardness:0,lost=999-after.currentHp;
   if(lost<Math.max(0,times*(flat+1)-prevented)||lost>Math.max(0,times*(flat+die)-prevented))throw Error('lost '+lost+' Hit Points on '+degree);
   const worn=dodging?0:shield.currentHp-after.shield!.currentHp;
   if(worn!==(took&&blocking?lost:0))throw Error('shield lost '+worn+' Hit Points, owner '+lost);
   if(took){accepted++;if(blocking||degree!==first)turned++;}
   for(const [k,v] of Object.entries({ranged,energy,'spent reaction':!available,...(dodging?{'unseen attacker':unseen,encumbered}:{stowed:!held,broken}),...(blocking?{'lowered shield':!raised}:{})}))if(v)seen.add(k);
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 const cases=['ranged','energy','spent reaction',...(dodging?['unseen attacker','encumbered']:['stowed','broken']),...(blocking?['lowered shield']:[])];
 return {trials:ran,accepted,disrupted:0,gaps:[...(accepted?[]:['reaction never accepted']),...(turned?[]:['reaction never changed a result']),...cases.filter(k=>!seen.has(k)).map(k=>'case not exercised: '+k)],failures};
}
