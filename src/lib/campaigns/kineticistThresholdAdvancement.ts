import type {CharacterSheet,ImportedFeat} from '../../types/pf2e';
import {classLevelFeatureRequirements} from '../characterSourceFacts';
import {knownKineticElements,type BlastElement} from '../playerRules';
import {listCompendiumFeats,type CompendiumFeat} from '../pf2eRulesCompendium';
import {checkFeatEligibility,contextFromCharacter,featKind,canonicalFeatName} from '../rulesFilter';
import {classifyImportedFeat} from '../pf2eCompendium';
import {featNeedsSelection} from '../advancementFeatChoices';

export const THRESHOLD_PARENT='class-features:vEiENk0IzuzRQesp';
// Literal tagged gate documents in the pinned Rage of Elements archive.
// The existing blast consumer owns the element profile; no new blast table.
const gateSources:Readonly<Record<BlastElement,string>>={
 air:'class-features:X11Y3T1IzmtNqGMV',earth:'class-features:dEm00L1XFXFCH2wS',
 fire:'class-features:PfeDtJBJdUun0THS',metal:'class-features:21JjdNW0RQ2LfaH3',
 water:'class-features:MvunDFH8Karxee0t',wood:'class-features:8X8db58vKx21L0Dr',
};
const title=(e:string)=>e[0].toUpperCase()+e.slice(1);
type Requirement=NonNullable<ReturnType<typeof classLevelFeatureRequirements>>[number];
/** Only Fork the Path at the first threshold. Expand requires junction
 * ownership and its distinct mechanics; later thresholds have separate edges. */
export function kineticistThresholdEdge(g:Requirement){
 return g.sourceId===THRESHOLD_PARENT&&g.identityResolved&&g.level===5&&
 g.choices.length===4&&g.choices.some(c=>c.flag==='elementFork')&&g.choices.some(c=>c.flag==='impulseExpand')&&
 g.grants.some(r=>r.uuid==='{item|flags.system.rulesSelections.elementFork}');
}
type ForkChoice={value:string;element:BlastElement;feat:CompendiumFeat;junction?:'resistance'|'impulse'|'critical'|'aura'};
function forkChoices(pc:CharacterSheet):ForkChoice[]{
 if(pc.source!=='builder'||pc.className!=='Kineticist'||![4,5].includes(pc.level)||
 pc.feats.some(f=>f.publishedFeatSourceId===THRESHOLD_PARENT))return [];
 const known=knownKineticElements([pc.subclass??'',...pc.specials]);
 if(!known.length||known.length>=6)return [];
 const pool=listCompendiumFeats(f=>!!f.sourceId&&f.l<=5&&f.rm===1&&(!f.ra||f.ra==='common')&&
 f.t.includes('kineticist')&&f.t.includes('impulse')&&!f.t.includes('composite')&&featKind(f)==='class');
 const ctx=contextFromCharacter({...pc,level:5});
 return (Object.keys(gateSources) as BlastElement[]).filter(e=>!known.includes(e)).flatMap(element=>{
  const elements=Object.keys(gateSources);
  return pool.filter(f=>f.t.includes(element)&&elements.filter(e=>f.t.includes(e)).length===1&&
   !pc.feats.some(owned=>owned.publishedFeatSourceId===f.sourceId||canonicalFeatName(owned.name)===canonicalFeatName(f.n))&&
   !featNeedsSelection(f)&&checkFeatEligibility(f,ctx,{slotLevel:5}).status==='ok'&&
   pool.filter(other=>other.sourceId===f.sourceId).length===1&&
   classifyImportedFeat(f.n,'Class',5).publishedFeatSourceId===f.sourceId)
   .sort((a,b)=>b.l-a.l||a.n.localeCompare(b.n))
   .map(feat=>({element,feat,value:'Fork: '+title(element)+' — '+feat.n+' ('+feat.sourceId+')'}));
 });
}
export function kineticistForkOptions(pc:CharacterSheet):string[]{return pc.level===4?forkChoices(pc).map(c=>c.value):[];}
const JUNCTION_ID='class-features:jx70hPakuTgB3lM5';
function expandChoices(pc:CharacterSheet):ForkChoice[]{
 if(pc.source!=='builder'||pc.className!=='Kineticist'||![4,5].includes(pc.level)||
 pc.feats.some(f=>f.publishedFeatSourceId===THRESHOLD_PARENT))return [];
 const known=knownKineticElements([pc.subclass??'',...pc.specials]);
 const pool=listCompendiumFeats(f=>!!f.sourceId&&f.l<=5&&f.rm===1&&(!f.ra||f.ra==='common')&&
 f.t.includes('kineticist')&&f.t.includes('impulse')&&featKind(f)==='class');
 const ctx=contextFromCharacter({...pc,level:5});
 const eligible=pool.filter(f=>{
  const elements=Object.keys(gateSources).filter(e=>f.t.includes(e)) as BlastElement[];
  return elements.length>0&&elements.every(e=>known.includes(e))&&
   (f.t.includes('composite')?elements.length>=2:elements.length===1)&&
   !pc.feats.some(owned=>owned.publishedFeatSourceId===f.sourceId||canonicalFeatName(owned.name)===canonicalFeatName(f.n))&&
   !featNeedsSelection(f)&&checkFeatEligibility(f,ctx,{slotLevel:5}).status==='ok'&&
   pool.filter(other=>other.sourceId===f.sourceId).length===1&&classifyImportedFeat(f.n,'Class',5).publishedFeatSourceId===f.sourceId;
 });
 return known.flatMap(element=>{
  const junctions:('resistance'|'impulse'|'critical'|'aura')[]=['resistance'];
  junctions.push('critical');
  if(['air','earth','fire','water','wood'].includes(element))junctions.push('aura');
  // Single Gate already owns its initial junction; Dual Gate has none.
  if(['fire','earth','wood','metal','air','water'].includes(element)&&pc.subclass!==title(element)+' Gate')junctions.push('impulse');
  return junctions.filter(junction=>!pc.feats.some(f=>f.publishedFeatSourceId===JUNCTION_ID&&f.extra===junction+':'+element))
   .flatMap(junction=>eligible.sort((a,b)=>b.l-a.l||a.n.localeCompare(b.n)).map(feat=>({
    element,feat,junction,value:'Expand: '+title(element)+' '+junction+' — '+feat.n+' ('+feat.sourceId+')'
   })));
 });
}
export function kineticistThresholdOptions(pc:CharacterSheet):string[]{
 return pc.level===4?[...kineticistForkOptions(pc),...expandChoices(pc).map(c=>c.value)]:[];
}

export function settleKineticistFork(before:CharacterSheet,staged:CharacterSheet,value:string):
 {character:CharacterSheet;children:ImportedFeat[]}|undefined{
 if(staged.id!==before.id||before.level!==4||staged.level!==5||staged.className!=='Kineticist'||
 !kineticistThresholdOptions(before).includes(value))return;
 const expand=value.startsWith('Expand: ');
 const pick=(expand?expandChoices(staged):forkChoices(staged)).find(c=>c.value===value);
 if(!pick)return;
 const sourceId=expand?JUNCTION_ID:gateSources[pick.element];
 const gate:ImportedFeat={id:'threshold:'+sourceId,name:expand?'Gate Junction':title(pick.element)+' Gate',category:'Feature',level:5,
  actions:'passive',ruleStatus:'resolved',publishedFeatSourceId:sourceId,...(expand?{extra:pick.junction+':'+pick.element}:{}),summary:expand?(pick.junction==='impulse'?'Impulse junction for two-action Elemental Blast; other impulses remain partial.':pick.junction==='critical'?'Critical blast junction: '+title(pick.element)+'; unsupported terrain/material contexts remain partial.':pick.junction==='aura'?'Aura junction: '+title(pick.element)+'; live geometry, traversal, damage or recipient-duration projection.':'Elemental resistance junction; damage types, direct creature traits and reviewed direct effect traits supported. Voluntary immunity handling remains partial.'):'New kinetic element from Fork the Path'};
 const impulse={...classifyImportedFeat(pick.feat.n,'Class',5),slot:"Gate's Threshold 5",ruleStatus:'resolved' as const,
  summary:'Bonus impulse from '+(expand?'Expand the Portal':'Fork the Path')+'; resolve unbound impulse mechanics manually.'};
 if(staged.feats.some(f=>f.id===gate.id||f.id===impulse.id||f.publishedFeatSourceId===sourceId))return;
 return {character:{...staged,specials:expand?staged.specials:[...staged.specials,'Fork the Path: '+title(pick.element)]},children:[gate,impulse]};
}
