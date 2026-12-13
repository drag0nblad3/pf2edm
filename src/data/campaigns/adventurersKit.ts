import type {EquipmentRecord} from '../../lib/equipmentCompendium';

/** Campaign-authored equipment, not a published Foundry item or container. */
export const ADVENTURERS_KIT_ID='equipment:campaign-adventurers-kit';
export const ADVENTURERS_KIT_NAME="Adventurer's Kit";
export const ADVENTURERS_KIT:EquipmentRecord={
 id:ADVENTURERS_KIT_ID,n:ADVENTURERS_KIT_NAME,type:'equipment',l:0,t:[],ra:'common',
 src:'PF2EDM campaign rules',rm:true,license:'PF2EDM',price:{gp:2},priceGp:2,pricePer:1,bulk:2,
 category:'adventuring',d:'A reusable bundle of ordinary travel supplies: 50 feet of rope, grappling hook, ordinary crowbar, pitons, hammer, chalk, bedroll, flint and steel, rations, soap, waterskin and small sundries. Enables ordinary rope, hook and prying checks while carried and accessible. Containers, lights and specialist tools are separate.',stats:{},manual:false,
};
const componentNames=new Set(['rope','grappling hook','crowbar','piton','pitons','hammer','chalk','bedroll','flint and steel','rations','soap','waterskin','mug','writing set']);
/** Exact ordinary names only; do not replace magical variants, specialist tools,
 * consumables, weapons or any container. Authored starting labels may carry a count. */
export function isKitComponentLabel(label:string){
 return componentNames.has(label.toLowerCase().trim().replace(/\s*\(×\d+\)\s*$/,''));
}
export function isKitComponentRecord(record:EquipmentRecord){
 return record.type==='equipment'&&record.l===0&&record.ra==='common'&&!record.t.some(t=>['magical','invested','consumable'].includes(t))&&isKitComponentLabel(record.n);
}
