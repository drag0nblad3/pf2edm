const unique=values=>[...new Set(values)].sort();
const sort=(a,b)=>a.localeCompare(b,'en');
/** Aggregate occurrence and registry-root priorities without changing census admission. */
export function registryCensusWorklists(entries){
  const blocked=new Map();
  for(const e of entries) for(const blocker of e.blockers) {
    if(e.suitability?.status==='DNI') continue;
    const b=blocked.get(blocker)??{blocker,occurrences:0,firstSession:e.session,sourceIds:new Set()};
    b.occurrences++; if(e.sourceId)b.sourceIds.add(e.sourceId); blocked.set(blocker,b);
  }
  const priorities=[...blocked.values()].map(b=>({...b,sourceIds:undefined,uniqueExactSources:b.sourceIds.size})).sort((a,b)=>b.occurrences-a.occurrences||a.firstSession-b.firstSession||sort(a.blocker,b.blocker));
  const registryAdmission=Object.fromEntries(unique(entries.filter(e=>e.registryAdmission).map(e=>e.registryAdmission.status)).map(status=>[status,entries.filter(e=>e.registryAdmission?.status===status).length]));
  // Keep exact occurrence counts and actionable roots separate. A root
  // blocked by multiple keys is not a one-handler unlock.
  const registryRoots=new Map();
  for(const e of entries){
    if(!e.sourceId||!e.registryAdmission||e.suitability?.status==='DNI')continue;
    const r=registryRoots.get(e.sourceId)??{sourceId:e.sourceId,names:new Set(),sessions:new Set(),statuses:{},blockers:new Map(),occurrences:0};
    r.names.add(e.name);r.sessions.add(e.session);r.occurrences++;
    const status=e.registryAdmission.status;r.statuses[status]=(r.statuses[status]??0)+1;
    const blockers=unique(e.blockers.filter(b=>b.startsWith('registry:')));
    for(const blocker of blockers){
      const b=r.blockers.get(blocker)??{blocker,occurrences:0,soleOccurrences:0};
      b.occurrences++;if(blockers.length===1)b.soleOccurrences++;
      r.blockers.set(blocker,b);
    }
    registryRoots.set(e.sourceId,r);
  }
  const registryRootWorklist=[...registryRoots.values()].map(r=>({...r,names:[...r.names].sort(sort),sessions:[...r.sessions].sort((a,b)=>a-b),blockers:[...r.blockers.values()].sort((a,b)=>b.occurrences-a.occurrences||sort(a.blocker,b.blocker))})).sort((a,b)=>((b.statuses.blocked??0)+(b.statuses['implicit-unbound']??0))-((a.statuses.blocked??0)+(a.statuses['implicit-unbound']??0))||b.occurrences-a.occurrences||sort(a.sourceId,b.sourceId));
  return {priorities,registryAdmission,registryRootWorklist};
}
