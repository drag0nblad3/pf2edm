import {groupedDamageProgram} from './primitive-spell-grouped.mjs';

// Foundry spell overlays are override patches of the spell's system data.
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
export function applyOverlay(base,patch){
 if(!plain(base)||!plain(patch))return patch===undefined?base:patch;
 const out={...base};
 for(const [k,v] of Object.entries(patch))out[k]=applyOverlay(base[k],v);
 return out;
}

/** A spell attack whose published overlays are cast-time variants (Ignition
 * melee or ranged, Telekinetic Projectile damage type). Each reviewed variant
 * is the source patched by its overlay, compiled with the shared grouped
 * damage program. Every overlay is either a variant or explicitly excluded
 * with a reason (for example a special material the caster must own). One
 * variant compiles to an ordinary program; several become a cast choice. */
export function variantAttackRow(s,review,ctx,requireThat,formulaParts,degrees,checkProgram){
 const sys=s.system,{cantrip,focus,traits,cost,baseRank,attack}=ctx,overlays=sys.overlays??{};
 requireThat(attack&&review.target==='enemy'&&sys.target.value==='1 creature'&&!sys.defense&&!sys.area&&!sys.requirements&&[1,2,3].includes(cost)&&review.check?.primitive==='check.roll'&&
  Array.isArray(review.variants)&&review.variants.length>=1&&review.variants.length<=8,'Unsupported attack variant review');
 const used=new Set(review.variants.map(v=>v.overlay).filter(Boolean)),excluded=review.excludedOverlays??{};
 requireThat(Object.keys(overlays).every(id=>used.has(id)!==Object.hasOwn(excluded,id))&&Object.values(excluded).every(r=>typeof r==='string'&&r.length>8)&&
  [...used,...Object.keys(excluded)].every(id=>Object.hasOwn(overlays,id)&&overlays[id].overlayType==='override'),'Every overlay must be a reviewed variant or an explained exclusion');
 const keys=review.variants.map(v=>v.key);
 requireThat(new Set(keys).size===keys.length&&keys.every(k=>/^[a-z][a-z0-9-]{0,63}$/.test(k)),'Invalid variant keys');
 const variants=review.variants.map(v=>{
  requireThat(['ranged','melee'].includes(v.rangeMode)&&typeof v.label==='string'&&v.label.length>0&&v.damageBranches&&(v.overlay===null||typeof v.overlay==='string'),'Invalid attack variant');
  const vsys=v.overlay?applyOverlay(sys,overlays[v.overlay].system??{}):sys;
  const range=vsys.range.value,rangeFt=range==='touch'?5:Number.parseInt(range);
  requireThat(v.rangeMode==='melee'?range==='touch':Number.isSafeInteger(rangeFt)&&rangeFt>0&&range===rangeFt+' feet','Variant range does not match its attack mode');
  const check={...review.check,input:{...review.check.input,rangeMode:v.rangeMode}};
  return {v,vsys,rangeFt,check};
 });
 const profiles={};
 for(let rank=baseRank;rank<=10;rank++){
  const programs=variants.map(({v,vsys,check})=>{const steps=groupedDamageProgram({damageBranches:v.damageBranches,...(v.groupedOptionalMovement===true?{groupedOptionalMovement:true}:{})},vsys,rank,check,requireThat,formulaParts,degrees);checkProgram(steps,review.sourceId,rank);return [v.key,steps];});
  profiles[String(rank)]=programs.length===1?programs[0][1]:{alternatives:Object.fromEntries(programs)};
 }
 const single=variants.length===1,ranges=Object.fromEntries(variants.map(x=>[x.v.key,x.rangeFt]));
 return {sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:cantrip?0:baseRank,cost,
  rangeFt:Math.max(...Object.values(ranges)),cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,
  ...(single?{}:{castChoice:{alternatives:variants.map(x=>({key:x.v.key,sourceLabel:x.v.label}))},variantRanges:ranges}),...(variants.every(x=>x.vsys.range.value==='touch')?{rangeText:'touch'}:{}),...(review.manualFollowups?{manualFollowups:review.manualFollowups}:{})};
}
