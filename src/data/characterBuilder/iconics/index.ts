import { plan as valerosPlan } from './valeros';
import { plan as kyraPlan, spells as kyraSpells } from './kyra';
import { plan as ezrenPlan, spells as ezrenSpells } from './ezren';
import { plan as merisielPlan } from './merisiel';
import { plan as harskPlan } from './harsk';
import { plan as taliaPlan, spells as taliaSpells } from './talia';
import { plan as amiriPlan } from './amiri';
import { plan as seelahPlan } from './seelah';
import { plan as lemPlan, spells as lemSpells } from './lem';
import { plan as liniPlan, spells as liniSpells } from './lini';
import { plan as seoniPlan, spells as seoniSpells } from './seoni';
import { plan as sajanPlan } from './sajan';
import { plan as fumbusPlan } from './fumbus';
import { plan as feiyaPlan, spells as feiyaSpells } from './feiya';
import type { IconicPlan } from './types';
export const ICONIC_PLANS: Readonly<Record<string, IconicPlan>> = {
  'iconic-valeros': valerosPlan,
  'iconic-kyra': kyraPlan,
  'iconic-ezren': ezrenPlan,
  'iconic-merisiel': merisielPlan,
  'iconic-harsk': harskPlan,
  'iconic-talia': taliaPlan,
  'iconic-amiri': amiriPlan,
  'iconic-seelah': seelahPlan,
  'iconic-lem': lemPlan,
  'iconic-lini': liniPlan,
  'iconic-seoni': seoniPlan,
  'iconic-sajan': sajanPlan,
  'iconic-fumbus': fumbusPlan,
  'iconic-feiya': feiyaPlan,
};
export const spellPreferences: Record<string, string[]> = {
  'iconic-kyra': kyraSpells,
  'iconic-ezren': ezrenSpells,
  'iconic-lem': lemSpells,
  'iconic-lini': liniSpells,
  'iconic-seoni': seoniSpells,
  'iconic-feiya': feiyaSpells,
  'iconic-talia': taliaSpells,
};
