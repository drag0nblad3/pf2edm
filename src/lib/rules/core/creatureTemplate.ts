import {parseDamageFormula} from '../resolution/damageFormula';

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
/** Retain the runtime's minimum-HP compatibility policy. */
export const templateMaximumHp=(template:CreatureTemplate,baseLevel:number,baseHp:number)=>template==='none'?baseHp:Math.max(4,baseHp+creatureTemplateAdjustment(template,baseLevel).hpDelta);
export function templateStrike<T extends {attackBonus:number;damageBonus:number}>(base:T,template:CreatureTemplate):T{
 const delta=creatureTemplateModifier(template);
 return {...base,attackBonus:base.attackBonus+delta,damageBonus:base.damageBonus+delta};
}
/** Project an unadjusted immediate damage packet list once. Secondary
 * damage types, persistent damage, healing and condition magnitudes are
 * not independently increased. Preserve the existing receipt formula
 * representation for compiled abilities. */
/** One formula transform for scalar and packet-based native damage.
 * The compact spelling is retained for legacy statblock formulas and
 * single-packet spell receipts; existing compiled receipts keep their
 * explicit trailing adjustment. No unsupported formula is interpreted. */
export function templateDamageFormula(template:CreatureTemplate,formula:string,limited=false,compact=false):string{
 const bonus=templateDamageBonus(template,limited);
 if(!bonus)return formula;
 const normalized=formula.replace(/\s/g,'');
 const terms=parseDamageFormula(normalized);
 if(!terms)return formula;
 if(terms.every(t=>t.kind==='flat')){
  const total=terms.reduce((n,t)=>n+(t.kind==='flat'?t.value:0),0);
  return String(Math.max(1,total+bonus));
 }
 const simple=compact?/^(\d+d\d+)([+-]\d+)?$/i.exec(normalized):null;
 if(simple){
  const flat=Number(simple[2]??0)+bonus;
  return simple[1]+(flat===0?'':flat>0?'+'+flat:String(flat));
 }
 return normalized+(bonus>0?'+':'')+bonus;
}
export function templateDamagePackets<T extends {formula:string;category?:string}>(template:CreatureTemplate,base:readonly T[],limited=false,compact=false):T[]{
 const damage=base.map(p=>({...p}));
 // Only the primary immediate ordinary packet owns the adjustment.
 const primary=damage.find(p=>p.category===undefined||p.category==='normal');
 if(primary)primary.formula=templateDamageFormula(template,primary.formula,limited,compact);
 return damage;
}
/** Both representations are alternative views of one spell damage roll.
 * Never adjust each typed packet or change persistent/precision/splash,
 * healing, spell rank, or printed conditions. */
export function templateSpellDamage<T extends {damageFormula?:string;damageComponents?:readonly {formula:string;category?:string}[]}>(spell:T,template:CreatureTemplate,limited=false):T{
 const base=spell.damageComponents;
 const normal=base?.find(p=>p.category===undefined||p.category==='normal');
 const compact=base?.length===1&&normal?.formula===spell.damageFormula;
 const packets=base&&templateDamagePackets(template,base,limited,compact);
 const scalar=spell.damageFormula;
 const adjusted=scalar&&(!base?.length||normal)?templateDamageFormula(template,scalar,limited,true):scalar;
 return {...spell,...(scalar!==undefined?{damageFormula:adjusted}:{}),...(packets?{damageComponents:packets}:{})};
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
