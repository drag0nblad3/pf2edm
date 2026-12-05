import type {ConditionInstance} from '../../../types/pf2e';
/** Temporary defenses shared by reviewed and legacy IWR routes. */
export function temporaryPsychicDefenses(conditions:readonly ConditionInstance[]|undefined){
 const weaknesses=(conditions??[]).filter(c=>c.name==='Daze Weakness').map(c=>({type:'mental',value:c.value??1}));
 const resistances=(conditions??[]).filter(c=>c.name==='Thermal Stasis').flatMap(c=>['fire','cold'].map(type=>({type,value:c.value??2})));
 return {weaknesses,resistances};
}
