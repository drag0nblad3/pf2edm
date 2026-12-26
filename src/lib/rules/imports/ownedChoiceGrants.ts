// Owner-aware acquisition: ChoiceSet selections and GrantItem edges whose
// target depends on the saved character (rulesSelections and actor flags).
// Pure and read-only. A selection comes only from what the player saved on
// the sheet; nothing here picks an option, even when only one is legal.
import inventory from '../../../data/compendium/owned-rule-inventory.json';
import {wizardSchoolFeature} from '../spellcasting/wizardSchoolFocus';
import type {RuleIssue} from '../core/contracts';
import type {FeatOwner,FeatRuleCatalog,SourceRecord} from './runtimeModifiers';

type Candidate={id:string;name:string};
const catalog=inventory as unknown as FeatRuleCatalog&{choiceCandidates:Readonly<Record<string,readonly Candidate[]>>;actionNames:Readonly<Record<string,string>>};
const records=new Map(catalog.records.map(r=>[r.id,r]));
const norm=(s:string)=>s.trim().toLowerCase().replace(/\s+/g,' ');
/** Foundry compendium pack → owned record namespace. */
const PACK_PREFIX:Readonly<Record<string,string>>={'feats-srd':'feats:','classfeatures':'class-features:','actionspf2e':'actions:'};
const named=new Map<string,Set<string>>();
const addName=(id:string,name:string)=>{const k=id.slice(0,id.indexOf(':')+1)+norm(name);(named.get(k)??named.set(k,new Set()).get(k)!).add(id);};
for(const r of catalog.records)addName(r.id,r.name);
const candidateNames=new Map<string,string>();
for(const list of Object.values(catalog.choiceCandidates))for(const c of list){candidateNames.set(c.id,c.name);addName(c.id,c.name);}
for(const [id,name] of Object.entries(catalog.actionNames)){candidateNames.set(id,name);addName(id,name);}
export const ownedSourceName=(id:string)=>records.get(id)?.name??candidateNames.get(id);

/** Exact pinned UUID (ID or unique name) in a supported pack. */
export function resolvePinnedUuid(uuid:unknown):{targetId:string}|{code:string}{
 if(typeof uuid!=='string')return {code:'unsupported-grant-shape'};
 const m=/^Compendium\.pf2e\.([a-z0-9-]+)\.Item\.(.+)$/.exec(uuid);
 const prefix=m&&PACK_PREFIX[m[1]];
 if(!m||!prefix)return {code:'unsupported-grant-pack'};
 const direct=prefix+m[2];
 if(records.has(direct)||candidateNames.has(direct))return {targetId:direct};
 const hits=[...named.get(prefix+norm(m[2]))??[]];
 return hits.length===1?{targetId:hits[0]}:{code:'unresolved-grant-target'};
}

export type SavedChoiceOwner=Omit<FeatOwner,'feats'>&{subclass?:string;wizardThesis?:string;specials?:readonly string[];
 specialSourceIds?:Readonly<Record<string,string>>;feats?:readonly (NonNullable<FeatOwner['feats']>[number]&{slot?:string})[]};
type SavedFeat=NonNullable<SavedChoiceOwner['feats']>[number];
/** Where the character builder saves each published class choice. `label`
 * fields hold the chosen option's name (the builder's rogue labels add
 * " Racket"); `slot` names the builder slot that holds the chosen feat. */
const SAVED_CHOICES:readonly {sourceId:string;flag:string;labels?:(o:SavedChoiceOwner)=>(string|undefined)[];suffix?:string;slot?:string}[]=[
 {sourceId:'class-features:7nbKDBGvwSx9T27G',flag:'arcaneSchool',labels:o=>[wizardSchoolFeature(o.subclass??o.playerSubclass)]},
 {sourceId:'class-features:tyrBwBTzo5t9Zho7',flag:'doctrine',labels:o=>[o.subclass??o.playerSubclass]},
 {sourceId:'class-features:uGuCGQvUmioFV2Bd',flag:'roguesRacket',labels:o=>[o.subclass??o.playerSubclass],suffix:' racket'},
 {sourceId:'class-features:M89l9FOnjHe63wD7',flag:'arcaneThesis',labels:o=>o.wizardThesis?[o.wizardThesis]:[...(o.specials??o.playerSpecials??[])]},
 {sourceId:'class-features:xYYhJtGhFSWNifcO',flag:'feat',slot:'Unified Magical Theory'},
 {sourceId:'class-features:89zWKD2CN7nRu2xp',flag:'feat',slot:'Thesis grant'},
 {sourceId:'feats:PodajLVxqYSAqVox',flag:'naturalAmbition',slot:'Natural Ambition'},
];
const featId=(f:SavedFeat)=>f.sourceLink?.documentId??f.publishedFeatSourceId??(typeof f.id==='string'&&/^(feats|class-features):/.test(f.id)?f.id:undefined);
/** Exact identities the saved sheet already owns (feats and linked specials). */
export function ownedIdentities(owner:SavedChoiceOwner):ReadonlySet<string>{
 return new Set([...(owner.feats??[]).flatMap(f=>{const id=featId(f);return id?[id]:[];}),...Object.values(owner.specialSourceIds??{})]);
}

/** The saved selection for one ChoiceSet occurrence. Exactly one published
 * candidate must match; none is "missing" (prompt at build time) and more
 * than one, or a conflicting linked identity, is ambiguous. */
export function savedChoiceSelection(owner:SavedChoiceOwner,source:SourceRecord,index:number):{targetId:string}|{code:string}{
 const rule=source.system.rules[index],occurrence=source.id+'/rule:'+index;
 // A class-trait interpolated filter has one published list per class.
 const classTrait=owner.className?norm(owner.className).replace(/[^a-z0-9]+/g,'-'):undefined;
 const candidates=catalog.choiceCandidates[occurrence]??(classTrait?catalog.choiceCandidates[occurrence+'#class:'+classTrait]:undefined);
 if(!rule||rule.key!=='ChoiceSet'||typeof rule.flag!=='string')return {code:'unsupported-choice-shape'};
 if(!candidates)return {code:'unsupported-choice-filter'};
 const binding=SAVED_CHOICES.find(b=>b.sourceId===source.id&&b.flag===rule.flag);
 if(!binding)return {code:'unbound-choice-selection'};
 const ids=new Set(candidates.map(c=>c.id));
 let hits:string[];
 if(binding.slot){
  hits=[...new Set((owner.feats??[]).filter(f=>f.slot===binding.slot).map(featId).filter((id):id is string=>!!id&&ids.has(id)))];
  if((owner.feats??[]).some(f=>f.slot===binding.slot&&!ids.has(featId(f)??'')))return {code:'choice-selection-invalid'};
 }else{
  const labels=binding.labels!(owner).filter((l):l is string=>typeof l==='string'&&!!l.trim()).map(norm);
  hits=candidates.filter(c=>labels.includes(norm(c.name))||!!binding.suffix&&labels.includes(norm(c.name)+binding.suffix)).map(c=>c.id);
  // A linked identity for another option of the same choice contradicts the label.
  const linked=[...ownedIdentities(owner)].filter(id=>ids.has(id));
  if(linked.some(id=>!hits.includes(id)))return {code:'choice-selection-conflict'};
 }
 return hits.length===1?{targetId:hits[0]}:{code:hits.length?'choice-selection-ambiguous':'choice-selection-missing'};
}

const SELECTION=/^\{item\|flags\.system\.rulesSelections\.([A-Za-z0-9]+)\}$/;
const ACTOR_FLAG=/^\{actor\|flags\.system\.([a-z][A-Za-z0-9]*)\.([A-Za-z0-9]+)\}$/;
/** Grant-flag producers: ActiveEffectLike override of `flags.system.<class>`
 * with an object of pinned UUIDs (Cloistered Cleric's doctrine table). The
 * only consumer is an actor-flag GrantItem; no other actor path is written. */
export function grantFlagProducer(rule:Record<string,unknown>){
 const m=typeof rule.path==='string'?/^flags\.system\.([a-z][A-Za-z0-9]*)$/.exec(rule.path):null;
 const value=rule.value;
 if(rule.key!=='ActiveEffectLike'||rule.mode!=='override'||!m||Object.keys(rule).some(k=>!['key','mode','path','value','ignored'].includes(k))||
    !value||typeof value!=='object'||Array.isArray(value)||!Object.values(value).every(v=>typeof v==='string'&&(()=>{const r=resolvePinnedUuid(v);return !('code' in r)||r.code!=='unsupported-grant-pack';})()))return undefined;
 return {scope:m[1],flags:value as Readonly<Record<string,string>>};
}
/** Owner-dependent rule shapes deferred from the static disposition. */
export function ownerDependentRule(rule:Record<string,unknown>):boolean{
 if(rule.key==='ChoiceSet')return true;
 if(rule.key==='ActiveEffectLike')return !!grantFlagProducer(rule);
 if(rule.key!=='GrantItem'||Object.keys(rule).some(k=>!['key','uuid','ignored'].includes(k))||typeof rule.uuid!=='string')return false;
 return SELECTION.test(rule.uuid)||ACTOR_FLAG.test(rule.uuid)||!('code' in resolvePinnedUuid(rule.uuid));
}

export interface OwnedGrantEdge {sourceId:string;index:number;targetId:string;via:'pinned'|'selection'|'actor-flag';flag?:string}
/** Resolve one source's owner-dependent occurrences. `flags` are the grant
 * flags produced anywhere in the owner's acquisition closure. */
export function resolveOwnerDependentRules(owner:SavedChoiceOwner,source:SourceRecord,flags:ReadonlyMap<string,Readonly<Record<string,string>>>){
 const edges:OwnedGrantEdge[]=[],issues:RuleIssue[]=[],selections=new Map<string,string>();
 const fail=(code:string,index:number,message:string)=>issues.push({code,ruleId:source.id+'/rule:'+index,message});
 const rules=source.system.rules;
 for(const [index,rule] of rules.entries()){
  if(rule.ignored===true||rule.key!=='ChoiceSet')continue;
  const consumed=rules.some(r=>r.ignored!==true&&r.key==='GrantItem'&&typeof r.uuid==='string'&&SELECTION.exec(r.uuid)?.[1]===rule.flag);
  if(!consumed){fail('unbound-choice-consumer',index,'Selection has no connected grant consumer');continue;}
  const selected=savedChoiceSelection(owner,source,index);
  if('code' in selected)fail(selected.code,index,'Saved selection for '+String(rule.flag)+' is required');
  else selections.set(String(rule.flag),selected.targetId);
 }
 for(const [index,rule] of rules.entries()){
  if(rule.ignored===true||rule.key!=='GrantItem'||!ownerDependentRule(rule))continue;
  const uuid=String(rule.uuid),sel=SELECTION.exec(uuid),actor=ACTOR_FLAG.exec(uuid);
  if(sel){
   const target=selections.get(sel[1]);
   if(target)edges.push({sourceId:source.id,index,targetId:target,via:'selection',flag:sel[1]});
   else if(!rules.some(r=>r.key==='ChoiceSet'&&r.flag===sel[1]&&r.ignored!==true))fail('unbound-grant-selection',index,'No ChoiceSet supplies '+sel[1]);
   continue;
  }
  if(actor){
   const value=flags.get(actor[1])?.[actor[2]];
   const pinned=value===undefined?{code:'grant-flag-missing'}:resolvePinnedUuid(value);
   if('code' in pinned)fail(pinned.code,index,'Actor grant flag '+actor[1]+'.'+actor[2]+' is not supplied by an owned source');
   else edges.push({sourceId:source.id,index,targetId:pinned.targetId,via:'actor-flag',flag:actor[1]+'.'+actor[2]});
   continue;
  }
  const pinned=resolvePinnedUuid(uuid);
  if('code' in pinned)fail(pinned.code,index,'Unresolved grant target');
  else edges.push({sourceId:source.id,index,targetId:pinned.targetId,via:'pinned'});
 }
 return {edges,issues};
}
export const ownedRecord=(id:string)=>records.get(id);

/** What one owned copy of a source saved for its literal choices. */
export interface SavedCopyChoices {
 /** The rule with each saved value written in; undefined when one is missing. */
 written(rule:Record<string,unknown>):Record<string,unknown>|undefined;
 /** Whether a rule reads any of the choices. */
 reads(rule:Record<string,unknown>):boolean;
 /** Truth of a roll option that one of the choices sets. */
 states(option:string):boolean|undefined;
}
const camel=(name:string)=>name.toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+(.)?/g,(_,c?:string)=>c?c.toUpperCase():'');
/** Reads the answers one copy of a feat saved, in the order the source asks.
 * An answer counts only while the source still offers it. Never picked for
 * the player: a choice nobody saved stays unknown. */
export function savedCopyChoices(source:SourceRecord,extra:string|undefined,recorded:Readonly<Record<string,string>>={}):SavedCopyChoices|undefined{
 const sets=source.system.rules.filter(r=>r.key==='ChoiceSet'&&r.ignored!==true);
 if(!sets.length)return undefined;
 const answers=extra?.split(' | ')??[],values=new Map<string,string>(Object.entries(recorded)),options=new Map<string,string|undefined>();
 for(const [i,set] of sets.entries()){
  const answer=answers[i]??(typeof set.flag==='string'?recorded[set.flag]:undefined),offered=Array.isArray(set.choices)&&set.choices.some(c=>(c as {value?:unknown}).value===answer);
  if(answer!==undefined&&offered)values.set(typeof set.flag==='string'?set.flag:camel(source.name),answer);
  if(typeof set.rollOption==='string')options.set(set.rollOption,offered?answer:undefined);
 }
 return {
  written:rule=>{
   const text=JSON.stringify(rule).replace(/\{item\|flags\.system\.rulesSelections\.([A-Za-z0-9.]+)\}/g,(all,flag:string)=>values.get(flag)??all);
   return text.includes('rulesSelections.')?undefined:JSON.parse(text);
  },
  reads:rule=>{const text=JSON.stringify(rule);return text.includes('rulesSelections.')||[...options.keys()].some(o=>text.includes(JSON.stringify(o).slice(0,-1)+':'));},
  states:option=>{const at=option.lastIndexOf(':'),saved=options.get(option.slice(0,at));return saved===undefined?undefined:saved===option.slice(at+1);},
 };
}
