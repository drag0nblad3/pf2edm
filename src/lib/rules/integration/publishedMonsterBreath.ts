import type {Combatant} from '../../../types/pf2e';
import dni from '../../../data/compendium/content-dni.json';
import {ownedSenseSource} from './publishedSenseSource';

/** Reviewed explicit breath capacities from the pinned source, in 6-second
 * rounds. Approximate source durations use their stated nominal value.
 * Source ownership is already established for this cohort's Swim Speeds;
 * a Swim Speed alone never establishes a need to breathe. */
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const profiles:Readonly<Record<string,{rounds:number;clause:string}>>={
 "pathfinder-monster-core:YZ4G7eRQ49dTVtjb":{rounds:1200,clause:"A bottlenose dolphin can hold its breath for 2 hours."}, // Bottlenose Dolphin
 "pathfinder-monster-core-2:rVzdgqUn7slx2WSS":{rounds:600,clause:"The sea snake can hold its breath for about an hour."}, // Sea Snake
 "pathfinder-monster-core:WZRHV2WU0SkpbtJI":{rounds:150,clause:"A lizardfolk defender can hold their breath for 15 minutes."}, // Lizardfolk Defender
 "pathfinder-monster-core:V8w4iOwUMPqYnqVE":{rounds:150,clause:"A lizardfolk scout can hold their breath for 150 rounds (15 minutes)."}, // Lizardfolk Scout
 "pathfinder-monster-core:2rMLYkUR47ZCQMUg":{rounds:1200,clause:"The crocodile can hold its breath for about 2 hours."}, // Crocodile
 "pathfinder-monster-core:gGdIV6uUHzX23vz6":{rounds:200,clause:"A lizardfolk stargazer can hold their breath for 20 minutes."}, // Lizardfolk Stargazer
 "pathfinder-monster-core-2:BiIAxNkNqSlDf8Mp":{rounds:1200,clause:"A platecarpus can hold its breath for 2 hours."}, // Platecarpus
 "pathfinder-npc-core:3Hv0EXBkCOcSOTfp":{rounds:200,clause:"A tidewater guard can hold their breath for 20 minutes."}, // Tidewater Guard
 "pathfinder-monster-core-2:k6Qen3uOfNSh4FH9":{rounds:50,clause:"The hippopotamus can hold its breath for 5 minutes."}, // Hippopotamus
 "pathfinder-monster-core:uco1YijAEotYjdnF":{rounds:1200,clause:"An orca can hold its breath for 2 hours."}, // Orca
 "pathfinder-monster-core-2:s6A2tdZ3r3uOLca1":{rounds:1200,clause:"A tylosaurus can hold its breath for 2 hours."}, // Tylosaurus
};
export function publishedMonsterBreathCapacity(actor:Combatant):number|undefined{
 const root=ownedSenseSource(actor);
 if(!root||dni.archiveRevision!==revision)return;
 const profile=profiles[root.id];
 if(!profile||dni.entries.some(e=>e.status==='DNI'&&(e.id===root.id||('root' in e&&e.root===root.id&&'ability' in e&&e.ability==='Deep Breath'))))return;
 const source=root.abilities?.filter(a=>a.name==='Deep Breath')??[];
 const owned=actor.abilities?.filter(a=>a.name==='Deep Breath')??[];
 if(source.length!==1||source[0].action!=='passive'||source[0].actions!==null||
  source[0].traits.length||source[0].text!==profile.clause||owned.length!==1||
  owned[0].type!=='passive'||owned[0].actions!=='free'||owned[0].traits?.length!==0||
  owned[0].description!=='Published rule (manual unless separately automated): '+profile.clause)return;
 return profile.rounds;
}
