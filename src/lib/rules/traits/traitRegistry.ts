/**
 * Canonical trait vocabulary and source-scoped semantics.
 * This module is deliberately independent of the resolver, UI, and combat state.
 * Capability identifiers describe work to dispatch, NOT proof of automation.
 */
export type TraitScope = 'action' | 'weapon' | 'spell' | 'effect' | 'creature' | 'item' | 'feat';
export type TraitEdition = 'legacy' | 'remaster';
export type TraitOwner = 'A' | 'C' | 'D' | 'E' | 'F' | 'B';
export type TraitParameter =
  | { kind: 'dice'; count: number; sides: number }
  | { kind: 'feet'; value: number }
  | { kind: 'count'; value: number }
  | { kind: 'damage-type'; value: 'bludgeoning' | 'piercing' | 'slashing' };
type ParameterKind = 'dice' | 'feet' | 'count' | 'damage-type';
export interface TraitDefinition {
  id: string;
  scopes: readonly TraitScope[];
  category: 'mechanical' | 'classification';
  priority?: 0 | 1 | 2;
  capabilities: readonly { id: string; owner: TraitOwner }[];
  parameter?: ParameterKind;
  optionalParameter?: boolean;
}
const action = ['action', 'spell', 'feat'] as const;
const effect = ['effect', 'spell', 'action', 'item', 'feat'] as const;
const weapon = ['weapon'] as const;
const all = ['action', 'weapon', 'spell', 'effect', 'creature', 'item', 'feat'] as const;
const m = (id: string, scopes: readonly TraitScope[], priority: 0 | 1 | 2,
  capabilities: readonly [string, TraitOwner][], parameter?: ParameterKind, optionalParameter = false): TraitDefinition =>
  ({ id, scopes, category: 'mechanical', priority, capabilities: capabilities.map(([id, owner]) => ({ id, owner })), parameter, optionalParameter });
const classification = (id: string, scopes: readonly TraitScope[]): TraitDefinition =>
  ({ id, scopes, category: 'classification', capabilities: [] });
/** Weapon ancestry descriptors are proficiency/access facts, not damage riders. */
export const weaponAncestryTags:ReadonlySet<string>=new Set(['elf','dwarf','goblin','halfling','gnome','orc','kobold','kholo','tripkee','jotunborn','catfolk','tengu','hobgoblin']);
const definitions: TraitDefinition[] = [
  m('attack', action, 0, [['attack-history','C'],['attack-permission','A']]),
  m('manipulate', action, 0, [['manipulate-permission','D'],['manipulate-trigger','E']]),
  // Secret rolls carry a visibility contract, not an extra action permission.
  m('secret', action, 2, [['secret-roll-visibility','C']]),
  m('concentrate', action, 0, [['concentrate-permission','D']]),
  m('move', action, 0, [['movement-permission','D'],['movement-trigger','E']]),
  m('agile', weapon, 0, [['agile-map','C']]),
  m('incapacitation', effect, 0, [['incapacitation-degree','C']]),
  m('flourish', action, 0, [['flourish-frequency','D']]),
  m('finesse', weapon, 1, [['finesse-attack-attribute','C']]),
  m('press', action, 1, [['press-permission','A'],['optional-failure-effect','E']]),
  m('finisher', action, 1, [['finisher-permission','A'],['panache-consumption','D'],['finisher-attack-lock','D'],['optional-failure-effect','E']]),
  m('rage', action, 1, [['rage-permission','D']]),
  m('auditory', effect, 1, [['auditory-production','A'],['auditory-applicability','A']]),
  m('visual', effect, 1, [['visual-applicability','A']]),
  m('mental', [...effect,'weapon'], 1, [['effect-immunity','C']]),
  m('emotion', [...effect,'weapon'], 1, [['effect-immunity','C']]),
  m('fear', [...effect,'weapon'], 1, [['effect-immunity','C']]),
  m('fortune', effect, 1, [['fortune-roll','C']]),
  m('misfortune', effect, 1, [['misfortune-roll','C']]),
  m('linguistic', effect, 2, [['linguistic-applicability','A']]),
  m('stance', action, 2, [['stance-permission','D'],['stance-lifecycle','D'],['stance-cooldown','D']]),
  m('sweep', weapon, 2, [['sweep-history','C']]),
  m('forceful', weapon, 2, [['forceful-history','C']]),
  m('deadly', weapon, 2, [['deadly-critical','C']], 'dice'),
  m('fatal', weapon, 2, [['fatal-critical','C']], 'dice'),
  m('poison', [...effect,'weapon','creature'], 2, [['poison-applicability','D']]),
  m('disease', [...effect,'creature','weapon'], 2, [['disease-applicability','D']]),
  m('bravado', action, 2, [['bravado-panache','D']]),
  m('reach', weapon, 2, [['weapon-reach','A']], 'feet', true),
  m('thrown', weapon, 2, [['thrown-range','A'],['thrown-damage','C']], 'feet', true),
  m('range', weapon, 2, [['weapon-fixed-range','A']], 'feet'),
  m('range-increment', weapon, 2, [['weapon-range-increment','A']], 'feet'),
  m('reload', weapon, 2, [['reload-cost','D']], 'count'),
  m('volley', weapon, 2, [['volley-range','C']], 'feet'),
  m('scatter', weapon, 2, [['scatter-damage','C']], 'feet'),
  m('two-hand', weapon, 2, [['two-hand-damage','C']], 'dice'),
  m('fatal-aim', weapon, 2, [['fatal-aim-grip','C']], 'dice'),
  m('jousting', weapon, 2, [['jousting-damage','C']], 'dice'),
  m('versatile', weapon, 2, [['versatile-damage-type','C']], 'damage-type'),
  m('capacity', weapon, 2, [['capacity-ammunition','D']], 'count'),
  m('shield-throw', weapon, 2, [['shield-throw-range','A']], 'feet'),
  m('unarmed', weapon, 2, [['unarmed-weapon-permission','A']]),
  m('grapple', weapon, 2, [['weapon-maneuver','A']]),
  m('trip', weapon, 2, [['weapon-maneuver','A']]),
  m('shove', weapon, 2, [['weapon-maneuver','A']]),
  m('disarm', weapon, 2, [['weapon-maneuver','A']]),
  m('ranged-trip', weapon, 2, [['weapon-maneuver','A']]),
  m('nonlethal', [...weapon,...action], 2, [['nonlethal-resolution','C']]),
  m('mindless', ['creature'], 2, [['mindless-immunity','D']]),
  m('swarm', ['creature'], 2, [['swarm-applicability','D']]),
  m('incorporeal', ['creature','effect'], 2, [['incorporeal-applicability','D']]),
    // Creature categories with inherent rules must not be declared inert.
  ...['construct','undead','ooze','swarm','incorporeal'].filter(id=>!['swarm','incorporeal'].includes(id))
    .map(id => m(id,['creature','feat','spell','effect'],2,[['creature-type-applicability','D']])),
  ...['aberration','animal','beast','celestial','dragon','elemental','fey','fiend','fungus','humanoid','monitor','human','elf','dwarf','goblin','halfling','gnome','orc','kobold','giant','dinosaur','demon','devil','daemon','archon','leshy','minotaur','aeon','angel','azata','nymph','psychopomp','hag','skeleton','zombie','protean','troll','gremlin','kholo','velstrac','sahkil','nephilim','bugbear','faun','tripkee','yaoguai','anadi','changeling','talos','sylph','undine','reflection','duskwalker','reincarnated','vanara','android','kashrishi','jotunborn'].map(id => classification(id,all)),
  // The other ancestries and versatile heritages: a trait on an action says whose it is.
  ...['catfolk','tengu','hobgoblin','kitsune','poppet','sarangay','wayang','surki','dragonet','athamaru','merfolk','fleshwarp','awakened-animal','strix','lizardfolk','nagaji','ratfolk','sprite','goloma','fetchling','yaksha','automaton','samsaran','tanuki','centaur','shoony','ghoran','conrasu','vishkanya','shisk','azarketi','hungerseed','beastkin','oread','aiuvarin','suli','naari','dhampir','dragonblood','ardande','fadrim','dromaar'].map(id => classification(id,all)),
  m('plant',all,2,[['trait-context','A']]),
  m('spirit',all,2,[['trait-context','A']]),
  ...['acid','air','cold','earth','electricity','fire','force','metal','sonic','water','wood','void','vitality','holy','unholy','sanctified','light','darkness','shadow','magical','alchemical'].map(id => m(id,all,2,[['trait-context','A']])),
  ...['healing','polymorph','morph','curse','death','aura','teleportation','extradimensional','summon','summoned','incarnate','possession','sleep','olfactory','virulent','injury','ingested','inhaled','contact','poison','disease','mindshift'].filter(id=>!['poison','disease'].includes(id))
    .map(id => m(id,all,2,[['effect-trait-context','D']])),
  ...['esoterica','focus','cantrip','hex','composition','detection','prediction','scrying','mythic','evolution','exploration','downtime','consumable','wand','elixir','talisman','potion','spellheart','catalyst','gadget','tattoo','oil','artifact','grimoire','snare','trap','fulu','clockwork','mechanical','graft','whetstone','coda','staff','bomb','runesmith','necromancer','apparition','thrall'].map(id=>classification(id,all)),
  m('spellshape',action,2,[['spellshape-sequence','E']]),
  m('metamagic',action,2,[['metamagic-sequence','E']]),
  m('impulse',action,2,[['impulse-permission','D']]),
  // Composite identifies multi-element feats at acquisition; the owned impulse still uses its normal permission and elemental traits.
  classification('composite',action),
  m('overflow',action,2,[['overflow-gate','D']]),
  m('subtle',action,2,[['subtle-casting','E']]),
  m('brandish',action,2,[['brandish-requirement','A']]),
  m('transcendence',action,2,[['transcendence-permission','D']]),
  m('tactic',action,2,[['tactic-permission','D']]),
  m('unstable',action,2,[['unstable-permission','D']]),
  m('cursebound',action,2,[['cursebound-raise','D']]),
  ...['backstabber','backswing','propulsive','brutal','concussive','kickback','twin','splash','razing','tearing'].map(id=>m(id,weapon,2,[['weapon-'+id,'C']])),
  ...['parry','combination','modular','free-hand','tethered','concealable','hampering','attached'].map(id=>m(id,weapon,2,[['weapon-'+id,'A']])),
  ...['invested','focused','cursed','apex','mutagen','comfort','flexible','bulwark','noisy','expandable'].map(id=>m(id,all,2,[['item-'+id,'D']])),
  ...['amphibious','aquatic','troop','shade','soulbound'].map(id=>m(id,['creature'],2,[['creature-'+id,'D']])),
  ...['alchemist','barbarian','bard','champion','cleric','druid','fighter','gunslinger','inventor','investigator','kineticist','magus','monk','oracle','psychic','ranger','rogue','sorcerer','summoner','swashbuckler','thaumaturge','witch','wizard','animist','exemplar','guardian','commander','eidolon','tandem'].map(id => classification(id,all)),
  ...['common','uncommon','rare','unique','general','skill','archetype','vigilante','dedication','lineage','arcane','divine','occult','primal','abjuration','conjuration','divination','enchantment','evocation','illusion','necromancy','transmutation'].map(id => classification(id,all)),
];
export const TRAIT_REGISTRY: ReadonlyMap<string, TraitDefinition> = new Map(definitions.map(d => [d.id,d]));
/** Aliases are spelling variants only, never translations between editions. */
const aliases: Readonly<Record<string,string>> = Object.freeze({
  'two-handed': 'two-hand', 'rangeincrement': 'range-increment',
  'fatalaim': 'fatal-aim', 'non-lethal': 'nonlethal', 'incorporeal': 'incorporeal',
});
function keyOf(raw: string): string {
  const key = raw.normalize('NFKC').trim().toLowerCase()
    .replace(/[\u2010-\u2015\u2212]/g,'-').replace(/[\s_]+/g,'-');
  return Object.prototype.hasOwnProperty.call(aliases,key) ? aliases[key] : key;
}
export interface NormalizedTrait {
  raw: string;
  key: string;
  id: string;
  scope: TraitScope;
  parameter?: TraitParameter;
  /** Derived within the same effect/action subject, never copied across subjects. */
  impliedBy?: string;
  status: 'recognized' | 'unknown' | 'invalid-parameter' | 'wrong-scope';
}
function parseParameter(kind: ParameterKind, suffix: string, id: string): TraitParameter | undefined {
  if (kind === 'dice') {
    const match = /^(?:(\d+))?d(4|6|8|10|12)$/.exec(suffix);
    if (!match) return;
    const count = Number(match[1] ?? 1);
    if (!Number.isSafeInteger(count) || count < 1 || (id !== 'deadly' && count !== 1)) return;
    return {kind:'dice', count, sides:Number(match[2])};
  }
  if (kind === 'damage-type') {
    const types = { b:'bludgeoning', p:'piercing', s:'slashing', bludgeoning:'bludgeoning', piercing:'piercing', slashing:'slashing' } as const;
    if (!Object.prototype.hasOwnProperty.call(types,suffix)) return;
    return {kind:'damage-type',value:types[suffix as keyof typeof types]};
  }
  const match = (kind === 'feet' ? /^(\d+)(?:-?(?:ft\.?|feet|foot))?$/ : /^(\d+)$/).exec(suffix);
  if (!match) return;
  const value = Number(match[1]);
  if (!Number.isSafeInteger(value) || (kind === 'feet' && value === 0 && id !== 'reach')) return;
  return {kind, value};
}
const parameterized = definitions.filter(d => d.parameter).sort((a,b)=>b.id.length-a.id.length);
export function normalizeTrait(raw: string, scope: TraitScope): NormalizedTrait {
  const key = keyOf(raw);
  let def = TRAIT_REGISTRY.get(key);
  let parameter: TraitParameter | undefined;
  if (!def) {
    def = parameterized.find(d => key.startsWith(d.id+'-'));
    if (def?.parameter) parameter = parseParameter(def.parameter,key.slice(def.id.length+1),def.id);
  }
  if (!def) return {raw,key,id:key,scope,status:'unknown'};
  const status = def.parameter && !parameter && (!def.optionalParameter || key !== def.id)
    ? 'invalid-parameter' : !def.scopes.includes(scope) ? 'wrong-scope' : 'recognized';
  return {raw,key,id:def.id,scope,parameter,status};
}
export interface TraitSet {
  /** Preserve all inputs, including aliases, duplicates and invalid tags. */
  inputs: readonly NormalizedTrait[];
  /** Only unambiguous valid entries may contribute rules. */
  active: readonly NormalizedTrait[];
  conflicts: readonly string[];
}
export function normalizeTraits(raw: readonly string[], scope: TraitScope): TraitSet {
  const inputs = raw.map(value => normalizeTrait(value,scope));
  const groups = new Map<string, NormalizedTrait[]>();
  for (const trait of inputs) {
    if (trait.status !== 'recognized') continue;
    const group = groups.get(trait.id) ?? [];
    group.push(trait);
    groups.set(trait.id,group);
  }
  const active: NormalizedTrait[] = [], conflicts: string[] = [];
  for (const [id,group] of groups) {
    // Different parameters on one trait are ambiguous. Never choose silently.
    const values = new Set(group.map(t=>JSON.stringify(t.parameter ?? null)));
    if ((id!=='versatile'&&values.size > 1) || inputs.some(t=>t.id===id && t.status==='invalid-parameter')) conflicts.push(id);
    else if(id==='versatile')active.push(...new Map(group.map(t=>[JSON.stringify(t.parameter),t])).values());
    else active.push(group[0]);
  }
  // RAW implications apply to the effect itself, not to every effect of a
  // weapon/item/feat that happens to have a matching classification tag.
  if(scope==='effect'||scope==='spell'||scope==='action'){
    const implications:Readonly<Record<string,readonly string[]>>={fear:['emotion','mental'],emotion:['mental']};
    for(let i=0;i<active.length;i++){
      const parent=active[i];
      for(const id of implications[parent.id]??[]){
        if(!active.some(t=>t.id===id)){
          active.push({...normalizeTrait(id,scope),impliedBy:parent.id});
        }
      }
    }
  }
  return {inputs,active,conflicts};
}
export const hasTrait = (set: TraitSet, id: string): boolean => set.active.some(t=>t.id===id);

/** The caller supplies the relevant source, never an indiscriminate union of tags. */
export function traitCapabilities(set: TraitSet) {
  return set.active.flatMap(trait => (TRAIT_REGISTRY.get(trait.id)?.capabilities ?? [])
    .filter(capability => {
      // Feat/item/creature/weapon tags may describe eligibility or an associated
      // effect; they are not permission to execute that effect. Explicitly bind
      // its effect tags separately when the mechanical definition calls for it.
      if (trait.scope === 'feat') return false;
      if (capability.id === 'auditory-production') return trait.scope === 'action' || trait.scope === 'spell';
      if (capability.id === 'creature-type-applicability') return trait.scope === 'creature';
      if (capability.id === 'effect-immunity' || capability.id === 'poison-applicability' || capability.id === 'disease-applicability' || capability.id === 'effect-trait-context') {
        return trait.scope === 'action' || trait.scope === 'spell' || trait.scope === 'effect';
      }
      if (capability.id.startsWith('item-')) return trait.scope === 'item' || trait.scope === 'weapon';
      return true;
    }).map(capability => ({
      ...capability, trait: trait.id, scope: trait.scope, parameter: trait.parameter,
    })));
}
/** RAW differs by edition. The campaign rules edition must be selected explicitly. */
export function flourishFrequency(edition: TraitEdition): 'turn' | 'round' {
  return edition === 'legacy' ? 'turn' : 'round';
}
