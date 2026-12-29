// Headless execution of the compiled spells cast as a reaction to damage. The
// same Strike or fireball is played twice with the same dice, once declined and
// once answered. Who may be protected, against what and by how much is read
// again from the printed text by patterns that share nothing with
// scripts/entry-spell-reaction.ts.
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {dispatchCombatAction,initialCombatantSnapshot,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {compiledAreaSpellRequest,executeCompiledEffectSpell,resumeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {tickLiveCompiledEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import type {GroundGeometry} from '../src/lib/rules/integration/groundMovement';
import type {Combatant,CombatEncounterData,DamagePacket,SpellcasterProfile} from '../src/types/pf2e';
import {plain,type SourceDoc} from './compile-entries';
import {person,weapon,type ReactionResult} from './fuzz-reaction-entries';

const physical=['bludgeoning','piercing','slashing'],energy=['acid','cold','electricity','fire'];
export interface PublishedReactionSpell {value:(rank:number,strength:number)=>number;against:(type:string)=>boolean;onlyStrikes:boolean;feet:number;othersToo:boolean;picks:boolean;stays:boolean;spares?:string;/** It protects an ally and never its caster. */alliesOnly:boolean;/** How far the protected one is taken, and whether only toward the caster. */moves?:{feet:number;closer:boolean}}
/** What the page says. */
export function publishedReactionSpell(doc:SourceDoc):PublishedReactionSpell{
 const {system}=doc,text=plain(String(system.description.value)),trigger=text.slice(0,/damage(?: to (?:you\b|either you or an ally within range))?\.?/.exec(text)!.index+60),flat=Number(/resistance (?:equal to )?(\d+)/.exec(text)?.[1]),step=/\(\+(\d+)\)\D+(\d+)/.exec(text),byLevel=/equal to your level/.test(text),pulled=/teleport the target to an unoccupied square up to (\d+) feet closer to you/.exec(text),flees=/teleport out of danger into an unoccupied space within range/.test(text),base=Number(system.level.value);
 const named=energy.filter(t=>trigger.includes(t)),bodily=/physical damage/.test(trigger);
 if(!byLevel&&(!flat||!step)||/teleport/.test(text)&&!pulled&&!flees)throw Error('No oracle for the text');
 return {alliesOnly:/damage to an ally/.test(text),...(pulled||flees?{moves:{feet:Number(pulled?.[1]??/^\d+/.exec(system.range?.value??'')?.[0]),closer:!!pulled}}:{}),value:(rank,strength)=>byLevel?rank*2-1:flat+Math.trunc((rank-base)/Number(step![1]))*Number(step![2])+(/plus your Strength/.test(text)?strength:0),against:t=>bodily?physical.includes(t):!named.length||named.includes(t),
  onlyStrikes:/hit with a Strike/.test(text),feet:Number(/^\d+/.exec(system.range?.value??'')?.[0]??0),othersToo:/(?:an ally|A creature) within range/.test(text),picks:/of your choice|your choice of/.test(text),stays:/until the/.test(text),spares:/except (\w+)/.exec(text)?.[1]};
}
const encounter={id:'fuzz',name:'Fuzz',gridWidth:30,gridHeight:8,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[]} as unknown as CombatEncounterData,tileMap:GroundGeometry['tileMap']=new Map();
/** Whom a waiting prompt is about. */
function asked(value:unknown,eventId:string):string|undefined{
 if(!value||typeof value!=='object')return;
 const {id,targetIds}=value as {id?:unknown;targetIds?:readonly string[]};
 if(id===eventId&&targetIds)return targetIds[0];
 for(const v of Object.values(value)){const found=asked(v,eventId);if(found)return found;}
}
export function checkReactionSpellEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=96):ReactionResult{
 const {system}=doc,base=Number(system.level.value),focus=system.traits.value.includes('focus'),tradition=(system.traits.traditions?.[0]??'divine') as 'divine',said=publishedReactionSpell(doc),failures:string[]=[],seen=new Set<string>();
 const roll=(n:number)=>Math.floor(random.next()*n),pick=<T>(xs:readonly T[])=>xs[roll(xs.length)];
 let ran=0,accepted=0,disrupted=0;
 for(let trial=0;trial<trials;trial++){
  const rank=base+trial%(11-base),level=rank*2-1,strength=roll(6),own=!said.alliesOnly&&(!said.othersToo||!roll(2)),squares=1+roll(said.alliesOnly?8:16),spent=!roll(8),ready=roll(8)>0,held=!roll(said.alliesOnly?2:4),burst=!roll(3),types=burst?['fire']:[pick(physical),...(roll(3)?[pick([...energy,'spirit'])]:[])],seed=1+roll(1e6);
  const label=entry.sourceId+' #'+trial+' rank '+rank+' '+(burst?'fireball':'Strike '+types.join('+'))+' at '+(own?'the caster':'an ally '+squares*5+' ft away')+(spent?', nothing left to cast it':'')+(ready?'':', no reaction')+(held?', grabbed':'');
  try{
   ran++;
   const spell=resolveSpellEntry(doc.name,focus?base:rank,focus?'focus':tradition,level,focus);
   if(spell.manualOnly||spell.actions!=='reaction')throw Error('the game has no live reaction spell');
   // A spontaneous caster's rank 10 slot takes only spells of that rank.
   const prepared=!focus&&(rank===10||rank%2===0);
   const book={name:'Fuzz',tradition,castingType:prepared?'prepared':'spontaneous',...(prepared?{preparedSlots:{[rank]:[{spellName:spell.name,expended:spent}]}}:{}),ability:'wis',attackBonus:10,spellDC:20,slotsMax:focus?{}:{[rank]:1},slotsUsed:spent&&!focus?{[rank]:1}:{},spells:focus?[]:[spell]} as unknown as SpellcasterProfile;
   const me=person({id:'comb-pc-caster',sourceCharacterId:'caster',side:'pc',level,x:2,y:2,ac:5,reactionAvailable:ready,playerAttributes:{str:strength,dex:0,con:0,int:0,wis:4,cha:0},spellcasters:[book],focusPointsCurrent:focus&&!spent?1:0,focusPointsMax:focus?1:0,focusSpells:focus?[spell]:[],conditions:held?[{name:'Grabbed',sourceId:'foe',holdingReachFt:200}]:[]} as Partial<Combatant>);
   const friend=person({id:'friend',side:'pc',level,x:2+squares,y:2,ac:5}),victim=own?me:friend;
   const fire=resolveSpellEntry('Fireball',3,'arcane',5),foe=person({id:'foe',side:'enemy',level,x:victim.x,y:3,abilities:[],sourceEnemyId:'fuzz',weapons:[weapon({id:'maul',attackBonus:40,damageDie:12,damageDice:2,damageType:types[0],...(types[1]?{damageComponents:[{type:types[0],formula:'2d12'},{type:types[1],formula:'2d8'}]}:{})})]});
   // The fireball comes from another caster far enough away to be out of it.
   const mage=person({id:'comb-pc-mage',sourceCharacterId:'mage',side:'pc',level:5,x:victim.x+10,y:6,spellcasters:[{name:'Fuzz',tradition:'arcane',castingType:'spontaneous',ability:'int',attackBonus:10,spellDC:99,slotsMax:{3:1},slotsUsed:{},spells:[fire]} as unknown as SpellcasterProfile]});
   const start=[me,friend,foe,mage],turnOwnerId=burst?mage.id:foe.id,geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,nowSeconds:6,turnOwnerId,defensiveWindows:true,outcomeWindows:true}} as unknown as GroundGeometry;
   const play=(answer:boolean)=>{
    const dice=new SeededRandom(seed),offers:string[][]=[];let taken='';
    const option=buildCastOptions(mage)[0],aim={x:victim.x,y:victim.y>1?victim.y-2:0};
    const request=burst?compiledAreaSpellRequest('blast',{actorId:mage.id,optionKey:option.key,rank:3,actionCost:2},aim,start,option.spell,geometry.strike!)!:strikeRequest('hit',foe.id,victim.id,'maul');
    let snapshot=initialCombatantSnapshot(start),status='';
    const step=(run:{snapshot:typeof snapshot;status:string})=>{snapshot=run.snapshot;status=run.status;if(status==='rejected')throw Error('the engine refused it');};
    const strike=(run:ReturnType<typeof dispatchCombatAction>)=>({snapshot:run.snapshot,status:run.route.route==='resolver'?run.route.result.status:run.route.route});
    step(burst?executeCompiledEffectSpell(snapshot,request,0,geometry.strike!,dice) as never:strike(dispatchCombatAction(snapshot,request,0,geometry,dice)));
    for(let i=0;snapshot.pending;i++){
     if(i>20)throw Error('reaction windows never close');
     const pending=snapshot.pending,mine=pending.choices.filter(c=>c.reactorId===me.id&&c.actionId.startsWith('reaction:cast-spell:'));
     if(mine.length)offers.push(mine.map(c=>c.actionId));
     // One reaction answers one creature's damage: the victim's here.
     const forVictim=mine.length>0&&asked(snapshot,mine[0].eventId)===victim.id,choice=answer&&!taken&&forVictim?mine[seed%mine.length]:undefined;
     if(choice)taken=choice.actionId;
     const saved=JSON.parse(JSON.stringify(snapshot)) as typeof snapshot,decision={id:'d'+i,transactionId:request.id,windowId:pending.windowId,choiceId:choice?.id??null};
     step(burst?resumeCompiledEffectSpell(saved,decision,saved.revision,geometry.strike!,dice) as never:strike(resumeCombatAction(saved,decision,saved.revision,geometry,dice)));
    }
    if(status!=='completed')throw Error('did not settle: '+status);
    return {state:snapshot.state as Combatant[],receipt:snapshot.receipts.at(-1)!,offers,taken};
   };
   const plain=play(false),lost=(s:Combatant[],id=victim.id)=>start.find(c=>c.id===id)!.currentHp-s.find(c=>c.id===id)!.currentHp;
   const packets:DamagePacket[]=burst?[{type:'fire',amount:lost(plain.state)}]:plain.receipt.changes.find(c=>c.type==='strike.damage')?.data.packets as unknown as DamagePacket[]??[];
   if(packets.reduce((n,p)=>n+p.amount,0)!==lost(plain.state))throw Error('the harness lost track of the damage');
   const met=[...new Set(packets.filter(p=>p.amount>0).map(p=>p.type))].filter(said.against),near=own||squares*5<=said.feet;
   // Every free square it may end in, found by counting steps (each second diagonal costs two).
   const steps=(a:{x:number;y:number},b:{x:number;y:number})=>{const dx=Math.abs(a.x-b.x),dy=Math.abs(a.y-b.y);return Math.max(dx,dy)+Math.floor(Math.min(dx,dy)/2);};
   const free=said.moves?Array.from({length:encounter.gridWidth*encounter.gridHeight},(_,i)=>({x:i%encounter.gridWidth,y:Math.floor(i/encounter.gridWidth)})).filter(p=>!start.some(c=>c.x===p.x&&c.y===p.y)&&steps(victim,p)*5<=said.moves!.feet&&(!said.moves!.closer||steps(me,p)<steps(me,victim))).map(p=>p.x+','+p.y).sort():[];
   const due=met.length>0&&(!said.onlyStrikes||!burst)&&near&&ready&&!spent&&(!said.moves||free.length>0);
   // A fireball can catch both, and then both prompts come.
   const offered=burst&&!own?plain.offers.length>0&&near:plain.offers.length>0;
   if(offered!==due)throw Error(due?'was not offered':'was offered without its trigger');
   if(!due){for(const [k,on] of Object.entries({'out of range':!near,'no reaction':!ready,'nowhere to go':said.moves&&!free.length,'nothing left':spent,'other damage':!met.length||said.onlyStrikes&&burst}))if(on)seen.add(k);continue;}
   if(said.picks&&plain.offers[0].length!==met.length)throw Error(plain.offers[0].length+' types offered, not '+met.length);
   if(said.moves&&plain.offers[0].map(id=>/@(\d+,\d+):/.exec(id)?.[1]).sort().join(' ')!==free.join(' '))throw Error('squares offered: '+plain.offers[0].length+', not '+free.length);
   const before=plain.state.find(c=>c.id===me.id)!;
   if(!before.reactionAvailable||before.focusPointsCurrent!==me.focusPointsCurrent)throw Error('declining cost something');
   const cast=play(true),after=cast.state.find(c=>c.id===me.id)!,amount=said.value(rank,strength);
   if(!cast.taken)throw Error('the choice was not found');
   accepted++;
   if(after.reactionAvailable||focus&&after.focusPointsCurrent!==0||!focus&&after.spellcasters![0].slotsUsed?.[rank]!==1)throw Error('the spell was not paid for');
   const natural=cast.receipt.changes.find(c=>c.type==='strike.reaction-spell')?.data.natural,fizzled=held&&system.traits.value.includes('manipulate')&&(natural===undefined?lost(cast.state)===lost(plain.state):Number(natural)<5);
   if(fizzled)disrupted++;
   const went=cast.state.find(c=>c.id===victim.id)!,aimed=/@(\d+,\d+):/.exec(cast.taken)?.[1];
   if(went.x+','+went.y!==(said.moves&&!fizzled?aimed:victim.x+','+victim.y))throw Error('ended in square '+went.x+','+went.y+', not '+aimed);
   const stops=(t:string)=>said.picks?cast.taken.split(':')[3]===t:said.against(t);
   // One resistance counts once for the whole hit, where it stops the most (Player Core 408, Spring 2026 errata).
   const left=(ps:readonly DamagePacket[])=>{
    const sums=[...new Set(ps.map(p=>p.type))].map(t=>({t,sum:ps.filter(p=>p.type===t).reduce((n,p)=>n+p.amount,0)}));
    return sums.reduce((n,{sum})=>n+sum,0)-(fizzled?0:Math.max(0,...sums.filter(({t})=>stops(t)).map(({sum})=>Math.min(sum,amount))));
   };
   if(lost(cast.state)!==left(packets))throw Error('lost '+lost(cast.state)+' of '+JSON.stringify(packets)+', not '+left(packets)+' (resistance '+amount+')');
   // What stays, and for whom it is no longer there.
   const guarded=cast.state.find(c=>c.id===victim.id)!,again=(c:Combatant,materials:readonly string[]=[])=>c.currentHp-applyCombatDamage([c],{targetId:c.id,rawDamage:50,damageType:'slashing',isCrit:false,extra:{packets:[{type:'slashing',amount:50}],nowSeconds:7,strike:true,damageSource:{magical:false,ghostTouch:false,materials}}},c.id,()=>1).state[0].currentHp;
   const stays=said.stays&&!fizzled?amount:0;
   if(again(guarded)!==50-stays)throw Error('a later hit takes '+again(guarded)+', not '+(50-stays));
   if(stays&&again(guarded,[said.spares!])!==50)throw Error('resists '+said.spares);
   if(again(tickLiveCompiledEffects(guarded,[victim.id],'start'))!==50)throw Error('still there after the next turn starts');
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 const wanted=['no reaction','nothing left',...(said.othersToo?['out of range']:[]),...(said.moves?.closer?['nowhere to go']:[]),...(said.onlyStrikes||energy.some(t=>!said.against(t))?['other damage']:[])];
 const gaps=[...(accepted?[]:['never cast']),...(system.traits.value.includes('manipulate')&&!disrupted?['never disrupted']:[]),...wanted.filter(k=>!seen.has(k)).map(k=>'refusal not exercised: '+k)];
 return {trials:ran,accepted,disrupted,gaps,failures};
}

/** Exercise the shared before/after attack response window, independent of the compiler's degree table. */
export function checkAttackResponseSpellEntry(entry:CompiledEntry,doc:SourceDoc):ReactionResult{
 const failures:string[]=[],base=Number(doc.system.level.value),before=base===1;
 let trials=0,accepted=0;
 for(const tradition of doc.system.traits.traditions)for(let rank=base;rank<=4;rank++)for(const natural of [1,10,15,20]){
  trials++;
  try{
   const level=rank*2-1,spell=resolveSpellEntry(doc.name,rank,tradition,level);
   if(spell.manualOnly||spell.actions!=='reaction')throw Error('cast not available');
   const me=person({id:'comb-pc-caster',sourceCharacterId:'caster',side:'pc',level,x:2,y:2,ac:5,reactionAvailable:true,spellcasters:[{name:'Fuzz',tradition,castingType:'spontaneous',ability:'cha',attackBonus:10,spellDC:25,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]} as unknown as SpellcasterProfile]});
   const foe=person({id:'foe',side:'enemy',x:3,y:2,level,saves:{fortitude:10,reflex:10,will:10},weapons:[weapon({id:'blade',attackBonus:40,damageDie:6,damageDice:1,damageType:'slashing',isRanged:before,rangeIncrementFt:30})]});
   const geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,nowSeconds:6,turnOwnerId:foe.id,defensiveWindows:true,outcomeWindows:true}} as unknown as GroundGeometry;
   const request=strikeRequest('hit',foe.id,me.id,'blade');
   let snapshot=initialCombatantSnapshot([me,foe]),taken=false,sequence:number[]=[];
   const dice={next:()=>sequence.shift()??.9};
   snapshot=dispatchCombatAction(snapshot,request,0,geometry,dice).snapshot;
   for(let i=0;snapshot.pending;i++){
    if(i>20)throw Error('reaction never settles');
    const pending=snapshot.pending,choice=!taken?pending.choices.find(c=>c.actionId.startsWith('reaction:attack-response:')):undefined;
    if(choice){taken=true;sequence=[.5,(natural-.5)/20];}
    snapshot=resumeCombatAction(snapshot,{id:'d'+i,transactionId:request.id,windowId:pending.windowId,choiceId:choice?.id??null},snapshot.revision,geometry,dice).snapshot;
   }
   if(!taken)throw Error('response not offered');
   const [caster,target]=snapshot.state as Combatant[];
   if(caster.reactionAvailable||caster.spellcasters?.[0].slotsUsed?.[rank]!==1)throw Error('reaction/slot not debited');
   const receipt=snapshot.receipts.at(-1)?.changes.find(c=>c.type==='strike.attack-response-spell'),degree=receipt?.data.degree;
   if(degree!==({1:'criticalFailure',10:'failure',15:'success',20:'criticalSuccess'} as Record<number,string>)[natural])throw Error('unexpected save degree '+degree);
   if(before){
    if(target.conditions.some(c=>c.name==='Off-Guard')!==(degree!=='criticalSuccess'))throw Error('off-guard outcome');
    if(target.conditions.some(c=>c.name==='Reactive Attack Penalty')!==(degree==='criticalFailure'))throw Error('penalty duration');
   }else{
    const bleed=target.conditions.find(c=>c.name==='Persistent Damage'&&c.damageType==='bleed');
    if(!!bleed!==(degree!=='criticalSuccess')||bleed&&bleed.damageFormula!==(2+2*Math.floor((rank-2)/2))+'d6')throw Error('bleed outcome');
    if(degree==='failure'||degree==='criticalFailure'){
     if(!target.conditions.some(c=>c.grantsWeakness?.type==='slashing')||!target.conditions.some(c=>c.grantsWeakness?.type==='piercing'))throw Error('weakness not applied');
    }
   }
   accepted++;
  }catch(error){failures.push(entry.sourceId+' '+tradition+' rank '+rank+' roll '+natural+': '+String(error));}
 }
 return {trials,accepted,disrupted:0,gaps:[],failures};
}

// Held weapon area programs must derive the shared roll from the selected
// grip and heightening, and use the selected geometry, never from a client formula.
import assert from 'node:assert/strict';
import weaponAreaPrograms from '../src/data/compendium/primitive-spell-actions.json';
import {casterWeaponChoices} from '../src/lib/rules/integration/weaponStrikeProgram';
export function checkHeldWeaponAreaPrograms(){let trials=0;
for(const row of weaponAreaPrograms.records.filter(r=>'weaponArea' in r&&r.weaponArea===true)){
 for(const rank of [4,5])for(const hands of [1,2])for(const shape of ['cone','emanation'] as const){
  const spell=resolveSpellEntry(row.name,rank,'arcane',2*rank-1);
  const caster=person({id:'comb-pc-caster',sourceCharacterId:'caster',side:'pc',level:2*rank-1,x:2,y:2,heldWeaponHands:{sword:hands},weapons:[weapon({id:'sword',group:'sword',damageDie:6,damageType:'slashing',damageDice:3,damageBonus:7,traits:['two-hand d10']})],spellcasters:[{name:'Fuzz',castingType:'spontaneous',ability:'int',attackBonus:10,tradition:'arcane',spellDC:25,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]} as SpellcasterProfile]});
  const foe=person({id:'foe',side:'enemy',x:3,y:2,saves:{fortitude:10,reflex:10,will:10}});
  const g={encounter,tileMap,lightSources:[],darknessZones:[],round:1,nowSeconds:6,turnOwnerId:caster.id,defensiveWindows:true,outcomeWindows:true} as GroundGeometry['strike'] & {};
  const choice=JSON.stringify(['sword',shape]),option=buildCastOptions(caster)[0],selection={actorId:caster.id,optionKey:option.key,rank,actionCost:2 as const,programChoice:choice};
  assert.ok(casterWeaponChoices(caster,option.spell).some(c=>c.key===choice));
  const initial=initialCombatantSnapshot([caster,foe]);
  const req=compiledAreaSpellRequest('weapon-area:'+rank+':'+hands+':'+shape,selection,shape==='cone'?{x:5,y:2}:undefined,initial.state,option.spell,g);
  assert.ok(req);
  const cast=executeCompiledEffectSpell(initial,req,0,g,{next:()=>.5});
  assert.equal(cast.status,'completed',JSON.stringify(cast.status==='rejected'?cast.issues:cast.status));
  const damage=foe.currentHp-cast.snapshot.state.find(c=>c.id===foe.id)!.currentHp;
  assert.equal(damage,rank*(hands===2?6:4));
  assert.equal(cast.snapshot.state.find(c=>c.id===caster.id)!.spellcasters?.[0].slotsUsed?.[rank],1);trials++;
 }
}
return trials;
}
if(import.meta.main)console.log('Held-weapon area trials passed:',checkHeldWeaponAreaPrograms());
