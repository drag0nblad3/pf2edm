export type MapLayerPreference='art_rules'|'rules_high'|'clean_art';
const PREFIX='pf2edm:map:';
export function readMapPreference<T>(key:string,fallback:T,valid:(value:unknown)=>value is T):T{
 try{const raw=localStorage.getItem(PREFIX+key);if(raw===null)return fallback;const value:unknown=JSON.parse(raw);return valid(value)?value:fallback;}catch{return fallback;}
}
export function writeMapPreference(key:string,value:unknown){try{localStorage.setItem(PREFIX+key,JSON.stringify(value));}catch{/* Storage may be unavailable. Preferences never block play. */}}
export const isMapLayerPreference=(value:unknown):value is MapLayerPreference=>value==='art_rules'||value==='rules_high'||value==='clean_art';
/** How long the board holds between enemy actions, as a multiple of the usual pause. */
export type EnemyPace='quick'|'normal'|'slow';
export const isEnemyPace=(value:unknown):value is EnemyPace=>value==='quick'||value==='normal'||value==='slow';
export const ENEMY_PACE_SCALE:Record<EnemyPace,number>={quick:1,normal:1.7,slow:2.8};
export const isBooleanPreference=(value:unknown):value is boolean=>typeof value==='boolean';
export const isZoomPreference=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value)&&value>=12&&value<=64;
