import {equipmentUsable} from '../resolution/equipmentDurability';
import type {Combatant,WeaponAttack,ImportedFeat} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import {isDniFeat} from '../../compendium/contentDni';
import links from '../../../data/compendium/feats-source-links.json';
import {activeClassStance} from '../../earlyClassFeatures';

const bindings={
 awareness:{id:'feats:laAcB3bauWQxxdAo',name:"Medium's Awareness",classes:['animist']},
 farThrow:{id:'feats:VYilg64xX9XpHeJr',name:'Far Throw',classes:['rogue']},
 shield:{id:'feats:dHUoQVzDa9Cf4QCG',name:'Reflexive Shield',classes:['fighter','guardian']},
 pain:{id:'feats:FqrfyUtoBWJNnSi6',name:'Pain Tolerance',classes:['barbarian','fighter']},
 fire:{id:'feats:PdQAAKtCW5dS9IYj',name:'Inner Fire (Monk)',classes:['monk']},
 acute:{id:'feats:dgmjiToPHC3Yf5I3',name:'Acute Scent',classes:['barbarian'],level:2},
 senses:{id:'feats:k0NNa5Ko4XhDdBYB',name:'Nocturnal Senses',classes:['barbarian']},
} as const;
type Binding={id:string;name:string;classes:readonly string[];level?:number};
type Owner={side?:string;level?:number;className?:string;masterCombatantId?:string;feats?:readonly (Pick<ImportedFeat,'id'|'name'|'level'|'sourceLink'|'publishedFeatSourceId'>&Partial<Pick<ImportedFeat,'category'>>)[]};
function owns(a:Owner,b:Binding){
 return a.side==='pc'&&!a.masterCombatantId&&Number.isSafeInteger(a.level)&&a.level!>=(b.level??6)&&b.classes.includes(a.className?.trim().toLowerCase()??'')&&!isDniFeat(b.name,b.id)&&
 a.feats?.some(f=>f.category==='Class'&&f.level>=(b.level??6)&&f.level<=a.level!&&
 (f.sourceLink?f.sourceLink.documentId===b.id&&f.sourceLink.revision===links.revision&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===b.id):f.publishedFeatSourceId===b.id||!f.publishedFeatSourceId&&f.id===b.id))===true;
}
export function mediumAwareness(a:Owner,applies:boolean):NumericModifier[]{
 return applies&&owns(a,bindings.awareness)?[{source:bindings.awareness.id,type:'status',value:a.level!>=20?4:a.level!>=12?3:2}]:[];
}
export function farThrowPenalty(a:Owner,w:WeaponAttack,increments:number):number{
 return -Math.max(0,increments)*(w.isRanged&&w.traits.some(t=>/^thrown(?:(?:-|\s+)\d+(?:\s*(?:ft\.?|feet))?)?$/i.test(t.trim()))&&owns(a,bindings.farThrow)?1:2);
}
export function levelSixSaveModifiers(a:Combatant,save:string,inflicts?:readonly string[]):NumericModifier[]{
 const out:NumericModifier[]=[];
 const shield=a.shield;
 if(save==='reflex'&&owns(a,bindings.shield)&&shield&&a.shieldHeld!==false&&equipmentUsable(shield)&&a.conditions.some(c=>c.name==='Shield Raised'))
  out.push({source:bindings.shield.id,type:'circumstance',value:shield.acBonus});
 if(owns(a,bindings.pain)&&inflicts?.some(c=>['clumsy','drained','enfeebled'].includes(c.trim().toLowerCase())))out.push({source:bindings.pain.id,type:'circumstance',value:1});
 return out;
}
export function levelSixResistances(a:Combatant):{type:string;value:number}[]{
 const out:{type:string;value:number}[]=[];
 if(owns(a,bindings.pain))out.push({type:'mental',value:Math.floor(a.level/2)});
 if(owns(a,bindings.fire)&&activeClassStance(a)==='Stoked Flame Stance')out.push(...['cold','fire'].map(type=>({type,value:Math.floor(a.level/2)})));
 return out;
}
export function nocturnalDarkvision(a:Owner&Pick<Combatant,'conditions'|'vision'>):boolean{
 return a.vision==='low-light'&&owns(a,bindings.senses)&&a.conditions.some(c=>c.name==='Raging');
}
export function nocturnalScentRange(a:Owner&Pick<Combatant,'conditions'>,existing:number|undefined):number|undefined{
 const raging=a.conditions.some(c=>c.name==='Raging');
 const baseline=raging&&owns(a,bindings.acute)?Math.max(existing??0,30):existing;
 return typeof baseline==='number'&&Number.isFinite(baseline)&&baseline>0&&owns(a,bindings.senses)&&raging?Math.max(baseline,60):baseline;
}
export {bindings as levelSixClassFeatBindings};
