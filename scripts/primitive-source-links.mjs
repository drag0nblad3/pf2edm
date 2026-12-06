// Source-profile reuse and NPC Strike review candidates. No runtime authority.
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const canonical=x=>Array.isArray(x)?x.map(canonical):object(x)?Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canonical(x[k])])):x;
const equal=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const unique=x=>[...new Set(x)].sort(cmp);
const own=(x,k)=>Object.hasOwn(x??{},k);
const simpleLocator=x=>object(x)&&Object.keys(x).length===1&&typeof x.value==='string';
const rankLocator=(x,baseRank)=>object(x)&&Object.keys(x).length===2&&typeof x.value==='string'&&Number.isInteger(x.heightenedLevel)&&Number.isInteger(baseRank)&&x.heightenedLevel>=baseRank&&x.heightenedLevel<=10;
const profileFields=['area','cost','counteraction','damage','defense','description','duration','heightening','level','overlays','range','requirements','ritual','rules','target','time','traits'];
const bindingFields=new Set(['publication']);
export function spellFieldEvidence(instance,source){
 const a=instance.system??{},b=source.system??{};
 // Equality of the full field, not a guess based on names or shared UUID.
 // No cross-field assembly or runtime reuse is authorized by this index.
 const known=profileFields.filter(k=>own(a,k)||own(b,k));
 const matched=known.filter(k=>equal(a[k],b[k]));
 const changed=known.filter(k=>!equal(a[k],b[k]));
 const other=unique([...Object.keys(a),...Object.keys(b)]).filter(k=>!profileFields.includes(k)&&!equal(a[k],b[k]));
 return {matched,changed,other,sourceFingerprint:null,status:'field-comparison-only'};
}
export function embeddedSpellLink(record,sourceById,reportById,resolveRef){
 if(record.type!=='spell'||!record.parentId)return null;
 const reference=record.sourceIdReference??null;
 if(typeof reference!=='string'||!reference)return {status:'missing-source-reference'};
 const resolved=resolveRef(reference);
 if(resolved.status!=='exact-source')return {status:'unresolved-source-reference',reference,resolution:resolved};
 const source=sourceById.get(resolved.targetId),report=reportById.get(resolved.targetId);
 if(!source||!report||source.type!=='spell')return {status:'not-canonical-spell',reference,targetId:resolved.targetId};
 const a={...record.system},b={...source.system},instanceFields={};
 const baseRank=b.level?.value;let requestedRank=null;
 // Only the exact plain casting-entry locator can be omitted. Signature,
 // heightened rank, uses and all other location fields remain significant.
 if(!own(b,'location')){
  if(simpleLocator(a.location)||rankLocator(a.location,baseRank)){
   instanceFields.location=a.location;requestedRank=a.location.heightenedLevel??null;delete a.location;
  }
 }
 // The archive omits the generated slug on some canonical spells. A literal
 // instance slug with no rule elements is a review binding, not proof of
 // identical option context. Do not ignore a changed canonical slug.
 if(!own(b,'slug')&&typeof a.slug==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(a.slug)&&
    Array.isArray(a.rules)&&Array.isArray(b.rules)&&!a.rules.length&&!b.rules.length){
  instanceFields.slug=a.slug;delete a.slug;
 }
 const differingFields=unique([...Object.keys(a),...Object.keys(b)]).filter(k=>!equal(a[k],b[k]));
 if(record.name!==source.name)differingFields.push('$name');
 if(record.license!==source.license)differingFields.push('$license');
 if(!equal(record.publication,source.publication))differingFields.push('$publication');
 const evidence=spellFieldEvidence(record,source);evidence.sourceFingerprint=report.sourceFingerprint;
 const common={reference,targetId:source.id,sourceFingerprint:report.sourceFingerprint,instanceFields,differingFields,requestedRank,fieldEvidence:evidence};
 const profiles=requestedRank===null?(report.rows??[]):(report.rows??[]).filter(r=>r.rank===requestedRank);
 // Keep name and publication/license differences explicit. A full-system
 // match with only provenance differences is a review candidate, not a
 // promoted profile. A remaster flag mismatch is deliberately NOT ignored.
 if(differingFields.length){
  const metadataOnly=differingFields.every(k=>k.startsWith('
}
const damageTypes=new Set(['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void','positive','negative','good','evil','lawful','chaotic','untyped']);
const formula=/^(?:[1-9][0-9]{0,2}d(?:4|6|8|10|12|20)|[0-9]{1,4})(?:[+-][0-9]{1,4})?$/;
export function strikeSource(record,siblings=[]){
 if(record.type!=='melee')return null;
 const s=record.system,requirements=new Set(['action.strike','check.roll','check.dc','check.degree','attack.map','damage.critical','composition.target-eligibility']),blockers=new Set(),packets=[],effects=[];
 const bonus=s.bonus?.value;
 if(!Number.isSafeInteger(bonus))blockers.add('strike-bonus-binding');
 const traits=s.traits?.value;
 if(!Array.isArray(traits)||traits.some(t=>typeof t!=='string'))blockers.add('strike-traits-binding');
 if(!object(s.damageRolls))blockers.add('strike-damage-map');
 for(const [id,raw] of Object.entries(s.damageRolls??{})){
  const p=object(raw)?raw:{};
  // Keep every packet, even malformed ones. No dice are rolled here.
  const valid=typeof p.damage==='string'&&formula.test(p.damage)&&damageTypes.has(p.damageType)&&
   [undefined,null,'persistent','splash','precision'].includes(p.category);
  packets.push({id,raw,formula:valid?p.damage:null,type:valid?p.damageType:null,category:p.category??null,status:valid?'literal-candidate':'review-required'});
  if(!valid)blockers.add('strike-packet-binding:'+id);
  requirements.add('damage.weapon');requirements.add('damage.combat-application');requirements.add('composition.value-binding');
  if(p.category==='persistent')for(const id of ['damage.persistent-apply','damage.persistent-tick','damage.persistent-recovery'])requirements.add(id);
  if(p.category==='splash')requirements.add('damage.splash');
 }
 if(!packets.length)blockers.add('strike-no-packets');
 const listed=s.attackEffects?.value;
 if(Array.isArray(listed))for(const label of listed){
  const valid=typeof label==='string'&&label.trim();
  // Exact sibling slug/name matching only; never assume a similarly named
  // effect belongs to this actor, or that it triggers automatically on hit.
  const candidates=valid?siblings.filter(a=>a.parentId===record.parentId&&a.id!==record.id&&['action','feat','effect'].includes(a.type)&&(a.system?.slug===label||a.name===label)).map(a=>a.id).sort(cmp):[];
  effects.push({label,candidateIds:candidates,status:candidates.length===1?'sibling-review-candidate':candidates.length?'ambiguous':'unresolved'});
  requirements.add('composition.source-reference');requirements.add('composition.event-trigger');blockers.add('strike-attack-effect-binding');
 }
 else if(listed!==undefined)blockers.add('strike-attack-effect-shape');
 if(s.attackEffects?.custom){effects.push({custom:s.attackEffects.custom,status:'unresolved'});requirements.add('composition.prose-review');blockers.add('strike-custom-attack-effect');}
 const extraFields=Object.keys(s).filter(k=>!['attack','attackEffects','bonus','damageRolls','description','publication','range','rules','slug','traits'].includes(k)).sort(cmp);
 if(extraFields.length)blockers.add('strike-extra-source-fields');
 blockers.add('strike-context-and-authority-review');
 return {status:'review-required',requirements:unique([...requirements]),blockers:unique([...blockers]),attack:{
  bonus:Number.isSafeInteger(bonus)?bonus:null,bonusBinding:'source-total-not-additive',rawBonus:s.bonus??null,range:s.range??null,
  rawAttack:s.attack??null,traits:Array.isArray(traits)?traits:[],attackKind:'requires-context-review'},packets,effects,extraFields};
}
export function lowLevelRecord(record,meta){
 // Root spells use their spell rank; an embedded spell belongs to the
 // actor's encounter level, not the standalone spell-rank cohort.
 const level=record.type==='spell'&&!record.parentId?meta.level:meta.priorityLevel;
 return Number.isInteger(level)&&level<=(record.type==='spell'&&!record.parentId?3:6);
}
)||bindingFields.has(k))&&
   record.publication?.remaster===source.publication?.remaster&&
   record.system?.publication?.remaster===source.system?.publication?.remaster;
  return {status:metadataOnly&&profiles.length?'provenance-diff-review':'source-diff-review',...common,
   ...(metadataOnly?{profileCount:profiles.length,candidateProfiles:profiles.filter(r=>r.variant).length}:{})};
 }
 if(!profiles.length)return {status:'source-match-no-profiles',...common};
 return {status:requestedRank===null?'profile-review-link':'rank-profile-review-link',...common,profileCount:profiles.length,
  candidateProfiles:profiles.filter(r=>r.variant).length};
}
const damageTypes=new Set(['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void','positive','negative','good','evil','lawful','chaotic','untyped']);
const formula=/^(?:[1-9][0-9]{0,2}d(?:4|6|8|10|12|20)|[0-9]{1,4})(?:[+-][0-9]{1,4})?$/;
export function strikeSource(record,siblings=[]){
 if(record.type!=='melee')return null;
 const s=record.system,requirements=new Set(['action.strike','check.roll','check.dc','check.degree','attack.map','damage.critical','composition.target-eligibility']),blockers=new Set(),packets=[],effects=[];
 const bonus=s.bonus?.value;
 if(!Number.isSafeInteger(bonus))blockers.add('strike-bonus-binding');
 const traits=s.traits?.value;
 if(!Array.isArray(traits)||traits.some(t=>typeof t!=='string'))blockers.add('strike-traits-binding');
 if(!object(s.damageRolls))blockers.add('strike-damage-map');
 for(const [id,raw] of Object.entries(s.damageRolls??{})){
  const p=object(raw)?raw:{};
  // Keep every packet, even malformed ones. No dice are rolled here.
  const valid=typeof p.damage==='string'&&formula.test(p.damage)&&damageTypes.has(p.damageType)&&
   [undefined,null,'persistent','splash','precision'].includes(p.category);
  packets.push({id,raw,formula:valid?p.damage:null,type:valid?p.damageType:null,category:p.category??null,status:valid?'literal-candidate':'review-required'});
  if(!valid)blockers.add('strike-packet-binding:'+id);
  requirements.add('damage.weapon');requirements.add('damage.combat-application');requirements.add('composition.value-binding');
  if(p.category==='persistent')for(const id of ['damage.persistent-apply','damage.persistent-tick','damage.persistent-recovery'])requirements.add(id);
  if(p.category==='splash')requirements.add('damage.splash');
 }
 if(!packets.length)blockers.add('strike-no-packets');
 const listed=s.attackEffects?.value;
 if(Array.isArray(listed))for(const label of listed){
  const valid=typeof label==='string'&&label.trim();
  // Exact sibling slug/name matching only; never assume a similarly named
  // effect belongs to this actor, or that it triggers automatically on hit.
  const candidates=valid?siblings.filter(a=>a.parentId===record.parentId&&a.id!==record.id&&['action','feat','effect'].includes(a.type)&&(a.system?.slug===label||a.name===label)).map(a=>a.id).sort(cmp):[];
  effects.push({label,candidateIds:candidates,status:candidates.length===1?'sibling-review-candidate':candidates.length?'ambiguous':'unresolved'});
  requirements.add('composition.source-reference');requirements.add('composition.event-trigger');blockers.add('strike-attack-effect-binding');
 }
 else if(listed!==undefined)blockers.add('strike-attack-effect-shape');
 if(s.attackEffects?.custom){effects.push({custom:s.attackEffects.custom,status:'unresolved'});requirements.add('composition.prose-review');blockers.add('strike-custom-attack-effect');}
 const extraFields=Object.keys(s).filter(k=>!['attack','attackEffects','bonus','damageRolls','description','publication','range','rules','slug','traits'].includes(k)).sort(cmp);
 if(extraFields.length)blockers.add('strike-extra-source-fields');
 blockers.add('strike-context-and-authority-review');
 return {status:'review-required',requirements:unique([...requirements]),blockers:unique([...blockers]),attack:{
  bonus:Number.isSafeInteger(bonus)?bonus:null,bonusBinding:'source-total-not-additive',rawBonus:s.bonus??null,range:s.range??null,
  rawAttack:s.attack??null,traits:Array.isArray(traits)?traits:[],attackKind:'requires-context-review'},packets,effects,extraFields};
}
export function lowLevelRecord(record,meta){
 // Root spells use their spell rank; an embedded spell belongs to the
 // actor's encounter level, not the standalone spell-rank cohort.
 const level=record.type==='spell'&&!record.parentId?meta.level:meta.priorityLevel;
 return Number.isInteger(level)&&level<=(record.type==='spell'&&!record.parentId?3:6);
}
