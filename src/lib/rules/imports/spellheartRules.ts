import type {CompiledEntry} from '../core/contracts';

/** The compiled rule for what a spellheart does after its owner casts a spell
 * by Activating it, on armor or on a weapon. */
export const afterItemSpell='AfterItemSpell';
export interface SpellheartGrant {readonly host:'armor'|'weapon';
 /** The spell must have one of these traits; absent when any spell counts. */
 readonly traits?:readonly string[];readonly noCantrip?:true;
 /** Two points on the owner's turns, or a number of seconds. */
 readonly until:'end-of-next-turn'|'start-of-next-turn'|number;
 /** Every Strike with the affixed weapon deals this as well. */
 readonly damage?:{readonly formula:string;readonly type:string;readonly persistent?:true};
 /** Property runes the affixed weapon has meanwhile. */
 readonly runes?:readonly string[];
 readonly resistance?:{readonly value:number;readonly types:readonly string[];readonly except?:'adamantine'|'ghost-touch';readonly origin?:string;
  /** Twice as much after a spell that is not a cantrip. */
  readonly doubled?:true};
 readonly concealed?:true}
export const spellheartUsage=(usage:string|undefined):boolean=>/^affixed-to-/.test(usage??'');
/** The grants of one entry, by where the heart is affixed. */
export const spellheartGrants=(entry:CompiledEntry):readonly SpellheartGrant[]=>entry.rules.filter(r=>r.type===afterItemSpell).map(r=>r.data as unknown as SpellheartGrant);
