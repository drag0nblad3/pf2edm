// Read-only aggregation of existing reports. No gameplay admission or audit gates.
import {readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const campaignStates=['automated','partial','manual','dni'];
const catalogStates=['engine','legacy','partial','manual','unimplemented','unverified','dni'];
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const key=x=>x===null||x===undefined||x===''?'Unknown':String(x);
function tally(rows,states,status,group=()=>['All']){
  const groups=new Map();
  for(const row of rows){
    const state=status(row);
    if(!states.includes(state))throw Error('Unknown report status: '+state);
    for(const label of new Set(group(row).map(key))){
      if(!groups.has(label))groups.set(label,{total:0,...Object.fromEntries(states.map(s=>[s,0]))});
      const g=groups.get(label);g.total++;g[state]++;
    }
  }
  return Object.fromEntries([...groups].sort(([a],[b])=>a.localeCompare(b,'en',{numeric:true})));
}
const campaignStatus=r=>r.suitability?.status==='DNI'?'dni':r.status;
export function summarize(census,player,dni,date){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!census.revision||!Array.isArray(census.entries)||!Array.isArray(player.rows)||!Array.isArray(dni.entries))throw Error('Incomplete snapshot input');
  if(!census.archiveRevision||census.archiveRevision!==player.archiveRevision||census.archiveRevision!==dni.archiveRevision)throw Error('Archive revision mismatch');
  if(census.playerEvidenceRevision!==player.sourceCommit)throw Error('Player evidence revision mismatch');
  const rows=census.entries, pcs=rows.filter(r=>['feat','feature','spell','item'].includes(r.kind));
  const spells=pcs.filter(r=>r.kind==='spell'), enemies=rows.filter(r=>r.kind==='enemy'), abilities=rows.filter(r=>r.kind==='ability');
  const c=(rs,g)=>tally(rs,campaignStates,campaignStatus,g);
  const total=c(rows).All;
  if(!total||total.total!==census.counts.total)throw Error('Census count mismatch');
  for(const s of ['automated','partial','manual'])if(rows.filter(r=>r.status===s).length!==census.counts[s])throw Error('Census status mismatch: '+s);
  const excluded=new Set(dni.entries.filter(r=>r.status==='DNI').map(r=>r.id));
  const p=player.rows.filter(r=>r.kind!=='archive'), archive=player.rows.filter(r=>r.kind==='archive');
  const status=r=>excluded.has(r.archiveSource?.id)?'dni':r.status;
  const a=(rs,g)=>tally(rs,catalogStates,status,g);
  const feats=p.filter(r=>r.kind==='feat'), ps=p.filter(r=>r.kind==='spell');
  const byGroups=r=>r.groups?.length?r.groups:['Unknown'];
  return {schemaVersion:1,date,kind:'generated',revision:census.revision,archiveRevision:census.archiveRevision,playerEvidenceRevision:player.sourceCommit,
    scope:'Sessions 1–6; occurrence counts, not unique sources. Catalog has separate denominators.',
    campaign:{total,byKind:c(rows,r=>[r.kind]),bySession:c(rows,r=>[r.session]),byCharacterLevel:c(pcs,r=>[r.level]),byClass:c(pcs,r=>[r.className]),bySpellRank:c(spells,r=>[r.rank]),bySpellTradition:c(spells,r=>[r.spellTradition]),byCreatureLevel:c(enemies,r=>[r.creatureLevel]),byEnemyAbilityLevel:c(abilities,r=>[r.creatureLevel])},
    ...(census.implementation?{campaignImplementation:{note:census.implementation.note,total:census.implementation.total,byKind:census.implementation.byKind,bySession:census.implementation.bySession,prioritySources:census.implementation.worklist.slice(0,30)}}:{}),
    catalog:{scope:player.scope,total:a(p).All,byKind:a(p,r=>[r.kind+'/'+r.category]),byFeatLevel:a(feats,r=>[r.level]),byClass:a(feats.filter(r=>r.category==='class'),byGroups),byAncestry:a(feats.filter(r=>r.category==='ancestry'),byGroups),bySpellRank:a(ps,r=>[r.level]),bySpellTradition:a(ps,byGroups),archiveByKind:a(archive,r=>[r.category])},
    ...(player.implementation?{implementation:{groups:player.implementation.groups,runtimeCatalogs:player.implementation.runtimeCatalogs,primitiveStages:player.implementation.primitiveStages,dni:player.implementation.dni,note:player.implementation.note}}:{}),
    dni:{confirmedSourceIds:excluded.size,retainedCampaignOccurrences:total.dni,notes:'Catalog pickers already exclude DNI; report counts are not a whole-archive suitability review. Unknown source identities cannot be matched.'},
    limitations:['Manual census status includes uncredited working routes; automated is census evidence, not exhaustive RAW verification.','Catalog engine and legacy are reviewed whole-entry evidence, not identical to campaign execution. Partial is not a playable percentage.','Catalog groups overlap; spell tradition and class groups cannot be summed. Missing dimensions remain Unknown.','Unmeasured full-catalog levels remain unmeasured; planning estimates are dated separately.']};
}
const pct=(v,t)=>t>0?(100*v/t).toFixed(1)+'%':'—';
const esc=s=>String(s??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function chart(title,groups,states){
  if(!groups)return '';
  return '<section><h2>'+esc(title)+'</h2>'+Object.entries(groups).map(([name,g])=>{
    const eligible=g.dni===null?g.total:g.total-(g.dni??0);
    const supported=(g.automated??0)+(g.engine??0)+(g.legacy??0);
    const bars=states.map(s=>'<i class="'+s+'" style="width:'+((g[s]??0)/Math.max(1,g.total)*100)+'%"></i>').join('');
    return '<div class="row"><b>'+esc(name)+'</b><div class="bar">'+bars+'</div><span>'+pct(supported,eligible)+(g.dni===null?' raw':'')+' · '+supported+'/'+eligible+'</span><small>'+states.map(s=>esc(s)+' '+esc(g[s])).join(' · ')+'</small></div>';
  }).join('')+'</section>';
}
export function render(history){
  const latest=history.at(-1);if(!latest)throw Error('No snapshots');
  const est=[...history].reverse().find(s=>s.estimates)?.estimates;
  const campaign=latest.campaign;
  const measured=chart('Campaign overall',{All:campaign.total},campaignStates)+Object.entries(campaign).filter(([k])=>k!=='total').map(([k,v])=>chart('Campaign '+k,v,campaignStates)).join('');
  const catalog=latest.catalog?Object.entries(latest.catalog).filter(([k,v])=>k!=='scope'&&v).map(([k,v])=>chart('Catalog '+k,k==='total'?{All:v}:v,catalogStates)).join(''):'<p>No catalog breakdown in this historical baseline.</p>';
  const built=latest.implementation?'<section><h2>Production implementation discovery</h2><p>'+esc(latest.implementation.note)+'</p><p>DNI source IDs excluded: '+esc(latest.implementation.dni?.excludedSourceIds??'Not measured')+'; excluded bindings: '+esc(latest.implementation.dni?.excludedBindings??'Not measured')+'. Raw runtime catalog counts below are separate.</p><p>Mechanical concept stages: '+esc(Object.entries(latest.implementation.primitiveStages??{}).map(([k,v])=>k+' '+v).join(', ')||'Not measured')+'</p><table><thead><tr><th>Group</th><th>Total</th><th>Integrated slice</th><th>Code-linked only</th><th>Catalogued only</th><th>Undiscovered</th><th>Whole reviewed</th><th>Prior credited</th><th>Any evidence</th><th>Newly discovered</th><th>Bindings</th></tr></thead><tbody>'+latest.implementation.groups.map(g=>'<tr>'+[g.group,g.total,g.integrated,g.codeLinked,g.catalogued,g.undiscovered,g.wholeReviewed,g.previouslyCredited??'—',g.anyEvidence??'—',g.newlyDiscovered??'—',g.bindings].map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table><h2>Runtime catalogs (non-additive)</h2><table><thead><tr><th>Catalog</th><th>Records</th><th>Source IDs</th><th>Parent sources</th><th>Rank profiles</th></tr></thead><tbody>'+latest.implementation.runtimeCatalogs.map(g=>'<tr>'+[g.name,g.records,g.sourceIds,g.parentSources??0,g.rankProfiles].map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></section>':'';
  const cross=latest.campaignImplementation;
  const crossTable=(title,groups)=>'<h3>'+esc(title)+'</h3><table><thead><tr><th>Group</th><th>Non-automated</th><th>Integrated</th><th>Code-linked</th><th>Catalogued</th><th>Undiscovered</th><th>Candidate only</th><th>Missing ID</th><th>Conflicting ID</th></tr></thead><tbody>'+Object.entries(groups).map(([name,g])=>'<tr>'+[name,g.nonAutomated,g.integrated,g.codeLinked,g.catalogued,g.undiscovered,g.candidateOnly,g.missingIdentity,g.conflictingIdentity].map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  const campaignDiscovery=cross?'<section><h2>Campaign implementation discovery (not automation)</h2><p>'+esc(cross.note)+'</p>'+crossTable('Overall',{All:cross.total})+crossTable('By content kind',cross.byKind)+crossTable('By session',cross.bySession)+'<h3>Early-session priority sources</h3><table><thead><tr><th>First session</th><th>Content</th><th>Occurrences</th><th>Integrated</th><th>Code-linked</th><th>Catalogued</th><th>Undiscovered</th><th>Source identity</th></tr></thead><tbody>'+cross.prioritySources.map(g=>'<tr>'+[g.firstSession,g.name,g.occurrences,g.integrated,g.codeLinked,g.catalogued,g.undiscovered,g.sourceId??'Unresolved'].map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></section>':'';
  const estimates=est?'<h2>Planning estimates — observed '+esc(est.asOf)+'</h2><p>'+esc(est.method)+'</p>'+Object.entries(est.groups).map(([name,items])=>'<section><h2>'+esc(name)+'</h2>'+Object.entries(items).map(([label,[lo,hi]])=>'<div class="row"><b>'+esc(label)+'</b><div class="bar"><i class="estimate" style="width:'+lo+'%"></i><i class="range" style="width:'+(hi-lo)+'%"></i></div><span>'+lo+'–'+hi+'%</span></div>').join('')+'</section>').join(''):'';
  const trend='<section><h2>Dated snapshot history</h2><p>Do not interpret changes across different inventories or audit definitions as implementation gains. Historical DNI counts can be unknown.</p><table><thead><tr><th>Date</th><th>Revision</th><th>Type</th><th>Automated</th><th>Partial</th><th>Manual</th><th>DNI</th><th>Eligible rate</th></tr></thead><tbody>'+history.map(s=>{const t=s.campaign.total;return '<tr>'+[s.date,s.revision.slice(0,12),s.kind,t.automated,t.partial,t.manual,t.dni,t.dni===null?pct(t.automated,t.total)+' raw':pct(t.automated,t.total-t.dni)].map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>';}).join('')+'</tbody></table></section>';
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>PF2EDM playability</title><style>body{font:15px system-ui,sans-serif;max-width:1050px;margin:24px auto;padding:0 16px;background:#121820;color:#e8edf3}h1{font-size:28px}h2{font-size:19px}section{background:#1e2834;padding:14px 18px;margin:16px 0;border-radius:10px}p,small{color:#b9c6d5}a{color:#9acbff}.row{display:grid;grid-template-columns:minmax(100px,1fr) minmax(100px,2fr) auto;gap:8px;align-items:center;margin:12px 0}.row small{grid-column:2/-1}.bar{display:flex;height:12px;background:#394452;border-radius:5px;overflow:hidden}.bar i{display:block}.automated,.engine{background:#35b585}.legacy{background:#75a9c8}.partial{background:#e2ac42}.manual,.unimplemented{background:#a06d69}.unverified{background:#65717e}.dni{background:#bd8fde}.estimate{background:#4789cf}.range{background:#5a7290}table{display:block;overflow:auto;border-collapse:collapse}td,th{padding:8px;text-align:left;border-bottom:1px solid #465362}span{font-variant-numeric:tabular-nums}@media(max-width:600px){.row{grid-template-columns:1fr auto}.bar{grid-row:2;grid-column:1/-1}.row small{grid-column:1/-1}}</style><main><h1>PF2EDM automated playability</h1><p>Latest '+esc(latest.date)+' · '+esc(latest.revision)+' · '+esc(latest.kind)+'<br>'+esc(latest.scope)+'</p><p>Green = automated / engine; blue = legacy; amber = partial; muted red = manual / unimplemented; gray = unverified; purple = DNI. Rates exclude known DNI; bars use raw totals. Unknown DNI is not zero. Catalog and campaign rates measure different things.</p>'+trend+measured+(latest.dni?'<p>Confirmed DNI source IDs: '+latest.dni.confirmedSourceIds+'; retained campaign occurrences: '+latest.dni.retainedCampaignOccurrences+'. '+esc(latest.dni.notes)+'</p>':'') +catalog+built+campaignDiscovery+estimates+'<p>'+esc(latest.limitations?.join(' ')??'Historical baseline: no fresh execution or DNI reconciliation.')+'</p></main></html>';
}
export function main(args){
  const [mode,dir,date,census,player,dni,revisionTime]=args;
  if(!dir||!['snapshot','render'].includes(mode))throw Error('Usage: node scripts/playability-dashboard.mjs snapshot DIR YYYY-MM-DD CENSUS PLAYER_REPORT DNI | render DIR');
  mkdirSync(join(dir,'snapshots'),{recursive:true});
  if(mode==='snapshot'){
    const s=summarize(read(census),read(player),read(dni),date);
    if(revisionTime){if(!Number.isFinite(Date.parse(revisionTime)))throw Error('Invalid revision time');s.revisionTime=revisionTime;}
    if(!/^[a-f0-9]{7,40}$/.test(s.revision))throw Error('Invalid revision');
    const file=join(dir,'snapshots',s.date+'-'+s.revision+'.json');
    const content=JSON.stringify(s,null,2)+'\n';
    if(existsSync(file)){if(readFileSync(file,'utf8')!==content)throw Error('Immutable snapshot already exists with different data');}
    else writeFileSync(file,content,{flag:'wx'});
  }
  const history=readdirSync(join(dir,'snapshots')).filter(f=>f.endsWith('.json')).map(f=>read(join(dir,'snapshots',f))).sort((a,b)=>a.date.localeCompare(b.date)||Number(a.kind==='generated')-Number(b.kind==='generated')||String(a.revisionTime??'').localeCompare(String(b.revisionTime??''))||a.revision.localeCompare(b.revision));
  writeFileSync(join(dir,'index.html'),render(history));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main(process.argv.slice(2));
