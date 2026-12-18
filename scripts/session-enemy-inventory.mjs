import {archivedEnemyRequirements} from './session-enemy-archive.mjs';
// Read-only, conservative session roster evidence. No gameplay registration.
const arr=v=>Array.isArray(v)?v:[];
const key=(...parts)=>JSON.stringify(parts);
const sorts=(a,b)=>a.localeCompare(b,'en');
// Compare semantic JSON values without treating key insertion order as a change.
const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort(sorts).map(k=>[k,stable(v[k])])):v;
const signature=v=>JSON.stringify(stable(v));
const abilityDefinition=a=>Object.fromEntries(Object.entries(a).filter(([k])=>k!=='id'));

export function auditSessionEnemies(sessions,creatures,reviewedSaves=[],archiveRoots,dniEntries=[]){
 const removed=source=>dniEntries.filter(d=>d.root===source?.id&&d.status==="DNI"&&d.disposition==="remove");
 const active=(source,rows)=>arr(rows).filter(a=>!removed(source).some(d=>d.ability===a.name));
 const activeAbilities=source=>active(source,source?.abilities);
 const activeSpells=source=>active(source,source?.spells);
 const archive=archiveRoots===undefined?undefined:new Map();
 for(const root of archiveRoots??[]){
  if(!root.id||root.parentId!==null||root.type!=='npc'||archive.has(root.id))throw Error('Invalid/duplicate archived enemy root: '+root.id);
  archive.set(root.id,root);
 }
 const catalog=new Map(), saves=new Map(), roots=new Map(), abilityBaselines=new Map(), placements=[], encounters=[], findings=[];
 for(const c of creatures){
  if(!c.id||catalog.has(c.id))throw Error('Duplicate/missing creature source ID: '+c.id);
  catalog.set(c.id,c);
 }
 for(const s of reviewedSaves){
  if(saves.has(s.id))throw Error('Duplicate reviewed save source: '+s.id);
  saves.set(s.id,s);
 }
 const add=(root,domain,occurrence,name,status,detail)=>root.requirements.push({domain,occurrence,name,status,detail});
 const seenSessions=new Set(), seenPlacements=new Set();
 for(const session of sessions){
  if(seenSessions.has(session.sessionNumber))throw Error('Duplicate session: '+session.sessionNumber);
  seenSessions.add(session.sessionNumber);
  for(const [nodeId,node] of Object.entries(session.nodes)){
   if(node.type!=='combat')continue;
   const enc=node.encounter;
   if(!enc?.id||!Array.isArray(enc.enemies)||!enc.enemies.length)throw Error('Invalid encounter '+nodeId);
   encounters.push({session:session.sessionNumber,nodeId,id:enc.id,title:enc.title,placements:enc.enemies.length});
   for(const e of enc.enemies){
    const placement=key(session.sessionNumber,nodeId,e.id);
    if(!e.id||seenPlacements.has(placement))throw Error('Duplicate/missing placement: '+placement);
    seenPlacements.add(placement);
    const rootId=e.compendiumId?key('published',e.compendiumId):key('authored',session.sessionNumber,nodeId,e.id);
    const source=e.compendiumId?catalog.get(e.compendiumId):undefined;
    if(e.compendiumId&&!source)findings.push({placement,issue:'Missing compendium source',id:e.compendiumId});
    const record={placement,rootId,session:session.sessionNumber,nodeId,encounterId:enc.id,id:e.id,name:e.name,level:e.level,sourceId:e.compendiumId??null,conditionalFlag:e.conditionalFlag??null,spawnOnlyIfFlag:e.spawnOnlyIfFlag??null,abilityCount:arr(e.abilities).length};
    placements.push(record);
    let root=roots.get(rootId);
    if(!root){
     root={id:rootId,kind:e.compendiumId?'published':'authored',name:source?.name??e.name,sourceId:e.compendiumId??null,placementIds:[],sessions:[],requirements:[],removedDniAbilities:removed(source).map(d=>({id:d.id,name:d.ability,reason:d.reason}))};
     roots.set(rootId,root);
     abilityBaselines.set(rootId,arr(e.abilities).map(abilityDefinition));
     add(root,'statblock','base','Base statistics','review','Verify statistics, templates, traits and native instantiation against authoritative source.');
     add(root,'ai','ai','Tactical action selection','review','Legal action generation and behavior must be independently exercised.');
     add(root,'persistence','save','Combat checkpoint','review','Verify source, resources and effects across committed and pending restore.');
     if(source){
      if(archive){
       const archived=archive.get(source.id);
       if(!archived)findings.push({placement,issue:'Missing pinned archived enemy root',id:source.id});
       else if(archived.name!==source.name)findings.push({placement,issue:'Archived root name differs from compact source',id:source.id});
       else{root.archiveFile=archived.file;root.requirements.push(...archivedEnemyRequirements(source,archived));}
      }
      if(source.size&&!['tiny','sm','med'].includes(source.size))add(root,'geometry','size',source.size,'review','Validate actual occupied squares, reach and targeting.');
      for(const [i,m] of arr(source.alternateSpeeds).entries())add(root,'movement','speed:'+i,m.type??'Alternate speed','review',m);
      for(const [i,s] of arr(source.senses).entries())add(root,'senses','sense:'+i,s.type,'review',s);
      const attrs=source.rawRules?.system?.attributes;
      for(const kind of ['immunities','resistances','weaknesses']){
       const rows=Array.isArray(attrs?.[kind])?attrs[kind]:arr(source[kind]);
       for(const [i,d] of rows.entries())add(root,'defense',kind+':'+i,typeof d==='string'?d:d.type,'review',d);
      }
      for(const [i,n] of arr(source.notes).entries())add(root,'source-note','note:'+i,n,'review','Source import warning; may overlap more specific requirements.');
      for(const [i,item] of arr(source.rawRules?.items).entries()){
       if(item.type==='spellcastingEntry')add(root,'casting-resource','item:'+i,item.name,'review',{id:item.id,system:item.system});
       for(const [j,rule] of arr(item.system?.rules).entries())add(root,'declarative-rule','item:'+i+':rule:'+j,rule.key??'Unknown rule','review',{itemId:item.id,rule});
      }
     }else{
      for(const kind of ['immunities','resistances','weaknesses'])for(const [i,d] of arr(e[kind]).entries())add(root,'defense',kind+':'+i,typeof d==='string'?d:d.type,'review',d);
     }
     const strikes=source?arr(source.strikes):arr(e.weapons);
     for(const [i,w] of strikes.entries()){
      add(root,'strike','strike:'+i,w.name,'review',{id:w.id,traits:w.traits,damageComponents:w.damageComponents});
      for(const [j,fx] of arr(w.attackEffects).entries())add(root,'strike-rider','strike:'+i+':effect:'+j,fx,'review','Verify trigger, MAP, cost, check and outcome.');
     }
     const srcAbilities=activeAbilities(source),srcSpells=activeSpells(source);
     if(source&&srcAbilities.length+srcSpells.length!==arr(e.abilities).length)findings.push({placement,issue:'Ability occurrence count differs from source',expected:srcAbilities.length+srcSpells.length,actual:arr(e.abilities).length});
     for(const [i,a] of arr(e.abilities).entries()){
      const original=source?(srcAbilities[i]??srcSpells[i-srcAbilities.length]):undefined;
      if(original&&original.name!==a.name)findings.push({placement,issue:'Ability occurrence name differs from source',index:i,expected:original.name,actual:a.name});
      const reviewed=a.publishedSaveSourceId?saves.get(a.publishedSaveSourceId):undefined;
      const scopedSave=!!(reviewed&&reviewed.parentId===source?.id&&reviewed.name===a.name);
      if(a.publishedSaveSourceId&&!scopedSave)findings.push({placement,issue:'Invalid reviewed save source',id:a.publishedSaveSourceId});
      const spell=source?i>=srcAbilities.length:a.type==='spell';
      const status=scopedSave?'scoped-native-evidence':a.type==='manual'?'manual':a.type==='passive'?'review':'native-candidate';
      add(root,spell?'spell':'ability','ability:'+i,a.name,status,{actions:a.actions,type:a.type,sourceOccurrence:original??null,saveSourceId:a.publishedSaveSourceId??null,description:a.description});
     }
    }else if(source){
     const expected=[...activeAbilities(source),...activeSpells(source)];
     const current=arr(e.abilities);
     if(expected.length!==current.length)findings.push({placement,issue:'Repeated placement ability count differs from source',expected:expected.length,actual:current.length});
     for(const [i,a] of current.entries()){
      if(expected[i]&&expected[i].name!==a.name)findings.push({placement,issue:'Repeated placement ability occurrence name differs from source',index:i,expected:expected[i].name,actual:a.name});
      const reviewed=a.publishedSaveSourceId?saves.get(a.publishedSaveSourceId):undefined;
      if(a.publishedSaveSourceId&&!(reviewed&&reviewed.parentId===source.id&&reviewed.name===a.name))findings.push({placement,issue:'Invalid reviewed save source',id:a.publishedSaveSourceId});
      if(signature(abilityBaselines.get(rootId)[i])!==signature(abilityDefinition(a)))add(root,'placement-variation','placement:'+placement+':ability:'+i,a.name,'review',{placement,baseline:abilityBaselines.get(rootId)[i]??null,actual:abilityDefinition(a)});
     }
    }
    root.placementIds.push(placement);
    if(!root.sessions.includes(session.sessionNumber))root.sessions.push(session.sessionNumber);
   }
  }
 }
 const rootList=[...roots.values()].sort((a,b)=>sorts(a.id,b.id));
 // Keep exact placement identity and effective (weak/elite-adjusted) levels.
 const placementsByRoot=new Map(),levels=new Map();
 for(const p of placements){
  if(!Number.isInteger(p.level))throw Error('Invalid creature level: '+p.placement);
  const group=placementsByRoot.get(p.rootId)??[];
  group.push(p);placementsByRoot.set(p.rootId,group);
  const bucket=levels.get(p.level)??{level:p.level,placements:0,roots:new Set(),sessions:new Set()};
  bucket.placements++;bucket.roots.add(p.rootId);bucket.sessions.add(p.session);levels.set(p.level,bucket);
 }
 const byLevel=[...levels.values()].sort((a,b)=>a.level-b.level).map(b=>({level:b.level,placements:b.placements,uniqueRoots:b.roots.size,sessions:[...b.sessions].sort((a,b)=>a-b)}));
 for(const r of rootList){
  r.levels=[...new Set(placementsByRoot.get(r.id).map(p=>p.level))].sort((a,b)=>a-b);
 }
 const byDomain=new Map(), statuses={};
 for(const r of rootList)for(const q of r.requirements){
  statuses[q.status]=(statuses[q.status]??0)+1;
  const bucket=byDomain.get(q.domain)??{domain:q.domain,roots:new Set(),placements:new Set(),occurrences:0};
  bucket.roots.add(r.id);r.placementIds.forEach(p=>bucket.placements.add(p));bucket.occurrences++;byDomain.set(q.domain,bucket);
 }
 const priorities=[...byDomain.values()].map(b=>({domain:b.domain,uniqueRoots:b.roots.size,placements:b.placements.size,occurrences:b.occurrences})).sort((a,b)=>b.uniqueRoots-a.uniqueRoots||sorts(a.domain,b.domain));
 // Prioritize actual creature level, then earliest session and exposure.
 const worklist=rootList.map(r=>{
  const unresolved=r.requirements.filter(q=>q.status!=='scoped-native-evidence');
  return {rootId:r.id,name:r.name,kind:r.kind,minLevel:r.levels[0],levels:r.levels,firstSession:Math.min(...r.sessions),placements:r.placementIds.length,
   manual:unresolved.filter(q=>q.status==='manual').length,unresolved:unresolved.length,
   variations:unresolved.filter(q=>q.domain==='placement-variation').length,
   requirements:unresolved.map(q=>({domain:q.domain,occurrence:q.occurrence,name:q.name,status:q.status}))};
 }).sort((a,b)=>a.minLevel-b.minLevel||a.firstSession-b.firstSession||b.placements-a.placements||b.manual-a.manual||b.unresolved-a.unresolved||sorts(a.rootId,b.rootId));
 const archiveCoverage=archive?{publishedRoots:rootList.filter(r=>r.kind==='published').length,matchedRoots:rootList.filter(r=>r.archiveFile).length,archiveRequirements:rootList.reduce((n,r)=>n+r.requirements.filter(q=>q.occurrence.startsWith('archive:')).length,0)}:undefined;
 return {schemaVersion:1,archiveCoverage,worklist,byLevel,sessionNumbers:[...seenSessions].sort((a,b)=>a-b),scope:'Campaign combat nodes only, all conditional placements included; no mechanical readiness inferred',counts:{sessions:seenSessions.size,encounters:encounters.length,placements:placements.length,publishedPlacements:placements.filter(p=>p.sourceId).length,authoredPlacements:placements.filter(p=>!p.sourceId).length,publishedRoots:rootList.filter(r=>r.kind==='published').length,authoredRoots:rootList.filter(r=>r.kind==='authored').length,verifiedCompleteRoots:0},statuses,priorities,encounters,placements,roots:rootList,findings};
}
