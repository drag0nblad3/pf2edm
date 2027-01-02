import type { ImportedFeat } from '../types/pf2e';
import featLinks from '../data/compendium/feats-source-links.json';
import { DRUID_ORDERS } from './druidOrderSources';
import { isDniFeat } from './compendium/contentDni';

export type BasicClassFeatRow = {
  readonly name: string;
  readonly rootId: string;
  readonly rootName: string;
  readonly classTrait: string;
};

/** Level-4 multiclass archetype feats that grant one 1st- or 2nd-level feat
 * from the corresponding class. */
export const basicClassFeatRoots: Readonly<Record<string, BasicClassFeatRow>> = {
  'feats:h5ZT9i79BFVJ0VfE': { name: 'Basic Concoction', rootId: 'feats:CJMkxlxHiHZQYDCz', rootName: 'Alchemist Dedication', classTrait: 'alchemist' },
  'feats:7sJ7DzulbMjGWABJ': { name: 'Spiritual Awakening', rootId: 'feats:5hFFM5TmhKYSQwtG', rootName: 'Animist Dedication', classTrait: 'animist' },
  'feats:Sr6CcCXceV8ALAmB': { name: 'Basic Fury', rootId: 'feats:WVU0c8rgcpGSRqSi', rootName: 'Barbarian Dedication', classTrait: 'barbarian' },
  'feats:JM0umAUx30mAkuTz': { name: "Basic Muse's Whispers", rootId: 'feats:dIH771mt4PcVTyAs', rootName: 'Bard Dedication', classTrait: 'bard' },
  'feats:uKBT0D9gxdwMcwNl': { name: 'Basic Devotion', rootId: 'feats:0YjetnLVIUz9zQt5', rootName: 'Champion Dedication', classTrait: 'champion' },
  'feats:7Pb1WL8abrPBTPrH': { name: 'Basic Dogma', rootId: 'feats:smCDaPlpRDA47xjK', rootName: 'Cleric Dedication', classTrait: 'cleric' },
  'feats:pYG2LqJ644pzwtIG': { name: 'Basic Field Training', rootId: 'feats:e9iVLfL7KIfUG3NV', rootName: 'Commander Dedication', classTrait: 'commander' },
  'feats:kUa8PBjKmBk04zmc': { name: 'Basic Wilding', rootId: 'feats:vhw3n86TEs6laopA', rootName: 'Druid Dedication', classTrait: 'druid' },
  'feats:MzlfDSCx4fLJEVS2': { name: 'Basic Glory', rootId: 'feats:qvWmW5JWpVBDyGqe', rootName: 'Exemplar Dedication', classTrait: 'exemplar' },
  'feats:baD02AcIpU7xUBlD': { name: 'Basic Maneuver', rootId: 'feats:mvNa9KfQooHYEXoA', rootName: 'Fighter Dedication', classTrait: 'fighter' },
  'feats:FQEV0unwDlvPkyGo': { name: 'Basic Defender', rootId: 'feats:zNInvTqZrDdNJAS7', rootName: 'Guardian Dedication', classTrait: 'guardian' },
  'feats:1VrV24hhPSEvuKgT': { name: 'Basic Shooting', rootId: 'feats:USt0jwK8XI5loG4E', rootName: 'Gunslinger Dedication', classTrait: 'gunslinger' },
  'feats:asPQEfYCcsbYxx6K': { name: 'Basic Breakthrough', rootId: 'feats:JIpjpZ8VneQomkZw', rootName: 'Inventor Dedication', classTrait: 'inventor' },
  'feats:X0NFLIn1bqj6bnd0': { name: 'Basic Deduction', rootId: 'feats:CZXhJS55rG5H6PpB', rootName: 'Investigator Dedication', classTrait: 'investigator' },
  'feats:6tDIVv2gafdO6GV4': { name: 'Through the Gate', rootId: 'feats:CbfszeYw3cf99kdv', rootName: 'Kineticist Dedication', classTrait: 'kineticist' },
  'feats:TltRTR1e5KGly64k': { name: 'Basic Martial Magic', rootId: 'feats:TxKWgxor49xntDlU', rootName: 'Magus Dedication', classTrait: 'magus' },
  'feats:BridkNEysTuSOOLM': { name: 'Basic Kata', rootId: 'feats:renUpSO6MJXPSXow', rootName: 'Monk Dedication', classTrait: 'monk' },
  'feats:xX9qEsxYh01N3rdX': { name: 'Basic Death Dealing', rootId: 'feats:Tt6WVxyR4YjmvZLO', rootName: 'Necromancer Dedication', classTrait: 'necromancer' },
  'feats:NdgMxlz5I1ddT0Zi': { name: 'Basic Mysteries', rootId: 'feats:OUNj8nXTHwGcEdlh', rootName: 'Oracle Dedication', classTrait: 'oracle' },
  'feats:sHS5LQfBHdCsv6vZ': { name: 'Basic Thoughtform', rootId: 'feats:OW3W2vMARiojda7e', rootName: 'Psychic Dedication', classTrait: 'psychic' },
  'feats:mV911W6MTGMvHPbE': { name: "Basic Hunter's Trick", rootId: 'feats:R00qiDE5pBctgtyU', rootName: 'Ranger Dedication', classTrait: 'ranger' },
  'feats:xMTC8UOerwGyCtaN': { name: 'Basic Trickery', rootId: 'feats:bCWieNDC1CD35tin', rootName: 'Rogue Dedication', classTrait: 'rogue' },
  'feats:jIDyfWxYArbqWH9O': { name: 'Basic Rune Magic', rootId: 'feats:q80NDr8pDhyCyyAl', rootName: 'Runesmith Dedication', classTrait: 'runesmith' },
  'feats:nT9Z4OPDTOg2AGYc': { name: 'Basic Blood Potency', rootId: 'feats:5UQagWB13Z8xR5Z6', rootName: 'Sorcerer Dedication', classTrait: 'sorcerer' },
  'feats:TC6zELq2BOqVfgMh': { name: 'Basic Synergy', rootId: 'feats:SwzPqEsLzZpNufvm', rootName: 'Summoner Dedication', classTrait: 'summoner' },
  'feats:sE7x3QAel4VGdkgn': { name: 'Basic Flair', rootId: 'feats:eAlrvPVb8qt8Lruw', rootName: 'Swashbuckler Dedication', classTrait: 'swashbuckler' },
  'feats:YehcIyxY5KnhPlx5': { name: 'Basic Thaumaturgy', rootId: 'feats:gQAQRHxpFKEkNQFs', rootName: 'Thaumaturge Dedication', classTrait: 'thaumaturge' },
  'feats:geESDWQVvwScyPph': { name: 'Basic Witchcraft', rootId: 'feats:y0vdu6DGhKKElmE6', rootName: 'Witch Dedication', classTrait: 'witch' },
  'feats:DBsqWivnSaEo8jz5': { name: 'Basic Arcana', rootId: 'feats:oQ6EZRFXbHWCx08C', rootName: 'Wizard Dedication', classTrait: 'wizard' },
};

export const advancedClassFeatRoots: Readonly<Record<string, { readonly name: string; readonly basicId: string }>> = {
  'feats:HtH8MONAzx4eYuJY': { name: 'Advanced Concoction', basicId: 'feats:h5ZT9i79BFVJ0VfE' },
  'feats:1OK4gFxX0eyzuHvC': { name: "Animist's Power", basicId: 'feats:7sJ7DzulbMjGWABJ' },
  'feats:lt9bQDI7ZXPA7wPw': { name: 'Advanced Fury', basicId: 'feats:Sr6CcCXceV8ALAmB' },
  'feats:eTqWgfojpvuigdvx': { name: "Advanced Muse's Whispers", basicId: 'feats:JM0umAUx30mAkuTz' },
  'feats:7JjNWSuutkjrMrd0': { name: 'Advanced Devotion', basicId: 'feats:uKBT0D9gxdwMcwNl' },
  'feats:tkMEdh0gM07teWkx': { name: 'Advanced Dogma', basicId: 'feats:7Pb1WL8abrPBTPrH' },
  'feats:mFk9QMPrubJ1xfIU': { name: 'Advanced Field Training', basicId: 'feats:pYG2LqJ644pzwtIG' },
  'feats:l9K62T7qMCvJXUoY': { name: 'Advanced Wilding', basicId: 'feats:kUa8PBjKmBk04zmc' },
  'feats:cNYfClpqqGDC4j7A': { name: 'Advanced Glory', basicId: 'feats:MzlfDSCx4fLJEVS2' },
  'feats:euWpgjPNcDjeXAWQ': { name: 'Advanced Maneuver', basicId: 'feats:baD02AcIpU7xUBlD' },
  'feats:sabbfPz4YuVzRX1j': { name: 'Advanced Defender', basicId: 'feats:FQEV0unwDlvPkyGo' },
  'feats:XkemuXgSQtxFAhZ8': { name: 'Advanced Shooting', basicId: 'feats:1VrV24hhPSEvuKgT' },
  'feats:CmA8t7MRMOzLTeUj': { name: 'Advanced Breakthrough', basicId: 'feats:asPQEfYCcsbYxx6K' },
  'feats:L1rCuwsCKWd9zlS3': { name: 'Advanced Deduction', basicId: 'feats:X0NFLIn1bqj6bnd0' },
  'feats:ztRfsRDE7hdGbgG0': { name: 'Advanced Element Control', basicId: 'feats:6tDIVv2gafdO6GV4' },
  'feats:fSNgVtt8y5uTCYvf': { name: 'Advanced Martial Magic', basicId: 'feats:TltRTR1e5KGly64k' },
  'feats:TYP0Ee4o3p9LDodd': { name: 'Advanced Kata', basicId: 'feats:BridkNEysTuSOOLM' },
  'feats:IDXCr8LjtIKs2ETJ': { name: 'Advanced Death Dealing', basicId: 'feats:xX9qEsxYh01N3rdX' },
  'feats:PxTRE0mFEO3tyt8h': { name: 'Advanced Mysteries', basicId: 'feats:NdgMxlz5I1ddT0Zi' },
  'feats:BxO5l9tH9y1xNzzi': { name: 'Advanced Thoughtform', basicId: 'feats:sHS5LQfBHdCsv6vZ' },
  'feats:f754txt1ZyhVWXHk': { name: "Advanced Hunter's Trick", basicId: 'feats:mV911W6MTGMvHPbE' },
  'feats:rXY2fhyteYhaQnMl': { name: 'Advanced Trickery', basicId: 'feats:xMTC8UOerwGyCtaN' },
  'feats:VHay3f9GQoIeAo3r': { name: 'Advanced Rune Magic', basicId: 'feats:jIDyfWxYArbqWH9O' },
  'feats:S25iRw2X9hmGRMyO': { name: 'Advanced Blood Potency', basicId: 'feats:nT9Z4OPDTOg2AGYc' },
  'feats:lqs4MIlO1N1YglOi': { name: 'Advanced Synergy', basicId: 'feats:TC6zELq2BOqVfgMh' },
  'feats:SHhiLn0OSILEXNOj': { name: 'Advanced Flair', basicId: 'feats:sE7x3QAel4VGdkgn' },
  'feats:FIVuc2TRaLXiCGkn': { name: 'Advanced Thaumaturgy', basicId: 'feats:YehcIyxY5KnhPlx5' },
  'feats:pIG5hWjZtzZJ3VOZ': { name: 'Advanced Witchcraft', basicId: 'feats:geESDWQVvwScyPph' },
  'feats:Tg3Iyq55xW9PTSW9': { name: 'Advanced Arcana', basicId: 'feats:DBsqWivnSaEo8jz5' },
};

/** Feats an archetype lists as "additional": the class record at the archetype's own
 * level, without its class traits. Add a row from the archetype's published list. */
export const additionalArchetypeFeats:Readonly<Record<string,{name:string;level:number;dedication:string;/** Another feat it needs. */needs?:string}>>={
 'feats:sjChYEuEWPqndCSK':{name:'Dual-Weapon Reload',level:4,dedication:'Dual-Weapon Warrior Dedication'},
 'feats:Y8LHfkzGyOhPlUou':{name:'Twin Parry',level:4,dedication:'Dual-Weapon Warrior Dedication'},
 'feats:dF1HR6TqyMz03o6F':{name:'Combat Grab',level:4,dedication:'Wrestler Dedication'},
 'feats:w0nSRBNwexM5Dh0D':{name:'Whirling Throw',level:6,dedication:'Wrestler Dedication'},
 'feats:dFQj6gLrbQi7APiA':{name:'Agile Shield Grip',level:4,dedication:'Bastion Dedication'},
 'feats:6GN1zh3RcnZhrzxP':{name:'Everstand Stance',level:4,dedication:'Bastion Dedication'},
 'feats:3y459uK2qfWtS9q4':{name:'Everstand Strike',level:6,dedication:'Bastion Dedication',needs:'Everstand Stance'},
 'feats:tHqlcgcxHXzqLHPZ':{name:'Shielded Stride',level:6,dedication:'Bastion Dedication'},
 'feats:dHUoQVzDa9Cf4QCG':{name:'Reflexive Shield',level:8,dedication:'Bastion Dedication'},
 'feats:5vXc2s2siR1ihpBT':{name:'Shield Warden',level:8,dedication:'Bastion Dedication'},
 'feats:zilwynzk8lIujgZo':{name:'Mercy',level:6,dedication:'Blessed One Dedication'},
 'feats:added-invigorating-mercy':{name:'Invigorating Mercy',level:8,dedication:'Blessed One Dedication',needs:'Mercy'},
 'feats:aiHbS8FGNYAQBF62':{name:'Accelerating Touch',level:6,dedication:'Blessed One Dedication'},
};
/** The records of such a feat that its owner took through the archetype. */
export function additionalArchetypeFeatRecords(owner:{level:number;feats?:readonly ImportedFeat[]},name:string,sourceId?:string):ImportedFeat[]{
 const key=name.trim().toLowerCase(),[id,row]=Object.entries(additionalArchetypeFeats).find(([,r])=>r.name.toLowerCase()===key)??[];
 if(!id||!row||sourceId!==undefined&&sourceId!==id||isDniFeat(row.name,id))return [];
 const has=(n:string)=>owner.feats?.filter(f=>f.category==='Archetype'&&f.name===n&&f.level<=owner.level)??[];
 return has(row.dedication).length?has(row.name).filter(f=>f.level>=row.level&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===id)):[];
}

/** A class feat acquired through a multiclass grant is owned by the character,
 * not by their primary class. Validate the exact recorded selection and the
 * dedication chain before a class-scoped consumer can use it. */
function directGrantedMulticlassFeats(owner: {level: number; feats?: readonly ImportedFeat[]}, sourceId: string, name: string, classTrait: string, minimumLevel: number): ImportedFeat[] {
  const feats = owner.feats ?? [];
  if (isDniFeat(name, sourceId)) return [];
  const exact = (f: ImportedFeat, id: string) => f.publishedFeatSourceId === id && (!f.sourceLink || f.sourceLink.documentId === id && f.sourceLink.revision === featLinks.revision);
  return feats.filter(child => child.name===name&&exact(child,sourceId)&&feats.some(parent => {
    if (parent.category !== 'Archetype' || !parent.slot || parent.extra?.split(' | ')[0] !== name || !parent.publishedFeatSourceId || !exact(parent, parent.publishedFeatSourceId) || parent.level > owner.level) return false;
    const basic = basicClassFeatRoots[parent.publishedFeatSourceId];
    const advanced = advancedClassFeatRoots[parent.publishedFeatSourceId];
    const row = basic ?? (advanced && basicClassFeatRoots[advanced.basicId]);
    if (!row || row.classTrait !== classTrait || parent.name !== (basic ? row.name : advanced?.name) || parent.level < (basic ? 4 : 6) || minimumLevel > (basic ? 2 : Math.floor(parent.level / 2))) return false;
    const roots = feats.filter(f => f.category === 'Archetype' && f.name === row.rootName && exact(f, row.rootId) && !!f.slot && f.slot !== parent.slot && f.level >= 2 && f.level <= parent.level);
    if (roots.length !== 1) return false;
    if (advanced && !feats.some(f => f.category === 'Archetype' && f.name === row.name && exact(f, advanced.basicId) && !!f.slot && f.slot !== parent.slot && f.slot !== roots[0].slot && f.level >= 4 && f.level <= parent.level)) return false;
    return child.category === 'Class' && child.name === name && exact(child, sourceId) && child.level === parent.level && child.slot === 'Granted by ' + parent.name && child.id === parent.id + ':grant:' + sourceId && (parent.extra === name || parent.extra === name + ' | ' + child.extra);
  }));
}

export function isRepeatableCreatedCasterGrant(feat: {sourceId?:string;n:string;l:number}|null|undefined): boolean {
 const row=feat?.sourceId&&advancedClassFeatRoots[feat.sourceId];
 return !!row&&feat?.l===6&&row.name===feat.n&&['wizard','druid'].includes(basicClassFeatRoots[row.basicId].classTrait);
}
type MulticlassOwner={level:number;feats?:readonly ImportedFeat[]};
export const DRUID_EXPLORER_SOURCE='feats:9onf3uGvZRnNLPR6';
export const DRUID_ORDER_MAGIC_SOURCE='feats:oHdUwzUUblg3neCT';
export function multiclassDruidExplorations(owner:MulticlassOwner){
 const feats=owner.feats??[];
 const roots=feats.filter(f=>f.publishedFeatSourceId==='feats:vhw3n86TEs6laopA'&&f.category==='Archetype'&&f.name==='Druid Dedication'&&(!f.sourceLink||f.sourceLink.documentId===f.publishedFeatSourceId&&f.sourceLink.revision===featLinks.revision));
 if(roots.length!==1)return [];
 const root=roots[0];
 const original=root?.extra?.split(' · ').find(v=>v.startsWith('Druidic order: '))?.slice('Druidic order: '.length);
 if(!original||!Object.hasOwn(DRUID_ORDERS,original))return [];
 return directGrantedMulticlassFeats(owner,DRUID_EXPLORER_SOURCE,'Order Explorer','druid',2).flatMap(explorer=>{
  const [name,subchoice,...rest]=explorer.extra?.split(': ')??[];
  if(rest.length)return [];
  if(!name||name===original||!Object.hasOwn(DRUID_ORDERS,name))return [];
  const order=DRUID_ORDERS[name as keyof typeof DRUID_ORDERS];
  if(order.feat==='Leshy Familiar'&&(!['Plant','Fungus'].includes(subchoice??'')||(name==='Spore Order'||original==='Spore Order')&&subchoice!=='Fungus')||
   order.feat==='Animal Companion'&&!subchoice||!('companion' in order)&&subchoice)return [];
  const child=feats.find(f=>f.category==='Class'&&f.name===order.feat&&f.publishedFeatSourceId===order.featSource&&f.level===explorer.level&&f.slot==='Granted by Order Explorer'&&f.id===explorer.id+':grant:'+f.publishedFeatSourceId&&f.extra===subchoice&&
   !!f.publishedFeatSourceId&&(!f.sourceLink||f.sourceLink.documentId===f.publishedFeatSourceId&&f.sourceLink.revision===featLinks.revision)&&!isDniFeat(f.name,f.publishedFeatSourceId));
  return child?[{explorer,name,child,order}]:[];
 });
}
export function grantedMulticlassFeatRecords(owner:MulticlassOwner,sourceId:string,name:string,classTrait:string,minimumLevel:number):ImportedFeat[]{
 const direct=[...directGrantedMulticlassFeats(owner,sourceId,name,classTrait,minimumLevel),...additionalArchetypeFeatRecords(owner,name,sourceId)];
 if(classTrait!=='druid'||minimumLevel!==1||isDniFeat(name,sourceId))return direct;
 return [...direct,...multiclassDruidExplorations(owner).filter(x=>x.child.name===name&&x.child.publishedFeatSourceId===sourceId).map(x=>x.child)];
}
export function ownsGrantedMulticlassFeat(owner:MulticlassOwner,sourceId:string,name:string,classTrait:string,minimumLevel:number):boolean{
 return grantedMulticlassFeatRecords(owner,sourceId,name,classTrait,minimumLevel).length>0;
}
