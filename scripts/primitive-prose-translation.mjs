// Bounded paragraph grammar. A match is a review candidate, never an
// independently executable instruction. Preserve raw HTML, source offsets,
// explicit branch scope and every unmatched span. Do not split arbitrary
// prose at periods: conditional sentences can change the meaning of a clause.
import {createHash} from 'node:crypto';
import {commonProse} from './primitive-prose-common.mjs';
import {metadataProse,commonCompound} from './primitive-prose-metadata.mjs';
import {lifecycleProse} from './primitive-prose-lifecycle.mjs';
import {saveEventProse} from './primitive-prose-save-events.mjs';
import {compositionProse} from './primitive-prose-composition.mjs';
import {fragmentEvidence,nestedPrimitiveIds,sentenceSpans} from './primitive-prose-fragments.mjs';
import {semanticProse} from './primitive-prose-semantic.mjs';
import {descriptiveSentence,descriptiveLead} from './primitive-prose-classification.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
const degreeNames={'Critical Success':'criticalSuccess','Success':'success','Failure':'failure','Critical Failure':'criticalFailure'};
const damageTypes='acid|bleed|bludgeoning|cold|electricity|fire|force|mental|piercing|poison|slashing|sonic|spirit|vitality|void|positive|negative|good|evil|lawful|chaotic';
const subjects="The target|The creature|You";
const actor=s=>s==='You'?'origin':'recipient';
const amount='(?:[1-9][0-9]{0,2}d(?:4|6|8|10|12|20)(?:\\+[0-9]{1,4})?|[0-9]{1,4})';
const duration='([1-9][0-9]{0,2}) (rounds?|minutes?|hours?|days?)';
const op=(primitive,input)=>({primitive,input});
const unique=x=>[...new Set(x)].sort();
function matchAtomicBody(body,scope,context){
 let m;
 const save=/^(The target|The creature) (?:must attempt|attempts) (?:a|an) (?:@Check\[(fortitude|reflex|will)(?:\|dc:([1-9][0-9]{0,2}))?(?:\|basic(?::(true|false))?)?\]\s*(?:save|saving throw)|(?:basic )?(Fortitude|Reflex|Will) (?:save|saving throw))\.$/.exec(body);
 if(save)return {family:'save-request',steps:[op('check.roll',{kind:'save',statistic:(save[2]??save[5]).toLowerCase(),actor:'recipient',dc:save[3]?Number(save[3]):null,basic:save[4]?save[4]==='true':/\|basic\]|\bbasic (?:Fortitude|Reflex|Will)/.test(body)})],requires:['check.dc','check.degree']};
 if(scope.degree&&/^(?:The target|The creature) is unaffected\.$/.test(body))return {family:'unaffected',steps:[op('composition.branch',{recipient:'recipient',outcome:'unaffected'})],requires:['check.degree']};
 if(scope.degree&&(m=/^(The target|The creature) takes (half|full|double|the) damage\.$/.exec(body)))return {family:'damage-multiplier',steps:[op('damage.combat-application',{recipient:'recipient',multiplier:{half:.5,full:1,double:2,the:1}[m[2]],damageBinding:'owning-action-damage'})],requires:['composition.value-binding','check.degree']};
 if((m=new RegExp('^('+subjects+') (takes|take) ('+amount+') ('+damageTypes+') damage\\.$').exec(body)))return {family:'literal-damage',steps:[op('damage.combat-application',{recipient:actor(m[1]),formula:m[3],type:m[4]})],requires:['composition.value-binding']};
 if((m=new RegExp('^('+subjects+') (takes|take) @Damage\\[('+amount+')\\[('+damageTypes+')\\]\\](?: damage)?\\.$').exec(body)))return {family:'inline-damage',steps:[op('damage.combat-application',{recipient:actor(m[1]),formula:m[3],type:m[4]})],requires:['composition.value-binding']};
 if((m=new RegExp('^('+subjects+') (regains|regain|recovers|recover) ('+amount+') (?:Hit Points|HP)\\.$').exec(body)))return {family:'literal-healing',steps:[op('vitality.healing',{recipient:actor(m[1]),formula:m[3]})],requires:['composition.value-binding']};
 if((m=new RegExp('^('+subjects+') (gains|gain) ('+amount+') temporary Hit Points for '+duration+'\\.$').exec(body)))return {family:'temporary-hp',steps:[op('damage.temporary-hp',{recipient:actor(m[1]),formula:m[3],duration:{value:Number(m[4]),unit:m[5]}})],requires:['effect.duration','composition.instance-state']};
 if((m=new RegExp('^('+subjects+') (gains|gain) (?:a )?([1-9][0-9]?) (?:point[s]? of )?(resistance|weakness) to ('+damageTypes+')(?: damage)?\\.$').exec(body)))return {family:'iwr',steps:[op('damage.iwr',{recipient:actor(m[1]),kind:m[4],value:Number(m[3]),type:m[5]})],requires:['composition.instance-state']};
 if((m=new RegExp('^('+subjects+') (gains|gain) (resistance|weakness) ([1-9][0-9]?) to ('+damageTypes+')(?: damage)?\\.$').exec(body)))return {family:'iwr',steps:[op('damage.iwr',{recipient:actor(m[1]),kind:m[3],value:Number(m[4]),type:m[5]})],requires:['composition.instance-state']};
 if((m=new RegExp('^('+subjects+') (gains|gain|takes|take) a ([+−-][1-9][0-9]?) (status|circumstance|item) (bonus|penalty) to (AC|Perception checks|Fortitude saves|Reflex saves|Will saves|attack rolls|damage rolls)(?: for '+duration+')?\\.$').exec(body))){
  const value=Number(m[3].replace('−','-'));
  if((m[5]==='bonus')!==(value>0))return;
  return {family:'typed-modifier',steps:[op('effect.check-modifier',{recipient:actor(m[1]),value,type:m[4],selector:m[6],duration:m[7]?{value:Number(m[7]),unit:m[8]}:null})],requires:['modifier.typed-stacking','composition.instance-state',...(m[7]?['effect.duration']:[])]};
 }
 if((m=new RegExp('^(The target|The creature) is temporarily immune (?:to this (spell|ability|effect) )?for '+duration+'\\.$').exec(body)))return {family:'immunity-window',steps:[op('composition.immunity-window',{recipient:'recipient',sourceBinding:m[2]?'owning-'+m[2]:null,duration:{value:Number(m[3]),unit:m[4]}})],requires:['composition.instance-state','effect.duration']};
 if(scope.degree&&(m=/^(The target|The creature) moves ([1-9][0-9]{0,2}) feet (toward the center|away from you)\.$/.exec(body)))return {family:'movement-outcome',steps:[op('movement.forced',{recipient:'recipient',distanceFt:Number(m[2]),direction:m[3],movementMode:'requires-context-review'})],requires:['composition.value-binding','composition.target-history']};
 // Explicit UUID condition only, exact source and condition type; do not
 // interpret a name-only reference as an authoritative condition identity.
 if((m=new RegExp('^('+subjects+') (?:is|are|becomes|become) @UUID\\[([^\\]]+)\\](?:\\{([^}]+)\\})?(?: for '+duration+')?\\.$').exec(body))){
  const ref=context.resolveRef(m[2]),doc=context.getDocument(ref.targetId);
  if(ref.status!=='exact-source'||doc?.type!=='condition')return;
  const label=m[3]??doc.name;
  const name=doc.name,valued=['Frightened','Slowed','Stunned','Clumsy','Enfeebled','Sickened','Stupefied','Drained','Doomed','Wounded'];
  const number=label.startsWith(name+' ')?label.slice(name.length+1):null;
  if(valued.includes(name)?!number||! /^[1-9][0-9]?$/.test(number):label!==name)return;
  return {family:'condition',steps:[op('condition.apply',{recipient:actor(m[1]),conditionId:doc.id,name,value:number?Number(number):null,duration:m[4]?{value:Number(m[4]),unit:m[5]}:null})],requires:['composition.instance-state',...(m[4]?['effect.duration']:[])]};
 }
 // Full explicit one-action instructions are candidates for subordinate
 // action settlement, not permission to waive action costs.
 if((m=/^You (?:can )?(Stride|Step|Strike|Stand|Leap)\.$/.exec(body)))return {family:'subordinate-action',steps:[op('action.subordinate',{actor:'origin',action:m[1].toLowerCase(),optional:body.includes('can '),costBinding:'requires-review'})],requires:[m[1]==='Strike'?'action.strike':m[1]==='Stand'?'action.stand':m[1]==='Leap'?'movement.leap':'action.move']};
}
const lowerAtomic=(text,sc,ctx)=>matchAtomicBody(text,sc,ctx)??commonProse(text,sc,ctx)??lifecycleProse(text,sc,ctx)??saveEventProse(text,sc)??compositionProse(text,sc,ctx);
function legacyBody(body,scope,context){
 const atomic=metadataProse(body,scope)??lowerAtomic(body,scope,context)??commonCompound(body,scope,context,lowerAtomic);
 if(atomic)return atomic;
 // High-demand source clauses from census run 47667027520.
 // Keep narrative introductions intact; these bounded forms expose the
 // explicit check without inferring a condition from the narrative.
 const fear=/^You plant fear in the target; it must attempt a (Fortitude|Reflex|Will) save\.$/.exec(body);
 if(fear)return {family:'narrative-save-declaration',steps:[op('check.roll',{kind:'save',statistic:fear[1].toLowerCase(),actor:'recipient',dcBinding:'requires-review'})],requires:['check.dc','check.degree']};
 const restriction=scope.degree&&/^(The target|The creature) (?:is|becomes) (@UUID\[[^\]]+\](?:\{[^}]+\})?) and can't use reactions\.$/.exec(body);
 if(restriction){
  const condition=lowerAtomic(restriction[1]+' is '+restriction[2]+'.',scope,context);
  if(condition)return {family:'condition-and-reaction-restriction',steps:[...condition.steps,op('composition.action-restriction',{actor:'recipient',policy:'prohibit',predicate:{actionCost:'reaction'},durationBinding:'owning-effect-review'})],requires:unique([...condition.requires,'composition.sequence','composition.instance-state','composition.predicate','composition.action-restriction','effect.duration'])};
 }
 const inherited=scope.degree&&/^As (critical success|success|failure|critical failure), but the effect lasts ([1-9][0-9]{0,3}) (rounds?|minutes?|hours?|days?)\.$/.exec(body);
 if(inherited){
  const from=degreeNames[inherited[1].replace(/\b\w/g,x=>x.toUpperCase())];
  if(from!==scope.degree)return {family:'outcome-duration-inheritance',steps:[op('composition.branch',{policy:'inherit-outcome-with-patch',sourceDegree:from,targetDegree:scope.degree,sourceBlockBinding:'owning-check-outcomes-review',patch:{duration:{value:Number(inherited[2]),unit:inherited[3]}}})],requires:['check.degree','effect.duration','composition.instance-state']};
 }
 // Explicit packet separation: initial and persistent damage are not interchangeable.
 const packet=scope.degree&&/^(The target|The creature) takes (half|full|double) initial damage but no persistent damage, and the spell ends immediately\.$/.exec(body);
 if(packet)return {family:'separate-damage-packet-outcome',steps:[op('damage.combat-application',{recipient:'recipient',multiplier:{half:.5,full:1,double:2}[packet[2]],damageBinding:'owning-initial-packet-review'}),op('composition.branch',{policy:'omit-packet',packetBinding:'owning-persistent-packet-review'}),op('effect.duration',{policy:'end-owning-effect'})],requires:['composition.value-binding','composition.sequence','composition.instance-state','effect.duration','check.degree']};
 const inheritedCondition=scope.degree&&/^As (critical success|success|failure|critical failure), but (the target|the creature) is (@UUID\[[^\]]+\](?:\{[^}]+\})?)\.$/.exec(body);
 if(inheritedCondition){
  const from=degreeNames[inheritedCondition[1].replace(/\b\w/g,x=>x.toUpperCase())];
  const condition=lowerAtomic(inheritedCondition[2][0].toUpperCase()+inheritedCondition[2].slice(1)+' is '+inheritedCondition[3]+'.',scope,context);
  if(from!==scope.degree&&condition)return {family:'outcome-condition-inheritance',steps:[op('composition.branch',{policy:'inherit-outcome-with-patch',sourceDegree:from,targetDegree:scope.degree,sourceBlockBinding:'owning-check-outcomes-review',patch:{conditionReplacement:condition.steps,replaceBinding:'matching-condition-in-inherited-outcome-review'}})],requires:unique([...condition.requires,'check.degree','composition.instance-state'])};
 }
 const increment=scope.heightened&&/^The damage increases by ([1-9][0-9]{0,2}d(?:4|6|8|10|12|20)) and the persistent damage by ([1-9][0-9]{0,2}d(?:4|6|8|10|12|20))\.$/.exec(body);
 if(increment)return {family:'separate-packet-heightening',steps:[op('composition.rank-mode',{heading:scope.heightened,kind:'increments',changes:[{formula:increment[1],packetBinding:'initial-damage-review'},{formula:increment[2],packetBinding:'persistent-damage-review'}]})],requires:['composition.value-binding','damage.combat-application','damage.persistent-apply']};
 // Only a fully matched conjunction of explicit damage multiplier and a
 // condition qualifies. An extra qualifier anywhere rejects the whole clause.
 const both=scope.degree&&/^(The target|The creature) takes (half|full|double|the) damage and (is|becomes) (@UUID\[[^\]]+\](?:\{[^}]+\})?(?: for [1-9][0-9]{0,2} (?:rounds?|minutes?|hours?|days?))?)\.$/.exec(body);
 if(both){
  const damage=matchAtomicBody(both[1]+' takes '+both[2]+' damage.',scope,context);
  const conditionBody=both[1]+' '+both[3]+' '+both[4]+'.';
  const condition=matchAtomicBody(conditionBody,scope,context)??commonProse(conditionBody,scope,context);
  if(damage&&condition)return {family:'damage-and-condition',steps:[...damage.steps,...condition.steps],requires:unique([...damage.requires,...condition.requires,'composition.sequence'])};
 }
 // Split only a narrow sequence of complete independent sentences, all
 // with explicit subjects. Never split inside UUIDs/macros or accept a
 // subset as the complete paragraph. Raw parent paragraph remains intact.
 const parts=body.split(/(?<=\.)\s+(?=The target |The creature |You )/);
 if(parts.length>1&&parts.length<=8){
  const parsed=parts.map(part=>lowerAtomic(part,scope,context));
  if(parsed.every(Boolean))return {family:'explicit-sequence',steps:parsed.flatMap(x=>x.steps),requires:unique(['composition.sequence',...parsed.flatMap(x=>x.requires)]),clauseFamilies:parsed.map(x=>x.family)};
 }
}
// Compare semantic operations rather than family labels. Preserve both
// candidate plans when they disagree; do not silently pick a winner.
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const sameSteps=(a,b)=>JSON.stringify(canonical(a.steps))===JSON.stringify(canonical(b.steps));
// Mandatory literal saves differ only in explicit modality and unknown
// DC representation. Keep the semantic binding while retaining the
// legacy null field for consumers that inspect it.
function mandatorySaveRefinement(legacy,semantic){
 if(legacy.steps.length!==1||semantic.steps.length!==1)return false;
 const a=legacy.steps[0],b=semantic.steps[0];
 if(a.primitive!=='check.roll'||b.primitive!=='check.roll'||a.input.kind!=='save'||a.input.dc!==null||b.input.optional!==false||b.input.dcBinding!=='requires-review')return false;
 const {dc,...left}=a.input,{optional,dcBinding,...right}=b.input;
 return JSON.stringify(canonical(left))===JSON.stringify(canonical(right));
}
// Retry the complete mechanical remainder, not just independently parsed
// fragments. Never promote a subset of an unresolved rule paragraph.
function retryMechanicalBody(body,scope,context){
 if(scope.degree||scope.heightened||scope.section||scope.list)return null;
 const spans=sentenceSpans(body);
 if(!spans.length)return null;
 const retained=[],excluded=[];
 for(const span of spans){
  if(descriptiveSentence(span.raw,scope)){excluded.push({...span,kind:'descriptive'});continue;}
  const lead=descriptiveLead(span.raw);
  if(lead){
   excluded.push({start:span.start,end:span.start+lead.offset,raw:span.raw.slice(0,lead.offset),kind:'descriptive-prefix'});
   retained.push({start:span.start+lead.offset,end:span.end,raw:lead.remainder});
  }else retained.push(span);
 }
 if(!excluded.length||!retained.length)return null;
 // Removing narrative can change antecedents; leave pronoun-dependent
 // remainders to the semantic parser that retains original context.
 if(retained.some(s=>/^(?:It|They|This|These|That|Those|Its|Their)\b/i.test(s.raw)))return null;
 const mechanicalBody=retained.map(s=>s.raw).join(' ');
 const parsed=legacyBody(mechanicalBody,scope,context);
 if(!parsed)return null;
 return {...parsed,descriptiveRetry:{mechanicalBody,excluded,retained,offsetSpace:'paragraph-body'},parserComparison:{status:'descriptive-retry'}};
}
function matchBody(body,scope,context){
 const legacy=legacyBody(body,scope,context);
 const semantic=semanticProse(body,scope,context,lowerAtomic);
 if(!semantic)return legacy??retryMechanicalBody(body,scope,context);
 if(!legacy)return {...semantic,parserComparison:{status:'semantic-only'}};
 const equivalent=sameSteps(legacy,semantic);
 const comparison={status:equivalent?'equivalent-operations':'different-operations-review',legacyFamily:legacy.family,semanticFamily:semantic.family,legacyRequires:legacy.requires,semanticRequires:semantic.requires};
 if(equivalent)return {...semantic,family:legacy.family,requires:unique([...legacy.requires,...semantic.requires]),parserComparison:{...comparison,selected:'semantic'}};
 if(mandatorySaveRefinement(legacy,semantic))return {...semantic,family:legacy.family,steps:semantic.steps.map(s=>({...s,input:{...s.input,dc:null}})),requires:unique([...legacy.requires,...semantic.requires]),parserComparison:{...comparison,status:'semantic-refinement',selected:'semantic',legacySteps:legacy.steps}};
 return {...legacy,parserComparison:{...comparison,legacySteps:legacy.steps,alternativeSteps:semantic.steps,alternativeEvidence:semantic.semantic}};
}
export function translateProse(html,context){
 if(typeof html!=='string'||!html.trim())return [];
 let offset=0,degree=null,heightened=null,section=null;
 const listStack=[];let listId=0;
 // Validate bare list boundaries before treating them as presentation.
 const tags=[...html.matchAll(/<\/?(?:ul|ol)>/gi)];const check=[];let balanced=true;
 for(const tag of tags){const name=tag[0].replace(/[<>/]/g,'').toLowerCase();if(tag[0][1]==='/'){if(check.pop()!==name){balanced=false;break;}}else check.push(name);}
 balanced=balanced&&check.length===0;
 const rows=[];
 const push=(start,end,raw,kind,body)=>{
  const scope={degree,heightened,section,...(listStack.length?{list:listStack.map(x=>({kind:x.kind,id:x.id,item:x.item}))}:{})};
  const result=kind==='paragraph'||kind==='nested-markup'?matchBody(body,scope,context):null;
  const spans=!result&&kind==='paragraph'?sentenceSpans(body):[];
  const descriptive=!result&&kind==='paragraph'&&(descriptiveSentence(body,scope)||spans.length>0&&spans.every(s=>descriptiveSentence(s.raw,scope)));
  const status=result?'candidate':['separator','list-boundary'].includes(kind)?'structural':descriptive?'descriptive':'unresolved';
  const partial=status==='unresolved'&&kind==='paragraph'?fragmentEvidence(body,scope,context,lowerAtomic):null;
  rows.push({start,end,raw,scope,status,kind,...(result??{}),...(partial?{partial,bodyOffset:raw.indexOf(body)}:{}),clauseKey:hash(JSON.stringify([scope,kind,body??raw]))});
 };
 if(!/[<>]/.test(html)&&!html.includes('@Localize[')){push(0,html.length,html,'paragraph',html.trim());return rows;}
 const gap=(start,end)=>{const raw=html.slice(start,end);if(!raw.trim())return;
  const match=balanced&&/^\s*<(\/?)(ul|ol)>\s*$/i.exec(raw);
  if(!match){push(start,end,raw,'unparsed-markup');return;}
  if(match[1]){if(listStack.at(-1)?.kind!==match[2].toLowerCase()){push(start,end,raw,'unparsed-markup');return;}push(start,end,raw,'list-boundary');listStack.pop();}
  else{listStack.push({kind:match[2].toLowerCase(),id:++listId,item:0});push(start,end,raw,'list-boundary');}
 };
 // Match full flat paragraphs/list items only. Nested markup/other tags are
 // captured as unresolved source spans; they are not silently discarded.
 const token=/<(p|li)>([\s\S]*?)<\/\1>|<hr\s*\/?>/gi;
 for(const m of html.matchAll(token)){
  if(m.index>offset)gap(offset,m.index);
  const end=m.index+m[0].length;
  if(m[1]===undefined){degree=null;heightened=null;section=null;push(m.index,end,m[0],'separator');}
  else{
   if(m[1].toLowerCase()==='li'&&listStack.length)listStack.at(-1).item++;
   let body=m[2].trim();
   const heading=/^<strong>\s*(Critical Success|Success|Failure|Critical Failure|Heightened \([^<]+\)|Trigger|Requirements|Effect|Frequency|Special|Activate|Maximum Duration|Saving Throw)\s*<\/strong>\s*/.exec(body);
   if(heading){const h=heading[1];if(degreeNames[h]){degree=degreeNames[h];section=null;}
    else if(h.startsWith('Heightened')){heightened=h;degree=null;section=null;}else{section=h;degree=null;}
    body=body.slice(heading[0].length).trim();}
   // @Localize is a missing source dependency, not a display string.
   const kind=body.includes('@Localize[')?'localization-reference':body.includes('<')?'nested-markup':'paragraph';
   push(m.index,end,m[0],kind,body);
  }
  offset=end;
 }
 if(offset<html.length)gap(offset,html.length);
 return rows;
}
export function proseRequirements(rows){
 return unique(rows.flatMap(r=>r.status==='candidate'?[...nestedPrimitiveIds(r.steps),...r.requires,...(r.scope.degree?['composition.branch','check.degree']:[]),...(r.scope.heightened?['composition.rank-mode']:[]),...(r.scope.section==='Trigger'?['composition.event-trigger']:[])]:[]));
}
export function fragmentRequirements(rows){
 return unique(rows.flatMap(r=>r.partial?.segments.flatMap(s=>s.status==='candidate-fragment'?[...nestedPrimitiveIds(s.steps),...s.requires]:[])??[]));
}
// Triage is not a translation or an exemption from source review. Only
// exact reviewed descriptions get a descriptive/redundant hint. Other
// unrecognized text remains unknown, even when no mechanical keyword occurs.
export function classifyUnresolvedClause(r){
 if(r.status!=='unresolved')return null;
 if(r.partial?.segments?.some(s=>s.status==='candidate-fragment'))return 'partially-translated-rule';
 if(r.scope.degree||r.scope.heightened||r.scope.section||r.scope.list)return 'explicit-rule-context';
 if(r.kind==='localization-reference')return 'source-resolution';
 if(r.kind==='unparsed-markup')return 'markup-review';
 const body=r.raw.replace(/^<p>/i,'').replace(/<\/p>$/i,'').trim();
 if(/^(?:These blades come in a variety of shapes and styles, but they are typically 2 feet long\.|The rapier is a long and thin piercing blade with a basket hilt\. It is prized among many as a dueling weapon\.)$/.test(body))return 'descriptive-review';
 if(/^(?:This small, bladed weapon is held in one hand and used to stab a creature in close combat\. It can also be thrown\.|A long metal shaft ending with a metal spike, a spear can be used one-handed as a melee weapon and can be thrown\.|This thin spear is well balanced for throwing but is not designed for melee use\.)$/.test(body))return 'structured-overlap-review';
 if(/@(?:Check|Damage|UUID|Template)\[|\b(?:must|cannot|can't|saving throw|save|counteract|Hit Points|damage|immune|bonus|penalty|duration|reaction|Stride|Strike|Dismiss)\b/i.test(body))return 'mechanical-signal-review';
 return 'unknown-review';
}
export function makeClauseInventory(){
 const map=new Map();
 let candidates=0,unresolved=0,descriptive=0,descriptiveIntroductions=0,partialParagraphs=0,partialCandidateFragments=0;
 const descriptiveFragments=new Map();
 let descriptiveFragmentOccurrences=0,mixedParagraphs=0,remainingRuleFragments=0;
 const partialFamilies={},parserComparisonCounts={},parserComparisonGroups=new Map();
 return {
  add(entry,rows,low){
   for(const r of rows){
    if(r.status==='structural')continue;
    if(r.parserComparison){const k=r.parserComparison.status;parserComparisonCounts[k]=(parserComparisonCounts[k]??0)+1;if(!parserComparisonGroups.has(k))parserComparisonGroups.set(k,new Set());parserComparisonGroups.get(k).add(entry.reviewKey);}
    if(r.status==='candidate')candidates++;else if(r.status==='descriptive')descriptive++;else unresolved++;
    descriptiveIntroductions+=(r.semantic?.evidence??[]).filter(e=>['descriptive-prefix','descriptive','reviewed-narrative'].includes(e.kind)).length+(r.descriptiveRetry?.excluded.length??0);
    if(r.status==='unresolved'&&r.partial){
     const excluded=r.partial.segments.flatMap(s=>s.status==='descriptive-fragment'?[s.raw]:s.descriptivePrefix?[s.descriptivePrefix.raw]:[]);
     if(excluded.length){
      mixedParagraphs++;
      remainingRuleFragments+=r.partial.segments.filter(s=>s.status==='unresolved-fragment').length;
      for(const raw of excluded){descriptiveFragmentOccurrences++;descriptiveFragments.set(raw,(descriptiveFragments.get(raw)??0)+1);}
     }
    }
    if(r.partial){partialParagraphs++;for(const s of r.partial.segments)if(s.status==='candidate-fragment'){partialCandidateFragments++;partialFamilies[s.family]=(partialFamilies[s.family]??0)+1;}}
    // Identical unresolved wording shares review work, not contextual meaning.
    // Include candidate semantics in key to separate context-dependent UUIDs.
    const key=hash(JSON.stringify([r.clauseKey,r.scope.sourceLayer??null,r.scope.localizationKey??null,r.scope.rankModes??null,r.scope.layerKind??null,r.scope.layerKey??null,r.scope.list??null,r.status,r.steps??null,r.requires??null,r.parserComparison??null]));
    if(!map.has(key))map.set(key,{key,status:r.status,kind:r.kind,raw:r.raw,scope:r.scope,family:r.family??null,partial:r.partial??null,descriptiveRetry:r.descriptiveRetry??null,triage:classifyUnresolvedClause(r),parserComparison:r.parserComparison??null,occurrences:0,groups:new Set(),lowGroups:new Set(),examples:[]});
    const row=map.get(key);row.occurrences++;row.groups.add(entry.reviewKey);if(low)row.lowGroups.add(entry.reviewKey);
    if(row.examples.length<5)row.examples.push({id:entry.id,start:r.start,end:r.end,sourceLayer:r.scope.sourceLayer??'base',localizationKey:r.scope.localizationKey??null,rankModes:r.scope.rankModes??null,layerKind:r.scope.layerKind??null,layerKey:r.scope.layerKey??null});
   }
  },
  finish(){
   const rows=[...map.values()].map(r=>({...r,groups:r.groups.size,lowGroups:r.lowGroups.size})).sort((a,b)=>b.lowGroups-a.lowGroups||b.groups-a.groups||(a.key<b.key?-1:1));
   const families={},unresolvedTriage={};for(const r of rows){if(r.family)families[r.family]=(families[r.family]??0)+r.occurrences;if(r.triage){const t=unresolvedTriage[r.triage]??={uniqueClauses:0,occurrences:0};t.uniqueClauses++;t.occurrences+=r.occurrences;}}
   return {rows,summary:{candidateOccurrences:candidates,unresolvedOccurrences:unresolved,descriptiveOccurrences:descriptive,descriptiveIntroductions,descriptiveFragmentOccurrences,mixedParagraphs,remainingRuleFragments,uniqueDescriptiveFragments:descriptiveFragments.size,topDescriptiveFragments:[...descriptiveFragments].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,30).map(([raw,occurrences])=>({raw,occurrences})),uniqueDescriptiveClauses:rows.filter(r=>r.status==='descriptive').length,uniqueCandidateClauses:rows.filter(r=>r.status==='candidate').length,uniqueUnresolvedClauses:rows.filter(r=>r.status==='unresolved').length,partialParagraphs,partialCandidateFragments,partialFamilies,families,unresolvedTriage,parserComparisonCounts,parserComparisonGroups:Object.fromEntries([...parserComparisonGroups].map(([k,v])=>[k,v.size]))}};
  }
 };
}
