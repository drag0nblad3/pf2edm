import type { CharacterSheet, SkillKey } from '../../types/pf2e';
import { explorationSkillModifier } from '../rules/exploration/untrainedImprovisation';
import { resolveCheck, type DieRoller } from '../rules/resolution/checks';

export function canParticipate(pc:CharacterSheet):boolean {
 return pc.currentHp>0 && !(pc.persistentConditions??[]).some(c=>['Unconscious','Dying','Paralyzed'].includes(c.name));
}
export function challengeModifier(pc:CharacterSheet,skill:SkillKey):number {
 return explorationSkillModifier(pc,skill);
}
export function bestChallengeActor(party:readonly CharacterSheet[],skill:SkillKey):CharacterSheet|undefined {
 return party.filter(pc=>canParticipate(pc)&&pc.skills?.[skill]).sort((a,b)=>challengeModifier(b,skill)-challengeModifier(a,skill))[0];
}
export function resolveChallengeCheck(pc:CharacterSheet,skill:SkillKey,dc:number,roll:DieRoller){
 if(!canParticipate(pc)||!pc.skills?.[skill]||!Number.isSafeInteger(dc)||dc<=0)return;
 const baseModifier=challengeModifier(pc,skill);
 if(!Number.isSafeInteger(baseModifier))return;
 return resolveCheck({baseModifier,dc},roll);
}
