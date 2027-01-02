import {MONK_STANCES,isArchetypeStance,stancesFromFeat} from '../earlyClassFeatures';
import type { ConditionName, ImportedFeat, WeaponGroup } from '../../types/pf2e';
import { featFromCompendium, lookupCompendiumFeat } from '../pf2eRulesCompendium';
import { loadResolvedRulesCache } from './resolvedCache';
import { lookupEquipment, searchEquipment } from '../equipmentCompendium';
import { isFighterWeaponGroup } from '../pf2eClassProgression';

export { resolveAncestryVision as inferAncestryVision } from '../ancestryFeatSlots';

/** Legacy import boundary: resolve exact published identity, never substrings.
 * An unknown or ambiguous record cannot grant a weapon-group mechanic. */
export function inferWeaponGroup(name:string, equipmentSourceId?:string):WeaponGroup {
  const normalize=(v:string)=>v.trim().toLowerCase().replace(/[’‘]/g,"'");
  if(equipmentSourceId){
    const item=lookupEquipment(equipmentSourceId);
    return item?.type==='weapon'&&isFighterWeaponGroup(item.group)?item.group:'other';
  }
  const label=normalize(name.replace(/^\+[1-3]\s+/,'').replace(/^(?:(?:major|greater)\s+)?striking\s+/i,''));
  if(!label)return 'other';
  const matches=searchEquipment({type:'weapon',query:label}).filter(e=>normalize(e.n)===label);
  const groups=new Set(matches.map(e=>e.group));
  const group=[...groups][0];
  return groups.size===1&&isFighterWeaponGroup(group)?group:'other';
}

/**
 * Weapon critical specialization effects (Player Core / Foundry PF2e remaster text).
 * Only creatures with a critical specialization feature get these (see Combatant.hasCritSpecialization).
 * Saves are against the attacker's class DC; "until the start of your next turn" effects expire on the attacker's clock.
 */
export interface CritSpecEffect {
  label: string;
  condition?: ConditionName;
  conditionValue?: number;
  /** Save the target can attempt against the attacker's class DC to avoid the condition. */
  saveType?: 'fortitude' | 'reflex';
  /** How long the condition lasts on the attacker's clock. */
  until?: 'startOfYourNextTurn' | 'endOfYourNextTurn';
  extraDamagePerDie?: number;
  bleedDice?: string;
  /** Forced movement away from the attacker, in feet. */
  pushFt?: number;
  /** Axe: damage equal to the weapon dice rolled, to another creature adjacent to the target. */
  splashToAdjacent?: boolean;
  /** Bow: only if the target is adjacent to a surface. */
  needsAdjacentSurface?: boolean;
}

export function getCritSpecDescription(group: WeaponGroup): CritSpecEffect {
  switch (group) {
    case 'sword':
      return { label: 'Sword: target is Off-Guard until the start of your next turn.', condition: 'Off-Guard', until: 'startOfYourNextTurn' };
    case 'hammer':
      return { label: 'Hammer: target falls Prone unless it succeeds at a Fortitude save.', condition: 'Prone', saveType: 'fortitude' };
    case 'flail':
      return { label: 'Flail: target falls Prone unless it succeeds at a Reflex save.', condition: 'Prone', saveType: 'reflex' };
    case 'knife':
      return { label: 'Knife: target takes 1d6 persistent bleed.', bleedDice: '1d6' };
    case 'dart':
      return { label: 'Dart: target takes 1d6 persistent bleed.', bleedDice: '1d6' };
    case 'spear':
      return { label: 'Spear: target is Clumsy 1 until the start of your next turn.', condition: 'Clumsy', conditionValue: 1, until: 'startOfYourNextTurn' };
    case 'pick':
      return { label: 'Pick: +2 damage per weapon damage die.', extraDamagePerDie: 2 };
    case 'bow':
    case 'crossbow':
      return { label: 'Bow: if next to a surface, the target is pinned (Immobilized until it pulls the missile free).', condition: 'Immobilized', needsAdjacentSurface: true };
    case 'brawling':
      return { label: 'Brawling: target is Slowed 1 until the end of your next turn unless it succeeds at a Fortitude save.', condition: 'Slowed', conditionValue: 1, saveType: 'fortitude', until: 'endOfYourNextTurn' };
    case 'club':
      return { label: 'Club: target is knocked up to 10 ft away.', pushFt: 10 };
    case 'polearm':
      return { label: 'Polearm: target is moved 5 ft.', pushFt: 5 };
    case 'shield':
      return { label: 'Shield: target is knocked back 5 ft.', pushFt: 5 };
    case 'axe':
      return { label: 'Axe: an adjacent creature takes damage equal to the weapon dice rolled.', splashToAdjacent: true };
    case 'firearm':
    case 'sling':
      return { label: `${group === 'sling' ? 'Sling' : 'Firearm'}: target is Stunned 1 unless it succeeds at a Fortitude save.`, condition: 'Stunned', conditionValue: 1, saveType: 'fortitude' };
    default:
      return { label: '' };
  }
}

/**
 * Classifies ALL official PF2e Remastered & splatbook feats into executable combat metadata
 * while guaranteeing every single imported feat is preserved.
 */
function classifyFeatDisplay(
  name: string,
  category: ImportedFeat['category'],
  level: number,
  extra?: string
): ImportedFeat {
  const norm = name.trim().toLowerCase();
  const id = `feat-${norm.replace(/[^a-z0-9]/g, '_')}-${level}`;
  // Native action binding takes precedence over a previously cached manual rule.
  if(norm.replace(/’/g,"'")==="hunter's aim"&&category==='Class'){
    const hit=lookupCompendiumFeat(name);
    return {id,name,category,level,extra,actions:2,summary:'Ranged Strike against hunted prey; +2 circumstance to hit; ignores concealment and lesser cover.',
      combatActionKey:'hunters_aim',ruleStatus:'automated',rulesText:hit?.d,traits:hit?.t,prerequisites:hit?.pre,sourceBook:hit?.src};
  }
  // Bind the newer native stance definitions before stale generated metadata.
  const stance=category==='Class'?Object.entries(MONK_STANCES).find(([label])=>label.toLowerCase()===norm&&['gorilla stance','reflective ripple stance','flood stance','rain of embers stance','stumbling stance','rushing goat stance','twisting petal stance','stoked flame stance','jellyfish stance'].includes(norm)):undefined;
  if(stance){
    const source=lookupCompendiumFeat(name),attack=stance[1].attack!;
    return {id,name,category,level,extra,actions:1,summary:`Enter stance to use ${attack.name} (1d${attack.die} ${attack.damageType}); see stance rules for additional benefits.`,rulesText:source?.d,traits:source?.t,prerequisites:source?.pre,sourceBook:source?.src,combatActionKey:'class_stance',ruleStatus:'resolved'};
  }
  const granted=category==='Class'||category==='Archetype'?stancesFromFeat(name).filter(s=>s.toLowerCase()!==norm):[];
  if(granted.length){
    const source=lookupCompendiumFeat(name);
    return {id,name,category,level,extra,actions:1,summary:granted.map(s=>{const a=MONK_STANCES[s as keyof typeof MONK_STANCES].attack!;return s+': only '+a.name.toLowerCase()+' Strikes (1d'+a.die+' '+a.damageType+', '+a.traits.filter(t=>t!=='Unarmed').join(', ').toLowerCase()+').';}).join(' '),rulesText:source?.d,traits:source?.t,prerequisites:source?.pre,sourceBook:source?.src,combatActionKey:'class_stance',ruleStatus:'resolved'};
  }
  if((category==='Class'||category==='Archetype')&&isArchetypeStance(name)){
    const source=lookupCompendiumFeat(name);
    return {id,name,category,level,extra,actions:1,summary:name==='Golden Erinys Stance'?"Stance: fury's fang Strikes (1d6 P, agile, backstabber, finesse, forceful); critical melee piercing Strikes leave the target sickened 1.":'Stance: +1 fire damage on your first unarmed or knuckle duster Strike each turn; a critical Shove pushes 5 feet farther.',rulesText:source?.d,traits:source?.t,prerequisites:source?.pre,sourceBook:source?.src,combatActionKey:'class_stance',ruleStatus:'resolved'};
  }
  if(category==='Class'&&['wolf drag','one-inch punch','tiger slash','gorilla pound'].includes(norm)){
    const source=lookupCompendiumFeat(name);
    return {id,name,category,level,extra,actions:norm==='gorilla pound'?1:2,summary:norm==='gorilla pound'?'Demoralize, then gorilla slam Strike with circumstance damage equal to triple the target’s Frightened value.':norm==='wolf drag'?'Wolf jaw Strike gains fatal d12 and knocks target prone on hit.':norm==='one-inch punch'?'Two or three actions for a single Strike with scaling extra weapon damage dice.':'Tiger claw Strike gains extra weapon dice and adds Strength to critical bleed. Optional push requires manual adjudication.',rulesText:source?.d,traits:source?.t,prerequisites:source?.pre,sourceBook:source?.src,combatActionKey:'monk_strike',ruleStatus:'resolved'};
  }
  if(category==='Class'&&(norm==='mountain stronghold'||norm==='tributary circulation')){
    const source=lookupCompendiumFeat(name);
    return {id,name,category,level,extra,actions:1,summary:norm==='mountain stronghold'?'+2 circumstance AC until your next turn; Mountain Stance Dex cap becomes +1.':'Spend 1 action for +2 circumstance to Will and poison saves; 2 actions also attempt DC 10 persistent poison recovery.',rulesText:source?.d,traits:source?.t,prerequisites:source?.pre,sourceBook:source?.src,combatActionKey:'monk_defense',ruleStatus:'resolved'};
  }
  const cache = loadResolvedRulesCache();
  const cached = cache.feats[norm];

  // Explicit live executor takes priority over older generated cache metadata.
  if (norm==='shake it off'&&category==='Class') {
    const source=lookupCompendiumFeat(name);
    return {id,name,category,level,extra,actions:1,summary:'While raging, reduce Frightened 1 and attempt to reduce Sickened using its original DC.',rulesText:source?.d,traits:source?.t,prerequisites:source?.pre,sourceBook:source?.src,combatActionKey:'shake_it_off',ruleStatus:'automated'};
  }
  if (norm==='furious finish'&&category==='Class') {
    const source=lookupCompendiumFeat(name);
    return {id,name,category,level,extra,actions:1,summary:'Strike with a circumstance damage bonus equal to remaining Rage rounds, then end Rage and become Fatigued.',rulesText:source?.d,traits:source?.t,prerequisites:source?.pre,sourceBook:source?.src,combatActionKey:'furious_finish',ruleStatus:'automated'};
  }
  if (norm==='moment of clarity'&&category==='Class') {
    const source=lookupCompendiumFeat(name);
    return {id,name,category,level,extra,actions:1,summary:'While raging, permit concentrate actions until the end of this turn.',rulesText:source?.d,traits:source?.t,prerequisites:source?.pre,sourceBook:source?.src,combatActionKey:'moment_of_clarity',ruleStatus:'automated'};
  }
  if(norm==='fascinating performance'&&(category==='Skill'||category==='General')){
    const source=lookupCompendiumFeat(name);
    return {id,name,category,level,extra,actions:1,summary:'Perform against Will DC; critical success fascinates for 1 round in combat, with incapacitation. Focused Fascination permits single-target success. Board selects one observer.',rulesText:source?.d,traits:source?.t,prerequisites:source?.pre,sourceBook:source?.src,combatActionKey:'fascinating_performance',ruleStatus:'resolved'};
  }
  if(norm==='no cause for alarm'&&category==='Skill'){
    const source=lookupCompendiumFeat(name);
    return {id,name,category,level,extra,actions:3,summary:'Diplomacy vs Will DC of frightened creatures within 10 feet; reduce Frightened by 1 on success, 2 on critical success; one-hour immunity.',rulesText:source?.d,traits:source?.t,prerequisites:source?.pre,sourceBook:source?.src,combatActionKey:'no_cause_for_alarm',ruleStatus:'resolved'};
  }
  if(norm==='dirty trick'&&category==='Skill'){
    const source=lookupCompendiumFeat(name);
    return {id,name,category,level,extra,actions:1,summary:'Free hand: Thievery vs Reflex DC; Clumsy 1 for one round (critical success until Interact), critical failure Prone. Manipulate reaction windows not yet integrated.',rulesText:source?.d,traits:source?.t,prerequisites:source?.pre,sourceBook:source?.src,combatActionKey:'dirty_trick',ruleStatus:'resolved'};
  }
  if(norm==='disturbing knowledge'&&category==='Skill'){
    const source=lookupCompendiumFeat(name);
    return {id,name,category,level,extra,actions:2,summary:'Occultism vs enemy Will DC within 30 ft; frightened 1 on success, also confused for 1 round on critical success; self frightened 1 on critical failure. 24-hour immunity. Native legendary multi-target, board single selection.',rulesText:source?.d,traits:source?.t,prerequisites:source?.pre,sourceBook:source?.src,combatActionKey:'disturbing_knowledge',ruleStatus:'resolved'};
  }
  if(norm==='bon mot'&&(category==='Skill'||category==='General')){
    const source=lookupCompendiumFeat(name);
    return {id,name,category,level,extra,actions:1,summary:'Diplomacy vs Will DC: target takes a −2 status penalty to Perception and Will saves for 1 minute (−3 on critical success). Early retorts require adjudication.',rulesText:source?.d,traits:source?.t,prerequisites:source?.pre,sourceBook:source?.src,combatActionKey:'bon_mot',ruleStatus:'resolved'};
  }
  if (norm==='goblin song'&&category==='Ancestry') {
    const source=lookupCompendiumFeat(name);
    return {id,name,category,level,extra,actions:1,summary:'Performance vs Will DC of 1–8 foes within 30 ft: −1 status penalty to Perception and Will saves (1 round, or 1 minute on crit).',rulesText:source?.d,traits:source?.t,prerequisites:source?.pre,sourceBook:source?.src,combatActionKey:'goblin_song',ruleStatus:'automated'};
  }
  if (norm==='catfolk dance'&&category==='Ancestry') {
    const source=lookupCompendiumFeat(name);
    return {id,name,category,level,extra,actions:1,summary:'Acrobatics vs adjacent creature’s Reflex DC: −2 circumstance to Reflex saves (and Off-Guard on crit) until your next turn starts.',rulesText:source?.d,traits:source?.t,prerequisites:source?.pre,sourceBook:source?.src,combatActionKey:'catfolk_dance',ruleStatus:'automated'};
  }
  if (norm==='grasping reach'&&category==='Ancestry') {
    const source=lookupCompendiumFeat(name);
    return {id,name,category,level,extra,actions:1,summary:'Interact: toggle extended 10-ft reach on a two-handed non-reach melee weapon (d6+), reducing its damage die by 1 step.',rulesText:source?.d,traits:source?.t,prerequisites:source?.pre,sourceBook:source?.src,combatActionKey:'grasping_reach',ruleStatus:'automated'};
  }
  if (norm==='scamper'&&category==='Ancestry') {
    const source=lookupCompendiumFeat(name);
    return {id,name,category,level,extra,actions:1,summary:'While adjacent to an enemy, Stride with +5 ft status Speed and +2 circumstance AC vs movement reactions; end non-adjacent to enemies.',rulesText:source?.d,traits:source?.t,prerequisites:source?.pre,sourceBook:source?.src,combatActionKey:'scamper',ruleStatus:'automated'};
  }
  if (cached) {
    return {
      id,
      name,
      category,
      level,
      extra,
      actions: cached.actions ?? 'passive',
      summary: cached.summary ?? `${category} Feat (Level ${level})`,
      combatActionKey: cached.combatActionKey,
      customRule: cached.customRule,
      ruleStatus: cached.ruleStatus ?? 'resolved',
    };
  }

  const knownMap: Record<
    string,
    {
      actions: ImportedFeat['actions'];
      summary: string;
      combatActionKey?: ImportedFeat['combatActionKey'];
    }
  > = {
    'reactive strike': { actions: 'reaction', summary: 'Strike an adjacent foe who uses a manipulate/move action or ranged attack.', combatActionKey: 'reactive_strike' },
    'attack of opportunity': { actions: 'reaction', summary: 'Strike an adjacent foe who uses a manipulate/move action or ranged attack.', combatActionKey: 'reactive_strike' },
    'shield block': { actions: 'reaction', summary: 'Reduce physical hit damage by your raised shield’s Hardness.', combatActionKey: 'shield_block' },
    'nimble dodge': { actions: 'reaction', summary: 'Gain +2 circumstance bonus to AC against a triggering attack.', combatActionKey: 'nimble_dodge' },
    "champion's aura": { actions: 1, summary: 'Suppress or resume your 15-foot Champion aura (concentrate).', combatActionKey: 'champion_aura' },
    'champion’s aura': { actions: 1, summary: 'Suppress or resume your 15-foot Champion aura (concentrate).', combatActionKey: 'champion_aura' },
    'retributive strike': { actions: 'reaction', summary: 'Champion’s Reaction: Reduce damage to an ally within 15 ft and Strike the attacker.', combatActionKey: 'champions_reaction' },
    'glimpse of redemption': { actions: 'reaction', summary: 'Champion’s Reaction: Reduce damage to an ally within 15 ft and Enfeeble 2 the foe.', combatActionKey: 'champions_reaction' },
    'sudden charge': { actions: 2, summary: 'Stride twice (up to double Speed) and make a melee Strike.', combatActionKey: 'sudden_charge' },
    'point blank stance': { actions: 1, summary: 'While wielding a ranged weapon, ignore Volley penalties or gain +2 circumstance damage within the first increment with non-Volley weapons.', combatActionKey: 'point_blank_stance' },
    'lunge': { actions: 1, summary: 'Strike with a melee weapon at +5 ft reach. Disarm, Shove, and Trip alternatives require manual adjudication.', combatActionKey: 'lunge_strike' },
    'snagging strike': { actions: 1, summary: 'Strike with a free hand; on hit the target is Off-Guard until your next turn starts or it leaves hand reach.', combatActionKey: 'snagging_strike' },
    'everstand stance': { actions: 1, summary: 'Stance: hold your shield in both hands, increase shield boss/spikes damage die one step and gain +2 Shield Block Hardness.', combatActionKey: 'everstand_stance' },
    'agile shield grip': { actions: 1, summary: 'Toggle a one-handed shield attachment grip: d4 damage die and agile trait while active.', combatActionKey: 'agile_shield_grip' },
    'devoted guardian': { actions: 1, summary: 'Immediately after Raise a Shield, choose an adjacent ally. Grants +1 circumstance AC (+2 with a tower shield) while adjacent and your shield remains raised.', combatActionKey: 'devoted_guardian' },
    'lightning swap': { actions: 1, summary: 'Flourish: switch to a chosen legal weapon/shield loadout with one action (Strikes tab). Uses the native Interact reaction window.', combatActionKey: 'lightning_swap' },
    'united assault': { actions: 1, summary: 'Flourish: Strike with +1 circumstance damage per distinct other creature that dealt attributed damage to the target since its last turn ended (maximum +4). Unattributed damage is manual.', combatActionKey: 'united_assault' },
    'combat assessment': { actions: 1, summary: 'Melee Strike; on hit optionally Recall Knowledge for no extra action, with +2 circumstance on a critical hit. Hit or miss, the target is then immune for 1 day.', combatActionKey: 'combat_assessment' },
    'brutish shove': { actions: 1, summary: 'Press: Strike with a two-handed melee grip. Off-Guard through the end of your turn on ordinary failure or a hit against a creature no larger than you; on that hit the target is also Shoved 5 feet (up to 10 on a critical hit), and you may follow without triggering reactions.', combatActionKey: 'brutish_shove' },
    'dragging strike': { actions: 1, summary: 'Press: melee Strike. Off-Guard through the end of your turn on ordinary failure or a hit against a creature no larger than you. On that hit the target is pulled 5 feet toward you while you step back the same distance, without triggering reactions.', combatActionKey: 'dragging_strike' },
    'sleek reposition': { actions: 1, summary: 'Press: Strike with a finesse weapon or polearm. On a hit against a creature no larger than you, Reposition it 5 feet (10 on a critical hit) within your reach; on a failure it is Off-Guard until the end of your turn.', combatActionKey: 'sleek_reposition' },
    'combat grab': { actions: 1, summary: 'Press: melee Strike with a free hand; on hit, Grabbed until the end of your next turn or Escape. Native holds reserve a hand; overlapping existing holds require manual adjudication.', combatActionKey: 'combat_grab' },
    'assisting shot': { actions: 1, summary: 'Press: ranged Strike; on hit, the next other creature making a native Strike against the target gains +1 circumstance (+2 on a critical hit) before your next turn. Other attacks require manual adjudication.', combatActionKey: 'assisting_shot' },
    'exacting strike': { actions: 1, summary: 'Press: Strike; on an ordinary failure, this attack does not advance MAP.', combatActionKey: 'exacting_strike' },
    'dueling parry': { actions: 1, summary: '+2 circumstance AC until your next turn while wielding one one-handed melee weapon and nothing else.', combatActionKey: 'dueling_parry' },
    'vicious swing': { actions: 2, summary: 'Make a melee Strike adding +1 weapon damage die (+2 at level 10). Counts as 2 attacks for MAP.', combatActionKey: 'vicious_swing' },
    'power attack': { actions: 2, summary: 'Make a melee Strike adding +1 weapon damage die. Counts as 2 attacks for MAP.', combatActionKey: 'vicious_swing' },
    'twin feint': { actions: 2, summary: 'Strike with each of two melee weapons against one target; the second Strike treats the target as off-guard.', combatActionKey: 'twin_feint' },
    'double slice': { actions: 2, summary: 'Make two melee Strikes at your current MAP (combine damage vs resistances).', combatActionKey: 'double_slice' },
    'disarming assault': { actions: 1, summary: 'While raging, make a melee Strike; if it hits, you can attempt to Disarm that creature.', combatActionKey: 'disarming_assault' },
    'slam down': { actions: 2, summary: 'Make a melee Strike; if it hits and deals damage, you can Trip that creature at the same multiple attack penalty.', combatActionKey: 'slam_down' },
    'knockdown': { actions: 2, summary: 'Make a melee Strike; if it hits and deals damage, you can Trip that creature at the same multiple attack penalty.', combatActionKey: 'slam_down' },
    'intimidating strike': { actions: 2, summary: 'Make a melee Strike that inflicts Frightened 1 on hit (Frightened 2 on crit).', combatActionKey: 'intimidating_strike' },
    'rage': { actions: 1, summary: 'Gain temp HP and bonus melee damage with no AC penalty. Quick-Tempered can activate Rage on initiative.', combatActionKey: 'rage' },
    'hunt prey': { actions: 1, summary: 'Designate a visible foe as your Hunted Prey to activate your Ranger Edge.', combatActionKey: 'hunt_prey' },
    'rebounding toss': { actions: 2, summary: 'Flourish: ranged Strike with a held thrown weapon; on a hit it rebounds for a second Strike against another enemy within 10 feet of the first target. MAP increases only after both.', combatActionKey: 'rebounding_toss' },
    'hunted shot': { actions: 1, summary: 'Make two Strikes against your Hunted Prey with a reload 0 ranged weapon.', combatActionKey: 'hunted_shot' },
    'twin takedown': { actions: 1, summary: 'Make two melee Strikes against your Hunted Prey.', combatActionKey: 'hunted_shot' },
    'flurry of blows': { actions: 1, summary: 'Make two unarmed Strikes for 1 action (MAP applies normally).', combatActionKey: 'flurry_of_blows' },
    'confident finisher': { actions: 1, summary: 'Finisher: Strike with Precise Strike dice (2d6 at 1st); on a failure, deal half that precision damage. Spends panache.', combatActionKey: 'confident_finisher' },
    'arcane cascade': { actions: 1, summary: 'Stance: melee Strikes deal 1 extra force damage and are magical; resistance 1 to spells (2 at 7th level).', combatActionKey: 'class_stance' },
    'shooting stars stance': { actions: 1, summary: 'Stance: shuriken can be used with monk feats and abilities that normally require unarmed attacks (Flurry of Blows).', combatActionKey: 'class_stance' },
    'mountain stance': { actions: 1, summary: 'Stance (unarmored): only falling stone Strikes (1d8 B, forceful); +4 item AC, Dex cap +0, −5 ft Speed.', combatActionKey: 'class_stance' },
    'tiger stance': { actions: 1, summary: 'Stance (unarmored): tiger claw Strikes (1d8 S, agile, finesse); crit inflicts 1d4 persistent bleed.', combatActionKey: 'class_stance' },
    'crane stance': { actions: 1, summary: 'Stance (unarmored): +1 circumstance AC; only crane wing Strikes (1d6 B, agile, finesse).', combatActionKey: 'class_stance' },
    'dragon stance': { actions: 1, summary: 'Stance (unarmored): dragon tail Strikes (1d10 B, backswing); ignore the first difficult square when Striding.', combatActionKey: 'class_stance' },
    'wolf stance': { actions: 1, summary: 'Stance (unarmored): wolf jaw Strikes (1d8 P, agile, backstabber, finesse; trip while flanking).', combatActionKey: 'class_stance' },
    'cobra stance': { actions: 1, summary: 'Stance (unarmored): only cobra fang Strikes (1d4 P, agile, deadly d10, finesse, venomous); +1 circumstance to Fortitude saves and DC; poison resistance half level.', combatActionKey: 'class_stance' },
    'spell swipe': { actions: 3, summary: 'Spellstrike two adjacent foes with separate melee Strikes at the same MAP.', combatActionKey: 'spell_swipe' },
    'expansive spellstrike': { actions: 2, summary: 'Use Spellstrike to deliver a burst, cone or line around the struck creature.', combatActionKey: 'expansive_spellstrike' },
    'spellstrike': { actions: 2, summary: 'Channel a spell attack directly through a melee weapon Strike.', combatActionKey: 'spellstrike' },
    'elemental blast': { actions: 1, summary: 'Kineticist impulse attack (1◆ or 2◆ adding CON modifier to damage).', combatActionKey: 'elemental_blast' },
    'exploit vulnerability': { actions: 1, summary: 'Esoteric Lore vs target DC: trigger target’s highest weakness or personal antithesis.', combatActionKey: 'exploit_vulnerability' },
    'devise a stratagem': { actions: 1, summary: 'Pre-roll d20 for your next Strike against the chosen target this turn.', combatActionKey: 'devise_stratagem' },
    'regurgitate mutagen': { actions: 1, summary: 'Requires an active mutagen: a creature within 30 feet takes 1d6 acid per 2 levels (basic Reflex vs class DC; sickened 1, or 2 on a critical failure), then the mutagen ends.', combatActionKey: 'regurgitate_mutagen' },
    'revivifying mutagen': { actions: 1, summary: 'Requires an active mutagen: regain 1d6 HP per 2 levels, then the mutagen ends.', combatActionKey: 'revivifying_mutagen' },
    'battle medicine': { actions: 1, summary: 'Medicine DC 15/20 to heal an adjacent ally 2d8 / 2d8+10 HP once per day.', combatActionKey: 'battle_medicine' },
    'lay on hands': { actions: 1, summary: 'Focus spell healing 6 HP per rank and granting +2 status AC for 1 round.', combatActionKey: 'lay_on_hands' },
    'reach spell': { actions: 1, summary: 'Spellshape: Increase the range of your next spell this turn by 30 ft.', combatActionKey: 'reach_spell' },
    'spiritual expansion spell': { actions: 1, summary: 'Spellshape: Your next burst, cone or line spell with no duration covers a larger area, or your next lasting emanation spell that is an aura spreads 5 feet farther while your primary apparition is dedicated to it.', combatActionKey: 'widen_spell' },
    'grasping spirits spell': { actions: 1, summary: 'Spellshape, once per 10 minutes: your next spell on one creature reaches 30 feet farther, and the creature is pulled up to 30 feet toward you if it fails a Fortitude save.', combatActionKey: 'grasping_spirits_spell' },
    'melodious spell': { actions: 1, summary: 'Spellshape: Your next spell gains subtle; its effects can still be noticed.', combatActionKey: 'melodious_spell' },
    'conceal spell': { actions: 1, summary: 'Spellshape: Your next spell gains subtle; its effects can still be noticed.', combatActionKey: 'conceal_spell' },
    'poison weapon': { actions: 1, summary: 'Apply an injury poison to a wielded weapon, drawing it with a free hand. Each day you also have one simple injury poison per level: 1d4 poison damage, no save.', combatActionKey: 'poison_weapon' },
    'knowledge of shapes': { actions: 'free', summary: 'Cursebound: use Reach Spell or Widen Spell as a free action on your next spell.', combatActionKey: 'knowledge_of_shapes' },
    'restorative strike': { actions: 2, summary: 'Heal yourself with a 1-action Heal or Harm that has no manipulate trait, then make a melee Strike (+1 status with your deity’s favored weapon). On a hit, a second willing creature next to the target regains the same Hit Points.', combatActionKey: 'restorative_strike' },
    'divine infusion': { actions: 1, summary: 'Spellshape: the one creature your next Heal or Harm restores deals an extra 1d6 vitality (heal) or void (harm) damage with melee Strikes until the end of its next turn; 2d6 at spell rank 5, 3d6 at rank 8.', combatActionKey: 'divine_infusion' },
    'cast down': { actions: 1, summary: 'Spellshape: if your next Heal or Harm damages one creature, it is knocked Prone (and takes a -10-foot status penalty to Speed for 1 minute on a critical failure).', combatActionKey: 'cast_down' },
    'heroic recovery': { actions: 1, summary: 'Spellshape: if your next Heal restores one living creature, it stands up and gains +1 status to attack and damage rolls and +5 feet to Speeds until your next turn starts.', combatActionKey: 'heroic_recovery' },
    'defensive recovery': { actions: 1, summary: 'Spellshape: one creature your next Heal or Harm restores gains a +2 status bonus to AC and saves for 1 round.', combatActionKey: 'defensive_recovery' },
    'martyr': { actions: 1, summary: 'Spellshape: if your next Heal or Harm restores one ally, you lose 1d8 Hit Points per spell rank, which nothing can reduce, and the ally regains that many more.', combatActionKey: 'martyr' },
    'snowdrift spell': { actions: 1, summary: 'Spellshape: your next air, water or cold spell buries the ground under and around one creature it affects in snow: difficult terrain until your next turn starts.', combatActionKey: 'snowdrift_spell' },
    'blessed spell': { actions: 1, summary: 'Spellshape, once per 10 minutes: if your next spell uses a slot and targets one ally, also attempt to counteract a condition your Mercy could remove.', combatActionKey: 'blessed_spell' },
    'tender ministrations': { actions: 1, summary: 'Spellshape: your next non-cantrip spell on a single creature also lowers its frightened value by 1.', combatActionKey: 'tender_ministrations' },
    'in tune': { actions: 1, summary: 'Spellshape: the emanation of your next composition spreads from a willing ally within 60 feet instead of you.', combatActionKey: 'in_tune' },
    'elemental defense': { actions: 1, summary: 'Spellshape: your next spell with an element trait gives you resistance to that element equal to twice its rank until your next turn starts.', combatActionKey: 'elemental_defense' },
    'current spell': { actions: 1, summary: 'Spellshape: if your next spell has the air or water trait, +1 circumstance to AC (+2 against ranged attacks) and to saves against that element until your next turn starts.', combatActionKey: 'current_spell' },
    'knockback spell': { actions: 1, summary: 'Spellshape: your next area spell with no duration also pushes whoever fails its Reflex or Fortitude save 5 feet, or 10 feet on a critical failure.', combatActionKey: 'knockback_spell' },
    'safeguard spell': { actions: 1, summary: 'Spellshape: if your next spell has an area, it leaves you alone even when you are inside.', combatActionKey: 'safeguard_spell' },
    'split shot': { actions: 1, summary: 'Spellshape: your next ranged spell attack against one creature also attacks a second creature in range for half damage.', combatActionKey: 'split_shot' },
    'elaborate flourish': { actions: 1, summary: 'Spellshape: creatures take a -2 circumstance penalty to identify or counter your next spell.', combatActionKey: 'elaborate_flourish' },
    'vampiric spell': { actions: 1, summary: 'Spellshape: your next damaging spell gives you temporary Hit Points equal to half the damage its most damaged creature takes.', combatActionKey: 'vampiric_spell' },
    'widen spell': { actions: 1, summary: 'Spellshape: Increase the area of your next instantaneous burst, cone or line.', combatActionKey: 'widen_spell' },
    'bleed out': { actions: 1, summary: 'Requirement: your most recent action cast a non-cantrip spell that granted you blood magic. Ranged spell attack within 60 feet; persistent bleed equal to that spell\'s rank.', combatActionKey: 'bleed_out' },
    'desperate prayer': { actions: 'free', summary: 'Once per day, when you begin your turn with no Focus Points: gain 1 Focus Point for a devotion spell, lost at the end of this turn.', combatActionKey: 'desperate_prayer' },
    'even the odds': { actions: 'free', summary: 'Once per 10 minutes, when your turn begins while you are flanked: gain panache until the end of your turn.', combatActionKey: 'even_the_odds' },
    'incredible aim': { actions: 2, summary: "Concentrate. Ranged weapon Strike with a +2 circumstance bonus to the attack roll that ignores the target's Concealed condition.", combatActionKey: 'incredible_aim' },
    "sniper's aim": { actions: 2, summary: "Concentrate. Ranged weapon Strike with a +2 circumstance bonus to the attack roll that ignores the target's concealment and your kickback penalty.", combatActionKey: 'snipers_aim' },
    "archer's aim": { actions: 2, summary: "Concentrate. Bow or crossbow Strike with a +2 circumstance bonus to the attack roll that ignores the Concealed condition; the flat check against a hidden target is DC 5.", combatActionKey: 'archers_aim' },
    'deadly aim': { actions: 1, summary: 'Flourish. Ranged Strike against your hunted prey with a -2 circumstance penalty to the attack roll and a +4 circumstance bonus to damage (+6 at 11th level, +8 at 15th).', combatActionKey: 'deadly_aim' },
    'hell-lancer shot': { actions: 2, summary: 'Firearm Strike against a fiend that ignores its Concealed condition and lesser cover, with a circumstance bonus to damage equal to twice the number of weapon damage dice; counts as two attacks for the multiple attack penalty.', combatActionKey: 'hell_lancer_shot' },
    'blessed sentinel': { actions: 2, summary: 'Flourish. Holy weapon Strike that deals an extra 1d4 spirit damage, or 2d4 against a fiend; counts as two attacks for the multiple attack penalty.', combatActionKey: 'blessed_sentinel' },
    'enchanting shot': { actions: 2, summary: 'Bow or crossbow Strike that deals an extra 2d6 mental damage (3d6 with greater striking, 4d6 with major striking); a critical hit also makes the target stunned 1.', combatActionKey: 'enchanting_shot' },
    'grudge strike': { actions: 2, summary: 'Requires an apparition that grants Heraldry or Underworld Lore. Melee Strike with a +2 circumstance bonus to the attack roll and an extra 2d6 void damage, or vitality damage against undead and creatures with void healing.', combatActionKey: 'grudge_strike' },
    'head stomp': { actions: 1, summary: 'Unarmed melee Strike against a prone target; a hit makes it stupefied 1 (2 on a critical hit) and off-guard until the end of your next turn.', combatActionKey: 'head_stomp' },
    'dual-handed assault': { actions: 1, summary: 'Flourish. Strike with a one-handed melee weapon using your free hand too: the damage die increases one step, or with two-hand the two-hand die plus a bonus equal to the number of damage dice.', combatActionKey: 'dual_handed_assault' },
    'piercing doom': { actions: 2, summary: 'Requires doomed 2 or greater. Melee Strike; a hit deals an extra 1d10 void damage and lowers your doomed value by 1.', combatActionKey: 'piercing_doom' },
    'perfect finisher': { actions: 1, summary: 'Finisher. Strike, rolling the attack roll twice and using the better result.', combatActionKey: 'perfect_finisher' },
    'twirling throw': { actions: 1, summary: 'Finisher. Thrown weapon Strike ignoring the penalty for the second and third range increments; Precise Strike dice apply only within the first increment.', combatActionKey: 'twirling_throw' },
    'oversized throw': { actions: 2, summary: 'Rage. With a free hand, hurl a piece of your surroundings: a ranged Strike for 1d10 bludgeoning (2d10 with weapon specialization, 3d10 with greater), thrown, range increment 20 feet.', combatActionKey: 'oversized_throw' },
    'impaling finisher': { actions: 1, summary: 'Finisher. One bludgeoning or piercing melee attack compared to the AC of a foe adjacent to you and the foe directly behind it; one damage roll. Counts as two attacks for the multiple attack penalty.', combatActionKey: 'impaling_finisher' },
    'swipe': { actions: 2, summary: 'Flourish. One melee attack roll compared to the AC of two adjacent enemies in reach; counts as two attacks for the multiple attack penalty.', combatActionKey: 'swipe' },
    'double shot': { actions: 2, summary: 'Flourish. Two Strikes with a reload 0 ranged weapon against two different targets, each at -2; the multiple attack penalty increases only after both.', combatActionKey: 'double_shot' },
    'quick reversal': { actions: 1, summary: 'Flourish, press. While flanked by two enemies: melee Strike one, then Strike the other at the same multiple attack penalty; the second Strike does not count toward it.', combatActionKey: 'quick_reversal' },
    'sympathetic strike': { actions: 1, summary: "Once per round: unarmed Strike with a witch's armament; on a hit the target takes a -1 circumstance penalty (-2 on a critical hit) to saves against your hexes until your next turn starts.", combatActionKey: 'sympathetic_strike' },
    'bespell strikes': { actions: 'free', summary: 'Once per turn, right after casting a non-cantrip spell: one weapon or unarmed attack deals an extra 1d6 force damage (or the spell\'s damage type) until the end of your turn.', combatActionKey: 'bespell_strikes' },
    'raise symbol': { actions: 1, summary: 'Wielding a religious symbol: +2 circumstance bonus to saves until your next turn; a success against vitality or void becomes a critical success.', combatActionKey: 'raise_symbol' },
    'person of interest': { actions: 1, summary: 'Mark a creature you can see outside your investigation; for 1 minute you can Devise a Stratagem against it as a free action.', combatActionKey: 'person_of_interest' },
    'anoint ally': { actions: 1, summary: 'Place a blood rune on an adjacent ally for 1 minute. You can grant your blood magic self effects to that ally instead.', combatActionKey: 'anoint_ally' },
    'nonlethal spell': { actions: 1, summary: 'Spellshape: Your next damaging spell (not death or void) gains the nonlethal trait.', combatActionKey: 'nonlethal_spell' },
    'energy ablation': { actions: 1, summary: 'Spellshape: If your next spell deals energy damage, gain resistance equal to its rank to that energy until the end of your next turn.', combatActionKey: 'energy_ablation' },
    'toughness': { actions: 'passive', summary: '+1 HP per level and Recovery Check DC reduced to 9 + Dying.' },
    'cat fall': { actions: 'passive', summary: 'Treat falls as 10–50 ft shorter depending on Acrobatics proficiency.' },
    'gang up': { actions: 'passive', summary: 'Target is Off-Guard to your melee attacks whenever any ally threatens it.' },
    'mobility': { actions: 'passive', summary: 'Striding half your Speed or less does not trigger reactions.' },
    'bravery': { actions: 'passive', summary: '+1 status bonus vs fear; reduce Frightened value by 1.' },
    'healing hands': { actions: 'passive', summary: 'Your Heal spells roll d10s instead of d8s.' },
    'harming hands': { actions: 'passive', summary: 'Your Harm spells roll d10s instead of d8s.' },
    'intimidating glare': { actions: 'passive', summary: 'Demoralize does not require sharing a language.' },
    'quick draw': { actions: 1, summary: 'Interact to draw a weapon and immediately Strike with it.' },
    'retreating finisher': { actions: 1, summary: 'Finisher: melee Strike with Precise Strike dice; on a failure you Step as a free action (away from the target).', combatActionKey: 'retreating_finisher' },
    'unbalancing finisher': { actions: 1, summary: 'Finisher: melee Strike with Precise Strike dice; if it hits and deals damage, the target is off-guard until the end of your next turn.', combatActionKey: 'unbalancing_finisher' },
    'extravagant parry': { actions: 1, summary: '+1 circumstance AC until your next turn (+2 with a free hand or a parry weapon) while wielding a one-handed weapon; a Strike that misses you grants panache.', combatActionKey: 'extravagant_parry' },
    'twin parry': { actions: 1, summary: '+1 circumstance AC until your next turn (+2 if either weapon has parry) while wielding two melee weapons, one in each hand.', combatActionKey: 'twin_parry' },
    'far shot': { actions: 'passive', summary: 'Your ranged weapons\' range increments are doubled.' },
    'dread striker': { actions: 'passive', summary: 'Frightened creatures are Off-Guard against your attacks.' },
    'surprise attack': { actions: 'passive', summary: 'Foes who haven’t acted yet on Round 1 are Off-Guard to you.' },
    'tumble behind': { actions: 'passive', summary: 'A successful Tumble Through makes that foe Off-Guard to your next attack.' },
    'animal companion': { actions: 1, summary: 'Command your Animal Companion (1◆) to grant it 2 actions, Support Benefits, or Mounted movement.' },
    'mature animal companion': { actions: 'passive', summary: 'Companion upgrades to Mature stats and gains 1 free Stride or Strike on your turn if not Commanded.' },
    'living nexus dedication': { actions: 1, summary: 'Overflowing Blade: after Absorb Magic, one melee Strike with extra force damage. You are asked about Absorb Magic when magic is used within 30 feet.', combatActionKey: 'custom_active' },
    'beastmaster dedication': { actions: 1, summary: 'Gain a loyal Animal Companion you can Command (1◆) for 2 actions.' },
    'cavalier dedication': { actions: 1, summary: 'Gain a Mount Animal Companion with Mounted Combat synergy.' },
    'act together': { actions: 'free', summary: 'Summoner Tandem (1/rd): Spend 1–3 actions on yourself or your Eidolon and grant +1 bonus action to the other.' },
    'familiar': { actions: 1, summary: 'Command your Tiny Familiar Minion (1◆) for 2 actions.' },
  };

  const compendiumHit = lookupCompendiumFeat(name);
  const match = knownMap[norm];
  if (match) {
    return {
      id,
      name,
      category,
      level,
      extra,
      actions: match.actions,
      summary: match.summary,
      rulesText: compendiumHit?.d,
      traits: compendiumHit?.t,
      prerequisites: compendiumHit?.pre,
      sourceBook: compendiumHit?.src,
      combatActionKey: match.combatActionKey,
      ruleStatus: ['conceal spell','lunge','assisting shot','combat grab','brutish shove','dragging strike','sleek reposition','combat assessment','lightning swap','devoted guardian','everstand stance','agile shield grip','united assault'].includes(norm)?'resolved':'automated',
    };
  }

  if (compendiumHit) {
    return featFromCompendium(compendiumHit, { id, name, category, level, extra });
  }

  return {
    id,
    name,
    category,
    level,
    extra,
    actions: 'passive',
    summary: `Imported ${category} option (Lvl ${level})${extra ? ` · ${extra}` : ''}. Use external rule requests or manual adjudication.`,
    ruleStatus: 'custom',
  };
}

/** Link at acquisition, never by recovering a runtime display name. The
 * compact lookup exposes only explicit or uniquely verified source IDs. */
export function classifyImportedFeat(name:string,category:ImportedFeat['category'],level:number,extra?:string):ImportedFeat {
 const feat=classifyFeatDisplay(name,category,level,extra);
 const sourceId=lookupCompendiumFeat(name)?.sourceId;
 return sourceId?{...feat,publishedFeatSourceId:sourceId}:feat;
}
