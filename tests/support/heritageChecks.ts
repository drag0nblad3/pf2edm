// What a heritage adds to one check, read from its published rules, in the
// shape the ancestry suites compare against.
import {heritageAthleticsDegree as featAthleticsDegree,heritageManeuverDefense as featManeuverDefense} from '../../src/lib/ancestryHeritageRules';
import {practicedBrawn} from '../../src/lib/ancestryCombatPassives';
import {ownedCheckDegree,ownedCheckModifiers,type OwnedCheckOwner} from '../../src/lib/rules/imports/ownedCheckRules';
import type {Combatant,DegreeOfSuccess,SaveKey} from '../../src/types/pf2e';
type Owner=Omit<OwnedCheckOwner,'id'|'side'>&{id?:string;sourceCharacterId?:string;side:Combatant['side']};
const own=(a:Owner):OwnedCheckOwner=>({id:'owner',...a} as OwnedCheckOwner);
export const heritageSaveModifiers=(a:Owner,effectTraits:readonly string[]|undefined,statistic:SaveKey)=>ownedCheckModifiers(own(a),{kind:'save',statistic,effectTraits});
export const heritageSaveDegree=(a:Owner,degree:DegreeOfSuccess,effectTraits:readonly string[])=>ownedCheckDegree(own(a),{kind:'save',statistic:'will',effectTraits},degree).degree;
export const heritageManeuverDefense=(a:Owner,action:string)=>[...featManeuverDefense(a as never,action),...ownedCheckModifiers(own(a),{kind:'defense',statistic:'reflex',action})];
export const heritageAthleticsModifiers=(a:Owner,action:string)=>[...practicedBrawn(a as never,action),...ownedCheckModifiers(own(a),{kind:'skill',statistic:'athletics',action})];
export function heritageAthleticsDegree(a:Owner,action:string,degree:DegreeOfSuccess,opts?:{stoneTerrain?:boolean}):DegreeOfSuccess{
 const feat=featAthleticsDegree(a as never,action,degree,opts);
 return feat!==degree?feat:ownedCheckDegree(own(a),{kind:'skill',statistic:action==='balance'?'acrobatics':'athletics',action},degree).degree;
}
export const heritageMagicSkillModifiers=(a:Owner,action:string)=>ownedCheckModifiers(own(a),{kind:'skill',statistic:'arcana',action});
export const heritageSeekModifiers=(a:Owner,distanceFt:number,targetState:string)=>ownedCheckModifiers(own(a),{kind:'perception',statistic:'perception',action:'seek',distanceFt,targetState});
