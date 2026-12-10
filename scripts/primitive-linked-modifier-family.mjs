// Whole-program linked FlatModifier translation. The root's complete prose
// and linked rule must independently agree on selectors, value and rank.
const skills=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
const mapping={'ac':['ac'],'attack':['attack'],'perception':['perception'],'saving-throw':['fortitude','reflex','will'],'skill-check':skills,'land-speed':['land-speed']};
const phrases={'Armor Class':'ac','attack rolls':'attack','Perception checks':'perception','saving throws':'saving-throw','skill checks':'skill-check','your Speed':'land-speed'};
const fail=reason=>({ok:false,reason});
const unique=xs=>[...new Set(xs)];
const same=(a,b)=>JSON.stringify([...a].sort())===JSON.stringify([...b].sort());
export function deriveLinkedModifier(source,effectsByName){
 const s=source?.system??{};
 if(source?.type!=='spell'||source.parentId!==null||!source.publication?.remaster)return fail('source:non-remaster-root');
 if(s.area||s.defense||Object.keys(s.damage??{}).length||!['1','2','3'].includes(s.time?.value)||s.duration?.sustained||s.requirements||s.cost?.value||s.rules?.length||Object.keys(s.overlays??{}).length||s.counteraction||s.heightening)return fail('family:not-fixed-linked-modifier');
 const self=s.target?.value===''&&s.range?.value==='',ally=['1 creature','1 willing creature'].includes(s.target?.value)&&s.range?.value==='touch';
 if(!self&&!ally)return fail('family:not-fixed-linked-modifier');
 if(!Number.isSafeInteger(s.level?.value)||s.level.value<1||s.level.value>10||!s.traits?.traditions?.length||!s.traits.value.every(t=>['concentrate','manipulate','mental'].includes(t)))return fail('family:not-fixed-linked-modifier');
 const desc=s.description?.value??'',match=/^<p>([^<>]+)<\/p>([\s\S]*?)\s*<p>@UUID\[Compendium\.pf2e\.spell-effects\.Item\.([^\]]+)\]<\/p>\s*$/.exec(desc);
 if(!match)return fail('family:not-fixed-linked-modifier');
 const matches=effectsByName.get(match[3])??[];
 if(matches.length!==1)return fail('linked:missing-or-ambiguous-effect');
 const effect=matches[0],rules=effect.system?.rules,d=effect.system?.duration;
 if(!effect.publication?.remaster||rules?.length!==1||!d||d.sustained||d.expiry!=='turn-start'||!['rounds','minutes'].includes(d.unit)||!Number.isSafeInteger(d.value)||d.value<1)return fail('linked:unsupported-effect');
 const unit=d.unit==='minutes'?'minute':'round';
 if(s.duration.value!==d.value+' '+unit+(d.value===1?'':'s')||d.value*(unit==='minute'?10:1)>600)return fail('linked:duration-mismatch');
 const rule=rules[0],selectors=Array.isArray(rule.selector)?rule.selector:[rule.selector];
 if(rule.key!=='FlatModifier'||rule.type!=='status'||!Object.keys(rule).every(k=>['key','selector','type','value'].includes(k))||!selectors.length||selectors.some(x=>!Object.hasOwn(mapping,x))||unique(selectors).length!==selectors.length)return fail('linked:unsupported-modifier');
 // Only bounded cosmetic prefix; any mechanical rider is rejected.
 const body=match[1].replace(/^You unlock the target's inner heroism, granting it /,'The target gains ');
 const bonus=/^(?:You gain|The target gains) a \+([1-9]\d*)(-foot)? status bonus to (.+)\.$/.exec(body);
 if(!bonus)return fail('text:unbound-modifier-clause');
 const parsed=bonus[3].replace(/, and /g,', ').replace(/ and /g,', ').split(', ').map(x=>phrases[x]);
 if(parsed.some(x=>!x)||!same(parsed,selectors)||!!bonus[2]!==selectors.includes('land-speed')||selectors.includes('land-speed')&&selectors.length!==1)return fail('text:modifier-selector-mismatch');
 const base=Number(bonus[1]),thresholds=[];
 let rest=match[2].trim();
 if(rest){
  rest=rest.replace(/^<hr\s*\/?>\s*/,'');
  while(rest){const m=/^<p><strong>Heightened \((\d+)(?:st|nd|rd|th)\)<\/strong> The status bonus increases to \+(\d+)\.<\/p>\s*/.exec(rest);if(!m)return fail('text:unbound-modifier-heightening');thresholds.push([Number(m[1]),Number(m[2])]);rest=rest.slice(m[0].length);}
 }
 if(thresholds.some(([rank,value],i)=>rank<=(thresholds[i-1]?.[0]??s.level.value)||rank>10||value<1||value>20))return fail('rank:invalid-modifier-heightening');
 // Exact, bounded rank ternary; never execute archive expressions.
 const expected=[...thresholds].reduce((v,[rank,value])=>'ternary(gte(@item.level,'+rank+'),'+value+','+v+')',String(base));
 if(thresholds.length?rule.value!==expected:rule.value!==base)return fail('linked:rank-formula-mismatch');
 const expanded=unique(selectors.flatMap(x=>mapping[x]));
 return {ok:true,review:{target:self?'self':'ally',linkedBuff:{selectors:expanded,base,thresholds,duration:{value:d.value,unit}},dependencyIds:[effect.id]}};
}
export function linkedModifierIndex(effects){
 const byName=new Map();
 for(const effect of effects.values()){const rows=byName.get(effect.name)??[];rows.push(effect);byName.set(effect.name,rows);}
 return byName;
}
export function compileLinkedBuffProfiles(review,baseRank,checkProgram){
 const b=review.linkedBuff,profiles={};
 for(let rank=baseRank;rank<=10;rank++){
  const value=b.thresholds.filter(([r])=>r<=rank).at(-1)?.[1]??b.base;
  const steps=[{primitive:'effect.check-modifier',input:{recipient:'recipient',selector:b.selectors,value,type:'status',duration:b.duration}}];
  checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
 }
 return profiles;
}
