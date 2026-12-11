import type {SceneHazardPlacement,CombatEncounterData} from '../../../types/pf2e';
import type {AreaHazardPlacement} from '../../../lib/rules/exploration/publishedAreaHazard';
type AuthoredArea={sceneId:string;placement:SceneHazardPlacement;geometry:AreaHazardPlacement;board:CombatEncounterData;approachLabel:string};
const make=(sceneId:string,id:string,sourceId:string,name:string,level:number,approachLabel:string,location:string):AuthoredArea=>({
 sceneId,placement:{id,sourceId,name,level,complex:false,resolution:'manual',location,
 gmGuidance:'Optional side approach, not a progression gate. A scout can step ahead alone or the party can follow close behind; use the source-backed tripwire and area. Special defensive responses and unsupported disable actions need adjudication.',
 searchArea:{sceneId,label:'Search '+approachLabel}},
 geometry:{placementId:id,sourceId,triggerCell:'3,3',effectCell:'3,3'},
 board:{id:id+':board',gridWidth:10,gridHeight:10,terrainTiles:[]} as CombatEncounterData,approachLabel
});
export const STARSTONE_AREA_HAZARDS=[
 make('node-s4-stake-study','hazard-s4-web-deadfall','hazards:0dg9YrjsDi6Ap3jF','Web Lurker Deadfall',3,'the abandoned hollow passage','An optional webbed passage off the milestone hollow; a 10-foot deadfall square lies across its tripwire. The main survey route stays open.'),
 make('node-s5-customs-walkin','hazard-s5-steam-vents','hazards:OSPYSuckHhHl4Cr9','Steam Vents',4,'the disused service passage','An optional old service passage beside the customs slip; the vent center is on the tripwire and releases steam within 15 feet. The customs route is unaffected.')
] as const;
export const areaHazardAt=(sceneId:string)=>STARSTONE_AREA_HAZARDS.find(a=>a.sceneId===sceneId);
export const areaHazardById=(id:string)=>STARSTONE_AREA_HAZARDS.find(a=>a.placement.id===id);
