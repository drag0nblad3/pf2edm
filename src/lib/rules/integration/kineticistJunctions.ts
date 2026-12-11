import type {Combatant} from '../../../types/pf2e';
import {knownKineticElements,type BlastElement} from '../../playerRules';
const damageTypes:Readonly<Record<BlastElement,readonly string[]>>={
 air:['electricity'],earth:['poison'],fire:['cold','fire'],metal:['electricity'],water:['fire'],wood:['poison'],
};
type Owner=Partial<Pick<Combatant,'className'|'side'|'level'|'kineticAuraActive'|'feats'|'playerSubclass'|'playerSpecials'>>;
/** First-threshold elemental resistance: apply the damage-type portion of
 * the archived junction only while the aura is active. Creature/effect
 * trait matching, voluntary suppression, and L17 immunity require further
 * source-context integration; do not infer them from damage labels. */
export function kineticistJunctionResistances(actor:Owner):{type:string;value:number}[]{
 if(actor.side!=='pc'||actor.className!=='Kineticist'||!actor.kineticAuraActive||
 !Number.isSafeInteger(actor.level)||actor.level!<5)return [];
 const parents=actor.feats?.filter(f=>f.category==='Feature'&&f.level===5&&f.publishedFeatSourceId==='class-features:vEiENk0IzuzRQesp')??[];
 const children=actor.feats?.filter(f=>f.category==='Feature'&&f.level===5&&f.publishedFeatSourceId==='class-features:jx70hPakuTgB3lM5')??[];
 if(parents.length!==1||children.length!==1)return [];
 const child=children[0],element=child.extra?.split(':')[1] as BlastElement|undefined;
 if(!element||!Object.hasOwn(damageTypes,element)||child.extra!=='resistance:'+element||
 !parents[0].extra?.startsWith('Expand: '+element[0].toUpperCase()+element.slice(1)+' resistance — ')||
 !knownKineticElements([actor.playerSubclass??'',...(actor.playerSpecials??[])]).includes(element))return [];
 return damageTypes[element].map(type=>({type,value:actor.level!}));
}
