// Strict full-text translation of ranged attack + bounded optional radial movement.
// Source names and IDs never select a runtime behavior.
const fail=reason=>({ok:false,reason});
const exact=(v,keys)=>v&&typeof v==='object'&&Object.keys(v).every(k=>keys.includes(k));
const empty=v=>v===undefined||v===null||v===''||typeof v==='object'&&Object.keys(v).length===0;
const dice=/^([1-9]\d{0,2})d(4|6|8|10|12)$/;
const esc=s=>s.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&');
export function deriveRadialAttack(source){
 const s=source?.system??{},traits=s.traits?.value,h=s.heightening;
 if(source?.type!=='spell'||source.parentId!==null||!source.publication?.remaster)return fail('source:non-remaster-root');
 if(!Array.isArray(traits)||!traits.includes('attack')||traits.some(t=>!['attack','concentrate','manipulate','void','cleric','earth','focus'].includes(t))||s.defense||s.area||s.target?.value!=='1 creature'||!/^[1-9]\d* feet$/.test(s.range?.value??'')||!['1','2','3'].includes(s.time?.value))return fail('family:not-ordinary-radial-attack');
 if(!Number.isSafeInteger(s.level?.value)||s.level.value<1||s.level.value>10||s.duration?.value!==''||s.duration?.sustained||!empty(s.cost?.value??s.cost)||!empty(s.requirements?.value??s.requirements)||!empty(s.overlays)||s.rules?.length||s.counteraction||!Array.isArray(s.traits.traditions)||(!traits.includes('focus')&&!s.traits.traditions.length))return fail('action:unbound-cost-duration-or-requirement');
 const entries=Object.entries(s.damage??{});
 if(entries.length!==1)return fail('damage:multiple-or-missing-packets');
 const [id,p]=entries[0];
 if(!exact(p,['applyMod','category','formula','kinds','materials','type'])||p.applyMod||p.category||p.materials?.length||p.kinds?.length!==1||p.kinds[0]!=='damage'||!['acid','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','void'].includes(p.type)||!dice.test(p.formula))return fail('damage:unsupported-packet');
 if(!exact(h,['area','damage','interval','type'])||h.type!=='interval'||(h.area??0)!==0||!Number.isSafeInteger(h.interval)||h.interval<1||Object.keys(h.damage??{}).length!==1||!dice.test(h.damage[id]??'')||dice.exec(p.formula)[2]!==dice.exec(h.damage[id])[2])return fail('rank:unbound-heightening');
 const sections=String(s.description?.value??'').trim().split(/\s*<hr\s*\/?>\s*/);
 const heading=new RegExp('^<p><strong>Heightened \\(\\+'+h.interval+'\\)</strong> The (?:stone\\x27s )?damage increases by '+esc(h.damage[id])+'\\.</p>$');
 if(!heading.test(sections.at(-1)??''))return fail('text:unbound-heightening');
 const amount=esc(p.formula),type=esc(p.type);
 let success,criticalSuccess,direction;
 if(sections.length===2){
  const pull=new RegExp("^<p>You launch out a tendril of darkness that latches onto a target and pulls them toward you\\. Make a ranged spell attack against the target's AC\\. On a hit, you deal @Damage\\["+amount+"\\["+type+"\\]\\] damage, and the target is pulled up to (\\d+) feet toward you\\. On a critical hit, you deal double the damage, and the target is pulled up to (\\d+) feet toward you\\.</p>$").exec(sections[0]);
  if(pull){success=Number(pull[1]);criticalSuccess=Number(pull[2]);direction='toward';}
 }else if(sections.length===3){
  const intro=new RegExp("^<p>You evoke a magical stone and throw it, with divine guide to your aim\\. The stone deals "+amount+" "+type+" damage depending on your spell attack roll against the target's AC\\.</p>$");
  const push=/^<p><strong>Critical Success<\/strong> The target takes double damage and you can push it up to (\d+) feet\.<\/p>\s*<p><strong>Success<\/strong> The target takes full damage and you can push it up to (\d+) feet\.<\/p>$/.exec(sections[1]);
  if(intro.test(sections[0])&&push){criticalSuccess=Number(push[1]);success=Number(push[2]);direction='away';}
 }
 if(!direction||![success,criticalSuccess].every(n=>Number.isSafeInteger(n)&&n>=5&&n<=60&&n%5===0)||criticalSuccess<success)return fail('text:unbound-radial-outcome');
 const branch=(feet,multiplier)=>({packets:[id],multiplier,after:[{primitive:'movement.forced',input:{recipient:'recipient',direction,feet}}]});
 return {ok:true,review:{target:'enemy',optionalMovement:true,check:{primitive:'check.roll',result:'attack-degree',input:{kind:'attack',statistic:'spell-attack',actor:'origin',rangeMode:'ranged'}},damageBranches:{criticalFailure:null,failure:null,success:branch(success,1),criticalSuccess:branch(criticalSuccess,2)}}};
}
