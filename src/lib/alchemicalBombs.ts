import type { ConsumableItem, DegreeOfSuccess, ProficiencyRank, WeaponAttack } from '../types/pf2e';
import { lookupEquipment } from './equipmentCompendium';

export interface BasicBomb { level:1|3; damage:string; type:string; splash:number; itemBonus:0|1; persistent?:string; offGuard?:true }
const definitions:Record<string,Omit<BasicBomb,'level'|'splash'|'itemBonus'>>={
 'lesser bottled lightning':{damage:'1d6',type:'electricity',offGuard:true},
 'moderate bottled lightning':{damage:'2d6',type:'electricity',offGuard:true},
 "lesser alchemist's fire":{damage:'1d8',type:'fire',persistent:'1'},
 "moderate alchemist's fire":{damage:'2d8',type:'fire',persistent:'2'},
 'lesser acid flask':{damage:'1',type:'acid',persistent:'1d6'},
 'moderate acid flask':{damage:'2',type:'acid',persistent:'2d6'},
 'lesser blight bomb':{damage:'1d4',type:'poison',persistent:'1d4'},
 'moderate blight bomb':{damage:'2d4',type:'poison',persistent:'2d4'},
};
export function basicBomb(item:Pick<ConsumableItem,'name'|'category'|'compendiumId'>):BasicBomb|undefined{
 if(item.category!=='bomb')return;
 const record=item.compendiumId?lookupEquipment(item.compendiumId):undefined;
 if(item.compendiumId&&(!record||!record.t.includes('bomb')))return;
 const n=(record?.n??item.name).toLowerCase().trim().replace(/[’‘]/g,"'").replace(/^(.+) \((lesser|moderate)\)$/,'$2 $1');
 const d=definitions[n];if(!d)return;
 const moderate=n.startsWith('moderate ');
 return {...d,level:moderate?3:1,splash:moderate?2:1,itemBonus:moderate?1:0};
}
export function bombWeapon(item:ConsumableItem,bomb:BasicBomb,level:number,dex:number,rank:ProficiencyRank):WeaponAttack{
 return {id:'bomb:'+item.id,name:item.name,group:'bomb',attackBonus:dex+(rank>0?level+rank:0)+bomb.itemBonus,
 damageDice:1,damageDie:4,damageBonus:0,damageType:bomb.type,propertyRunes:[],traits:['alchemical','bomb','splash','thrown 20 ft'],isRanged:true,rangeIncrementFt:20,reachFt:5,reload:0};
}
// Current Player Core errata: adjacent creatures take splash on a HIT only.
// Direct damage and splash are combined before applying weaknesses/resistances.
export function bombOutcome(bomb:BasicBomb,degree:DegreeOfSuccess,directRoll:number){
 const hit=degree==='success'||degree==='criticalSuccess';
 const critical=degree==='criticalSuccess';
 return {hit,critical,targetDamage:degree==='criticalFailure'?0:(hit?directRoll*(critical?2:1):0)+bomb.splash,adjacentDamage:hit?bomb.splash:0,
 persistent:hit&&bomb.persistent?(critical?doubleFormula(bomb.persistent):bomb.persistent):undefined,offGuard:hit&&!!bomb.offGuard};
}
function doubleFormula(formula:string){
 const m=/^(\d+)d(\d+)$/.exec(formula);
 return m?String(Number(m[1])*2)+'d'+m[2]:String(Number(formula)*2);
}
