// A graded attack at one creature, with the count of actions selecting its
// range, damage, hit rider and degrees. The published text settles the packet
// type (the pinned overlays sometimes retain a stale damage type).
import type {LinkedSource} from './entry-linked-effect';
export interface AttackCast {
 readonly cost:number;readonly rangeFt:number;readonly rangeMode:'melee'|'ranged';readonly pull?:{success:number;criticalSuccess:number};
 readonly ranks:readonly {rank:number;formula:string;type:string;failure:number;condition?:{name:string;value:number;rounds:number;onFailure:boolean}}[];
}
export function readGradedAttackCasts(spell:LinkedSource):AttackCast[]|undefined{
 const s=spell.system,text=String(s.description?.value??'').replace(/\s+/g,' ');
 const fixed=readPullAttack(spell,text);if(fixed)return [fixed];
 const m=/^<p>[^.]+\. Make a melee spell attack against your target's AC\. On a success, you deal (\w+) damage\. On a critical success, the target takes double damage\. The number of actions you spend when Casting this Spell determines the range, damage, and other parameters\.<\/p>\s*<p><span class="action-glyph">1<\/span> An adjacent target takes (\d+)d(\d+) \1 damage\.<\/p>\s*<p><span class="action-glyph">2<\/span> An adjacent target takes (\d+)d\3 \1 damage, and on a hit, it becomes @UUID\[[^\]]+\.([A-Za-z]+)\]\{\5 (\d+)\} for (\d+) round\.<\/p>\s*<p><span class="action-glyph">3<\/span> [^.]+ attacks a target within (\d+) feet, dealing \4d\3 \1 damage\. The spell deals half damage on a failure \(but not a critical failure\), [^.]+\. Unless you critically fail, the target becomes ([a-z]+) \6 for \7 round\.<\/p><hr\s*\/><p><strong>Heightened \(\+1\)<\/strong> The damage increases by (\d+)d\3 for the 1-action version, or by (\d+)d\3 for the 2- and 3-action versions\.<\/p>$/.exec(text);
 if(!m||m[5].toLowerCase()!==m[9]||m[5]!=='Enfeebled'||m[1]!=='spirit'||s.publication?.remaster!==true||s.time?.value!=='1 to 3'||s.range?.value!=='varies'||s.target?.value!=='1 creature'||s.defense||s.area||s.requirements||s.duration?.value||s.duration?.sustained||s.rules?.length||Object.keys(s.damage??{}).length||!s.traits?.value?.includes('attack'))return;
 const overlays=Object.values(s.overlays??{}) as {overlayType?:string;system?:Record<string,any>}[];
 if(overlays.length!==3||overlays.some(o=>o.overlayType!=='override'))return;
 const cast:AttackCast[]=[];
 for(const cost of [1,2,3]){
  const o=overlays.find(o=>o.system?.time?.value===String(cost))?.system;
  const [id]=Object.keys(o?.damage??{}),p=o?.damage?.[id],base=Number(s.level?.value),dice=Number(cost===1?m[2]:m[4]),increase=Number(cost===1?m[10]:m[11]),die=Number(m[3]);
  if(!o||Object.keys(o.damage??{}).length!==1||p.formula!==dice+'d'+die||p.category!==null||p.applyMod||p.kinds?.join()!=='damage'||p.materials?.length||!['spirit','bludgeoning'].includes(p.type)||o.heightening?.interval!==1||o.heightening.damage?.[id]!==increase+'d'+die||!Number.isSafeInteger(base)||base<1||base>10)return;
  cast.push({cost,rangeFt:cost===3?Number(m[8]):5,rangeMode:cost===3?'ranged':'melee',ranks:Array.from({length:11-base},(_,i)=>({rank:base+i,formula:(dice+i*increase)+'d'+die,type:m[1],failure:cost===3 ? .5 : 0,...(cost>1?{condition:{name:m[5],value:Number(m[6]),rounds:Number(m[7]),onFailure:cost===3}}:{})}))});
 }
 return cast;
}

// Read a fixed ranged attack with optional radial displacement on a hit.
function readPullAttack(spell:LinkedSource,text:string):AttackCast|undefined{
 const s=spell.system,m=/^<p>[^.]+\. Make a ranged spell attack against the target's AC\. On a hit, you deal @Damage\[(\d+)d(\d+)\[(\w+)\]\] damage, and the target is pulled up to (\d+) feet toward you\. On a critical hit, you deal double the damage, and the target is pulled up to (\d+) feet toward you\.<\/p><hr\s*\/><p><strong>Heightened \(\+1\)<\/strong> The damage increases by (\d+)d\2\.<\/p>$/.exec(text);
 const range=/^(\d+) feet$/.exec(s.range?.value??''),cost=Number(s.time?.value),base=Number(s.level?.value),[id]=Object.keys(s.damage??{}),p=s.damage?.[id];
 if(!m||!range||!Number.isInteger(cost)||cost<1||cost>3||!Number.isInteger(base)||base<1||base>10||s.target?.value!=='1 creature'||s.defense||s.area||s.requirements||s.duration?.value||s.duration?.sustained||s.rules?.length||Object.keys(s.overlays??{}).length||!s.traits?.value?.includes('attack')||Object.keys(s.damage??{}).length!==1||p.formula!==m[1]+'d'+m[2]||p.type!==m[3]||p.category!==null||p.applyMod||p.kinds?.join()!=='damage'||p.materials?.length||s.heightening?.interval!==1||s.heightening.damage?.[id]!==m[6]+'d'+m[2])return;
 const success=Number(m[4]),criticalSuccess=Number(m[5]);if(success<5||criticalSuccess<success||criticalSuccess>60||success%5||criticalSuccess%5)return;
 return {cost,rangeFt:Number(range[1]),rangeMode:'ranged',pull:{success,criticalSuccess},ranks:Array.from({length:11-base},(_,i)=>({rank:base+i,formula:(Number(m[1])+i*Number(m[6]))+'d'+m[2],type:m[3],failure:0}))};
}
