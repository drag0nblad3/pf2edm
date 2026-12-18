// Compare two campaign census reports (base, head). Prints a Markdown delta
// for the PR and exits non-zero when any occurrence that was automated on the
// base is no longer automated for the same retained content. Player loadout
// changes are reported separately; list indices are not rules identities.
// Usage: node scripts/campaign-census-delta.mjs base.json head.json [out.md]
import {readFileSync,writeFileSync} from 'node:fs';

export function censusDelta(base,head){
  const kinds=[...new Set([...Object.keys(base.byKind),...Object.keys(head.byKind)])].sort();
  const row=(label,b,h)=>{
    const d=k=>{const x=(h?.[k]??0)-(b?.[k]??0);return (b?.[k]??0)+' → '+(h?.[k]??0)+(x?' ('+(x>0?'+':'')+x+')':'');};
    return '| '+label+' | '+d('automated')+' | '+d('partial')+' | '+d('manual')+' | '+(h?.total??0)+' |';
  };
  const player=e=>!e.nodeId&&!!e.ownerId&&['feat','feature','spell','item'].includes(e.kind);
  // Match retained player content by owner, session and exact source/name,
  // not the array position assigned by the census inventory. Do not equate
  // different spell pools or ranks when the report supplies that information.
  // A removed embedded ability shifts every subsequent index on that enemy.
  // Match actual owned action identity, not the previous position in the list.
  const enemyAbility=e=>e.kind==='ability'&&!!e.nodeId&&!!e.ownerId;
  const identity=e=>player(e)?JSON.stringify([e.session,e.ownerId,e.kind,e.sourceId??null,e.name,e.rank??null,e.casterId??null]):
    enemyAbility(e)?JSON.stringify([e.session,e.nodeId,e.ownerId,e.kind,e.name,e.foundryAction?.id??null]):e.id;
  const groups=entries=>{const m=new Map();for(const e of entries){const id=identity(e),list=m.get(id)??[];list.push(e);m.set(id,list);}return m;};
  const b=groups(base.entries),h=groups(head.entries);
  const turnedOn=[],turnedOff=[],removedOwned=[],addedOwned=[],removedPlacement=[],addedPlacement=[];
  for(const id of new Set([...b.keys(),...h.keys()])){
    const before=[...(b.get(id)??[])],after=[...(h.get(id)??[])];
    // Match unchanged statuses first, then compare the remaining occurrences.
    for(let i=before.length-1;i>=0;i--){const j=after.findIndex(e=>e.status===before[i].status);if(j>=0){before.splice(i,1);after.splice(j,1);}}
    while(before.length&&after.length){
      const was=before.shift(),now=after.shift();
      if(now.status==='automated')turnedOn.push(now);
      if(was.status==='automated')turnedOff.push({...was,now:now.status,blockers:now.blockers??[]});
    }
    for(const e of before){if(player(e))removedOwned.push(e);else removedPlacement.push(e);}
    for(const e of after){if(player(e))addedOwned.push(e);if(!player(e))addedPlacement.push(e);if(e.status==='automated'&&!player(e))turnedOn.push(e);}
  }
  const names=list=>{const c=new Map();for(const e of list)c.set(e.kind+': '+e.name,(c.get(e.kind+': '+e.name)??0)+1);return [...c].sort((x,y)=>y[1]-x[1]||x[0].localeCompare(y[0]));};
  const md=['<!-- campaign-census-delta -->','## Campaign census delta','',
    'Base `'+String(base.revision).slice(0,8)+'` → head `'+String(head.revision).slice(0,8)+'`','',
    '| Kind | Automated | Partial | Manual | Total |','|---|---|---|---|---:|',
    row('**All**',base.counts,head.counts),...kinds.map(k=>row(k,base.byKind[k],head.byKind[k])),''];
  if(turnedOn.length)md.push('**Turned on ('+turnedOn.length+'):** '+names(turnedOn).slice(0,40).map(([n,c])=>n+(c>1?' ×'+c:'')).join(', '),'');
  if(turnedOff.length)md.push('**Turned off ('+turnedOff.length+') — fails this check:**','',
    ...turnedOff.slice(0,40).map(e=>'- '+e.kind+': '+e.name+' (session '+e.session+') → '+e.now+(e.blockers.length?': '+e.blockers.join(', '):'')),'');
  if(removedOwned.length||addedOwned.length)md.push('**Player loadout changes (not capability regressions):** '+removedOwned.length+' removed, '+addedOwned.length+' added.','',...removedOwned.slice(0,20).map(e=>'- Removed: '+e.kind+': '+e.name+' (session '+e.session+')'),...addedOwned.slice(0,20).map(e=>'- Added: '+e.kind+': '+e.name+' (session '+e.session+') — '+e.status),'');
  if(removedPlacement.length||addedPlacement.length)md.push('**Campaign placement changes (not capability regressions):** '+removedPlacement.length+' removed, '+addedPlacement.length+' added.','',...removedPlacement.slice(0,20).map(e=>'- Removed: '+e.kind+': '+e.name+' (session '+e.session+')'),...addedPlacement.slice(0,20).map(e=>'- Added: '+e.kind+': '+e.name+' (session '+e.session+') — '+e.status),'');
  if(!turnedOn.length&&!turnedOff.length)md.push('No retained occurrence changed automation status.','');
  return {markdown:md.join('\n'),turnedOn:turnedOn.length,turnedOff:turnedOff.length,removedOwned:removedOwned.length,addedOwned:addedOwned.length,removedPlacement:removedPlacement.length,addedPlacement:addedPlacement.length};
}

if(import.meta.url===`file://${process.argv[1]}`){
  const [basePath,headPath,out]=process.argv.slice(2);
  const delta=censusDelta(JSON.parse(readFileSync(basePath,'utf8')),JSON.parse(readFileSync(headPath,'utf8')));
  if(out)writeFileSync(out,delta.markdown+'\n');
  console.log(delta.markdown);
  if(delta.turnedOff)process.exitCode=1;
}
