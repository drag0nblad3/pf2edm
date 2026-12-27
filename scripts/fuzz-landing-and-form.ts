// Headless execution of an arrival that ends in a Strike, of the weapons an
// ooze holds fast, and of a form of dust. The text is read again here by
// counting words, not with entry-creature-strikes.ts.
import {creatureDistanceFt,footprintWidth,getPf2eDistanceFt} from '../src/lib/rules/combat/gridGeometry';
import {reviewedFlySpeed} from '../src/lib/rules/combat/reachability';
import {resolveCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {dispatchCombatAction,initialCombatantSnapshot,moveRequest,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {choosesDustForm,dustFormRequest} from '../src/lib/rules/integration/dustForm';
import {chooseLanding,landingRequest,type LandingChoice} from '../src/lib/rules/integration/landingStrike';
import {planPullFree} from '../src/lib/rules/integration/stuckWeapon';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {Combatant} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import {board,none,refusal,settled,textOf} from './fuzz-creature-strikes';
import {placementGap,type ReactionResult} from './fuzz-reaction-entries';

const message=(e:unknown)=>e instanceof Error?e.message:String(e),names=(c:Combatant)=>c.conditions.map(k=>k.name).sort().join();

export const publishedLandingText=(d:SourceDoc)=>{const s=textOf(d);return {cost:Number(d.system.actions?.value),leap:/Leaps out of the ground/.test(s),feet:Number(/point within (\d+) feet/.exec(s)?.[1]??0),prone:/critical hit, the target is knocked .*Prone/.test(s),freeBeside:/adjacent to a creature under an ongoing spell effect.*does not expend/.test(s),freeCaster:/or who cast a spell since .* last turn, this does not expend/.test(s)};};
export function checkLandingEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=24,expect=publishedLandingText(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe}=board(root),failures:string[]=[],seen=new Set<string>(),width=footprintWidth(brute),g=geometry();
 let accepted=0;
 void random;
 for(let trial=0;trial<trials;trial++){
  const face=[1,10,20][trial%3],fed=trial%2===1,cast=trial%4>=2,label=entry.sourceId+' #'+trial+' face '+face+(fed?' beside a spell':'')+(cast?' beside a caster':'')+': ';
  try{
   const actor={...brute,actionsRemaining:3,attacksThisTurn:0,conditions:[],abilityResources:undefined,...(expect.leap?{burrowDepthFt:5}:{})} as Combatant;
   const gapCells=expect.leap?Math.floor(expect.feet/5):Math.floor(brute.speedFt/5)+4,prey={...foe(0,20),x:Math.min(38,15+width+gapCells),y:15,ac:brute.weapons.find(w=>w.name==='Jaws')!.attackBonus+10,immunities:[],conditions:fed?[{name:'Frightened',value:1,counteractTarget:{kind:'spell'}}]:[],...(cast?{castSinceTurnOf:[actor.id]}:{castSinceTurnOf:['somebody-else']})} as unknown as Combatant;
   const people=[actor,prey],dice:RandomSource={next:()=>(face-.5)/20},go=(c:LandingChoice,who=people,geo:object=g)=>dispatchCombatAction(initialCombatantSnapshot(who),landingRequest('land-'+trial,actor.id,c),0,geo as never,dice);
   const pick=chooseLanding(actor,people,[prey],g as never);
   if(!pick)throw Error('the creature never chooses it');
   const run=go(pick);
   if(!settled(run))throw Error('was refused: '+refusal(run));
   const [after,hit]=['x',prey.id].map((id,i)=>run.snapshot.state.find(c=>c.id===(i?id:actor.id))!),attack=run.snapshot.receipts.at(-1)!.events.find(e=>e.type==='check.after'&&e.data.kind==='attack');
   if(after.actionsRemaining!==3-expect.cost||after.attacksThisTurn!==1)throw Error('left '+after.actionsRemaining+' actions and '+after.attacksThisTurn+' attacks');
   if(after.x!==pick.x||after.y!==pick.y||after.burrowDepthFt)throw Error('did not arrive where it chose');
   if(!attack||attack.targetIds[0]!==prey.id)throw Error('made no Strike');
   if((hit.currentHp<prey.currentHp)!==(face>1))throw Error('a roll of '+face+' cost '+(prey.currentHp-hit.currentHp)+' HP');
   if(hit.conditions.some(c=>c.name==='Prone')!==(expect.prone&&attack.data.degree==='criticalSuccess'))throw Error(attack.data.degree+' leaves '+names(hit));
   const spent=Object.keys(after.abilityResources??{}).length>0,want=!expect.leap&&!((fed&&expect.freeBeside||cast&&expect.freeCaster)&&creatureDistanceFt(after,prey)<=5);
   if(spent!==want)throw Error(spent?'spent its spell':'spent no spell');
   seen.add(String(attack.data.degree)+(fed?'+':'-')+(cast?'c':''));
   const far={...pick,x:pick.x<20?pick.x-1:pick.x+30};
   const bad:Record<string,ReturnType<typeof go>>={'too few actions':go(pick,[{...actor,actionsRemaining:expect.cost-1},prey]),'another turn':go(pick,people,geometry(1,prey.id)),'no such ability':go(pick,[{...actor,abilities:[]},prey]),'a place out of the map':go({...far,x:60}),'on top of its prey':go({...pick,x:prey.x,y:prey.y})};
   if(expect.leap){
    bad['from above ground']=go(pick,[{...actor,burrowDepthFt:undefined},prey]);
    // Farther than one Burrow and the leap together.
    bad['a leap too far']=go({...pick,x:0,y:0},[{...actor,x:30,y:30},{...prey,x:3+width,y:3}]);
   }
   for(const [name,r] of Object.entries(bad))if(settled(r))throw Error(name+' was allowed');
   if(expect.leap){
    // From where it is, without a Burrow, exactly the printed distance and no more.
    const still={...actor,speedFt:actor.speedFt} as Combatant,reachable=(n:number)=>getPf2eDistanceFt(still.x,still.y,still.x+n,still.y)<=expect.feet;
    if(!reachable(Math.floor(expect.feet/5))||reachable(Math.floor(expect.feet/5)+1))throw Error('measures its leap wrongly');
   }
   accepted++;
  }catch(error){failures.push(label+message(error));}
 }
 return {...none(),trials,accepted,gaps:failures.length||seen.size===12?[]:['only '+[...seen].join()+' were exercised'],failures};
}

export const publishedAdhesive=(d:SourceDoc)=>{const s=textOf(d);return {dc:Number(/@Check\[athletics\|dc:(\d+)/.exec(s)?.[1]),weapons:/^A weapon that hits/.test(s)};};
export function checkAdhesiveEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=24,expect=publishedAdhesive(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe}=board(root),failures:string[]=[],seen=new Set<string>();
 let accepted=0;
 void random;
 for(let trial=0;trial<trials;trial++){
  const way=['sword','fist','bow','miss','without the ability','immune'][trial%6],tries=Math.floor(trial/6)%3,label=entry.sourceId+' #'+trial+' '+way+': ';
  try{
   const base={...brute.weapons.find(w=>!w.isRanged)!,damageDice:0,damageDie:4,damageBonus:9,damageType:'bludgeoning',damageComponents:[{formula:'9',type:'bludgeoning'}],attackEffects:[],propertyRunes:[],reachFt:5,attackBonus:way==='miss'?-90:brute.ac-9};
   const held={...base,id:'sword',name:'Mace',traits:way==='fist'?['unarmed']:[],weaponCategory:way==='fist'?'unarmed':'martial',...(way==='bow'?{isRanged:true,rangeFt:60,rangeIncrementFt:60}:{})},spare={...base,id:'spare',name:'Club',traits:[],weaponCategory:'martial'};
   const ooze={...brute,currentHp:4000,maxHp:4000,conditions:[],reactionAvailable:false,immunities:way==='immune'?['bludgeoning']:[],resistances:[],weaknesses:[],abilities:way==='without the ability'?[]:brute.abilities} as Combatant,hero={...foe(0,20),actionsRemaining:3,attacksThisTurn:0,skills:{athletics:12},weapons:[held,spare]} as unknown as Combatant;
   const hit=(state:Combatant[],weapon:string,id:string)=>dispatchCombatAction(initialCombatantSnapshot(state),strikeRequest(id+trial,hero.id,ooze.id,weapon),0,geometry(1,hero.id) as never,{next:()=>.5}),run=hit([ooze,hero],'sword','first');
   if(!settled(run))throw Error('the Strike was refused: '+refusal(run));
   const after=run.snapshot.state.find(c=>c.id===hero.id)!,stuck=after.conditions.some(c=>c.name==='Stuck Weapon'),want=expect.weapons&&(way==='sword'||way==='immune');
   if(stuck!==want)throw Error(stuck?'sticks':'does not stick');
   if(settled(hit(run.snapshot.state,'sword','second'))===want)throw Error(want?'can Strike with the stuck weapon':'cannot Strike again');
   if(!settled(hit(run.snapshot.state,'spare','third')))throw Error('cannot Strike with its other weapon');
   seen.add(way);
   if(!want){if(planPullFree(run.snapshot.state,hero.id,hero.id,20))throw Error('pulls at a weapon that is free');accepted++;continue;}
   const state=run.snapshot.state.map(c=>c.id===hero.id?{...c,attacksThisTurn:tries}:c),skill=resolveCombatSkillCheck(after,'athletics',[]).total-5*tries;
   for(let natural=2;natural<20;natural++){
    const pulled=planPullFree(state,hero.id,hero.id,natural);
    if(!pulled)throw Error('cannot pull it free');
    const free=natural+skill>=expect.dc,now=pulled.state.find(c=>c.id===hero.id)!;
    if(now.conditions.some(c=>c.name==='Stuck Weapon')===free)throw Error(natural+' with '+skill+' against '+expect.dc+(free?' does not free it':' frees it'));
    if(now.actionsRemaining!==after.actionsRemaining-1||now.attacksThisTurn!==tries+1)throw Error('costs '+(after.actionsRemaining-now.actionsRemaining)+' actions and '+(now.attacksThisTurn-tries)+' attacks');
    if(free&&!settled(hit(pulled.state,'sword','again')))throw Error('a freed weapon cannot Strike');
   }
   if(planPullFree(state,hero.id,ooze.id,20)||planPullFree(state.map(c=>c.id===hero.id?{...c,x:c.x+6}:c),hero.id,hero.id,20)||planPullFree(state.map(c=>c.id===hero.id?{...c,actionsRemaining:0}:c),hero.id,hero.id,20))throw Error('was pulled off its turn, from afar or with no action');
   accepted++;
  }catch(error){failures.push(label+message(error));}
 }
 return {...none(),trials,accepted,gaps:failures.length||seen.size===6?[]:['only '+[...seen].join()+' were exercised'],failures};
}

export const publishedDustForm=(d:SourceDoc)=>{const s=textOf(d);return {cost:Number(d.system.actions?.value),fly:Number(/fly Speed of (\d+) feet/.exec(s)?.[1]),strikes:!/can['’]t make melee or ranged attacks/.test(s),back:/can Dismiss this form/.test(s)};};
export function checkDustFormEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=8,expect=publishedDustForm(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe}=board(root),failures:string[]=[],g=geometry();
 let accepted=0;
 void random;
 for(let trial=0;trial<trials;trial++){
  try{
   const actor={...brute,actionsRemaining:3,attacksThisTurn:0,conditions:[]} as Combatant,prey=foe(0,20),dice:RandomSource={next:()=>.5},people=[actor,prey],go=(state:Combatant[],geo:object=g)=>dispatchCombatAction(initialCombatantSnapshot(state),dustFormRequest('form-'+trial,actor.id),0,geo as never,dice);
   const blade=actor.weapons[trial%actor.weapons.length],strike=(state:Combatant[])=>dispatchCombatAction(initialCombatantSnapshot(state),strikeRequest('strike-'+trial,actor.id,prey.id,blade.id),0,g as never,dice);
   const run=go(people);
   if(!settled(run))throw Error('was refused: '+refusal(run));
   const dust=run.snapshot.state.find(c=>c.id===actor.id)!,own=reviewedFlySpeed(actor)??0;
   if(dust.actionsRemaining!==3-expect.cost||reviewedFlySpeed(dust)!==Math.max(own,expect.fly))throw Error('flies '+reviewedFlySpeed(dust)+' feet with '+dust.actionsRemaining+' actions left');
   if(!settled(strike(people)))throw Error('cannot Strike as itself: '+refusal(strike(people)));
   if(settled(strike(run.snapshot.state))!==expect.strikes)throw Error(expect.strikes?'cannot Strike as dust':'Strikes as dust');
   const fly=(feet:number)=>dispatchCombatAction(initialCombatantSnapshot([dust]),moveRequest('fly-'+trial,actor.id,'fly',dust.x+feet/5,dust.y),0,{...g,movementConsequences:{encounterLevel:5,hazardsDisabled:false,turnOwnerId:actor.id}} as never,dice);
   if(!settled(fly(expect.fly))||own<=expect.fly&&settled(fly(expect.fly+5)))throw Error('does not fly exactly '+expect.fly+' feet: '+refusal(fly(expect.fly)));
   const back=go(run.snapshot.state),again=back.snapshot.state.find(c=>c.id===actor.id)!;
   if(settled(back)!==expect.back||names(again)||reviewedFlySpeed(again)!==reviewedFlySpeed(actor)||!settled(strike(back.snapshot.state)))throw Error('does not come back whole');
   if(settled(go([{...actor,actionsRemaining:0},prey]))||settled(go(people,geometry(1,prey.id)))||settled(go([{...actor,abilities:[]},prey])))throw Error('was allowed with no action, on another turn or without the ability');
   const far={...prey,x:30} as Combatant;
   if(choosesDustForm(actor,[actor,far],[far],g as never))throw Error('turns to dust where it can walk');
   if(!choosesDustForm(dust,run.snapshot.state,[prey],g as never)||choosesDustForm(dust,[dust,far],[far],g as never))throw Error('takes solid form at the wrong time');
   accepted++;
  }catch(error){failures.push(entry.sourceId+' #'+trial+': '+message(error));}
 }
 return {...none(),trials,accepted,failures};
}
