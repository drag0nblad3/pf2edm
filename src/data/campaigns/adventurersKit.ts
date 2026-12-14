import type {EquipmentRecord} from '../../lib/equipmentCompendium';

/** Campaign-authored equipment, not a published Foundry item or container. */
export const ADVENTURERS_KIT_ID='equipment:campaign-adventurers-kit';
export const ADVENTURERS_KIT_NAME="Adventurer's Kit";
export const ADVENTURERS_KIT:EquipmentRecord={
 id:ADVENTURERS_KIT_ID,n:ADVENTURERS_KIT_NAME,type:'equipment',l:0,t:[],ra:'common',
 src:'PF2EDM campaign rules',rm:true,license:'PF2EDM',price:{gp:2},priceGp:2,pricePer:1,bulk:2,
 category:'adventuring',d:'A reusable bundle of ordinary travel supplies: 50 feet of rope, grappling hook, ordinary crowbar, pitons, hammer, chalk, bedroll, flint and steel, rations, soap, waterskin and small sundries. Enables ordinary rope, hook and prying checks while carried and accessible. Containers, lights and specialist tools are separate.',stats:{},manual:false,
};
const componentNames=new Set(['rope','grappling hook','crowbar','piton','pitons','hammer','chalk','bedroll','flint and steel','rations','soap','waterskin','mug']);
/** Exact ordinary names only; do not replace magical variants, specialist tools,
 * consumables, weapons or any container. Authored starting labels may carry a count. */
export function isKitComponentLabel(label:string){
 return componentNames.has(gearLabel(label));
}
export function isKitComponentRecord(record:EquipmentRecord){
 return record.type==='equipment'&&record.l===0&&record.ra==='common'&&!record.t.some(t=>['magical','invested','consumable'].includes(t))&&isReplacedAdventuringGear(record.n);
}

function gearLabel(label:string){return label.toLowerCase().trim().replace(/[’‘]/g,"'").replace(/\s*\(×\d+\)\s*$/,'');}
export function isReplacedAdventuringGear(label:string){
 return isKitComponentLabel(label)||gearLabel(label)==="adventurer's pack";
}
/** Normalize external or authored starting selections at acquisition only.
 * An imported published pack includes a backpack; retain that container.
 * One kit replaces the whole bundle, never one kit per component. */
export function consolidateStartingGear(labels:readonly string[]):string[]{
 const hasPack=labels.some(label=>gearLabel(label)==="adventurer's pack");
 const hasComponents=labels.some(isReplacedAdventuringGear);
 const result=labels.filter(label=>!isReplacedAdventuringGear(label));
 if(hasComponents&&!result.some(label=>gearLabel(label)===gearLabel(ADVENTURERS_KIT_NAME)))result.push(ADVENTURERS_KIT_NAME);
 if(hasPack&&!result.some(label=>gearLabel(label)==='backpack'))result.push('Backpack');
 return result;
}
