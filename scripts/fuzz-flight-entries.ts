// Headless execution of compiled short flights (slice 3.2). A sheet that may
// own the feat Flies over real squares in the live engine. Distance, frequency
// and landing are worked out here from the entry's numbers alone.
import {dispatchCombatAction,initialCombatantSnapshot,moveRequest} from '../src/lib/rules/integration/basicCombatActions';
import {ancestryFlight} from '../src/lib/rules/combat/ancestryFlight';
import {buildTileMap} from '../src/lib/combatEngine';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {GroundGeometry} from '../src/lib/rules/integration/groundMovement';
import type {CombatEncounterData} from '../src/types/pf2e';
import {person,type ReactionResult} from './fuzz-reaction-entries';

/** Who may take each feat, prerequisites included. */
const owners:Readonly<Record<string,readonly [ancestry:string,heritage:string]>>={
 'feats:UuVz1QY7QXD5cnLu':['Strix','Songbird Strix'],
 'feats:ryRpqixE7cN8svwB':['Sprite','Luminous Sprite'],
 'feats:ER19TNTiYbNvkhw8':['Dragonet','House Drake'],
 'feats:agvMFNvvuQFAveP8':['Awakened Animal','Flying Animal'],
 'feats:3xik5W8vs6bPA9rA':['Gremlin','Haniver'],
 'feats:Tl8yckXeTCHnwrlM':['Tengu','Skyborn Tengu'],
 'feats:zQgdTW7CPYw8km5F':['Human','Dragonblood'],
 'feats:kBnsLuh3eBLjwGpN':['Kobold','Strongjaw Kobold'],
};
export function checkFlightEntry(entry:CompiledEntry,random:RandomSource,trials=96,expect:CompiledEntry=entry):ReactionResult{
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]},who=owners[entry.sourceId],action=expect.actions[0],[fly]=action.effects,[pool]=expect.resources;
 const speed=Number(fly.data.speedFt),name=entry.actions[0].source.name;
 const owner=who&&person({id:'comb-pc-flyer',sourceCharacterId:'flyer',side:'pc',level:9,speedFt:5,playerAncestry:who[0],playerHeritage:who[1],
  feats:[{id:entry.sourceId,publishedFeatSourceId:entry.sourceId,name,level:1,category:'Ancestry',slot:'Ancestry Feat 1',summary:name,ruleStatus:'automated'}] as never});
 if(!owner||!ancestryFlight(owner))return {...none,gaps:['owner is not granted the live action']};
 if(action.effects.length!==1||expect.triggers.length||expect.resources.length!==1||pool.recovery.kind!=='round')return {...none,gaps:['no headless harness for this flight']};
 // Column 2 is water: it can be crossed, never landed on. It lies inside every
 // published Speed, so each distance limit falls on open ground.
 const terrainTiles=[0,1,2].map(y=>({x:2,y,terrain:'water'})) as unknown as CombatEncounterData['terrainTiles'];
 const encounter={id:'fuzz',name:'Fuzz',gridWidth:12,gridHeight:3,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles} as unknown as CombatEncounterData,tileMap=buildTileMap(terrainTiles);
 const board=(round:number)=>({encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round,turnOwnerId:owner.id,defensiveWindows:true,outcomeWindows:true}}) as GroundGeometry;
 const failures:string[]=[],seen=new Set<string>();
 let ran=0,accepted=0;
 for(let trial=0;trial<trials;trial++){
  const roll=(n:number)=>Math.floor(random.next()*n),x=1+roll(8),actions=roll(4),label=entry.sourceId+' #'+trial+' '+x+' squares, '+actions+' actions';
  try{
   ran++;
   const start=initialCombatantSnapshot([{...owner,x:0,y:1,actionsRemaining:actions}]);
   const go=(from:typeof start,to:number,round:number,id:string)=>{
    const run=dispatchCombatAction(from,moveRequest(id,owner.id,'fly',to,1),from.revision,board(round),random),me=run.snapshot.state[0];
    return {snapshot:run.snapshot,flew:me.x===to&&me.actionsRemaining<from.state[0].actionsRemaining,me};
   };
   const legal=x*5<=speed&&x!==2&&actions>=1,first=go(start,x,1,'fly-'+trial);
   if(first.flew!==legal)throw Error(legal?'a legal flight was refused':x===2?'landed on water':'flew too far or without an action');
   if(x===2)seen.add('water');
   if(x*5>speed)seen.add('too far');
   if(!actions)seen.add('no actions');
   if(!legal){if(first.me.x!==0)throw Error('a refused flight moved');continue;}
   accepted++;
   if(first.me.actionsRemaining!==actions-action.costs.find(c=>c.resource==='actions')!.amount)throw Error('action cost is wrong');
   if(first.me.conditions.some(c=>c.name==='Flying'))throw Error('still flying after the movement');
   const rested={...first.snapshot,state:first.snapshot.state.map(c=>({...c,actionsRemaining:3}))} as typeof start,back=x===1?0:x===3?4:x-1;
   if(go(rested,back,1,'again-'+trial).flew)throw Error('flew twice in one round');
   if(!go(rested,back,2,'later-'+trial).flew)throw Error('refused in the next round');
   seen.add('next round');
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {trials:ran,accepted,disrupted:0,gaps:[...(accepted?[]:['flight never accepted']),...['too far','no actions','next round','water'].filter(k=>!seen.has(k)).map(k=>'case not exercised: '+k)],failures};
}
