/** Diagnostic parity harness. Adapters must expose authoritative mechanical observations,
 * including ordered events, trace, receipts and full state; do not compare UI presentation.
 * Pass separately constructed real player/AI/simulator adapters, not aliases to a test stub.
 * A matching report alone is not a RAW oracle; supply independent expected observations.
 */
export function compareExecutionPaths(scenario, adapters) {
  const paths=['player','ai','simulator'];
  const issues=[],runs={};
  const fail=(path,step,code,detail)=>issues.push({path,step,code,detail});
  function canonical(v) {
    if(v===null||typeof v==='string'||typeof v==='boolean')return v;
    if(typeof v==='number'&&Number.isFinite(v))return Object.is(v,-0)?0:v;
    if(Array.isArray(v))return v.map(canonical);
    if(v&&typeof v==='object'&&(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null)){
      return Object.fromEntries(Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>[k,canonical(v[k])]));
    }
    throw Error('Non-JSON mechanical observation');
  }
  const copy=v=>JSON.parse(JSON.stringify(canonical(v)));
  const equal=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
  for(const path of paths){
    if(typeof adapters[path]!=='function'){fail(path,-1,'missing-adapter','No adapter supplied');continue;}
    try{
      let cursor=0;
      const tape=scenario.random;
      if(!Array.isArray(tape)||tape.some(x=>typeof x!=='number'||!Number.isFinite(x)||x<0||x>=1))throw Error('Invalid random tape');
      const rng={next(){if(cursor>=tape.length)throw Error('Random tape exhausted');return tape[cursor++];}};
      const adapter=adapters[path](copy(scenario.initial),rng);
      const observations=[];
      for(let index=0;index<scenario.steps.length;index++){
        const step=scenario.steps[index],before=copy(adapter.snapshot()),start=cursor;
        const result=copy(adapter.step(copy(step.input),step.operation));
        const after=copy(adapter.snapshot()),draws=cursor-start;
        const observation={result,snapshot:after,draws};
        observations.push(observation);
        if(step.operation==='preview'){
          if(draws!==0)fail(path,index,'preview-random','Preview consumed RNG');
          if(!equal(before,after))fail(path,index,'preview-mutation','Preview changed snapshot');
        }
        if(step.expect){
          for(const [key,value] of Object.entries(step.expect)){
            if(!Object.prototype.hasOwnProperty.call(observation,key)||!equal(observation[key],value))
              fail(path,index,'oracle-mismatch',key);
          }
        }
      }
      runs[path]={observations,totalDraws:cursor};
    }catch(e){fail(path,-1,'adapter-error',String(e));}
  }
  const baseline=paths.find(path=>runs[path]);
  if(baseline)for(const path of paths){
    if(path===baseline||!runs[path])continue;
    const ref=runs[baseline],actual=runs[path];
    for(let i=0;i<ref.observations.length;i++){
      const a=actual.observations[i],b=ref.observations[i];
      if(!a){fail(path,i,'missing-step','Compared with '+baseline);continue;}
      for(const key of ['result','snapshot','draws']){
        if(!equal(a[key],b[key]))fail(path,i,'parity-mismatch',key+' differs from '+baseline);
      }
    }
    if(actual.totalDraws!==ref.totalDraws)fail(path,-1,'random-count-mismatch','Compared with '+baseline);
  }
  return {scenario:scenario.id,passed:issues.length===0&&paths.every(p=>runs[p]),issues,runs};
}
