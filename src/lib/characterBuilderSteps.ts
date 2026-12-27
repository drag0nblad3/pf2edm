import type {AttributeKey} from '../types/pf2e';

/** Character creation in the order its choices depend on each other: attributes come before the
 * languages and skills Intelligence sets, and both come before the feats that require them. */
export type BuilderStep='ancestry'|'class'|'attributes'|'skills'|'feats'|'gear'|'spells'|'details'|'review';
export type FeatTab='ancestry'|'class'|'skill'|'general'|'archetype';

const STEPS:ReadonlyArray<{id:BuilderStep;label:string}>=[
 {id:'ancestry',label:'Ancestry & Background'},
 {id:'class',label:'Class'},
 {id:'attributes',label:'Attributes'},
 {id:'skills',label:'Skills & Languages'},
 {id:'feats',label:'Feats'},
 {id:'gear',label:'Gear'},
 {id:'spells',label:'Spells'},
 {id:'details',label:'Details'},
 {id:'review',label:'Review'},
];
/** Characters without class spells skip the Spells step. */
export function builderSteps(castsSpells:boolean){return STEPS.filter(s=>castsSpells||s.id!=='spells');}

/** A choice the character cannot be created without. */
export interface BuilderIssue {step:BuilderStep;message:string;tab?:FeatTab}

const PRIORITY:readonly AttributeKey[]=['con','dex','wis','str','cha','int'];
/** Suggested free ancestry boosts: the key attribute first, then the widely useful ones. */
export function suggestedAncestryBoosts(fixed:readonly AttributeKey[],count:number,key:AttributeKey):AttributeKey[]{
 return [key,...PRIORITY.filter(k=>k!==key)].filter(k=>!fixed.includes(k)).slice(0,count);
}
/** Suggested background boosts: the key attribute whenever the background allows it. */
export function suggestedBackgroundBoosts(options:readonly AttributeKey[],key:AttributeKey):{fixed:AttributeKey;free:AttributeKey}{
 const fixed=options.includes(key)?key:options[0];
 return {fixed,free:[key,...PRIORITY].find(k=>k!==fixed)!};
}
