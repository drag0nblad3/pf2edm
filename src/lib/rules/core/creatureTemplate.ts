/** Universal, immutable GM Core creature template. Base definitions remain
 * unchanged; a single encounter projection owns the effective adjustment. */
export type CreatureTemplate='none'|'weak'|'elite';
export const validCreatureTemplate=(v:unknown):v is CreatureTemplate=>v==='none'||v==='weak'||v==='elite';

export function creatureTemplateAdjustment(template:CreatureTemplate,baseLevel:number){
 const delta=template==='elite'?2:template==='weak'?-2:0;
 const level=baseLevel+(template==='elite'?(baseLevel<=0?2:1):template==='weak'?(baseLevel===1?-2:-1):0);
 const hpDelta=template==='elite'?(baseLevel<=1?10:baseLevel<=4?15:baseLevel<=19?20:30):
  template==='weak'?-(baseLevel<=2?10:baseLevel<=5?15:baseLevel<=20?20:30):0;
 return {template,delta,level,hpDelta};
}
export const creatureTemplateModifier=(template:CreatureTemplate)=>creatureTemplateAdjustment(template,0).delta;
export const templateDamageBonus=(template:CreatureTemplate,limited:boolean)=>creatureTemplateModifier(template)*(limited?2:1);
export const templateDC=(template:CreatureTemplate,baseDC:number)=>baseDC+creatureTemplateModifier(template);
export function templateStrike<T extends {attackBonus:number;damageBonus:number}>(base:T,template:CreatureTemplate):T{
 const delta=creatureTemplateModifier(template);
 return {...base,attackBonus:base.attackBonus+delta,damageBonus:base.damageBonus+delta};
}
/** Project an unadjusted immediate damage packet list once. Secondary
 * damage types, persistent damage, healing and condition magnitudes are
 * not independently increased. Preserve the existing receipt formula
 * representation for compiled abilities. */
export function templateDamagePackets<T extends {formula:string}>(template:CreatureTemplate,base:readonly T[],limited=false):T[]{
 const damage=base.map(p=>({...p}));
 const bonus=templateDamageBonus(template,limited);
 if(bonus&&damage.length){
  const formula=damage[0].formula;
  damage[0].formula=/^\d+$/.test(formula)?String(Math.max(1,Number(formula)+bonus)):formula+(bonus>0?'+':'')+bonus;
 }
 return damage;
}
/** Frequency is a declared primitive, not an ability-specific scaling flag. */
export function templateSaveProfile<T extends {formula:string}>(template:CreatureTemplate,dc:number,damage:readonly T[],frequency:'unlimited'|{kind:'scope'|'recharge'}='unlimited'){
 return {dc:templateDC(template,dc),damage:templateDamagePackets(template,damage,frequency!=='unlimited')};
}
/** Legacy actor snapshots may lack an effective template. Already-reviewed
 * weapon provenance can provide a compatibility delta, but a new spawned
 * actor must agree with its immutable effective template. */
export function verifiedTemplateModifier(recorded:CreatureTemplate|undefined,legacyDelta:number):number|undefined{
 if(![-2,0,2].includes(legacyDelta))return;
 if(recorded===undefined)return legacyDelta;
 return validCreatureTemplate(recorded)&&creatureTemplateModifier(recorded)===legacyDelta?creatureTemplateModifier(recorded):undefined;
}
