// Headless execution of a creature's straight rush, of the cloud it leaves
// beside itself, and of its sight through smoke. The text is read again here by
// counting words, not with entry-creature-strikes.ts.
import {buildTileMap} from '../src/lib/combatEngine';
import {getTargetVisibilityState} from '../src/lib/rules/combat/visibility';
import {creatureDistanceFt,footprintCells,footprintWidth} from '../src/lib/rules/combat/gridGeometry';
import {dispatchCombatAction,initialCombatantSnapshot,moveRequest} from '../src/lib/rules/integration/basicCombatActions';
import {auraContacts} from '../src/lib/rules/integration/creatureSaveAuras';
import {chooseCreatureCloud,creatureCloudRequest} from '../src/lib/rules/integration/creatureCloud';
import {chooseRush,rushRequest} from '../src/lib/rules/integration/rush';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {applySmokeSusceptibility} from '../src/lib/rules/integration/nativeTurnBoundary';
import {advanceCombatTerrain,terrainConcealmentZones,validateCombatTerrainHistory} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {Combatant,DarknessZone} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import {board,none,refusal,settled,textOf} from './fuzz-creature-strikes';
import {placementGap,type ReactionResult} from './fuzz-reaction-entries';

const show=(v:unknown)=>JSON.stringify(v),message=(e:unknown)=>e instanceof Error?e.message:String(e);
const names=(c:Combatant)=>c.conditions.map(k=>k.name+(k.value??'')).sort().join();
const passed=(face:number,bonus:number,dc:number)=>{const total=face+bonus,step=(total>=dc+10?3:total>=dc?2:total<=dc-10?0:1)+(face===20?1:face===1?-1:0);return Math.max(0,Math.min(3,step));};

export const publishedRush=(d:SourceDoc)=>{const s=textOf(d),m=/@Check\[(\w+)\|dc:(\d+)/.exec(s);return {save:m?.[1] as 'reflex',dc:Number(m?.[2]),cost:Number(d.system.actions?.value),recharge:Number(/\{1d(\d+) rounds\}/.exec(s)?.[1]),falls:/critically fails, .*Prone/.test(s)?'Prone':'',quiet:/doesn['’]t trigger reactions/.test(s)};};
export function checkRushEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=24,expect=publishedRush(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe}=board(root),failures:string[]=[],seen=new Set<string>(),speed=Math.floor(brute.speedFt/5),width=footprintWidth(brute);
 let accepted=0;
 for(let trial=0;trial<trials;trial++){
  const face=[1,6,12,20][trial%4],bonus=[expect.dc-12,expect.dc-10][Math.floor(trial/4)%2],far=speed+1+Math.floor(random.next()*(speed-1)),diagonal=trial%3===2,length=diagonal?Math.min(far,Math.floor(speed*2/1.5)):far,label=entry.sourceId+' #'+trial+' '+length+(diagonal?' diagonal':'')+' face '+face+': ';
  try{
   const actor={...brute,actionsRemaining:3,attacksThisTurn:0,conditions:[],abilityResources:undefined} as Combatant,at=(n:number,side:number)=>diagonal?{x:15+n+side,y:15+n}:{x:15+n,y:15+side};
   const saves={fortitude:bonus,reflex:bonus,will:bonus},to=at(length,0),armed={weapons:brute.weapons.filter(w=>!w.isRanged).slice(0,1),reactionAvailable:true};
   // One beside the way, one of its own side too, one out of reach, one where it stops.
   const beside={...foe(0,20),...at(2,diagonal?width+1:width),saves,...armed,abilities:[{name:'Reactive Strike',ruleSlug:'reactive-strike',type:'reaction',actions:'reaction',description:''}]} as unknown as Combatant,ally={...foe(1,20),...at(4,diagonal?-2:-1),side:'enemy',saves} as Combatant,away={...foe(2,20),...at(3,width+3),saves} as Combatant,end={...foe(3,20),x:to.x+width,y:to.y,saves} as Combatant;
   const people=[actor,beside,ally,away,end],g=geometry(),start=initialCombatantSnapshot(people),dice:RandomSource={next:()=>(face-.5)/20},go=(s=start,point=to,geo:object=g)=>dispatchCombatAction(s,rushRequest('rush-'+trial,actor.id,point.x,point.y),s.revision,geo as never,dice),run=go();
   if(!settled(run))throw Error('was refused: '+refusal(run));
   const state=run.snapshot.state,after=state.find(c=>c.id===actor.id)!;
   if(after.actionsRemaining!==3-expect.cost||after.x!==to.x||after.y!==to.y||after.currentHp!==actor.currentHp)throw Error('ended at '+after.x+','+after.y+' with '+after.actionsRemaining+' actions and '+after.currentHp+' HP');
   const down=passed(face,bonus,expect.dc)===0;
   for(const c of people.slice(1)){
    const near=Array.from({length:length+1},(_,n)=>at(n,0)).some(p=>creatureDistanceFt({...actor,...p},c)<=5),now=state.find(k=>k.id===c.id)!,want=near&&down?expect.falls:'';
    if(names(now)!==want)throw Error(c.id+' is left '+(names(now)||'as it was')+', by the text '+(want||'as it was'));
    if(now.currentHp!==c.currentHp)throw Error('dealt damage the text never names');
    seen.add((near?'met':'missed')+(want?'+':'-'));
   }
   if(expect.quiet&&state.find(c=>c.id===beside.id)!.reactionAvailable!==true)throw Error('its movement drew a reaction');
   // Not again until the rolled rounds are over.
   const wait=Math.floor((face-.5)/20*expect.recharge)+1,again=(round:number)=>settled(go(initialCombatantSnapshot([{...actor,abilityResources:after.abilityResources},...people.slice(1)]),to,geometry(1+round)));
   if(again(wait-1)||!again(wait))throw Error('is not ready again after exactly '+wait+' rounds');
   const longest=diagonal?Math.floor(speed*2/1.5)+3:2*speed+1;
   for(const [name,r] of Object.entries({'too few actions':go(initialCombatantSnapshot([{...actor,actionsRemaining:expect.cost-1},...people.slice(1)])),'another turn':go(start,to,geometry(1,beside.id)),'a crooked way':go(start,{x:to.x,y:to.y+(diagonal?-1:1)}),'more than double its Speed':go(initialCombatantSnapshot([actor]),at(longest,0)),'no such ability':go(initialCombatantSnapshot([{...actor,abilities:[]},...people.slice(1)]))}))if(settled(r))throw Error('was allowed with '+name);
   if(!diagonal){const chosen=chooseRush(actor,[actor,end],[end],g as never);if(!chosen||!settled(go(initialCombatantSnapshot([actor,end]),chosen)))throw Error('the creature never chooses it');}
   accepted++;
  }catch(error){failures.push(label+message(error));}
 }
 return {...none(),trials,accepted,gaps:failures.length||seen.size===3?[]:['only '+[...seen].join()+' were exercised'],failures};
}

export const publishedCloud=(d:SourceDoc)=>{const s=textOf(d),m=/@Check\[(\w+)\|dc:(\d+)/.exec(s);return {save:m?.[1],dc:Number(m?.[2]),cost:Number(d.system.actions?.value),feet:Number(/@Template\[burst\|distance:(\d+)/.exec(s)?.[1]),rounds:/remains for 1 minute/.test(s)?10:0,failure:/become @UUID\[[^\]]*Sickened\]\{Sickened (\d)\}/.exec(s)?.[1],worse:/\{Sickened (\d)\} on a critical failure/.exec(s)?.[1],enters:/enters or begins its turn/.test(s),conceals:/within the smoke become/.test(s)&&/outside the smoke become/.test(s),wait:d.system.frequency?.per==='PT1M'?10:0};};
export function checkCloudEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=24,expect=publishedCloud(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,geometry,foe,encounter}=board(root),failures:string[]=[],seen=new Set<number>();
 let accepted=0;
 void random;
 for(let trial=0;trial<trials;trial++){
  const face=[1,5,12,20][trial%4],bonus=[expect.dc-12,expect.dc-10][Math.floor(trial/4)%2],label=entry.sourceId+' #'+trial+' face '+face+': ';
  try{
   const saves={fortitude:bonus,reflex:bonus,will:bonus},actor={...brute,actionsRemaining:3,attacksThisTurn:0,conditions:[],abilityResources:undefined} as Combatant,width=footprintWidth(brute);
   const near={...foe(0,20),x:15+width,y:15,saves} as Combatant,next={...foe(1,20),x:16+width,y:16,saves} as Combatant,out={...foe(2,20),x:30,y:15,saves} as Combatant,people=[actor,near,next,out],g=geometry(),dice:RandomSource={next:()=>(face-.5)/20};
   const at=chooseCreatureCloud(actor,people,[near,next,out],g as never);
   if(!at)throw Error('the creature never chooses it');
   const start=initialCombatantSnapshot(people),go=(s=start,geo:object=g,p=at)=>dispatchCombatAction(s,creatureCloudRequest('cloud-'+trial,actor.id,p.x,p.y),s.revision,geo as never,dice),run=go();
   if(!settled(run))throw Error('was refused: '+refusal(run));
   const state=run.snapshot.state,after=state[0],ground=after.temporaryTerrain??[],cells=new Set(ground.flatMap(t=>t.cells.map(c=>c.x+','+c.y)));
   if(after.actionsRemaining!==3-expect.cost)throw Error('it cost '+(3-after.actionsRemaining)+' actions');
   // A burst of 10 feet covers twelve squares.
   if(ground.length!==1||expect.feet!==10||cells.size!==12)throw Error('covers '+cells.size+' squares');
   if(footprintCells(actor).some(c=>cells.has(c.x+','+c.y)))throw Error('covers the creature that made it');
   if([...cells].every(k=>{const [x,y]=k.split(',').map(Number);return creatureDistanceFt(actor,{x,y,zFt:0,size:'Medium'})>5;}))throw Error('does not lie beside the creature');
   if(people.slice(1).some(c=>names(state.find(k=>k.id===c.id)!)))throw Error('asked a save as it was made');
   validateCombatTerrainHistory(state,run.snapshot.receipts,encounter);
   const zones=terrainConcealmentZones(state),see=(a:Combatant,b:Combatant)=>getTargetVisibilityState({...a,abilities:a.id===actor.id?[]:a.abilities} as Combatant,b,encounter,buildTileMap([]),[],zones as DarknessZone[]).state;
   if(expect.conceals&&(see(out,near)!=='concealed'||see(near,out)!=='concealed'||see(out,actor)!=='observed'))throw Error('conceals '+show([see(out,near),see(near,out),see(out,actor)]));
   const geo={...g.strike,...g} as never;
   for(const [who,want] of [[near,true],[out,false]] as const)if((auraContacts(state,state.find(c=>c.id===who.id)!,'start',geo).length===1)!==(want&&expect.enters))throw Error(who.id+' beginning a turn '+(want?'is not asked':'is asked'));
   if(auraContacts(state,state.find(c=>c.id===near.id)!,'end',geo).length)throw Error('asks at the end of a turn');
   // Somebody walks in from a clear square beside it.
   const inside=[...cells].map(k=>k.split(',').map(Number)).find(([x,y])=>!cells.has(x+','+(y-1))&&!people.some(c=>c.x===x&&(c.y===y||c.y===y-1)))!,walker={...out,x:inside[0],y:inside[1]-1,actionsRemaining:3} as Combatant;
   const walk=dispatchCombatAction(initialCombatantSnapshot(state.map(c=>c.id===out.id?walker:c)),moveRequest('in-'+trial,walker.id,'step',inside[0],inside[1]),0,{...geometry(1,walker.id),movementConsequences:{encounterLevel:5,hazardsDisabled:false,turnOwnerId:walker.id}} as never,dice);
   if(!settled(walk))throw Error('nobody could step in: '+refusal(walk));
   const degree=passed(face,bonus,expect.dc),want=degree===1?'Sickened'+expect.failure:degree===0?'Sickened'+expect.worse:'',got=names(walk.snapshot.state.find(c=>c.id===walker.id)!);
   if(got!==want)throw Error('stepping in leaves '+(got||'nothing')+', by the text '+(want||'nothing'));
   seen.add(degree);
   let later=[...state];
   for(let n=0;n<expect.rounds;n++){
    if(!later.some(c=>c.temporaryTerrain?.length))throw Error('is gone after '+n+' rounds');
    later=advanceCombatTerrain(later,encounter,[{kind:'turn',actorId:actor.id,boundary:'end'},{kind:'turn',actorId:actor.id,boundary:'start'}]);
   }
   if(later.some(c=>c.temporaryTerrain?.length))throw Error('stays longer than '+expect.rounds+' rounds');
   const again=(round:number)=>settled(go(initialCombatantSnapshot(later.map(c=>c.id===actor.id?{...c,actionsRemaining:3}:c)),geometry(1+round)));
   if(again(expect.wait-1)||!again(expect.wait))throw Error('is not ready again after exactly '+expect.wait+' rounds');
   for(const [name,r] of Object.entries({'too few actions':go(initialCombatantSnapshot([{...actor,actionsRemaining:expect.cost-1},...people.slice(1)])),'another turn':go(start,geometry(1,near.id)),'no such ability':go(initialCombatantSnapshot([{...actor,abilities:[]},...people.slice(1)])),'the cloud over itself':go(start,g,{x:15,y:15}),'the cloud far away':go(start,g,{x:25,y:25})}))if(settled(r))throw Error('was allowed with '+name);
   accepted++;
  }catch(error){failures.push(label+message(error));}
 }
 return {...none(),trials,accepted,gaps:failures.length||seen.size===4?[]:['only '+seen.size+' results were exercised'],failures};
}

export function checkSmokeVisionEntry(entry:CompiledEntry,doc:SourceDoc,ignores=/ignores? .*Conceal.* from smoke/.test(textOf(doc))):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,foe,encounter}=board(root),near=foe(0,20),failures:string[]=[],keys=[...footprintCells(near)].map(c=>c.x+','+c.y);
 const see=(a:Combatant,b:Combatant,smoke:boolean)=>getTargetVisibilityState(a,b,encounter,buildTileMap([]),[],[{id:'cloud',x:near.x,y:near.y,radiusFt:0,level:'dim',concealCells:keys,...(smoke?{smoke:true as const}:{})}]).state;
 const plain={...brute,abilities:brute.abilities?.filter(a=>/^(?:Smoke Vision)$/.test(a.name)),conditions:[]} as Combatant;
 for(const [name,got,want] of [['through smoke',see(plain,near,true),ignores?'observed':'concealed'],['through mist',see(plain,near,false),'concealed'],['back out of smoke',see(near,plain,true),'concealed'],['without the ability',see({...plain,abilities:[]},near,true),'concealed']] as const)
  if(got!==want&&!(brute.abilities?.some(a=>/sense|sight/i.test(a.name)&&a.name!=='Smoke Vision')&&got==='observed'))failures.push(entry.sourceId+' '+name+': '+got+', by the text '+want);
 return {...none(),trials:4,accepted:4-failures.length,failures};
}

export const publishedAversion=(d:SourceDoc)=>{const m=/deals @Damage\[(\d+)d(\d+)\[(\w+)\]\] damage\. Fully/.exec(textOf(d));return {count:Number(m?.[1]),sides:Number(m?.[2]),type:m?.[3]};};
export function checkWaterAversionEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=24,expect=publishedAversion(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute,foe}=board(root),failures:string[]=[];
 let accepted=0;
 for(let trial=0;trial<trials;trial++){
  const way=['water','fire','no damage','without the ability','immune'][trial%5],share=random.next()*.999;
  try{
   const beast={...brute,currentHp:4000,maxHp:4000,resistances:[],weaknesses:[],immunities:way==='immune'?[expect.type!]:[],abilities:way==='without the ability'?[]:brute.abilities} as Combatant,raw=way==='no damage'?0:7;
   const got=applyCombatDamage([beast,foe(0,20)],{targetId:beast.id,rawDamage:raw,damageType:'spirit',extra:{attackerId:'foe-0',magical:true,damageSource:{magical:true,ghostTouch:false,directEffectTraits:[way==='fire'?'fire':'water']}}},'foe-0',sides=>Math.floor(share*sides)+1);
   const want=raw+(way==='water'?expect.count*(Math.floor(share*expect.sides)+1):0),lost=4000-got.state.find(c=>c.id===beast.id)!.currentHp;
   if(lost!==want)throw Error('cost '+lost+' HP, by the text '+want);
   accepted++;
  }catch(error){failures.push(entry.sourceId+' #'+trial+' '+way+': '+message(error));}
 }
 return {...none(),trials,accepted,failures};
}

export const publishedSmokeSusceptibility=(d:SourceDoc)=>{const s=textOf(d).replace(/@UUID\[[^\]]+\]\{([^}]+)\}/g,'$1'),m=/is (Slowed|Sickened|Dazzled) (\d) for (\d+) rounds? if it starts its turn in heavy smoke/.exec(s);return {condition:m?.[1]??'',value:Number(m?.[2]),rounds:Number(m?.[3])};};
export function checkSmokeSusceptibilityEntry(entry:CompiledEntry,doc:SourceDoc,expect=publishedSmokeSusceptibility(doc)):ReactionResult{
 const root=entry.sourceId.split('/item:')[0],gap=placementGap(root);
 if(gap)return {...none(),gaps:[gap]};
 const {brute}=board(root),failures:string[]=[],keys=[...footprintCells(brute)].map(c=>c.x+','+c.y);
 const zone=(smoke:boolean,cells=keys):DarknessZone=>({id:'smoke-test',x:brute.x,y:brute.y,radiusFt:0,level:'dim',concealCells:cells,...(smoke?{smoke:true as const}:{})});
 const run=(actor:Combatant,zones:DarknessZone[])=>applySmokeSusceptibility([actor],actor.id,zones)[0];
 const base={...brute,conditions:[]} as Combatant;
 const cases:[string,Combatant,boolean][]=[
  ['in smoke',run(base,[zone(true)]),true],
  ['in mist',run(base,[zone(false)]),false],
  ['outside smoke',run(base,[zone(true,['0,0'])]),false],
  ['without ability',run({...base,abilities:[]},[zone(true)]),false],
 ];
 for(const [label,after,want] of cases){
  const got=after.conditions.find(c=>c.name===expect.condition);
  if(want&&(!got||got.value!==expect.value||got.durationRounds!==expect.rounds))failures.push(entry.sourceId+' '+label+': got '+show(got));
  if(!want&&got)failures.push(entry.sourceId+' '+label+': unexpectedly applied '+show(got));
 }
 return {...none(),trials:cases.length,accepted:cases.length-failures.length,failures};
}
