// Headless execution of compiled light sources (slice 4.1). A real character
// lights an owned one between fights and carries it while the clock runs. What
// it must shed comes from the raw text and the pinned Foundry light, never from
// engine output.
import {createStarterRoster} from '../src/data/characterBuilder/iconics/roster/starter';
import {addInventoryItem} from '../src/lib/inventoryState';
import {ensureCharacterInventory} from '../src/lib/inventorySynthesis';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {sessionConsumableLightPlans} from '../src/lib/campaigns/sessionIllumination';
import {FLINT_SOURCE,carriedIlluminationLights} from '../src/lib/rules/integration/illumination';
import {advanceElapsedConditions} from '../src/lib/rules/integration/elapsedConditions';
import {availableHands} from '../src/lib/playerEquipmentRules';
import {ADVENTURERS_KIT_ID} from '../src/data/campaigns/adventurersKit';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {Combatant} from '../src/types/pf2e';
import type {SourceDoc} from './compile-entries';
import type {ReactionResult} from './fuzz-reaction-entries';

export interface PublishedLight {bright:number;dim:number;seconds:number;magical:boolean;/** Needs something to light it with. */flame:boolean;shrinks?:{feet:number;every:number}}
const span=(count:string,unit:string)=>(/^an?$/.test(count)?1:Number(count))*(unit==='hour'?3600:60);
export function publishedLight(doc:SourceDoc):PublishedLight{
 const text=String(doc.system.description.value).replace(/<[^>]+>/g,' ').replace(/‐/g,'-').replace(/\s+/g,' ');
 const bright=/bright light in a (\d+)-foot/.exec(text),more=/dim light (?:to|for) the next (\d+) feet/.exec(text),only=/sheds dim light in a (\d+)-foot/.exec(text);
 const shrinks=/shrinks by (\d+) feet every (\d+) (minute|hour)s?/.exec(text),lasts=/(?:For the next|burning for|At the end of|radius for) (an|\d+) (minute|hour)/.exec(text)!;
 const pinned=doc.system.rules.find((r:Record<string,unknown>)=>r.key==='TokenLight')?.value,near=bright?Number(bright[1]):0;
 return {bright:pinned?pinned.bright??0:near,dim:pinned?pinned.dim:only?Number(only[1]):near+Number(more?.[1]??0),seconds:span(lasts[1],lasts[2]),magical:doc.system.traits.value.includes('magical'),
  flame:/^ ?A lit /.test(text),...(shrinks?{shrinks:{feet:Number(shrinks[1]),every:span(shrinks[2],shrinks[3])}}:{})};
}
/** `expect` differs from the source only in the harness's own tests. */
export function checkLightEntry(entry:CompiledEntry,doc:SourceDoc,random:RandomSource,trials=96,expect=publishedLight(doc)):ReactionResult{
 const source=lookupEquipment(entry.sourceId),base=createStarterRoster(1)[0],failures:string[]=[],pick=(count:number)=>Math.floor(random.next()*count);
 const free={...base,persistentConditions:[],weapons:[],shield:undefined,inventory:ensureCharacterInventory(base).map(i=>({...i,carryState:i.carryState==='held'?'stowed' as const:i.carryState}))};
 const owned=source&&addInventoryItem(free,{name:source.n,equipmentSourceId:source.id,quantity:2,carryState:'stowed'}),stock=owned?.ok?owned.sheet.consumables.find(i=>i.equipmentSourceId===entry.sourceId):undefined;
 if(!owned?.ok||!stock)return {trials:0,accepted:0,disrupted:0,gaps:['item has no live stock'],failures};
 let ran=0,accepted=0;
 for(let trial=0;trial<trials;trial++){
  const now=pick(100000),used=pick(3),able=random.next()<0.85,lighter=random.next()<0.6,dropped=random.next()<0.15,waited=pick(expect.seconds+600),label=entry.sourceId+' #'+trial+' used '+used+(lighter?' with':' without')+' flint after '+waited+' s';
  const carried=ensureCharacterInventory(owned.sheet).map(i=>dropped&&i.linkedConsumableId===stock.id?{...i,carryState:'dropped' as const}:i),lights=(i:{equipmentSourceId?:string})=>i.equipmentSourceId===FLINT_SOURCE||i.equipmentSourceId===ADVENTURERS_KIT_ID;
  const bearer={...owned.sheet,inventory:carried.map(i=>lights(i)?{...i,carryState:'dropped' as const}:i),currentHp:able?owned.sheet.currentHp:0},supplies=[{...stock,quantity:2,usedThisSession:used}];
  // Anyone in the party can hold the flint.
  const friend=lighter?{...owned.sheet,id:'friend',inventory:carried}:undefined;
  try{
   const plan=(who:typeof bearer)=>sessionConsumableLightPlans(who,friend?[who,friend]:[who],supplies,now).find(p=>p.item.id===stock.id),lit=plan(bearer),legal=able&&!dropped&&used<2&&(!expect.flame||lighter);
   ran++;
   if(!!lit!==legal)throw Error(legal?'legal use was refused':'illegal use was allowed');
   if(!lit)continue;
   if(plan({...bearer,persistentConditions:[lit.grant]}))throw Error('a second one was lit in the same hand');
   // Lighting it takes six seconds of the shared clock.
   const start=now+6,at=(seconds:number)=>{
    const holder={id:'bearer',name:'Bearer',side:'pc',x:3,y:4,currentHp:10,maxHp:10,freeHands:2,heldWeaponHands:{},heldItemHands:{},conditions:advanceElapsedConditions([lit.grant],start+seconds)} as unknown as Combatant;
    return {holder,lights:carriedIlluminationLights([holder])};
   };
   for(const seconds of [0,waited,expect.seconds-1,expect.seconds]){
    const {holder,lights}=at(seconds),shrunk=expect.shrinks?expect.shrinks.feet*Math.floor(seconds/expect.shrinks.every):0,shown=lights.map(l=>[l.brightRadiusFt,l.dimRadiusFt,l.magical===true,l.x,l.y].join());
    const want=seconds<expect.seconds?[[Math.max(0,expect.bright-shrunk),Math.max(0,expect.dim-shrunk),expect.magical,3,4].join()]:[];
    if(shown.join(' ')!==want.join(' '))throw Error('after '+seconds+' s it sheds ['+shown.join(' ')+'], published ['+want.join(' ')+']');
    if(availableHands(holder)!==(want.length?1:2))throw Error('after '+seconds+' s it occupies the wrong number of hands');
   }
   accepted++;
  }catch(error){failures.push(label+': '+(error instanceof Error?error.message:String(error)));}
 }
 return {trials:ran,accepted,disrupted:0,gaps:accepted||failures.length?[]:['never used'],failures};
}
