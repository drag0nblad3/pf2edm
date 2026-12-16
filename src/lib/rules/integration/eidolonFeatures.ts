import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
export const HALLOWED_STRIKES='class-features:hippAZGFRtFd26dd';
export const CONSTRUCT_HEART='class-features:rwPx9D4PjZhinmmH';
type Owner=Partial<Pick<Combatant,'id'|'side'|'companionKind'|'masterCombatantId'|'eidolonFeatureSourceId'|'level'>>;
function ownsEidolonFeature(actor:Owner|undefined,source:string):boolean{
 return !!actor&&actor.side==='pc'&&actor.companionKind==='eidolon'&&!!actor.masterCombatantId&&!!actor.id?.startsWith('comb-comp-')&&
 Number.isSafeInteger(actor.level)&&actor.level!>=1&&actor.level!<=20&&actor.eidolonFeatureSourceId===source;
}
export const ownsConstructHeart=(actor:Owner|undefined)=>ownsEidolonFeature(actor,CONSTRUCT_HEART);
/** Actual effect tags or reviewed outcome branches, never the attacker's
 * creature traits or the mere presence of an existing condition. */
export function constructHeartSaveModifiers(actor:Owner,traits?:readonly string[],context?:{defenseDC?:boolean;inflictedConditions?:readonly string[]}):NumericModifier[]{
 if(!ownsConstructHeart(actor)||context?.defenseDC)return [];
 const tags=(traits??[]).map(t=>t.trim().toLowerCase()),outcomes=(context?.inflictedConditions??[]).map(t=>t.trim().toLowerCase());
 if(!tags.some(t=>['death','disease','poison','spirit'].includes(t))&&!outcomes.some(t=>['fatigued','sickened'].includes(t)))return [];
 return [{source:CONSTRUCT_HEART,type:'circumstance',value:2}];
}
export function constructHeartRecoveryDC(actor:Owner|undefined,type:string,assisted=false):number{
 return type==='bleed'&&ownsConstructHeart(actor)?(assisted?5:10):15;
}

type StrikeOwner=Owner&Partial<Pick<Combatant,'weapons'>>;
type StrikeWeapon=Pick<WeaponAttack,'traits'>&Partial<Pick<WeaponAttack,'id'|'isRanged'>>;
const nativeAngelAttackIds=new Set(['eid-angel eidolon-1','eid-angel eidolon-2']);
/** Factory eidolon attacks are unarmed even when shaped like a blade and
 * older profiles omitted the unarmed trait. Verify the exact owned ID. */
export function hallowedStrike(actor:StrikeOwner|undefined,weapon:StrikeWeapon):boolean{
 return ownsEidolonFeature(actor,HALLOWED_STRIKES)&&weapon.isRanged===false&&!!weapon.id&&nativeAngelAttackIds.has(weapon.id)&&
 actor?.weapons?.filter(w=>w.id===weapon.id&&!w.isRanged).length===1&&!weapon.traits.some(t=>t.trim().toLowerCase()==='unholy');
}
export function hallowedSpiritDamage(actor:StrikeOwner,weapon:StrikeWeapon,target:Pick<Combatant,'traits'|'weaknesses'>):number{
 return hallowedStrike(actor,weapon)&&(target.traits?.some(t=>t.trim().toLowerCase()==='unholy')||
 target.weaknesses?.some(w=>w.type.trim().toLowerCase()==='holy'&&w.value>0))?1:0;
}
