import type {CharacterSheet,Combatant,CombatEncounterData} from '../../../types/pf2e';
import {ensureCharacterInventory} from '../../inventorySynthesis';
import {reconcileWornArmor} from '../../inventoryArmor';
import {lookupEquipment} from '../../equipmentCompendium';
import {initializeCombatants} from '../combat/encounterInitialization';
import {getEffectiveAC} from '../../combatEngine';
import {resolveCombatSkillCheck} from '../combat/statistics';

export interface ArmorProbe {
 sourceId?:string;name:string;itemId:string;acVerified:boolean;issues:string[];
}

/** Armor AC is not an activated effect: its native path is the inventory
 * transition followed by production combat projection and statistic reads.
 * Exercise removal and re-equipping of the same owned suit. This is scoped
 * evidence only until the armor's speed/skill penalties and armor traits
 * have independently passed native execution checks. */
export function probePartyArmor(pc:CharacterSheet,actor:Combatant,encounter:CombatEncounterData):ArmorProbe[]{
 const inventory=ensureCharacterInventory(pc);
 const worn=inventory.filter(i=>i.category==='armor'&&i.carryState==='worn'&&i.quantity>0);
 return worn.map(item=>{
  const issues:string[]=[];
  const sourceId=item.equipmentSourceId;
  const source=sourceId?lookupEquipment(sourceId):undefined;
  const result={sourceId,name:item.name,itemId:item.id,acVerified:false,issues};
  if(worn.length!==1||item.quantity!==1||!source||source.type!=='armor'||pc.equipmentSourceIds?.[item.name]!==sourceId){
   issues.push('bind:armor-source-or-worn-instance-unverified');return result;
  }
  try{
   const sheet={...pc,inventory};
   const without={...sheet,inventory:inventory.map(i=>i.id===item.id?{...i,carryState:'stowed' as const}:i)};
   const removed=reconcileWornArmor(sheet,without);
   if(!removed.ok){issues.push('probe:armor-removal:'+removed.reason);return result;}
   const restored=reconcileWornArmor(removed.sheet,{...removed.sheet,inventory});
   if(!restored.ok){issues.push('probe:armor-restoration:'+restored.reason);return result;}
   const project=(p:CharacterSheet)=>initializeCombatants([p],encounter,[]).find(c=>c.sourceCharacterId===pc.id&&c.side==='pc');
   const naked=project(removed.sheet),reequipped=project(restored.sheet);
   // Clothing in the unarmored category (Explorer's Clothing) leaves its
   // wearer unarmored; every other category makes the wearer armored.
   const armored=(source as {category?:string}).category!=='unarmored';
   if(!naked||!reequipped||actor.sourceCharacterId!==pc.id||actor.ac!==pc.ac||!!actor.wearingArmor!==armored||
      naked.wearingArmor||!!reequipped.wearingArmor!==armored||reequipped.ac!==actor.ac||restored.sheet.ac!==pc.ac){
    issues.push('probe:armor-encounter-projection-mismatch');return result;
   }
   const effective=(a:Combatant)=>getEffectiveAC(a,null,[a],new Map()).ac;
   if(effective(reequipped)-effective(naked)!==restored.sheet.ac-removed.sheet.ac){
    issues.push('probe:armor-effective-ac-delta-mismatch');return result;
   }
   result.acVerified=true;
   // Speed and check penalties (Player Core, Armor): compare the same
   // production projections against the published stats, not the engine's
   // own helper. Strength at or above the threshold removes the check
   // penalty and reduces the Speed penalty by 5 feet.
   const published=source.stats as {checkPenalty?:unknown;speedPenalty?:unknown;strength?:unknown};
   // No Strength entry means no threshold (Player Core armor table "—").
   const stats={...published,strength:published.strength??0};
   const traits=source.t??[],str=reequipped.playerAttributes?.str;
   const known=new Set(['flexible','noisy','comfort']);
   if(![stats.checkPenalty,stats.speedPenalty,stats.strength].every(v=>typeof v==='number'&&Number.isSafeInteger(v))||typeof str!=='number'||traits.some(t=>!known.has(t))){
    issues.push('bind:armor-speed-skill-and-traits-verification-required');return result;
   }
   const strong=str>=(stats.strength as number);
   const speedPenalty=strong?Math.min(0,(stats.speedPenalty as number)+5):stats.speedPenalty as number;
   if(reequipped.speedFt-naked.speedFt!==Math.max(-naked.speedFt,speedPenalty))issues.push('probe:armor-speed-penalty-mismatch');
   for(const skill of ['acrobatics','athletics','stealth','thievery'] as const){
    if(reequipped.skills[skill]===undefined)continue;
    const exempt=traits.includes('flexible')&&(skill==='acrobatics'||skill==='athletics');
    const penalty=exempt||strong&&!(traits.includes('noisy')&&skill==='stealth')?0:stats.checkPenalty as number;
    const roll=(a:Combatant)=>resolveCombatSkillCheck(a,skill,[],'rolled-skill').total;
    if(roll(reequipped)-roll(naked)!==penalty)issues.push('probe:armor-check-penalty-mismatch:'+skill);
   }
  }catch(e){issues.push('probe:armor:'+ (e instanceof Error?e.message:String(e)));}
  return result;
 });
}
