import type {AttributeKey,Combatant} from '../../../types/pf2e';
const keys=['str','dex','con','int','wis','cha'] as const satisfies readonly AttributeKey[];
/** Preserve only explicit integral PF2e modifiers. Missing, invalid, and
 * foreign keys stay absent; zero and negative modifiers are meaningful. */
export function projectEnemyAttributes(raw?:Readonly<Record<string,number>>):Partial<Record<AttributeKey,number>>|undefined{
 if(!raw||typeof raw!=='object')return;
 const entries=keys.flatMap(key=>Number.isSafeInteger(raw[key])?[[key,raw[key]] as const]:[]);
 return entries.length?Object.fromEntries(entries):undefined;
}
export function recordedActorAttribute(actor:Pick<Combatant,'side'|'playerAttributes'|'enemyAttributes'>,key:AttributeKey):number|undefined{
 const value=actor.side==='enemy'?actor.enemyAttributes?.[key]:actor.playerAttributes?.[key];
 return Number.isSafeInteger(value)?value:undefined;
}
