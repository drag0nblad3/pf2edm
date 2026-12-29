import type { SkillKey } from '../types/pf2e';

/** Pinned ORC class-features archive: Druidic Order (8STJEFVJISujgpMR).
 * Order Explorer grants the feat only; Order Magic is a level-4 choice. */
export const DRUID_ORDERS = {
  'Animal Order': { skill: 'athletics', feat: 'Animal Companion', featSource: 'feats:f2Pl5dWEL9ZvEyI1', spells: ['Heal Animal'], companion: 'animal_companion', source: 'POBvoXifa9HaejAg' },
  'Leaf Order': { skill: 'diplomacy', feat: 'Leshy Familiar', featSource: 'feats:7y1BCJLrdk9mKXlc', spells: ['Cornucopia'], companion: 'familiar', source: 'u4nlOzPj2WHkIj9l' },
  'Storm Order': { skill: 'acrobatics', feat: 'Storm Born', featSource: 'feats:UpEjRfQkCJCruAfb', spells: ['Tempest Surge'], source: 'acqqlYmti8D9QJi0' },
  'Untamed Order': { skill: 'intimidation', feat: 'Untamed Form', featSource: 'feats:VaIHQzOE5ibmbtqU', spells: ['Untamed Shift', 'Untamed Form'], source: 'v0EjtiwdeMj8ykI0' },
  'Flame Order': { skill: 'acrobatics', feat: 'Fire Lung', featSource: 'feats:yOloZIGkulrrPYG4', spells: ['Wildfire'], source: 'NdeFvIXdHwKYLiUj' },
  'Stone Order': { skill: 'crafting', feat: 'Steadying Stone', featSource: 'feats:QEOe9AhQzdqIx1ei', spells: ['Crushing Ground'], source: 'fKTewWlYgFuhl4KA' },
  'Cultivation Order': { skill: 'crafting', feat: 'Leshy Familiar', featSource: 'feats:7y1BCJLrdk9mKXlc', spells: ['Cornucopia'], companion: 'familiar', source: 'IiYUhFGqq2Nw0b5Y' },
  'Spore Order': { skill: 'intimidation', feat: 'Leshy Familiar', featSource: 'feats:7y1BCJLrdk9mKXlc', spells: ['Mushroom Patch'], companion: 'familiar', source: 'X0k3njLOLX0322Po' },
  'Wave Order': { skill: 'medicine', feat: 'Shore Step', featSource: 'feats:kS4wxSKrZxcOvSNK', spells: ['Rising Surf'], source: 'FuUXyv2yBs7zRgqT' },
} as const satisfies Record<string,{skill:SkillKey;feat:string;featSource:string;spells:readonly string[];companion?:'animal_companion'|'familiar';source:string}>;
type DruidOrder = { skill:SkillKey;feat:string;featSource:string;spells:readonly string[];companion?:'animal_companion'|'familiar';source:string };
export function druidOrder(className:string,subclassName:string):DruidOrder|undefined {
  if(className.trim().toLowerCase()!=='druid')return undefined;
  const key=Object.keys(DRUID_ORDERS).find(n=>n.toLowerCase()===subclassName.trim().toLowerCase()) as keyof typeof DRUID_ORDERS|undefined;
  return key ? DRUID_ORDERS[key] : undefined;
}

