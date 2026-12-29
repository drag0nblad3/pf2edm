import { ORACLE_MYSTERIES, oracleMysteryName } from './oracleClass';
import { wizardThesisFeatGrant } from './rules/spellcasting/wizardTheses';
import { lookupCompendiumFeat } from './pf2eRulesCompendium';
import { additionalArchetypeFeat, canonicalFeatName, featKind } from './rulesFilter';
import { MAGUS_HYBRID_STUDIES, MONK_FIRST_LEVEL_FEATS, gateChannelsImpulse, kineticGateElements } from './earlyClassFeatures';
import { championCauseGrant } from './rules/progression/champion';
import type { SkillKey } from '../types/pf2e';
import {PALATINE_DEDICATION,PALATINE_DETECTIVE,isPalatineDetective} from './palatineDetectiveSource';

/** Pinned ORC class-features archive: Druidic Order (8STJEFVJISujgpMR).
 * Order Explorer grants the feat only; Order Magic is a level-4 choice. */
export const DRUID_ORDERS = {
  'Animal Order': { skill: 'athletics', feat: 'Animal Companion', spells: ['Heal Animal'], companion: 'animal_companion', source: 'POBvoXifa9HaejAg' },
  'Leaf Order': { skill: 'diplomacy', feat: 'Leshy Familiar', spells: ['Cornucopia'], companion: 'familiar', source: 'u4nlOzPj2WHkIj9l' },
  'Storm Order': { skill: 'acrobatics', feat: 'Storm Born', spells: ['Tempest Surge'], source: 'acqqlYmti8D9QJi0' },
  'Untamed Order': { skill: 'intimidation', feat: 'Untamed Form', spells: ['Untamed Shift', 'Untamed Form'], source: 'v0EjtiwdeMj8ykI0' },
  'Flame Order': { skill: 'acrobatics', feat: 'Fire Lung', spells: ['Wildfire'], source: 'NdeFvIXdHwKYLiUj' },
  'Stone Order': { skill: 'crafting', feat: 'Steadying Stone', spells: ['Crushing Ground'], source: 'fKTewWlYgFuhl4KA' },
  'Cultivation Order': { skill: 'crafting', feat: 'Leshy Familiar', spells: ['Cornucopia'], companion: 'familiar', source: 'IiYUhFGqq2Nw0b5Y' },
  'Spore Order': { skill: 'intimidation', feat: 'Leshy Familiar', spells: ['Mushroom Patch'], companion: 'familiar', source: 'X0k3njLOLX0322Po' },
  'Wave Order': { skill: 'medicine', feat: 'Shore Step', spells: ['Rising Surf'], source: 'FuUXyv2yBs7zRgqT' },
} as const satisfies Record<string,{skill:SkillKey;feat:string;spells:readonly string[];companion?:'animal_companion'|'familiar';source:string}>;
type DruidOrder = { skill:SkillKey;feat:string;spells:readonly string[];companion?:'animal_companion'|'familiar';source:string };
export function druidOrder(className:string,subclassName:string):DruidOrder|undefined {
  if(className.trim().toLowerCase()!=='druid')return undefined;
  const key=Object.keys(DRUID_ORDERS).find(n=>n.toLowerCase()===subclassName.trim().toLowerCase()) as keyof typeof DRUID_ORDERS|undefined;
  return key ? DRUID_ORDERS[key] : undefined;
}

export interface ClassFeatSlot { level: number; label: string; restriction?: 'class' | 'impulse' | 'evolution' | 'palatine';
  /** Kineticist: the elements an impulse in this slot may use. */
  elements?: string[] }
export interface ClassFeatSelection { className: string; subclassName: string; ancestryName: string; level: number; selectedFeats: string[]; druidExploredOrder?: string; wizardThesis?:string; wizardExperimentalFeat?:string;
  /** Kineticist: the Gate's Threshold choice made at each level that has one. */
  kineticistThresholds?:Readonly<Record<number,string>> }
/** Level 2–3 native Order Explorer: an explicit other order and a real slot.
 * Never infer membership from a bare imported feat name or stale draft choice. */
export function druidExploration(d:ClassFeatSelection,audit=auditClassFeatSlots(d)){
 const initial=druidOrder(d.className,d.subclassName);
 const name=d.druidExploredOrder;
 const explored=name&&druidOrder(d.className,name);
 if(!initial||!explored||initial===explored||d.level<2||d.level>3)return undefined;
 const idx=d.selectedFeats.findIndex((n,i)=>canonicalFeatName(n)==='order explorer'&&audit.assigned.get(i)?.level===2);
 if(idx<0)return undefined;
 const orderName=Object.keys(DRUID_ORDERS).find(k=>druidOrder(d.className,k)===explored)!;
 return {order:explored,orderName,index:idx};
}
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
const FIRST_LEVEL = new Set(['alchemist','barbarian','champion','commander','exemplar','fighter','guardian','gunslinger','inventor','investigator','kineticist','monk','ranger','rogue','runesmith','swashbuckler','thaumaturge']);
/** Fixed grants are not interchangeable with selectable class feat slots. */
export function subclassFeatGrants(className: string, subclassName: string): string[] {
  const cls = className.toLowerCase(), sub = subclassName.toLowerCase();
  if (cls === 'champion') return championCauseGrant(subclassName);
  if (cls === 'druid') {
    const order=druidOrder(className,subclassName);
    return order ? [order.feat] : [];
  }
  if (cls === 'bard') {
    if (sub.includes('maestro')) return ['Lingering Composition'];
    if (sub.includes('polymath')) return ['Versatile Performance'];
    if (sub.includes('enigma')) return ['Bardic Lore'];
    if (sub.includes('warrior')) return ['Martial Performance'];
    if (sub==='trickster'||sub==='trickster muse') return ['Bamboozling Performance'];
  }
  if(cls==='investigator') {
    // That's Odd and Pointed Question are DNI; omit the grants without substitution.
    if(sub==='empiricism')return ['Empiricism Methodology','Expeditious Inspection'];
    if(sub==='forensic medicine')return ['Forensic Medicine Methodology','Forensic Acumen','Battle Medicine'];
    if(sub==='interrogation')return ['Interrogation Methodology','No Cause for Alarm'];
    if(sub==='palatine detective')return [PALATINE_DETECTIVE,'Quick Identification'];
    if(sub==='alchemical sciences')return ['Alchemical Sciences Methodology','Alchemical Crafting','Quick Tincture'];
  }
  if (cls === 'cleric' && sub.includes('cloistered')) return ['Domain Initiate'];
  // The builder's monk "subclass" is the monk's single 1st-level class feat.
  if (cls === 'monk') return (MONK_FIRST_LEVEL_FEATS as readonly string[]).includes(subclassName) ? [subclassName] : [];
  if (cls === 'magus') return MAGUS_HYBRID_STUDIES[subclassName]?.grants ?? [];
  // Mystery: its 1st-level cursebound oracle feat (class-features:PRJYLksQEwT39bTl).
  if (cls === 'oracle') { const m = oracleMysteryName(subclassName); return m ? [ORACLE_MYSTERIES[m].feat] : []; }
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
  for (let level=2;level<=Math.min(20,d.level);level+=2) slots.push({level,label:'Class Feat '+level,...(level===2&&isPalatineDetective(d.className,d.subclassName)?{restriction:'palatine' as const}:{})});
  if (cls==='barbarian' && sub.includes('fury')) slots.push({level:1,label:'Fury Instinct',restriction:'class'});
  if (cls==='wizard' && sub.includes('unified magical theory')) slots.push({level:1,label:'Unified Magical Theory',restriction:'class'});
  if (d.ancestryName.toLowerCase()==='human' && d.selectedFeats.some(n=>canonicalFeatName(n)==='natural ambition'))
    slots.push({level:1,label:'Natural Ambition',restriction:'class'});
  if (cls==='kineticist') {
    // Kinetic Gate (class-features:IDBB44egwiQ4qZNh): a single gate gives two impulses
    // of its element; a dual gate gives one impulse of each element.
    const elements=kineticGateElements(d.subclassName);
    // Forking the path at a threshold adds an element from that level on.
    for(const slot of slots)slot.elements=[...elements,...Object.entries(d.kineticistThresholds??{}).flatMap(([at,pick])=>
      Number(at)<=slot.level&&pick.startsWith('Fork: ')?[pick.slice(6).split(' ')[0]]:[])];
    slots.push({level:1,label:'Kinetic Gate 1',restriction:'impulse',elements:elements.slice(0,1)},{level:1,label:'Kinetic Gate 2',restriction:'impulse',elements:elements.slice(-1)});
  }
  return slots.sort((a,b)=>a.level-b.level || Number(!a.restriction)-Number(!b.restriction));
}
/** Match eligible known selections to slots without counting skill archetype feats,
 * fixed subclass grants or Free Archetype selections as ordinary class picks.
 * This is a budget/level audit, not a full historical prerequisite reconstruction.
 */
export function auditClassFeatSlots(d: ClassFeatSelection) {
  const grants = new Set(subclassFeatGrants(d.className,d.subclassName).map(canonicalFeatName));
  const thesisGrant=wizardThesisFeatGrant(d.className,d.wizardThesis,d.wizardExperimentalFeat);
  if(thesisGrant)grants.add(canonicalFeatName(thesisGrant));
  const slots = classFeatSlots(d);
  const choices = d.selectedFeats.flatMap((name,index)=>{
    const raw=lookupCompendiumFeat(name);
    const f=raw&&additionalArchetypeFeat(raw,d.className);
    if(!f || grants.has(canonicalFeatName(name))) return [];
    const kind=featKind(f);
    if(kind!=='class' && !(kind==='archetype' && f.c!=='skill' && !f.t.includes('skill'))) return [];
    return [{name,index,feat:f,kind}];
  });
  const owners: number[] = slots.map(()=>-1);
  const fits = (choice: typeof choices[number], slot: ClassFeatSlot) => {
    if(choice.feat.l>slot.level) return false;
    if(slot.elements&&choice.feat.t.includes('impulse')&&!gateChannelsImpulse(choice.feat.t,slot.elements)) return false;
    if(slot.restriction==='palatine') return choice.feat.sourceId===PALATINE_DEDICATION;
    if(slot.restriction==='class') return choice.kind==='class';
    if(slot.restriction==='impulse') return choice.kind==='class' && choice.feat.t.includes('impulse');
    if(slot.restriction==='evolution') return choice.kind==='class' && choice.feat.t.includes('evolution');
    return true;
  };
  const place=(i:number,visited:Set<number>):boolean=>{
    // Gate slots: an open one first, so a later pick does not move an earlier one to another slot.
    const open=slots.findIndex((slot,j)=>slot.elements&&owners[j]===-1&&!visited.has(j)&&fits(choices[i],slot));
    if(open!==-1){owners[open]=i;return true;}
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
