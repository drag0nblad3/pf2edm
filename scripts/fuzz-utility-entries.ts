// Oils used between battles: their numbers are read here from the raw text,
// apart from the compiler, and played through the session's own planner.
import {applySessionOil,sessionOilPlans} from '../src/lib/campaigns/sessionOils';
import {resolveExplorationAttempt,resolveExplorationCheck} from '../src/lib/campaignExploration';
import {characterBulkProjection} from '../src/lib/inventoryEncumbrance';
import {advanceElapsedConditions,persistentElapsedCondition} from '../src/lib/rules/integration/elapsedConditions';
import {reviewedOrdinaryDoseStock} from '../src/lib/rules/integration/healingConsumableAdmission';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {createStarterRoster} from '../src/data/characterBuilder/iconics/roster/starter';
import {ensureCharacterInventory} from '../src/lib/inventorySynthesis';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {ConditionInstance,ExplorationHotspot} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import type {ReactionResult} from './fuzz-reaction-entries';

export interface PublishedUtility {bonus?:number;maxBulk?:number;hours?:number}
export function publishedUtility(doc:SourceDoc):PublishedUtility{
 const text=String(doc.system.description.value).replace(/<[^>]*>/g,''),number=(p:RegExp)=>{const m=p.exec(text)?.[1];return m===undefined?undefined:Number(m);};
 return {bonus:number(/gains a \+(\d) status bonus to the Thievery check/),maxBulk:number(/an item of (\d) Bulk or less/),hours:number(/negligible Bulk for (\d) hours?/)};
}
let roster:ReturnType<typeof createStarterRoster>|undefined;
/** `expect` differs from the source only in the harness's own tests. */
export function checkUtilityEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=48,expect=publishedUtility(doc)):ReactionResult{
 const none={trials:0,accepted:0,disrupted:0,gaps:[] as string[],failures:[] as string[]},stock=reviewedOrdinaryDoseStock(lookupEquipment(entry.sourceId),'oil',1);
 if(!stock)return {...none,gaps:['item has no live stock']};
 const party=(roster??=createStarterRoster(1)).map(p=>({...p,persistentConditions:[] as ConditionInstance[]})),user=party[0],failures:string[]=[];
 let accepted=0;
 for(let trial=0;trial<trials;trial++){
  const now=Math.floor(random.next()*9999)*6,used=random.next()<0.2,spent={...stock,usedThisSession:Number(used)};
  const lock:ExplorationHotspot={id:'lock',label:'Lock',description:'A lock',skill:'thievery',checkAction:random.next()<0.8?'pick-a-lock':'disable-a-device',dc:20,outcomes:{success:'Open',failure:'Locked',criticalFailure:'Jammed'}};
  const bulk=[0.1,1,2,3][Math.floor(random.next()*4)],bearer={...party[1],inventory:[...ensureCharacterInventory(party[1]),{id:'crate',name:'Crate',category:'adventuring' as const,quantity:1,carryState:'stowed' as const,bulk,bulkVerified:true}]};
  const people=[user,bearer,...party.slice(2)],plans=sessionOilPlans(user,[spent],{party:people,nowSeconds:now,locks:[lock],shieldHp:{}}),plan=plans.find(p=>expect.bonus!==undefined?p.key==='oil:lock':p.key==='oil:'+bearer.id+':crate');
  const legal=!used&&(expect.bonus!==undefined?lock.checkAction==='pick-a-lock':bulk<=(expect.maxBulk??0)),label=entry.sourceId+' #'+trial;
  if(!!plan!==legal){failures.push(label+(legal?': legal use was refused':': illegal use was allowed'));continue;}
  if(!plan)continue;
  const conditions=applySessionOil({},plan),after=(seconds:number)=>people.map(p=>({...p,persistentConditions:advanceElapsedConditions(conditions[p.id]??[],now+seconds)}));
  const lasts=(expect.bonus!==undefined?60:(expect.hours??0)*3600)+6;
  if(!Object.values(conditions).flat().every(persistentElapsedCondition)||after(lasts-1).every(p=>!p.persistentConditions.length)||after(lasts).some(p=>p.persistentConditions.length))failures.push(label+': duration is wrong');
  if(expect.bonus!==undefined){
   const everyone=after(6);
   let compared=0;
   for(const [i,p] of everyone.entries()){
   const total=(pc:typeof p)=>resolveExplorationCheck(lock,everyone.map(x=>x.id===pc.id?pc:x),pc.id)?.modifier,plain=total({...p,persistentConditions:[]}),oiled=total(p);
   if(plain===undefined)continue;
   compared++;
   if(oiled!==plain+expect.bonus)failures.push(label+': person '+i+' gains '+(oiled!-plain)+', published '+expect.bonus);
   const check=resolveExplorationCheck({...lock,dc:60},everyone,p.id);
   if(check&&resolveExplorationAttempt({...lock,dc:60},check,()=>1)?.narrative!=='Locked')failures.push(label+': a critical failure was not softened');
   }
   if(!compared)failures.push(label+': nobody could try the lock');
  }else{
   const load=(p:typeof bearer)=>characterBulkProjection(p).bulkItems.find(i=>i.id==='crate')?.bulk;
   const [before,light]=[load(bearer),load(after(6)[1] as typeof bearer)];
   if(before!==bulk||light!==0)failures.push(label+': Bulk went from '+before+' to '+light);
  }
  accepted++;
 }
 return {trials,accepted,disrupted:0,gaps:accepted?[]:['never used'],failures};
}
