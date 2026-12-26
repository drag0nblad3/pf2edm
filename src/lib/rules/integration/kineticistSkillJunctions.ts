import type {Combatant,SkillKey} from '../../../types/pf2e';
import type {BlastElement} from '../../playerRules';
import {ownsFirstThresholdJunction,junctionSuppressed} from './kineticistJunctions';
import type {NumericModifier} from '../resolution/modifiers';
export const skillJunctions:Readonly<Record<BlastElement,{skill:SkillKey;feat:string;extra?:string}>>={
 air:{skill:'stealth',feat:'Experienced Smuggler'},
 earth:{skill:'athletics',feat:'Hefty Hauler'},
 fire:{skill:'intimidation',feat:'Intimidating Glare'},
 metal:{skill:'crafting',feat:'Quick Repair'},
 water:{skill:'athletics',feat:'Underwater Marauder'},
 wood:{skill:'survival',feat:'Terrain Expertise',extra:'forest'},
};

type JunctionOwner=Pick<Combatant,'id'|'side'|'className'|'level'|'feats'|'playerSubclass'|'playerSpecials'|'sourceScopedEffects'|'kineticAuraActive'|'defeated'|'currentHp'|'conditions'>;
export function kineticistSkillJunctionModifiers(actor:JunctionOwner,skill:SkillKey):NumericModifier[]{
 if(!actor.kineticAuraActive||actor.defeated||actor.currentHp<=0||actor.conditions.some(c=>c.name==='Unconscious'))return [];
 const elements=(Object.keys(skillJunctions) as BlastElement[]).filter(e=>skillJunctions[e].skill===skill&&ownsFirstThresholdJunction(actor,e,'skill')&&!junctionSuppressed(actor,e,'skill'));
 const value=actor.level>=17?3:actor.level>=10?2:1;
 return elements.map(e=>({source:'kineticist:skill-junction:'+e,type:'status',value}));
}
