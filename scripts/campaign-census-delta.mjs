// Compare two campaign census reports (base, head). Prints a Markdown delta
// for the PR and exits non-zero when any occurrence that was automated on the
// base is no longer automated on the head: turning rules off must be explicit.
// Usage: node scripts/campaign-census-delta.mjs base.json head.json [out.md]
import {readFileSync,writeFileSync} from 'node:fs';

export function censusDelta(base,head){
  const kinds=[...new Set([...Object.keys(base.byKind),...Object.keys(head.byKind)])].sort();
  const row=(label,b,h)=>{
    const d=k=>{const x=(h?.[k]??0)-(b?.[k]??0);return (b?.[k]??0)+' → '+(h?.[k]??0)+(x?' ('+(x>0?'+':'')+x+')':'');};
    return '| '+label+' | '+d('automated')+' | '+d('partial')+' | '+d('manual')+' | '+(h?.total??0)+' |';
  };
  const status=r=>new Map(r.entries.map(e=>[e.id,e]));
  const b=status(base),h=status(head);
  const turnedOn=[],turnedOff=[];
  for(const [id,e] of h){const was=b.get(id);if(e.status==='automated'&&was?.status!=='automated')turnedOn.push(e);}
  for(const [id,e] of b){const now=h.get(id);if(e.status==='automated'&&now?.status!=='automated')turnedOff.push({...e,now:now?.status??'removed',blockers:now?.blockers??[]});}
  const names=list=>{const c=new Map();for(const e of list)c.set(e.kind+': '+e.name,(c.get(e.kind+': '+e.name)??0)+1);return [...c].sort((x,y)=>y[1]-x[1]||x[0].localeCompare(y[0]));};
  const md=['<!-- campaign-census-delta -->','## Campaign census delta','',
    'Base `'+String(base.revision).slice(0,8)+'` → head `'+String(head.revision).slice(0,8)+'`','',
    '| Kind | Automated | Partial | Manual | Total |','|---|---|---|---|---:|',
    row('**All**',base.counts,head.counts),...kinds.map(k=>row(k,base.byKind[k],head.byKind[k])),''];
  if(turnedOn.length)md.push('**Turned on ('+turnedOn.length+'):** '+names(turnedOn).slice(0,40).map(([n,c])=>n+(c>1?' ×'+c:'')).join(', '),'');
  if(turnedOff.length)md.push('**Turned off ('+turnedOff.length+') — fails this check:**','',
    ...turnedOff.slice(0,40).map(e=>'- '+e.kind+': '+e.name+' (session '+e.session+') → '+e.now+(e.blockers.length?': '+e.blockers.join(', '):'')),'');
  if(!turnedOn.length&&!turnedOff.length)md.push('No occurrence changed automation status.','');
  return {markdown:md.join('\n'),turnedOn:turnedOn.length,turnedOff:turnedOff.length};
}

if(import.meta.url===`file://${process.argv[1]}`){
  const [basePath,headPath,out]=process.argv.slice(2);
  const delta=censusDelta(JSON.parse(readFileSync(basePath,'utf8')),JSON.parse(readFileSync(headPath,'utf8')));
  if(out)writeFileSync(out,delta.markdown+'\n');
  console.log(delta.markdown);
  if(delta.turnedOff)process.exitCode=1;
}
