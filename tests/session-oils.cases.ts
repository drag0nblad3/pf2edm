import assert from 'node:assert/strict';
import {createStarterRoster} from '../src/data/characterBuilder/iconics/roster/starter';
import {applySessionOil,sessionOilPlans} from '../src/lib/campaigns/sessionOils';
import {reviewedOrdinaryDoseStock} from '../src/lib/rules/integration/healingConsumableAdmission';
import {mendingRank,utilityOil} from '../src/lib/rules/effects/compiledUtilityOils';
import {addInventoryItem} from '../src/lib/inventoryState';
import {characterBulkProjection,inventoryEncumbrance} from '../src/lib/inventoryEncumbrance';
import {lookupEquipment} from '../src/lib/equipmentCompendium';

const MENDING='equipment:QN8UIz0nMcnLUWHu',LIGHT='equipment:6DmHDtIsGzH1s5JO';
const party=createStarterRoster(1).slice(0,2),[user,other]=party,oil=(id:string)=>reviewedOrdinaryDoseStock(lookupEquipment(id),'oil',1)!;
const shield={name:'Steel Shield',equipmentSourceId:undefined,acBonus:2,hardness:5,maxHp:20,currentHp:20,brokenThreshold:10} as unknown as NonNullable<typeof user.shield>;
const plans=(hp:number,over:Partial<typeof shield>={},actor=user)=>sessionOilPlans(actor,[oil(MENDING)],{party:[actor,{...other,shield:{...shield,...over}}],nowSeconds:60,locks:[],shieldHp:{[other.id]:hp}}).filter(p=>p.shield?.ownerId===other.id);
assert.equal(mendingRank(MENDING),2);
assert.equal(mendingRank(LIGHT),undefined);
// A 2nd-rank Mending restores 10 Hit Points in 1 minute, never past the maximum.
assert.deepEqual(plans(4).map(p=>[p.shield!.hp,p.minutes]),[[14,1]]);
assert.equal(plans(15)[0].shield!.hp,20);
assert.deepEqual([plans(20),plans(0)],[[],[]],'nothing to mend, and a destroyed shield is beyond it');
assert.deepEqual(plans(4,{name:'Sturdy Shield (Minor)'}),[],'not a magic shield');
assert.deepEqual(plans(4,{},{...user,currentHp:0}),[],'the user must be able to act');
assert.deepEqual(applySessionOil({a:[]},plans(4)[0]),{a:[]});
// Weightlessness relieves a real encumbered character.
const added=addInventoryItem(user,{name:'Lead ingot',bulk:1,carryState:'stowed'});
assert.ok(added.ok);
const item=added.sheet.inventory!.at(-1)!,laden={...added.sheet,inventory:added.sheet.inventory!.map(i=>({...i,bulk:i.bulk??0,bulkVerified:true})),attributes:{...added.sheet.attributes}};
let relieved=0;
for(let str=-3;str<=6;str++){const pc={...laden,attributes:{...laden.attributes,str}};
 const {bulk}=characterBulkProjection(pc);
 if(!inventoryEncumbrance(pc)||bulk.totalBulk!==bulk.encumberedLimit+1)continue;
 const plan=sessionOilPlans(pc,[oil(LIGHT)],{party:[pc],nowSeconds:60,locks:[],shieldHp:{}}).find(p=>p.key.endsWith(':'+item.id))!;
 assert.ok(plan);
 assert.equal(inventoryEncumbrance({...pc,persistentConditions:applySessionOil({},plan)[pc.id]}),undefined,'no longer encumbered');relieved++;
}
assert.ok(relieved,'some Strength makes the ingot matter');
assert.deepEqual(utilityOil(LIGHT),{on:'item',maxBulk:1,seconds:3600});
console.log('Oils between battles: mending, weightless items and limits');
