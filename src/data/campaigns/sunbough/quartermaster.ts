import type { CampaignVaultItem } from '../../../types/pf2e';

export interface QuartermasterOffer {
  readonly id: string;
  readonly name: string;
  readonly costGp: number;
  readonly note: string;
  /** What the party receives. Published items carry their equipment source, so they work as usual once claimed. */
  readonly items: readonly Omit<CampaignVaultItem, 'id' | 'originSession'>[];
}

export const SILVER_CHIMING_BELL = 'Silver Chiming Bell';

/** Goods the Powder-Court Quartermaster issues against the party's student credit. */
export const QUARTERMASTER_OFFERS: readonly QuartermasterOffer[] = [
  {
    id: 'field-kit', name: 'Scholar’s Writing & Field Kit', costGp: 4,
    note: 'Ink, chalk, specimen vials, and field journal',
    items: [
      { name: 'Writing Set', gpValue: 1, quantity: 1, isConsumable: false, equipmentSourceId: 'equipment:QJb8S927Yj81EgHH', description: 'Quills, ink, paper and wax for study and correspondence.' },
      { name: 'Field Journal, Chalk & Specimen Vials', gpValue: 3, quantity: 1, isConsumable: false, description: 'A bound journal, campus chalk and a rack of stoppered glass vials.' },
    ],
  },
  {
    id: 'silver-bell', name: SILVER_CHIMING_BELL, costGp: 2,
    note: 'Lowers the DC to scare off the Storage Barn gremlins by 2',
    items: [
      { name: SILVER_CHIMING_BELL, gpValue: 2, quantity: 1, isConsumable: false, description: 'Its clear note rattles gremlins. While the party owns it, scaring off the Storage Barn pugwampis is easier (DC 2 lower).' },
    ],
  },
  {
    id: 'remedies', name: 'Minor Antidote & Healing Draught', costGp: 7,
    note: 'Two emergency field remedies for campus tasks',
    items: [
      { name: 'Antidote (Lesser)', gpValue: 3, quantity: 1, isConsumable: true, equipmentSourceId: 'equipment:ktjFOp3U0wQD9t0Z', description: '+2 item bonus to Fortitude saves against poisons for 6 hours.' },
      { name: 'Healing Potion (Minor)', gpValue: 4, quantity: 1, isConsumable: true, equipmentSourceId: 'equipment:2RuepCemJhrpKKao', description: 'Restores 1d8 Hit Points when drunk.' },
    ],
  },
  {
    id: 'ritual-bundle', name: 'Ritual Incense & Chalk Bundle', costGp: 10,
    note: 'Reagents for containment and archive rituals',
    items: [
      { name: 'Ritual Incense & Chalk', gpValue: 10, quantity: 1, isConsumable: true, description: 'Resins, dried herbs and fine chalk for containment and archive rituals.' },
    ],
  },
];
