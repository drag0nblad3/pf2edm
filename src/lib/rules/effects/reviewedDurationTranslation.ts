import {durationTemplateIssue,type DurationTemplate,type DurationSubject} from './durationBinding';

/** Narrow bridge from independently reviewed translation duration values.
 * Never accept whole database records, raw Foundry duration strings, rank
 * patches or evidence/status as execution authority. Review supplies the
 * timing policy and exact subject resolution; this function is pure. */
export interface DurationReviewPolicy {
 readonly roundPolicy?:'origin-start-or-elapsed'|'elapsed';
 readonly subject?:DurationSubject;
 readonly maximumPolicy?:'sustained';
}
export type DurationLowering=
 | {ok:true;template:DurationTemplate}
 | {ok:false;reason:string};
const positive=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0;
const subject=(v:unknown):v is DurationSubject=>v==='origin'||v==='recipient';
const exact=(x:Record<string,unknown>,keys:string[])=>Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const unitSeconds:Readonly<Record<string,number>>={round:6,rounds:6,minute:60,minutes:60,hour:3600,hours:3600,day:86400,days:86400,week:604800,weeks:604800};

/** Matches explicit duration shapes emitted by primitive-prose-common,
 * primitive-prose-lifecycle, primitive-prose-metadata and atomic prose.
 * No implicit rounds/turns conversion, calendar months, unlimited/permanent
 * equivalence, maximum-vs-actual duration inference, or event execution. */
export function lowerReviewedDuration(input:unknown,review:DurationReviewPolicy={}):DurationLowering{
 const reject=(reason:string):DurationLowering=>({ok:false,reason});
 const accept=(template:DurationTemplate):DurationLowering=>{
  const issue=durationTemplateIssue(template);
  return issue?reject(issue):{ok:true,template};
 };
 if(!input||typeof input!=='object'||Array.isArray(input))return reject('Missing or unsupported duration declaration');
 const x=input as Record<string,unknown>;
 if(exact(x,['boundary','owner','turn'])&&x.turn==='next'&&(x.boundary==='start'||x.boundary==='end')){
  const owner=subject(x.owner)?x.owner:x.owner==='subject'&&subject(review.subject)?review.subject:undefined;
  return owner?accept({kind:'next-turn-boundary',subject:owner,boundary:x.boundary}):reject('Unbound turn subject');
 }
 if(exact(x,['event','owner','occurrence'])&&x.event==='daily-preparations'&&x.occurrence==='next'){
  return subject(x.owner)?accept({kind:'daily-preparations',subject:x.owner}):reject('Unbound preparation owner');
 }
 const maximum=exact(x,['kind','value','unit'])&&x.kind==='maximum';
 if(!maximum&&!exact(x,['value','unit']))return reject('Unsupported duration shape or policy');
 if(!positive(x.value)||typeof x.unit!=='string'||!Object.hasOwn(unitSeconds,x.unit))return reject('Unsupported duration quantity or unit');
 const seconds=x.value*unitSeconds[x.unit];
 if(!positive(seconds))return reject('Duration exceeds safe game-clock range');
 const rounds=x.unit==='round'||x.unit==='rounds';
 if(maximum){
  if(review.maximumPolicy==='sustained')return accept({kind:'sustained',maximumSeconds:seconds});
  // A maximum is not necessarily the actual effect duration.
  return reject('Maximum duration requires reviewed sustained policy; independent caps need explicit composition');
 }
 if(rounds){
  if(review.roundPolicy==='origin-start-or-elapsed')return accept({kind:'origin-start-or-elapsed',rounds:x.value,seconds});
  if(review.roundPolicy!=='elapsed')return reject('Round timing policy requires review');
 }
 return accept({kind:'elapsed',seconds});
}
