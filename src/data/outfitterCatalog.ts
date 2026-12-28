import {publishedBombItem} from '../lib/alchemistClass';
import {resolveConsumableReference} from '../lib/equipmentCompendium';
import {bindAuthoredScroll,scrollAcquisition} from '../lib/rules/spellcasting/scrollCasting';
import {POTENCY_CRYSTAL_SOURCE,affixedTalismanStock} from '../lib/rules/integration/talismanStock';
import {compiledLightStock} from '../lib/rules/effects/compiledLights';
import {reviewedOrdinaryDoseStock} from '../lib/rules/integration/healingConsumableAdmission';
import {lookupEquipment,type EquipmentRecord} from '../lib/equipmentCompendium';
import { ConsumableItem } from '../types/pf2e';

export interface OutfitterSupplyItem {
  catalogId: string;
  name: string;
  priceGp: number;
  minLevel?: number;
  category: ConsumableItem['category'];
  shortTag: string;
  description: string;
  tacticalTip: string;
  template: Omit<ConsumableItem, 'id' | 'quantity' | 'usedThisSession'>;
}

export const ABSALOM_OUTFITTER_CATALOG: OutfitterSupplyItem[] = [
  {
    catalogId: 'shop-minor-healing-potion',
    name: 'Minor Healing Potion',
    priceGp: 4,
    category: 'potion',
    shortTag: 'Heal · 1d8 HP',
    description: 'Drink (1◆) to restore 1d8 Hit Points immediately during combat.',
    tacticalTip: 'Essential emergency healing for frontliners.',
    template: {
      name: 'Minor Healing Potion',
      category: 'potion',
      priceGp: 4,
      healFormula: '1d8',
      effectNote: 'Restores 1d8 HP (1◆ Interact).',
    },
  },
  {
    catalogId: 'shop-minor-elixir-life',
    name: 'Minor Elixir of Life',
    priceGp: 3,
    category: 'elixir',
    shortTag: 'Heal · 1d6 HP',
    description: 'Alchemical restorative (1◆): heals 1d6 HP and grants +1 item bonus to saves against disease and poison for 10 minutes.',
    tacticalTip: 'Affordable backup healing with temporary protection against disease and poison.',
    template: {
      name: 'Minor Elixir of Life',
      category: 'elixir',
      priceGp: 3,
      healFormula: '1d6',
      equipmentSourceId: 'equipment:hDLbR56Id2OtU318',
      effectNote: 'Restores 1d6 HP; +1 item bonus against disease and poison for 10 minutes.'
    },
  },
  {
    catalogId: 'shop-lesser-healing-potion',
    name: 'Lesser Healing Potion',
    priceGp: 12,
    category: 'potion',
    shortTag: 'Heal · 2d8+5 HP',
    description: 'Potent crimson draught (1◆) restoring 2d8+5 HP in a single action.',
    tacticalTip: 'Best saved for the Siege Tower Seven boss clash.',
    template: {
      name: 'Lesser Healing Potion',
      category: 'potion',
      priceGp: 12,
      healFormula: '2d8+5',
      effectNote: 'Restores 2d8+5 HP (1◆ Interact).',
    },
  },
  {
    catalogId: 'shop-bottled-lightning',
    name: 'Lesser Bottled Lightning',
    priceGp: 3,
    category: 'bomb',
    shortTag: 'Bomb · 1d6 Elec + Off-Guard',
    description: 'Throw (1◆) at a foe within 25 ft: 1d6 electricity damage + 1 splash and renders the target Off-Guard for 1 round.',
    tacticalTip: 'Triggers Clockwork electricity weakness and opens foes to Sneak Attack!',
    template: {
      name: 'Lesser Bottled Lightning',
      category: 'bomb',
      priceGp: 3,
      damageFormula: '1d6',
      damageType: 'electricity',
      splashDamage: 1,
      appliesConditionToTarget: { name: 'Off-Guard', durationRounds: 1 },
      effectNote: '1d6 electricity + 1 splash & Off-Guard (1◆ Strike).',
    },
  },
  {
    catalogId: 'shop-alchemists-fire',
    name: "Lesser Alchemist's Fire",
    priceGp: 3,
    category: 'bomb',
    shortTag: 'Bomb · 1d8 Fire + Persist',
    description: 'Throw (1◆) at a foe within 25 ft: 1d8 fire + 1 splash + 1 persistent fire damage.',
    tacticalTip: 'Burns down tough foes over multiple rounds.',
    template: {
      name: "Lesser Alchemist's Fire",
      category: 'bomb',
      priceGp: 3,
      damageFormula: '1d8',
      damageType: 'fire',
      splashDamage: 1,
      persistentDamage: { formula: '1', type: 'fire' },
      effectNote: '1d8 fire + 1 splash + 1 persistent fire (1◆ Strike).',
    },
  },
  {
    catalogId: 'shop-acid-flask',
    name: 'Lesser Acid Flask',
    priceGp: 3,
    category: 'bomb',
    shortTag: 'Bomb · 1d6 Persist Acid',
    description: 'Throw (1◆) at a foe within 25 ft: 1 acid + 1 splash + 1d6 persistent acid damage.',
    tacticalTip: 'Bypasses physical resistance on armored constructs.',
    template: {
      name: 'Lesser Acid Flask',
      category: 'bomb',
      priceGp: 3,
      damageFormula: '1',
      damageType: 'acid',
      splashDamage: 1,
      persistentDamage: { formula: '1d6', type: 'acid' },
      effectNote: '1 acid + 1 splash + 1d6 persistent acid (1◆ Strike).',
    },
  },
  {
    catalogId: 'shop-potency-crystal',
    name: 'Potency Crystal (Talisman)',
    priceGp: 4,
    category: 'talisman',
    shortTag: 'Talisman · +1 striking',
    description: 'Affix to a weapon. Free activation before its attack roll makes the weapon +1 striking until the end of the turn. Choose the optional activation in the ordinary Strike prompt.',
    tacticalTip: 'Prepare an eligible weapon in exploration before combat.',
    template: {
      name: 'Potency Crystal',
      category: 'talisman',
      equipmentSourceId:POTENCY_CRYSTAL_SOURCE,
      itemLevel:1,
      priceGp: 4,
      effectNote: 'Affix to a weapon; free activation before its attack roll. +1 striking until end of turn. Choose Activate Potency Crystal in the ordinary Strike prompt.',
    },
  },
  {
    catalogId: 'shop-smokestick',
    name: 'Lesser Smokestick',
    priceGp: 3,
    category: 'other',
    shortTag: 'Defense · Concealed',
    description: 'Snap (1◆) to shroud yourself in thick concealing smoke (Concealed for 2 rounds).',
    tacticalTip: 'Forces enemy crossbowmen & arcanists to pass a flat check to hit you.',
    template: {
      name: 'Lesser Smokestick',
      category: 'other',
      priceGp: 3,
      appliesConditionToSelf: { name: 'Concealed', durationRounds: 2 },
      effectNote: 'Shrouds user in Concealed smoke for 2 rounds (1◆).',
    },
  },
  {
    catalogId: 'shop-scroll-heal',
    name: 'Scroll of Heal (Rank 1)',
    priceGp: 4,
    category: 'scroll',
    shortTag: 'Scroll · Rank 1 Heal',
    description: 'Draw and cast Heal with its normal one-, two-, or three-action options.',
    tacticalTip: 'High-efficiency healing at a fraction of a Lesser Potion’s cost.',
    template: {
      name: 'Scroll of Heal (Rank 1)',
      category: 'scroll',
      priceGp: 4,
      healFormula: '1d8+8',
      effectNote: 'Restores 1d8+8 HP (1◆).',
    },
  },
  {
    catalogId: 'shop-scroll-force-barrage',
    name: 'Scroll of Force Barrage (Rank 1)',
    priceGp: 4,
    category: 'scroll',
    shortTag: 'Scroll · Rank 1 Force Barrage',
    description: 'Draw and cast Force Barrage with its normal action-dependent projectile count.',
    tacticalTip: 'Never misses — ideal for finishing high-AC bosses or constructs.',
    template: {
      name: 'Scroll of Force Barrage',
      category: 'scroll',
      priceGp: 4,
      damageFormula: '2d4+2',
      damageType: 'force',
      autoHit: true,
      effectNote: 'Auto-hit 2d4+2 force damage (1◆).',
    },
  },
  {
    catalogId: 'shop-scroll-bless',
    name: 'Scroll of Bless (Rank 1)',
    priceGp: 4,
    category: 'scroll',
    shortTag: 'Scroll · Party +1 Atk',
    description: 'Draw and cast Bless with its normal two-action aura.',
    tacticalTip: 'Huge party-wide accuracy boost for multi-enemy fights.',
    template: {
      name: 'Scroll of Bless',
      category: 'scroll',
      priceGp: 4,
      partyBuffCondition: { name: 'Blessed', durationRounds: 3 },
      effectNote: 'Grants Blessed (+1 attack) to all allies for 3 rounds (1◆).',
    },
  },
  {
    catalogId: 'shop-smelling-salts',
    name: 'Smelling Salts & Tonic',
    priceGp: 3,
    minLevel: 1,
    category: 'elixir',
    shortTag: 'Cleanse · Clear Debuffs',
    description: 'Inhale (1◆) to shake off Frightened and Sickened immediately and regain 2 HP.',
    tacticalTip: 'Counters Factor Korvyn’s Frightened 2 Directive and Arcanist hexes.',
    template: {
      name: 'Smelling Salts & Tonic',
      category: 'elixir',
      priceGp: 3,
      healFormula: '2',
      removesConditions: ['Frightened', 'Sickened', 'Dazzled'],
      effectNote: 'Clears Frightened, Sickened & Dazzled and restores 2 HP (1◆).',
    },
  },
  {
    catalogId: 'shop-oil-of-potency',
    name: 'Oil of Potency',
    priceGp: 7,
    minLevel: 2,
    category: 'talisman',
    shortTag: 'Oil · +1 striking (1 min)',
    description: 'Apply (1◆) to a weapon or suit of armor within reach. For 1 minute the weapon becomes a +1 striking weapon, or the armor +1 resilient armor.',
    tacticalTip: 'Needs the jar in one hand and the other hand free, so coat a sheathed weapon or an ally\'s.',
    template: {
      name: 'Oil of Potency',
      category: 'other',
      equipmentSourceId: 'equipment:j2CHumvbjmlLQX2i',
      priceGp: 7,
      effectNote: 'Weapon becomes +1 striking, or armor +1 resilient, for 1 minute (1◆).',
    },
  },
  {
    catalogId: 'shop-moderate-bottled-lightning',
    name: 'Moderate Bottled Lightning',
    priceGp: 10,
    minLevel: 2,
    category: 'bomb',
    shortTag: 'Bomb · 2d6 Elec + Off-Guard',
    description: 'Throw (1◆) at a foe within 25 ft: 2d6 electricity damage + 2 splash and Off-Guard for 1 round.',
    tacticalTip: 'Devastating against mid-tier clockworks and armored guardians.',
    template: {
      name: 'Moderate Bottled Lightning',
      category: 'bomb',
      priceGp: 10,
      damageFormula: '2d6',
      damageType: 'electricity',
      splashDamage: 2,
      appliesConditionToTarget: { name: 'Off-Guard', durationRounds: 1 },
      effectNote: '2d6 electricity + 2 splash & Off-Guard (1◆ Strike).',
    },
  },
  {
    catalogId: 'shop-moderate-alchemists-fire',
    name: "Moderate Alchemist's Fire",
    priceGp: 10,
    minLevel: 2,
    category: 'bomb',
    shortTag: 'Bomb · 2d8 Fire + 2 Persist',
    description: 'Throw (1◆) at a foe within 25 ft: 2d8 fire + 2 splash + 2 persistent fire damage.',
    tacticalTip: 'High sustained burn for Level 2–4 expeditions.',
    template: {
      name: "Moderate Alchemist's Fire",
      category: 'bomb',
      priceGp: 10,
      damageFormula: '2d8',
      damageType: 'fire',
      splashDamage: 2,
      persistentDamage: { formula: '2', type: 'fire' },
      effectNote: '2d8 fire + 2 splash + 2 persistent fire (1◆ Strike).',
    },
  },
  {
    catalogId: 'shop-scroll-heal-2',
    name: 'Scroll of Heal (Rank 2)',
    priceGp: 12,
    minLevel: 2,
    category: 'scroll',
    shortTag: 'Scroll · 2d8+16 HP',
    description: 'Draw and cast rank 2 Heal using its normal casting options.',
    tacticalTip: 'Massive swing heal for Level 2–4 bosses.',
    template: {
      name: 'Scroll of Heal (Rank 2)',
      category: 'scroll',
      priceGp: 12,
      healFormula: '2d8+16',
      effectNote: 'Restores 2d8+16 HP (1◆).',
    },
  },
  {
    catalogId: 'shop-mistform-elixir',
    name: 'Lesser Mistform Elixir',
    priceGp: 18,
    minLevel: 3,
    category: 'elixir',
    shortTag: 'Defense · Concealed (3 Rds)',
    description: 'Drink (1◆) to dissolve your silhouette in swirling mist (Concealed for 3 rounds).',
    tacticalTip: 'Flat-check protection for frontliners holding chokepoints.',
    template: {
      name: 'Lesser Mistform Elixir',
      category: 'elixir',
      priceGp: 18,
      appliesConditionToSelf: { name: 'Concealed', durationRounds: 3 },
      effectNote: 'Grants Concealed for 3 rounds (1◆).',
    },
  },
  {
    catalogId: 'shop-moderate-healing-potion',
    name: 'Moderate Healing Potion',
    priceGp: 50,
    minLevel: 3,
    category: 'potion',
    shortTag: 'Heal · 3d8+10 HP',
    description: 'Potent Society reserve potion (1◆) restoring 3d8+10 HP.',
    tacticalTip: 'Lifesaving reserve draught for Act II–IV climax fights.',
    template: {
      name: 'Moderate Healing Potion',
      category: 'potion',
      priceGp: 50,
      healFormula: '3d8+10',
      effectNote: 'Restores 3d8+10 HP (1◆ Interact).',
    },
  },
];

/** Rewards that saves still hold under an earlier authored name. */
export const renamedRewards:Readonly<Record<string,string>>={'Ghost Oil & Vaelen Heirloom Locket':'Ghost Oil'};
function publishedStock(source:EquipmentRecord|undefined,idPrefix:string,quantity:number):ConsumableItem|null{
  const dose=reviewedOrdinaryDoseStock(source,idPrefix+'-published-dose',quantity)??compiledLightStock(source,idPrefix+'-published-light',quantity);
  if(dose)return {...dose,priceGp:source?.priceGp};
  const bomb=source?publishedBombItem(source):undefined;
  return bomb&&!bomb.riderManual?{...bomb,id:idPrefix+'-published-bomb',quantity,usedThisSession:0}:null;
}
/** What the finder of a drop can use at once. A source ID is authoritative. */
export function lootConsumable(drop:{id:string;name:string;equipmentSourceId?:string;quantity?:number}):ConsumableItem|null{
  return drop.equipmentSourceId?publishedStock(resolveConsumableReference(drop.equipmentSourceId,drop.name),drop.id,drop.quantity??1):matchLootToConsumable(drop.name,drop.id);
}
/**
 * Matches narrative loot drops (from exploration/combat) to a playable ConsumableItem
 * so recovered potions, bombs, talismans, and scrolls automatically become usable in combat!
 */
/** Resolve an authored supply by its exact catalog ID. Legacy loot labels can
 * match an exact supply/template label; no partial name or rank guessing. */
export function matchLootToConsumable(lootName:string,idPrefix:string,supplyCatalogId?:string):ConsumableItem|null {
  const normalize=(v:string)=>v.trim().toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ');
  const suffix=lootName.match(/\s*\(?[×x]\s*(\d+)\)?\s*$/i);
  const prefix=lootName.match(/^\s*(\d+)\s*[×x]\s+/i);
  const quantity=Math.max(1,Number(suffix?.[1]??prefix?.[1]??1));
  if(!Number.isSafeInteger(quantity))return null;
  const written=lootName.replace(/\s*\(?[×x]\s*\d+\)?\s*$/i,'').replace(/^\s*\d+\s*[×x]\s+/i,'').trim(),rawLabel=renamedRewards[written]??written;
  const label=normalize(rawLabel);
  const matches=supplyCatalogId
    ? ABSALOM_OUTFITTER_CATALOG.filter(e=>e.catalogId===supplyCatalogId)
    : ABSALOM_OUTFITTER_CATALOG.filter(e=>[e.name,e.template.name].some(n=>normalize(n)===label));
  // A bare or ambiguous name must not silently choose a scroll rank or potion tier.
  if(matches.length!==1){
    if(matches.length||supplyCatalogId)return null;
    // The authored inscription must name a published spell and explicit rank.
    const canonical=/^Scroll of (.+) \(Rank ([1-9]|10)\)$/i.exec(rawLabel);
    const alternate=/^(?:Scroll of (\d+)(?:st|nd|rd|th)-Rank (.+)|Spell Scroll \((\d+)(?:st|nd|rd|th)-Rank (.+)\))$/i.exec(rawLabel);
    const name=canonical?.[1]??alternate?.[2]??alternate?.[4];
    const rank=Number(canonical?.[2]??(alternate?.[1]??alternate?.[3]));
    if(name&&Number.isSafeInteger(rank)){
      const acquisition=scrollAcquisition(name,rank);
      if(!acquisition)return null;
      const source=lookupEquipment(acquisition.equipmentSourceId);
      return bindAuthoredScroll({id:idPrefix+'-inscribed-scroll',name:'Scroll of '+acquisition.scrollSpell.name+' (Rank '+rank+')',category:'scroll',quantity,usedThisSession:0,priceGp:source?.priceGp},acquisition.scrollSpell.name,rank);
    }
    // Reuse native single-use stock authority for rewards beyond the starter catalog.
    const source=resolveConsumableReference(undefined,rawLabel);
    return publishedStock(source,idPrefix,quantity);
  }
  const entry=matches[0];
  const item:ConsumableItem={id:`${idPrefix}-${entry.catalogId}`,quantity,usedThisSession:0,...entry.template};
  if(entry.catalogId==='shop-potency-crystal')return affixedTalismanStock(lookupEquipment(POTENCY_CRYSTAL_SOURCE),item.id,quantity)??null;
  const inscription=entry.name.match(/^Scroll of (.+) \(Rank ([1-9]|10)\)$/i);
  if(inscription)return bindAuthoredScroll(item,inscription[1],Number(inscription[2]));
  const source=resolveConsumableReference(item.equipmentSourceId,entry.name);
  const dose=reviewedOrdinaryDoseStock(source,item.id,quantity)??compiledLightStock(source,item.id,quantity);
  if(dose&&dose.category===item.category)return {...dose,name:item.name,priceGp:item.priceGp};
  const bomb=entry.category==='bomb'&&source?publishedBombItem(source):undefined;
  return bomb&&!bomb.riderManual?{...item,...bomb,name:item.name}:item;
}
