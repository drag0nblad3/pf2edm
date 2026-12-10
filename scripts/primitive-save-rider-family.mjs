// Complete single-target save clauses with ordinary damage and independent conditions.
// Full-text grammar and exact structured damage metadata are both required.
const fail=reason=>({ok:false,reason});
const exact=(v,keys)=>v&&typeof v==='object'&&Object.keys(v).every(k=>keys.includes(k));
const empty=v=>v===undefined||v===null||v===''||typeof v==='object'&&Object.keys(v).length===0;
const dice=/^([1-9]\d{0,2})d(4|6|8|10|12)$/;
const esc=s=>s.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&');
const conditions={Frightened:'TBSHQspnbcqxsmjL','Off-Guard':'AJh5ex99aV6VTggg',Sickened:'fesd1n5eVhpCSS18',Deafened:'9PR9y0bi4JPKnHPR'};
const condition=(name,value,duration)=>({primitive:'condition.apply',input:{recipient:'recipient',conditionId:'conditions:'+conditions[name],name,value,...(duration?{duration}:{})}});
const round={unit:'round',value:1},minute={unit:'minute',value:1};
export function deriveSaveRider(source){
 const s=source?.system??{},save=s.defense?.save,h=s.heightening,traits=s.traits?.value;
 if(source?.type!=='spell'||source.parentId!==null||!source.publication?.remaster)return fail('source:non-remaster-root');
 if(!save||save.basic!==false||!['will','fortitude'].includes(save.statistic)||!exact(s.defense,['save'])||!exact(save,['basic','statistic'])||s.area||!['1 creature','1 living creature'].includes(s.target?.value)||!/^[1-9]\d* feet$/.test(s.range?.value??''))return fail('family:not-explicit-single-save');
 if(!Array.isArray(traits)||!traits.every(t=>['concentrate','manipulate','spirit','sonic'].includes(t))||!Array.isArray(s.traits.traditions)||!s.traits.traditions.length||!['1','2','3'].includes(s.time?.value)||!Number.isSafeInteger(s.level?.value)||s.level.value<1||s.level.value>10||s.duration?.sustained||!empty(s.cost?.value??s.cost)||!empty(s.requirements?.value??s.requirements)||!empty(s.overlays)||s.rules?.length||s.counteraction)return fail('action:unbound-cost-duration-or-requirement');
 const entries=Object.entries(s.damage??{});
 if(entries.length!==1)return fail('damage:multiple-or-missing-packets');
 const [id,p]=entries[0];
 if(!exact(p,['applyMod','category','formula','kinds','materials','type'])||p.applyMod||p.category||p.materials?.length||p.kinds?.length!==1||p.kinds[0]!=='damage'||!['spirit','sonic'].includes(p.type)||!dice.test(p.formula))return fail('damage:unsupported-packet');
 if(!exact(h,['area','damage','interval','type'])||h.type!=='interval'||(h.area??0)!==0||!Number.isSafeInteger(h.interval)||h.interval<1||Object.keys(h.damage??{}).length!==1||!dice.test(h.damage[id]??'')||dice.exec(p.formula)[2]!==dice.exec(h.damage[id])[2])return fail('rank:unbound-heightening');
 const parts=String(s.description?.value??'').trim().split(/\s*<hr\s*\/?>\s*/);
 if(parts.length!==3||!new RegExp('^<p><strong>Heightened \\(\\+'+h.interval+'\\)</strong> The damage increases by '+esc(h.damage[id])+'\\.</p>$').test(parts[2]))return fail('text:unbound-heightening');
 const amount=esc(p.formula)+' '+p.type+' damage';
 const frightened='@UUID[Compendium.pf2e.conditionitems.Item.Frightened]';
 const sickened='@UUID[Compendium.pf2e.conditionitems.Item.Sickened]';
 const offGuard='@UUID[Compendium.pf2e.conditionitems.Item.Off-Guard]';
 const deafened='@UUID[Compendium.pf2e.conditionitems.Item.Deafened]';
 const paragraphs=parts[1].split(/\s*(?=<p>)/).filter(Boolean);
 const degree=(label,body)=>'<p><strong>'+label+'</strong> '+body+'</p>';
 const matches=expected=>JSON.stringify(paragraphs)===JSON.stringify(expected);
 let success=[],failure,criticalFailure;
 if(p.type==='spirit'&&save.statistic==='will'&&s.target.value==='1 creature'&&s.duration?.value==='varies'&&new RegExp("^<p>You assert your power over the target's own spirit as you reach deep into its soul in order to discover a moment of excruciating anguish, debilitating humiliation, or abject despair\\. The target takes "+amount+" and must attempt a Will save\\.</p>$").test(parts[0])&&matches([
  degree('Critical Success','The target takes no damage, with a brief sensation of pain followed by a pleasant memory.'),
  degree('Success','The target takes half damage and is '+frightened+'{Frightened 1}.'),
  degree('Failure','The target takes full damage and is '+frightened+'{Frightened 2}.'),
  degree('Critical Failure','The target takes double damage and is frightened 2 and '+offGuard+' for 1 round.')
 ])){
  success=[condition('Frightened',1)];failure=[condition('Frightened',2)];criticalFailure=[condition('Frightened',2),condition('Off-Guard',null,round)];
 }else if(p.type==='sonic'&&save.statistic==='fortitude'&&s.target.value==='1 living creature'&&s.duration?.value===''&&new RegExp("^<p>You send powerful sound waves through an opponent's body, vibrating its bones and internal organs painfully\\. The creature takes "+amount+" and must attempt a Fortitude save\\.</p>$").test(parts[0])&&matches([
  degree('Critical Success','The target is unaffected.'),
  degree('Success','The target takes half damage.'),
  degree('Failure','The target takes full damage, is '+sickened+'{Sickened 1}, and is '+deafened+' for 1 round.'),
  degree('Critical Failure','The target takes double damage, is '+sickened+'{Sickened 2}, and is deafened for 1 minute.')
 ])){
  failure=[condition('Sickened',1),condition('Deafened',null,round)];criticalFailure=[condition('Sickened',2),condition('Deafened',null,minute)];
 }else return fail('text:unbound-save-rider');
 const branch=(multiplier,after)=>({packets:[id],multiplier,after});
 return {ok:true,review:{target:'enemy',damageBranches:{criticalFailure:branch(2,criticalFailure),failure:branch(1,failure),success:branch(.5,success),criticalSuccess:null}}};
}
