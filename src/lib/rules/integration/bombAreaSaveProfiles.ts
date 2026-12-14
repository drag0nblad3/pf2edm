import {lookupEquipment,isPublishedBomb} from '../../equipmentCompendium';
import type {ConditionInstance,DegreeOfSuccess} from '../../../types/pf2e';

// Exact pinned sources. Save outcomes are declarative; the native planned
// attack owns the check, damage, condition settlement and transaction replay.
const rows:Readonly<Record<string,{kind:'deafening'|'nauseating';dc:number}>>={
 'equipment:Xnqglykl3Cif8rN9':{kind:'deafening',dc:17},
 'equipment:JOaELkzLWTywhn5Z':{kind:'deafening',dc:20},
 'equipment:dsMkvuLgpOOGLWDy':{kind:'deafening',dc:28},
 'equipment:IuGydh0En8LbfnWo':{kind:'deafening',dc:36},
 'equipment:3Sij5RwC6Z1ZVuFp':{kind:'nauseating',dc:15},
 'equipment:m091zbWD9EoH6kWC':{kind:'nauseating',dc:17},
 'equipment:7WwKI53IcXVIHbkh':{kind:'nauseating',dc:28},
 'equipment:Dv1bozSbR39McpWd':{kind:'nauseating',dc:37},
};
export function bombAreaSaveProfile(id:string|undefined){
 if(!id||!Object.hasOwn(rows,id))return;
 const source=lookupEquipment(id),row=rows[id];
 if(!isPublishedBomb(source)||!['ORC','OGL'].includes(source.license)||!source.d.includes('@Check[fortitude|dc:'+row.dc))return;
 if(row.kind==='deafening'&&(!source.d.includes('each creature within 10 feet')||!source.d.includes('Deafened')))return;
 if(row.kind==='nauseating'&&(!source.d.includes('Creatures in the splash area treat the results of their saving throw as one step better')||!source.d.includes('Slowed 1 while sickened')))return;
 const deafened:ConditionInstance={name:'Deafened',durationRounds:1,expiresAt:'end'};
 const sickened=(value:number):ConditionInstance=>({name:'Sickened',value,spellDC:row.dc});
 const slowed:ConditionInstance={name:'Slowed',value:1,expiresWhileCondition:'Sickened',conditionFloor:true};
 const outcomes:Partial<Record<DegreeOfSuccess,readonly ConditionInstance[]>>=row.kind==='deafening'?{failure:[deafened],criticalFailure:[deafened]}:
  {success:[sickened(1)],failure:[sickened(1),slowed],criticalFailure:[sickened(2),slowed,{name:'Blinded',durationRounds:1,expiresAt:'end'}]};
 return {...row,traits:source.t,outcomes};
}
