// Headless execution of items that are one save against an area (slice 2.3):
// screeching eggs, thrown ampoules, beads that burst into a fireball. A player
// holds two copies and uses one on real recipients. Every expectation is read
// again from the source document by patterns that share nothing with the
// compiler. One die value is fixed per trial, so each roll is known beforehand.
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {buildTileMap} from '../src/lib/combatEngine';
import {activityItemStock,ITEM_ACTIVITY} from '../src/lib/rules/effects/compiledItemActivities';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
import {reviewedSaveAbilityRequest} from '../src/lib/rules/integration/reviewedSaveAbility';
import {temporaryTerrainMovementKeys,validateCombatTerrainHistory} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import {person,type ReactionResult} from './fuzz-reaction-entries';
import {publishedSave,type PublishedSave} from './fuzz-save-entries';

export interface PrintedActivity extends PublishedSave {actions:number;/** Thrown this far; otherwise it surrounds its user. */throwFeet?:number;sparesUser:boolean;/** Rounds the ground stays difficult. */ice?:number}
export function printedActivity(doc:SourceDoc,docs:readonly SourceDoc[]):PrintedActivity{
 const raw=String(doc.system.description.value),text=raw.replace(/<[^>]*>/g,' ').replace(/\s+/g,' '),base=publishedSave(doc);
 // "Detonates as a fireball": the spell's own area.
 const spell=/detonates as a @UUID\[[^\]]*\.Item\.([^\]]+)\]/.exec(text)?.[1],area=spell?docs.find(d=>d.type==='spell'&&d.name===spell)?.system.area:undefined;
 if(spell&&!area)throw Error('No area for '+spell);
 const far=/(?:throw the \w+ up to|anywhere within) (\d+) feet/.exec(text),ice=/becomes difficult terrain for 1 hour/.test(text)?600:undefined;
 const glyph=/action-glyph">([ADT1-3])</.exec(raw)?.[1]??'?';
 return {...base,...(area?{shape:area.type,feet:Number(area.value)}:{}),actions:('ADT'.indexOf(glyph)+1||Number(glyph))+(/hurls [\w ]+ \((?:an|another) Interact action\)/.test(text)?1:0),
  ...(far?{throwFeet:Number(far[1])}:{}),sparesUser:/except you\b/.test(text)||!far,...(ice?{ice}:{})};
}
const names=['criticalFailure','failure','success','criticalSuccess'];
const degreeOf=(natural:number,total:number,dc:number)=>Math.max(0,Math.min(3,(total>=dc+10?3:total>=dc?2:total<=dc-10?0:1)+(natural===20?1:natural===1?-1:0)));
/** `change` differs from the document only in the harness's own tests. */
export function checkItemActivity(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,docs:readonly SourceDoc[],trials=24,change:Partial<PrintedActivity>={}):ReactionResult{
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]},stock=activityItemStock(lookupEquipment(entry.sourceId),'copy',2);
 if(!stock)return {...none,gaps:['item has no live stock']};
 const print={...printedActivity(doc,docs),...change},squares=print.feet/5,thrown=print.throwFeet!==undefined;
 const encounter={id:'item',title:'Item',gridWidth:60,gridHeight:41,ambientLight:'bright',enemies:[],terrainTiles:[],pcSpawns:[],flagEffects:[]} as unknown as CombatEncounterData,tileMap=buildTileMap([]);
 const at=(nowSeconds:number)=>({encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'user',nowSeconds,defensiveWindows:true,outcomeWindows:true}) as unknown as Parameters<typeof routeNativeDamageRequest>[2];
 const failures:string[]=[],seen=new Set<number>();
 let ran=0,accepted=0;
 for(let trial=0;trial<trials||seen.size<4&&trial<trials*6;trial++){
  const face=(trial*7)%20,fixed:RandomSource={next:()=>(face+0.5)/20},rolled=(sides:number)=>Math.floor((face+0.5)/20*sides)+1,natural=face+1,bonus=print.dc+[-15,-5,5,15][trial%4]-10-Math.floor(random.next()*3);
  const mode=trial%4===3?(['late','empty','stowed','tired','spared','user'] as const)[Math.floor(trial/4)%6]:'plain',actions=mode==='tired'?print.actions-1:print.actions;
  const reach=thrown?print.throwFeet!/5:0,far=!thrown?0:mode==='late'?reach+1:mode==='user'?1:trial%8===1?reach:Math.max(squares+2,Math.floor(random.next()*reach)+1),aim={x:2+far,y:20};
  if(mode==='late'&&!thrown)continue;
  const saves={fortitude:-50,reflex:-50,will:-50,[print.save]:bonus} as Combatant['saves'],body=(id:string,side:'pc'|'enemy',x:number,y:number,more:Partial<Combatant>={})=>person({id,name:id,side,x,y,level:5,currentHp:5000,maxHp:5000,saves,...more} as Partial<Combatant>);
  const user=body('user','pc',2,20,{actionsRemaining:actions,attacksThisTurn:0,weapons:[],reactionAvailable:false,consumables:[{...stock,usedThisSession:mode==='empty'?2:0}],
   carriedItems:[{id:'link',name:stock.name,equipmentSourceId:entry.sourceId,category:'consumable',consumableId:'copy',hands:1}],heldWeaponHands:{},heldItemHands:mode==='stowed'?{}:{link:1},freeHands:mode==='stowed'?2:1} as unknown as Partial<Combatant>);
  // Beside the center, at the near edge of the area, and past the far edge.
  const people=[user,body('foe','enemy',aim.x+1,20,mode==='spared'?{traits:['undead']}:{}),body('friend','pc',aim.x,21),body('outside','enemy',aim.x+squares+2,20)];
  const request=(n:string)=>reviewedSaveAbilityRequest(n,'user',ITEM_ACTIVITY+entry.sourceId,{kind:'area',...(thrown?{aim}:{})});
  const use=(state:readonly Combatant[],now:number,n:string)=>{const r=routeNativeDamageRequest(initialCombatantSnapshot([...state]),request(n),at(now),fixed);return r?.route.kind==='native'&&r.route.result.status==='completed'?r.route.result:undefined;};
  try{
   ran++;
   const run=use(people,600,'use-'+trial),legal=!['late','empty','stowed','tired'].includes(mode);
   if(!!run!==legal)throw Error(run?'an illegal use was allowed ('+mode+')':'a legal use was refused');
   if(!run)continue;
   const state=run.snapshot.state,after=(id:string)=>state.find(c=>c.id===id)!,events=run.receipt.events,saved=(id:string)=>events.find(e=>e.type==='check.degree'&&e.targetIds[0]===id&&e.data.saveType===print.save)?.data.degree;
   const mine=after('user');
   if(mine.actionsRemaining!==0||mine.attacksThisTurn!==0)throw Error('action cost is wrong');
   if(mine.consumables?.[0].usedThisSession!==1||mine.heldItemHands?.link||mine.freeHands!==2)throw Error('the used copy was not spent');
   if(saved('outside')||after('outside').currentHp!==5000)throw Error('it reached a creature outside its area');
   if(!saved('friend'))throw Error('it spared an ally');
   if(!!saved('user')!==(!print.sparesUser&&mode==='user'&&squares>=1))throw Error(saved('user')?'it hit its user':'it spared its user');
   const degree=degreeOf(natural,natural+bonus,print.dc);
   if(mode==='spared'&&print.living){if(saved('foe'))throw Error('it affected an undead creature');continue;}
   if(saved('foe')!==names[degree])throw Error('save degree '+saved('foe')+', by the rules '+names[degree]);
   seen.add(degree);
   const table=print.degrees[degree],total=print.damage[0].reduce((n,p)=>n+p.flat+p.dice.reduce((s,[count,sides])=>s+count*rolled(sides),0),0),dealt=table.half===1?Math.max(1,Math.floor(total/2)):total*table.half/2,foe=after('foe');
   if(5000-foe.currentHp!==dealt)throw Error(names[degree]+' cost '+(5000-foe.currentHp)+' HP, published '+dealt);
   const got=JSON.stringify(foe.conditions.map(c=>[c.name,(c.value??'')+'/'+(c.durationRounds??'')]).sort()),told=JSON.stringify(Object.entries(table.conditions).sort());
   if(got!==told)throw Error(names[degree]+' gave '+got+', published '+told);
   const slow=[...temporaryTerrainMovementKeys(state,encounter,tileMap)??[]],spot=aim.x+',20',beyond=(aim.x+squares+2)+',20',clock=state.flatMap(c=>c.temporaryTerrain??[])[0]?.duration;
   if(slow.includes(spot)!==(print.ice!==undefined)||slow.includes(beyond)||print.ice!==undefined&&!(clock?.kind==='turns'&&clock.remaining===print.ice))throw Error('the ground afterwards is '+slow.length+' squares of difficult terrain');
   validateCombatTerrainHistory(state,run.snapshot.receipts,encounter);
   if(print.immuneSeconds!==undefined){
    // The second copy, drawn at once and again when the immunity is over.
    const again=(seconds:number)=>use(state.map(c=>c.id==='user'?{...c,actionsRemaining:3,heldItemHands:{link:1},freeHands:1}:{...c,conditions:[]}),seconds,'again-'+trial+'-'+seconds)?.receipt.events.some(e=>e.type==='check.degree'&&e.targetIds[0]==='foe');
    if(again(600+print.immuneSeconds-1)!==!print.immuneAfter.includes(degree)||again(600+print.immuneSeconds)!==true)throw Error('the immunity is not '+print.immuneSeconds+' seconds');
   }
   accepted++;
  }catch(error){failures.push(entry.sourceId+' #'+trial+' '+natural+'+'+bonus+' '+mode+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {trials:ran,accepted,disrupted:0,gaps:failures.length||seen.size===4?[]:['not every degree of success was reached'],failures};
}
