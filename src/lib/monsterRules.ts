import {isLowLevelPrecisionRoot,reviewedLowLevelPrecision} from './rules/integration/lowLevelMonsterPassives';
import type { EnemyAbility, Combatant, WeaponAttack } from '../types/pf2e';
import rawCreatures from '../data/compendium/creatures.json';
import saveCatalog from '../data/compendium/runtime-monster-save-rules.json';
import dni from '../data/compendium/content-dni.json';
import {DIRE_WOLF_JAWS_ID,reviewedDireWolfJaws} from './rules/integration/packAnimals';
/** Exact semantic identity. Explicit source slugs win; legacy authored
 * records without a slug may resolve an exact historical label only. */
export function monsterAbilityRuleKey(ability:Pick<EnemyAbility,'name'|'ruleSlug'>):string {
 const key=(value:string)=>value.trim().toLowerCase().replace(/[\s_]+/g,'-');
 const id=key(ability.ruleSlug??ability.name);
 return id==='negative-healing'?'void-healing':id==='attack-of-opportunity'?'reactive-strike':id;
}
export interface MonsterStrikeRider {
 formula: string;
 category: 'ordinary' | 'precision';
 predicate: 'off-guard' | 'pack';
 weaponScope?: 'ranged';
}

const PUBLISHED_PREFIX='Published rule (manual unless separately automated): ';
/** Full, bounded source clause: weapon scope and precision are independent
 * of the ability's display name. No partial sentence or extra rider admitted. */
function rangedPrecisionClause(text:string):MonsterStrikeRider|undefined{
 const normalized=text.replace(/@UUID\[Compendium\.pf2e\.conditionitems\.Item\.Off-Guard\]/gi,'off-guard');
 const match=normalized.match(/^The [\w '’-]+['’]s ranged Strikes deal ([1-9]\d?d(?:4|6|8|10|12)) extra precision damage to off-guard creatures\.$/i);
 return match?{formula:match[1].toLowerCase(),category:'precision',predicate:'off-guard',weaponScope:'ranged'}:undefined;
}
export function monsterStrikeRiderApplies(rider:MonsterStrikeRider,weapon:Pick<WeaponAttack,'isRanged'>):boolean{
 return rider.weaponScope!=='ranged'||weapon.isRanged===true;
}
type RangedPrecisionOwner=Pick<Combatant,'id'|'side'|'sourceEnemyId'|'monsterSaveRoot'|'abilities'>;
type RangedPrecisionSource={name:string;action:string;actions:number|null;text:string;traits:string[];slug?:string};
/** Compile the complete ordinary Pack Attack clause, including the
 * published grammatical variants. All linked actors must retain the exact
 * acquired passive; a stale projected formula is not an acquisition. */
function packAttackClause(text:string):MonsterStrikeRider|undefined{
 const normalized=text.replace(/@Damage\[(\d+d\d+)\[untyped\]\]/g,'$1');
 const subject="[A-Za-z '’-]+";
 const dice="([1-9]\\d?d(?:4|6|8|10|12))";
 const head="^(?:The|A|An) "+subject+" (?:Strikes )?deals? ";
 const tail=" damage to (?:any creature(?: that's)?|creatures(?: that are)?) within (?:the )?reach of at least two of (?:the "+subject+"|its|their) allies\\.$";
 const match=normalized.match(new RegExp(head+"an? (?:extra|additional) "+dice+tail))??normalized.match(new RegExp(head+dice+" (?:extra|additional)"+tail));
 return match?{formula:match[1],category:'ordinary',predicate:'pack'}:undefined;
}
const packAttackRoots=new Map<string,RangedPrecisionSource>();
const publishedPackAttackRoots=new Set<string>();
for(const source of rawCreatures as unknown as readonly {id:string;abilities:readonly RangedPrecisionSource[]}[]){
 const rows=source.abilities.filter(a=>monsterAbilityRuleKey({name:a.name,ruleSlug:a.slug})==='pack-attack');
 if(!rows.length)continue;
 publishedPackAttackRoots.add(source.id);
 const row=rows[0];
 if(rows.length!==1||row.name!=='Pack Attack'||row.action!=='passive'||row.actions!==null||row.traits.length||
    !packAttackClause(row.text)||dni.archiveRevision!==saveCatalog.revision||
    dni.entries.some(e=>e.status==='DNI'&&(e.id===source.id||('root' in e&&e.root===source.id&&'ability' in e&&e.ability===row.name))))continue;
 packAttackRoots.set(source.id,row);
}
export const isPublishedPackAttackRoot=(id:string)=>packAttackRoots.has(id);
function ownedPublishedPackAttack(actor:Partial<RangedPrecisionOwner>):MonsterStrikeRider|undefined{
 const root=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||!root||root.revision!==saveCatalog.revision||root.actorId!==actor.id||!root.placementId||root.placementId!==actor.sourceEnemyId)return;
 const row=packAttackRoots.get(root.parentId);
 const owned=(actor.abilities??[]).filter(a=>monsterAbilityRuleKey(a)==='pack-attack');
 if(!row||owned.length!==1||owned[0].name!==row.name||owned[0].type!=='passive'||owned[0].actions!=='free'||owned[0].traits?.length!==0||owned[0].description!==PUBLISHED_PREFIX+row.text)return;
 return packAttackClause(row.text);
}
const rangedPrecisionRoots=new Map<string,RangedPrecisionSource>();
for(const source of rawCreatures as unknown as readonly {id:string;abilities:readonly RangedPrecisionSource[]}[]){
 const rows=source.abilities.filter(a=>a.action==='passive'&&a.actions===null&&!a.traits.length&&rangedPrecisionClause(a.text));
 if(rows.length===1)rangedPrecisionRoots.set(source.id,rows[0]);
}
export const isPublishedRangedPrecisionRoot=(id:string)=>rangedPrecisionRoots.has(id);
function ownedRangedPrecisionRider(actor:Partial<RangedPrecisionOwner>):MonsterStrikeRider|undefined{
 const root=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||!root||root.revision!==saveCatalog.revision||root.actorId!==actor.id||root.placementId!==actor.sourceEnemyId)return;
 const row=rangedPrecisionRoots.get(root.parentId);
 if(!row)return;
 const key=monsterAbilityRuleKey({name:row.name,ruleSlug:row.slug});
 const owned=(actor.abilities??[]).filter(a=>monsterAbilityRuleKey(a)===key);
 if(owned.length!==1||owned[0].name!==row.name||owned[0].type!=='passive'||owned[0].actions!=='free'||!!owned[0].traits?.length||owned[0].description!==PUBLISHED_PREFIX+row.text)return;
 return rangedPrecisionClause(row.text);
}

/** Recognize bounded passive damage clauses, not arbitrary ability prose.
 * The first sentence is the base rider; later conditional increases require
 * independent provenance and remain manual. */
export function publishedMonsterStrikeRider(ability: EnemyAbility): MonsterStrikeRider | undefined {
 if (ability.type !== 'passive') return;
 if(ability.actions==='free'&&ability.description.startsWith(PUBLISHED_PREFIX)){
  const ranged=rangedPrecisionClause(ability.description.slice(PUBLISHED_PREFIX.length));
  if(ranged)return ranged;
 }
 const name=monsterAbilityRuleKey(ability);
 if (name !== 'sneak-attack' && name !== 'pack-attack') return;
 const clause=ability.description.replace(/^Published rule \(manual unless separately automated\):\s*/i,'').split(/\.\s|\.$/)[0]
   .replace(/@UUID\[Compendium\.pf2e\.conditionitems\.Item\.Off-Guard\]/gi,'off-guard')
   .replace(/@Damage\[(\d+d\d+)\[untyped\]\]/gi,'$1');
 const match=clause.match(/\b(\d+d(?:4|6|8|10|12))\b(?:\s+extra)?\s+(precision\s+)?damage\b/i);
 if (!match || !/\b(?:extra|additional)\b/i.test(clause)) return;
 const predicate=name==='sneak-attack'?'off-guard':'pack';
 if (predicate==='off-guard' ? !/\boff-guard\b/i.test(clause) : !/\bwithin (?:the )?reach of at least two of\b/i.test(clause)) return;
 if (!/^[1-9]\d?d(?:4|6|8|10|12)$/i.test(match[1])) return;
 return {formula:match[1].toLowerCase(),category:match[2]?'precision':'ordinary',predicate};
}

/** Old encounter saves without ability records retain their previous formula
 * behavior. If an actual named source exists, it is authoritative. */
export function monsterStrikeRiders(actor: Pick<Combatant,'abilities'|'monsterSneakFormula'|'packAttackFormula'> & Partial<RangedPrecisionOwner>): MonsterStrikeRider[] {
 const result: MonsterStrikeRider[]=[];
 for (const [name,predicate,fallback,category] of [
  ['sneak-attack','off-guard',actor.monsterSneakFormula,'precision'],
  ['pack-attack','pack',actor.packAttackFormula,'ordinary'],
 ] as const) {
  if(name==='sneak-attack'&&actor.monsterSaveRoot&&isLowLevelPrecisionRoot(actor.monsterSaveRoot.parentId)){
   if(reviewedLowLevelPrecision(actor))result.push({formula:'1d4',category:'precision',predicate:'off-guard'});
   continue;
  }
  if(name==='pack-attack'&&actor.monsterSaveRoot&&publishedPackAttackRoots.has(actor.monsterSaveRoot.parentId)){
   const pack=ownedPublishedPackAttack(actor);
   if(pack)result.push(pack);
   continue;
  }
  const sources=(actor.abilities??[]).filter(a=>monsterAbilityRuleKey(a)===name);
  if (sources.length===1) {
   const parsed=publishedMonsterStrikeRider(sources[0]);
   if (parsed && !parsed.weaponScope) result.push(parsed);
  } else if (!sources.length && fallback) result.push({formula:fallback,category,predicate});
 }
 const ranged=ownedRangedPrecisionRider(actor);
 if(ranged)result.push(ranged);
 return result;
}

/** Pinned published Bravery is a complete two-clause passive: fear Will
 * success upgrade and one-point reduction on acquiring Frightened.
 * Match both clauses and the actual owned occurrence, not the label alone.
 * Accept the source export's inline condition link or its normalized text. */
export function publishedBravery(abilities:readonly EnemyAbility[],source:{name:string;abilities:readonly {name:string;action:string;actions:number|null;text:string;slug?:string}[]} |undefined):boolean{
 if(!source)return false;
 const owned=abilities.filter(a=>monsterAbilityRuleKey(a)==='bravery');
 const published=source.abilities.filter(a=>monsterAbilityRuleKey({name:a.name,ruleSlug:a.slug})==='bravery');
 if(owned.length!==1||published.length!==1)return false;
 const a=owned[0],p=published[0];
 if(a.type!=='passive'||a.actions!=='free'||p.action!=='passive'||p.actions!==null||
   a.name!==p.name||a.description!=='Published rule (manual unless separately automated): '+p.text)return false;
 const normalize=(text:string)=>text.replace(/<[^>]*>/g,' ').replace(/@UUID\[Compendium\.pf2e\.conditionitems\.Item\.Frightened\](?:\{[^}]*\})?|\[Reference:\s*Frightened\]/gi,'Frightened').replace(/\s+/g,' ').trim().toLowerCase();
 return normalize(p.text)===normalize('When the '+source.name+' rolls a success on a Will save against a fear effect, they get a critical success instead. In addition, any time they gain the Frightened condition, reduce its value by 1.');
}

/** Bind the complete standard reaction reference to the actual published
 * creature occurrence. Tail-only and other custom variants retain their
 * existing specialized weapon and trigger restrictions. */
export function publishedStandardReactiveStrike(abilities:readonly EnemyAbility[],source:{abilities:readonly {name:string;action:string;actions:number|null;traits:string[];text:string;slug?:string}[]}|undefined):boolean{
 if(!source)return false;
 const owned=abilities.filter(a=>monsterAbilityRuleKey(a)==='reactive-strike');
 const records=source.abilities.filter(a=>monsterAbilityRuleKey({name:a.name,ruleSlug:a.slug})==='reactive-strike');
 if(owned.length!==1||records.length!==1)return false;
 const a=owned[0],p=records[0];
 return a.type==='manual'&&a.actions==='reaction'&&p.action==='reaction'&&
  a.name===p.name&&a.description==='Published rule (manual unless separately automated): '+p.text&&
  /^\[Reference: (?:ReactiveStrike|AttackOfOpportunity)\]$/.test(p.text)&&
  (a.traits??[]).length===p.traits.length&&p.traits.every(t=>a.traits?.includes(t));
}

export function publishedMonsterFeatures(abilities:readonly EnemyAbility[]){
 const find=(name:string)=>abilities.find(a=>monsterAbilityRuleKey(a)===name)?.description??'';
 const sneak=abilities.find(a=>monsterAbilityRuleKey(a)==='sneak-attack'),pack=abilities.find(a=>monsterAbilityRuleKey(a)==='pack-attack');
 return {
  innateSlow:/permanently slowed 1/i.test(find('slow')) && /can't use reactions/i.test(find('slow')),
  monsterSneakFormula:sneak?publishedMonsterStrikeRider(sneak)?.formula:undefined,
  packAttackFormula:pack?publishedMonsterStrikeRider(pack)?.formula:undefined,
  hasFerocity:abilities.some(a=>monsterAbilityRuleKey(a)==='ferocity'&&a.actions==='reaction'),
  voidHealing:abilities.some(a=>monsterAbilityRuleKey(a)==='void-healing')
 };
}
export function followupAbility(enemy:Combatant,target:Combatant,weapon:WeaponAttack):'grab'|'knockdown'|undefined{
 const hit=enemy.lastStrikeHit;
 if(!hit||hit.targetId!==target.id||hit.weaponId!==weapon.id||enemy.actionsRemaining<1||enemy.defeated||target.defeated||weapon.isRanged)return;
 if(!Number.isFinite(enemy.skills.athletics))return;
 if(enemy.conditions?.some(c=>['Paralyzed','Unconscious','Restrained','Petrified'].includes(c.name)))return;
 const names=(weapon.attackEffects??[]).map(s=>s.toLowerCase().replace(/[-_]/g,' '));
 // Prefer Knockdown on a standing target, then Grab on a subsequent
 // qualifying Jaws hit against prone prey. Each requires its own hit.
 const candidates:readonly ('grab'|'knockdown')[]=weapon.id===DIRE_WOLF_JAWS_ID?(reviewedDireWolfJaws(enemy,weapon)?['knockdown','grab']:[]):['grab','knockdown'];
 for(const key of candidates){
  if(!names.includes(key)||enemy.abilities?.filter(a=>monsterAbilityRuleKey(a)===key&&a.actions===1).length!==1)continue;
  if(key==='grab'&&target.conditions.some(c=>['Grabbed','Restrained'].includes(c.name)))continue;
  if(key==='knockdown'&&target.conditions.some(c=>c.name==='Prone'))continue;
  return key;
 }
}
