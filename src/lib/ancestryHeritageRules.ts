import { ancestryIdentity } from './ancestryFeatSlots';
import type { CharacterSheet, Combatant } from '../types/pf2e';

/** Exact identity pairing for reviewed native heritage mechanics. A versatile
 * heritage has a null ancestry restriction. These rows are source facts, not
 * authorization for arbitrary Foundry rule execution. */
export function heritageMatches(ancestry:string,heritage:string,row:{ancestry:string|null;heritage:string}):boolean{
  return ancestryIdentity(heritage)===ancestryIdentity(row.heritage)&&
    (row.ancestry===null||ancestryIdentity(ancestry)===ancestryIdentity(row.ancestry));
}
type ResistanceRow={heritage:string;ancestry:string|null;type:string;value:number|'half'|'half-min1';source:string};
/** Reviewed unconditional Resistance elements in pinned heritages-001.jsonl.
 * Unknown selectors, choices, exceptions and predicates are deliberately omitted. */
const resistanceRows:readonly ResistanceRow[]=[
  {"heritage":"Arctic Elf","ancestry":"Elf","type":"cold","value":"half-min1","source":"heritages:1dYDucCIaZpCJqBc"},
  {"heritage":"Benthic Azarketi","ancestry":"Azarketi","type":"cold","value":"half","source":"heritages:HFHSh2RWuxa4GhhQ"},
  {"heritage":"Charhide Goblin","ancestry":"Goblin","type":"fire","value":"half-min1","source":"heritages:32oX6hHUY6K8N70Q"},
  {"heritage":"Deny the Firstborn Pursuit","ancestry":"Yaksha","type":"mental","value":"half-min1","source":"heritages:AWLcCe69nzxZzWQc"},
  {"heritage":"Desert Elf","ancestry":"Elf","type":"fire","value":"half-min1","source":"heritages:kiKxnKd7Dfegk9dM"},
  {"heritage":"Forge Dwarf","ancestry":"Dwarf","type":"fire","value":"half-min1","source":"heritages:5CqsBKCZuGON53Hk"},
  {"heritage":"Frozen Wind Kitsune","ancestry":"Kitsune","type":"cold","value":"half-min1","source":"heritages:kHT9dFJt5yTjeYoB"},
  {"heritage":"Ghost Poppet","ancestry":"Poppet","type":"void","value":"half-min1","source":"heritages:Je15UGsLWYaaGJSW"},
  {"heritage":"Glacier Cavern Minotaur","ancestry":"Minotaur","type":"cold","value":"half-min1","source":"heritages:jP9ORt0jgY5VHyD3"},
  {"heritage":"Grave Orc","ancestry":"Orc","type":"void","value":"half-min1","source":"heritages:VvEAFoxuddYNBmNc"},
  {"heritage":"Inured Azarketi","ancestry":"Azarketi","type":"poison","value":"half-min1","source":"heritages:7ZDCShtRg5QZggrU"},
  {"heritage":"Koblak Bugbear","ancestry":"Bugbear","type":"void","value":"half-min1","source":"heritages:H16ph8CHJG0fpyqA"},
  {"heritage":"Mountaineer Samsaran","ancestry":"Samsaran","type":"cold","value":"half-min1","source":"heritages:IZqIVO1IOK3fAp30"},
  {"heritage":"Naari","ancestry":null,"type":"fire","value":"half-min1","source":"heritages:Svk2CHwvurK1QQhD"},
  {"heritage":"Reef Merfolk","ancestry":"Merfolk","type":"poison","value":"half-min1","source":"heritages:Q5NrFWKDMCoVn9qR"},
  {"heritage":"Sandstrider Lizardfolk","ancestry":"Lizardfolk","type":"fire","value":"half-min1","source":"heritages:6xxXtgj3fcCi53lt"},
  {"heritage":"Shapewrought Fleshwarp","ancestry":"Fleshwarp","type":"mental","value":"half-min1","source":"heritages:uxtcKTkD62SmrUoh"},
  {"heritage":"Smokeworker Hobgoblin","ancestry":"Hobgoblin","type":"fire","value":"half-min1","source":"heritages:n2eJEjA8pnOMiuCm"},
  {"heritage":"Snow Goblin","ancestry":"Goblin","type":"cold","value":"half-min1","source":"heritages:gQyPU441J3rGt8mD"},
  {"heritage":"Snow Rat","ancestry":"Ratfolk","type":"cold","value":"half-min1","source":"heritages:7lFPhRMAFXQsXUP2"},
  {"heritage":"Stormtossed Tengu","ancestry":"Tengu","type":"electricity","value":"half-min1","source":"heritages:7vHLPleFpSqKAjWG"},
  {"heritage":"Strong-Blooded Dwarf","ancestry":"Dwarf","type":"poison","value":"half-min1","source":"heritages:UV2sABrTC5teOXTE"},
  {"heritage":"Talos","ancestry":null,"type":"electricity","value":"half-min1","source":"heritages:Ga7UEU186pjq7LBD"},
  {"heritage":"Thickcoat Shoony","ancestry":"Shoony","type":"cold","value":"half-min1","source":"heritages:MhXHEh7utEfxBwmc"},
  {"heritage":"Venom-Resistant Vishkanya","ancestry":"Vishkanya","type":"poison","value":"half-min1","source":"heritages:OBxrlZKg0IC5n238"},
  {"heritage":"Venomshield Nagaji","ancestry":"Nagaji","type":"poison","value":"half-min1","source":"heritages:2jsWmnKtidCTpaQV"},
  {"heritage":"Virtuous Tanuki","ancestry":"Tanuki","type":"poison","value":"half-min1","source":"heritages:JtrZ2TcPXP1uIcmd"},
  {"heritage":"Vivacious Gnome","ancestry":"Gnome","type":"void","value":"half-min1","source":"heritages:ViKRoVgog172r163"},
  {"heritage":"Wikkawak Bugbear","ancestry":"Bugbear","type":"cold","value":"half-min1","source":"heritages:dIou0yyQtW95xWzP"},
  {"heritage":"Winter Catfolk","ancestry":"Catfolk","type":"cold","value":"half-min1","source":"heritages:6dMd4JG0ndrObEUj"},
  {"heritage":"Winter Kholo","ancestry":"Kholo","type":"cold","value":"half-min1","source":"heritages:hwRWx3hWx8ahBdz0"},
  {"heritage":"Wintertouched Human","ancestry":"Human","type":"cold","value":"half-min1","source":"heritages:KO33MNyY9VqNQmbZ"},
];
export function ancestryHeritageResistances(pc:Pick<CharacterSheet,'ancestry'|'heritage'|'level'>):NonNullable<Combatant['resistances']>{
  if(!Number.isSafeInteger(pc.level)||pc.level<1||pc.level>20)return [];
  const byType=new Map<string,number>();
  for(const row of resistanceRows){
    if(!heritageMatches(pc.ancestry,pc.heritage,row))continue;
    const value=typeof row.value==='number'?row.value:Math.max(row.value==='half-min1'?1:0,Math.floor(pc.level/2));
    if(value>0)byType.set(row.type,Math.max(byType.get(row.type)??0,value));
  }
  return [...byType].map(([type,value])=>({type,value}));
}
