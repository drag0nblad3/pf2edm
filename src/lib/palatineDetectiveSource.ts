/** Identity of the investigator class archetype. Keep this file free of imports: feat eligibility and combat both read it. */
export const PALATINE_DETECTIVE='Palatine Detective';
export const PALATINE_DEDICATION='feats:LlTIbv1py77nACkI';
export const isPalatineDetective=(className:string,subclass:string|undefined)=>
 className.trim().toLowerCase()==='investigator'&&subclass?.trim().toLowerCase()==='palatine detective';
