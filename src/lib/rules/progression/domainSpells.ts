import inventory from '../../../data/compendium/owned-rule-inventory.json';

export type DomainSpell={readonly name:string;readonly sourceId:string};
type DomainSpells=Readonly<Record<string,DomainSpell>>;
/** Deity records still use the names three domains had before they were renamed. */
const RENAMED:Readonly<Record<string,string>>={void:'nothingness',wyrmkin:'dragon',delirium:'disorientation'};
const domains:Readonly<Record<string,{initial:DomainSpell;advanced:DomainSpell}>>=inventory.domains;
const table=(kind:'initial'|'advanced'):DomainSpells=>Object.fromEntries([
 ...Object.entries(domains).map(([domain,spells])=>[domain,spells[kind]] as const),
 ...Object.entries(RENAMED).map(([old,current])=>[old,domains[current][kind]] as const)]);

/** Every domain's spells, by exact pinned spell id, from Foundry's Domains
 * journal (owned-rule-inventory `domains`). */
export const DOMAIN_INITIAL_SPELLS:DomainSpells=table('initial');
export const DOMAIN_ADVANCED_SPELLS:DomainSpells=table('advanced');
