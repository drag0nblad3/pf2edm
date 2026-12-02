/** Toolkits are action-specific, not a blanket bonus to the associated skill.
 * Legacy imports retain names but not worn/held state. Treat a listed kit as
 * available for the corresponding activity; known absence is reported separately. */
export type ToolkitAction = 'medicine' | 'repair' | 'craft' | 'disable' | 'pick';
const normalize = (s:string) => s.toLowerCase().replace(/[’‘]/g,"'").replace(/\s*\(×\d+\)\s*$/,'').trim();
const variants: Record<ToolkitAction,{base:RegExp;upgrade:RegExp}> = {
  medicine:{base:/^healer'?s (?:toolkit|tools|kit)$/,upgrade:/^(?:expanded healer'?s (?:toolkit|tools|kit)|healer'?s (?:toolkit|tools|kit) \(expanded\))$/},
  repair:{base:/^repair (?:toolkit|kit)$/,upgrade:/^(?:superb repair (?:toolkit|kit)|repair (?:toolkit|kit) \(superb\))$/},
  craft:{base:/^artisan'?s (?:toolkit|tools)$/,upgrade:/^(?:sterling artisan'?s (?:toolkit|tools)|artisan'?s (?:toolkit|tools) \(sterling\))$/},
  disable:{base:/^thieves'? (?:toolkit|tools)$/,upgrade:/^(?:infiltrator thieves'? (?:toolkit|tools)|thieves'? (?:toolkit|tools) \(infiltrator\))$/},
  pick:{base:/^thieves'? (?:toolkit|tools)$/,upgrade:/^(?:infiltrator thieves'? (?:toolkit|tools)|thieves'? (?:toolkit|tools) \(infiltrator\))$/},
};
export function toolkit(equipment: readonly string[]|undefined, action: ToolkitAction): {present:boolean|undefined;bonus:number} {
  if(!equipment?.length)return {present:undefined,bonus:0};
  const {base,upgrade}=variants[action];
  const names=equipment.map(normalize);
  const better=names.some(n=>upgrade.test(n));
  return {present:better||names.some(n=>base.test(n)),bonus:better?1:0};
}
export function repairable(hp:number,maxHp:number):boolean {return hp>0&&hp<maxHp;}
