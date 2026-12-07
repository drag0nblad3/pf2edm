import type {Combatant} from '../../../types/pf2e';
import {EffectRegistry} from '../core/effectRegistry';
import {registry} from './basicCombatRegistry';
import {actionIssues,conditionTransitionWeapon} from './basicCombatState';
import {createConditionTransitionHandler} from './conditionTransitions';

export const ordinaryCombatEffects = new EffectRegistry<Combatant[]>();
ordinaryCombatEffects.register(createConditionTransitionHandler(id=>registry.action(id),actionIssues,conditionTransitionWeapon));
