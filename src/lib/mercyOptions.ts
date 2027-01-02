import type {CharacterSheet} from '../types/pf2e';
/** Mercy (champion L4, feats:zilwynzk8lIujgZo): each selection adds one
 * option's conditions to those a 2-action Lay on Hands can counteract. */
export const MERCY_OPTIONS:Readonly<Record<string,readonly string[]>>={
 'Mercy of the Body':['Blinded','Dazzled','Deafened','Enfeebled','Sickened'],
 'Mercy of Grace':['Clumsy','Grabbed','Paralyzed'],
 'Mercy of the Mind':['Fleeing','Frightened','Stupefied'],
};
export const MERCY='feats:zilwynzk8lIujgZo';
/** A character created with Mercy has the chosen kind, else the first. */
export function withCreatedMercy<T extends Pick<CharacterSheet,'feats'>>(pc:T,option?:string):T{
 const extra=option&&Object.hasOwn(MERCY_OPTIONS,option)?option:Object.keys(MERCY_OPTIONS)[0];
 return pc.feats.some(f=>f.publishedFeatSourceId===MERCY)?{...pc,feats:pc.feats.map(f=>f.publishedFeatSourceId===MERCY?{...f,extra}:f)}:pc;
}
