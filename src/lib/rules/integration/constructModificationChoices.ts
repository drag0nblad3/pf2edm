import type {ConstructPrototypeChoice,ConstructModification} from './constructCompanion';

type PassiveInitial='amphibious-construction'|'sensory-array'|'accelerated-mobility'|'increased-size'|'wonder-gears'|'projectile-launcher-b'|'projectile-launcher-p';
type PassiveBreakthrough='durable-construction'|'marvelous-gears'|'climbing-limbs'|'antimagic-construction';
type AdvancedWeaponry='advanced-weaponry-primary-entangling'|'advanced-weaponry-secondary-entangling';
export type ConstructRevolution='flight-chassis'|'resistant-coating'|PassiveInitial|PassiveBreakthrough|AdvancedWeaponry;
type ModificationSlots={level?:number;constructRevolutionary?:boolean;constructPrototype?:ConstructPrototypeChoice;constructBreakthrough?:ConstructBreakthrough;constructRevolution?:ConstructRevolution};
export function hasModification(a:ModificationSlots,mod:ConstructModification|PassiveBreakthrough|AdvancedWeaponry){
 return a.constructPrototype?.modification===mod||a.constructBreakthrough===mod&&(a.level===undefined||a.level>=7)||a.constructRevolution===mod&&(a.level===undefined||a.level>=15&&a.constructRevolutionary===true);
}
const passiveInitialOptions:readonly {value:PassiveInitial;label:string}[]=[{value:'accelerated-mobility',label:'Accelerated Mobility'},{value:'increased-size',label:'Increased Size'},{value:'wonder-gears',label:'Wonder Gears'},{value:'projectile-launcher-b',label:'Projectile Launcher (B)'},{value:'projectile-launcher-p',label:'Projectile Launcher (P)'},{value:'amphibious-construction',label:'Amphibious Construction'},{value:'sensory-array',label:'Sensory Array'}];
export function constructProjectileType(a:ModificationSlots):'bludgeoning'|'piercing'|undefined{
 const b=hasModification(a,'projectile-launcher-b'),p=hasModification(a,'projectile-launcher-p');
 return b===p?undefined:b?'bludgeoning':'piercing';
}
function unusedInitial(a:ModificationSlots,mod:PassiveInitial){
 return !hasModification(a,mod)&&(!mod.startsWith('projectile-launcher-')||!hasModification(a,'projectile-launcher-b')&&!hasModification(a,'projectile-launcher-p'));
}
const passiveBreakthroughOptions:readonly {value:PassiveBreakthrough;label:string}[]=[{value:'durable-construction',label:'Durable Construction'},{value:'marvelous-gears',label:'Marvelous Gears'},{value:'climbing-limbs',label:'Climbing Limbs'},{value:'antimagic-construction',label:'Antimagic Construction'}];
const advancedWeaponryOptions:readonly {value:AdvancedWeaponry;label:string}[]=[
 {value:'advanced-weaponry-primary-entangling',label:'Advanced Weaponry — primary attack (Entangling Form)'},
 {value:'advanced-weaponry-secondary-entangling',label:'Advanced Weaponry — secondary attack (Entangling Form)'}
];
export function constructRevolutionOptions(choice:ConstructPrototypeChoice|undefined,breakthrough?:string):{value:ConstructRevolution;label:string}[]{
 if(!choice)return [];
 const previous=constructBreakthroughOptions(choice).find(o=>o.value===breakthrough)?.value;
 const earlier:ModificationSlots={constructPrototype:choice,constructBreakthrough:previous};
 return [{value:'flight-chassis',label:'Flight Chassis'},{value:'resistant-coating',label:'Resistant Coating'},...passiveInitialOptions.filter(o=>unusedInitial(earlier,o.value)),...passiveBreakthroughOptions.filter(o=>!hasModification(earlier,o.value)&&(o.value!=='marvelous-gears'||hasModification(earlier,'wonder-gears'))),...(!advancedWeaponryOptions.some(o=>hasModification(earlier,o.value))?advancedWeaponryOptions:[])];
}
export type ConstructBreakthrough=PassiveInitial|PassiveBreakthrough|'turret-configuration'|AdvancedWeaponry;
/** Embedded choices belong to the actual class feature, not invented item IDs. */
export function constructBreakthroughOptions(choice:ConstructPrototypeChoice|undefined):{value:ConstructBreakthrough;label:string}[]{
 if(!choice)return [];
 return [{value:'durable-construction',label:'Durable Construction'},...(choice.modification==='wonder-gears'?[{value:'marvelous-gears' as const,label:'Marvelous Gears'}]:[]),{value:'climbing-limbs',label:'Climbing Limbs'},{value:'antimagic-construction',label:'Antimagic Construction'},...advancedWeaponryOptions,...(choice.modification.startsWith('projectile-launcher-')?[{value:'turret-configuration' as const,label:'Turret Configuration'}]:[]),...passiveInitialOptions.filter(o=>unusedInitial({constructPrototype:choice},o.value))];
}
