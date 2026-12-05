import { lookupCompendiumFeat, normalizeRulesName } from './pf2eRulesCompendium';
import { canonicalFeatName, featKind } from './rulesFilter';
import { MAGUS_HYBRID_STUDIES, MONK_FIRST_LEVEL_FEATS } from './earlyClassFeatures';

export interface ClassFeatSlot { level: number; label: string; restriction?: 'class' | 'impulse' | 'evolution' }
export interface ClassFeatSelection { className: string; subclassName: string; ancestryName: string; level: number; selectedFeats: string[] }
/** Explicit native builder option mapping, not an import-name inference or
 * authorization to restore a saved provider. Only the reviewed first-doctrine
 * Shield Block route is represented; its other rules remain separate. */
export function reviewedDoctrineShieldGrant(className:string,subclassName:string,level:number) {
  if(className !== 'Cleric' || subclassName !== 'Warpriest' || !Number.isSafeInteger(level) || level < 1 || level > 20) return undefined;
  return {
    revision:'7d3884d3ef447afbb4434ec4d0802cceaa615ac7',
    classId:'classes:EizrWvUPMS67Pahd',
    choiceId:'class-features:tyrBwBTzo5t9Zho7',
    choiceEdge:'5lsvf',
    selectionId:'class-features:0Aocw3igLwna9cjp',
    progressionEdge:'6j8f7',
    wrapperId:'class-features:Qejo7FUWQtPTpgWH',
    doctrineId:'class-features:xxkszluN9icAiTO4',
    targetId:'feats:jM72TjJ965jocBV8',
    name:'Shield Block',
    minLevel:1,
  } as const;
}
const FIRST_LEVEL = new Set(['alchemist','barbarian','champion','commander','exemplar','fighter','guardian','gunslinger','inventor','investigator','kineticist','monk','ranger','rogue','swashbuckler','thaumaturge']);
/** Fixed grants are not interchangeable with selectable class feat slots. */
export function subclassFeatGrants(className: string, subclassName: string): string[] {
  const cls = className.toLowerCase(), sub = subclassName.toLowerCase();
  if (cls === 'druid') {
    if (sub.includes('animal order')) return ['Animal Companion'];
    if (sub.includes('leaf order')) return ['Leshy Familiar'];
    if (sub.includes('storm order')) return ['Storm Born'];
    if (sub.includes('untamed order')) return ['Untamed Form'];
  }
  if (cls === 'bard') {
    if (sub.includes('maestro')) return ['Lingering Composition'];
    if (sub.includes('polymath')) return ['Versatile Performance'];
    if (sub.includes('enigma')) return ['Bardic Lore'];
    if (sub.includes('warrior')) return ['Martial Performance'];
  }
  if (cls === 'cleric' && sub.includes('cloistered')) return ['Domain Initiate'];
  // The builder's monk "subclass" is the monk's single 1st-level class feat.
  if (cls === 'monk') return (MONK_FIRST_LEVEL_FEATS as readonly string[]).includes(subclassName) ? [subclassName] : [];
  if (cls === 'magus') return MAGUS_HYBRID_STUDIES[subclassName]?.grants ?? [];
  return [];
}
export function classFeatSlots(d: ClassFeatSelection): ClassFeatSlot[] {
  const cls = d.className.toLowerCase(), sub = d.subclassName.toLowerCase();
  const slots: ClassFeatSlot[] = [];
  // A monk's level-1 feat is chosen with the builder's level-1 monk feat selector.
  const monkFirstFeatChosen = cls === 'monk' && subclassFeatGrants(d.className, d.subclassName).length > 0;
  if (FIRST_LEVEL.has(cls) && !monkFirstFeatChosen) slots.push({level:1,label:'Class Feat 1'});
  // Evolution Feat (class-features:IPcdQAwJk0aZe5mg): one evolution feat at 1st level.
  if (cls === 'summoner') slots.push({level:1,label:'Evolution Feat',restriction:'evolution'});
  for (let level=2;level<=Math.min(20,d.level);level+=2) slots.push({level,label:'Class Feat '+level});
  if (cls==='barbarian' && sub.includes('fury')) slots.push({level:1,label:'Fury Instinct',restriction:'class'});
  if (cls==='wizard' && sub.includes('unified magical theory')) slots.push({level:1,label:'Unified Magical Theory',restriction:'class'});
  if (d.ancestryName.toLowerCase()==='human' && d.selectedFeats.some(n=>canonicalFeatName(n)==='natural ambition'))
    slots.push({level:1,label:'Natural Ambition',restriction:'class'});
  if (cls==='kineticist') {
    slots.push({level:1,label:'Kinetic Gate 1',restriction:'impulse'},{level:1,label:'Kinetic Gate 2',restriction:'impulse'});
    for (const level of [5,9,13,17]) if(level<=d.level) slots.push({level,label:'Gate Threshold '+level,restriction:'impulse'});
  }
  return slots.sort((a,b)=>a.level-b.level || Number(!a.restriction)-Number(!b.restriction));
}
/** Match eligible known selections to slots without counting skill archetype feats,
 * fixed subclass grants or Free Archetype selections as ordinary class picks.
 * This is a budget/level audit, not a full historical prerequisite reconstruction.
 */
export function auditClassFeatSlots(d: ClassFeatSelection) {
  const grants = new Set(subclassFeatGrants(d.className,d.subclassName).map(canonicalFeatName));
  const slots = classFeatSlots(d);
  const choices = d.selectedFeats.flatMap((name,index)=>{
    const f=lookupCompendiumFeat(name);
    if(!f || grants.has(canonicalFeatName(name))) return [];
    const kind=featKind(f);
    if(kind!=='class' && !(kind==='archetype' && f.c!=='skill' && !f.t.includes('skill'))) return [];
    return [{name,index,feat:f,kind}];
  });
  const owners: number[] = slots.map(()=>-1);
  const fits = (choice: typeof choices[number], slot: ClassFeatSlot) => {
    if(choice.feat.l>slot.level) return false;
    if(slot.restriction==='class') return choice.kind==='class';
    if(slot.restriction==='impulse') return choice.kind==='class' && choice.feat.t.includes('impulse');
    if(slot.restriction==='evolution') return choice.kind==='class' && choice.feat.t.includes('evolution');
    return true;
  };
  const place=(i:number,visited:Set<number>):boolean=>{
    for(let j=0;j<slots.length;j++){
      if(visited.has(j)||!fits(choices[i],slots[j])) continue;
      visited.add(j);
      if(owners[j]===-1||place(owners[j],visited)){owners[j]=i;return true;}
    }
    return false;
  };
  const unmatched:string[]=[];
  for(let i=0;i<choices.length;i++) if(!place(i,new Set())) unmatched.push(choices[i].name);
  const assigned = new Map<number,ClassFeatSlot>();
  owners.forEach((i,j)=>{if(i!==-1) assigned.set(choices[i].index,slots[j]);});
  return {slots,assigned,unmatched,used:assigned.size};
}
