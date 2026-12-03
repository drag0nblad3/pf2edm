/** Bind only explicitly supplied effect traits in a reviewed domain. Missing
 * context is not evidence of absence. No inference from damage or prose. */
export function effectTraitScope(traits:readonly string[]|undefined,domain:readonly string[]){
 const options=new Map<string,string>(),activeOptions:string[]=[];
 const observed=new Set((traits??[]).map(t=>t.trim().toLowerCase().replace(/\s+/g,' ')));
 for(const trait of domain){
  if(traits===undefined&&!observed.has(trait))continue;
  const option='effect:trait:'+trait;
  options.set(trait,option);
  options.set('item:trait:'+trait,option);
  if(observed.has(trait))activeOptions.push(option);
 }
 return {options,activeOptions};
}
