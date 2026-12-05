import {mentalBufferResistance} from './psychicFeats';
import type {Combatant,ConditionInstance} from '../../../types/pf2e';
/** Temporary defenses shared by reviewed and legacy IWR routes. */
export function temporaryPsychicDefenses(conditions:readonly ConditionInstance[]|undefined,actor?:Partial<Pick<Combatant,'className'|'side'|'level'|'feats'|'psychicPsyche'|'conditions'>>){
 const weaknesses=(conditions??[]).filter(c=>c.name==='Daze Weakness').map(c=>({type:'mental',value:c.value??1}));
 const resistances=(conditions??[]).filter(c=>c.name==='Thermal Stasis').flatMap(c=>['fire','cold'].map(type=>({type,value:c.value??2})));
 const buffer=actor?mentalBufferResistance(actor):0;
 if(buffer)resistances.push({type:'mental',value:buffer});
 return {weaknesses,resistances};
}
