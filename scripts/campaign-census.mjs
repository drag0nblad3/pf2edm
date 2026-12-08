// Campaign occurrence inventory. This report never authorizes runtime content.
const arr = value => Array.isArray(value) ? value : [];
const key = (...parts) => JSON.stringify(parts);
const unique = values => [...new Set(values)].sort();
const sort = (a,b) => a.localeCompare(b,'en');

export function buildCampaignCensus({sessions, parties, playerReport, enemyAudit, revision}) {
  const entries = [], seen = new Set();
  const evidence = new Map();
  for (const row of playerReport.rows) {
    const id = row.archiveSource?.id;
    if (!id) continue;
    if (evidence.has(id)) throw Error('Duplicate player source '+id);
    evidence.set(id,row);
  }
  const roots = new Map(enemyAudit.roots.map(r=>[r.id,r]));
  const placements = new Map(enemyAudit.placements.map(p=>[p.placement,p]));
  const add = (where,kind,occurrence,name,sourceId,status,blockers,details={}) => {
    const id = key(where.session,where.nodeId??null,where.ownerId??null,where.level??null,kind,occurrence);
    if (seen.has(id)) throw Error('Duplicate campaign occurrence '+id);
    if (!name || !blockers.length && status!=='automated') throw Error('Missing census disposition '+id);
    seen.add(id);
    entries.push({id,...where,kind,occurrence,name,sourceId:sourceId??null,status,blockers:unique(blockers),...details});
  };
  function player(where,kind,occurrence,entry,sourceId,admission,details={}) {
    const row = sourceId ? evidence.get(sourceId) : undefined;
    const valid = row && row.name===entry.name && (kind==='spell' ? row.kind==='spell' : row.kind==='feat'||row.kind==='archive');
    let status='manual', blockers=[];
    if (!sourceId) blockers.push('missing-exact-source-identity');
    else if (!valid) blockers.push('no-matching-player-evidence');
    else if (row.status==='engine'||row.status==='legacy'||row.status==='partial') {
      status='partial';
      blockers.push('campaign-route-verification-required');
      if (row.status==='partial') blockers.push('incomplete-mechanical-evidence');
      if (row.status==='legacy') blockers.push('native-engine-route-required');
    } else blockers.push('player-evidence:'+row.status);
    if(admission&&admission.sourceId===sourceId){
      if(admission.status==='admitted'){
        status='partial';
        blockers=blockers.filter(b=>!b.startsWith('player-evidence:')&&b!=='no-matching-player-evidence');
        blockers.push('campaign-route-verification-required');
      }else if(admission.status==='blocked'||admission.status==='implicit-unbound'){
        for(const b of admission.blockers??[])blockers.push('registry:'+b.key+':'+b.code);
      }else if(admission.status==='transitional-override')blockers.push('registry:transitional-override');
      else if(admission.status==='no-rule-inventory')blockers.push('registry:no-rule-inventory');
    }
    if (entry.manualOnly) blockers.push('manual-cast-fallback');
    add(where,kind,occurrence,entry.name,sourceId,status,blockers,{
      ...details,registryAdmission:admission??null,evidenceStatus:valid?row.status:null, evidenceNote:valid?row.review?.note??null:null,
      evidenceTest:valid?row.review?.test??null:null, ...(kind==='spell'?{rank:entry.rank}:{}),
    });
  }
  for (const session of sessions) {
    const sn=session.sessionNumber;
    for (const {level, characters,admission,classFeatures} of parties.filter(p=>p.session===sn)) {
      for (const pc of characters) {
        if (pc.level!==level) throw Error('Incorrect projected campaign level for '+pc.id);
        const where={session:sn,ownerId:pc.id,ownerName:pc.name,level};
        for (const [i,f] of arr(pc.feats).entries()) player(where,f.category==='Feature'?'feature':'feat','feat:'+i,f,f.sourceLink?.documentId??f.publishedFeatSourceId,admission?.[pc.id]?.[i]);
        // Class progression edges prove mandatory acquisitions, even if the
        // sheet represents their mechanics only via derived statistics.
        const implied=arr(classFeatures?.[pc.id]);
        const names=new Set(arr(pc.feats).map(f=>f.name));
        const labels=arr(pc.specials);
        for(const {edge,admission:edgeAdmission} of implied){
          const matches=labels.filter(name=>name===edge.name||name===edge.sourceName);
          const exactLabels=matches.filter(name=>implied.filter(row=>name===row.edge.name||name===row.edge.sourceName).length===1);
          for(const name of exactLabels)names.add(name);
          player(where,'feature','class-edge:'+edge.classId+':'+edge.edge,{name:edge.sourceName},edge.id,edgeAdmission,
            {implicitClassFeature:true,progressionEdge:edge.edge,classSourceId:edge.classId,acquiredAtLevel:edge.level,authoredLabels:exactLabels});
        }
        // Decorated/unmatched specials remain unresolved display labels.
        for (const [i,name] of labels.entries()) {
          if (!names.has(name)) player(where,'feature','special:'+i,{name},null);
        }
        for (const [i,caster] of arr(pc.spellcasters).entries()) {
          for (const [j,s] of arr(caster.spells).entries()) player(where,'spell','caster:'+i+':'+j,s,s.publishedSpellSourceId);
        }
        for (const [i,s] of arr(pc.focusSpells).entries()) player(where,'spell','focus:'+i,s,s.publishedSpellSourceId);
        for (const [i,name] of arr(pc.rituals).entries()) player(where,'spell','ritual:'+i,{name},null);
        // Prefer structured inventory records. The equipment array is a display
        // inventory; retain unmatched labels without pretending they have IDs.
        const structured=[...arr(pc.weapons).filter(w=>w.weaponCategory!=='unarmed'&&!w.requiresStance&&!w.requiresBeastkinHybrid&&!w.bestialRageAttack),...arr(pc.consumables)];
        const structuredNames=new Set(structured.map(i=>i.name));
        for (const [i,item] of structured.entries()) {
          add(where,'item','structured:'+i,item.name,item.equipmentSourceId,'manual',
            [item.equipmentSourceId?'equipment-runtime-verification-required':'missing-exact-source-identity','equipment-evidence-not-yet-indexed']);
          for (const [j,rune] of arr(item.propertyRunes).entries()) add(where,'item','rune:'+i+':'+j,rune.name,null,'manual',['rune-source-and-runtime-verification-required']);
        }
        for (const [i,name] of arr(pc.equipment).entries()) {
          if (!structuredNames.has(name.replace(/\s*\(×\d+\)\s*$/,''))) add(where,'item','label:'+i,name,null,'manual',['missing-exact-source-identity','equipment-evidence-not-yet-indexed']);
        }
        if (pc.shield && !arr(pc.equipment).includes(pc.shield.name) && !structuredNames.has(pc.shield.name)) add(where,'item','shield',pc.shield.name,null,'manual',['missing-exact-source-identity']);
      }
    }
    for (const [nodeId,node] of Object.entries(session.nodes)) {
      if (node.type!=='combat') continue;
      const enc=node.encounter;
      for (const enemy of enc.enemies) {
        const where={session:sn,nodeId,encounterId:enc.id,ownerId:enemy.id,ownerName:enemy.name};
        const placement=placements.get(key(sn,nodeId,enemy.id));
        const root=placement&&roots.get(placement.rootId);
        if (!root) throw Error('Enemy audit missing placement '+key(sn,nodeId,enemy.id));
        const scoped=root.requirements.some(q=>q.status==='scoped-native-evidence');
        const unresolved=root.requirements.filter(q=>q.status!=='scoped-native-evidence');
        add(where,'enemy','statblock',enemy.name,enemy.compendiumId,scoped?'partial':'manual',
          ['whole-enemy-verification-required',...unresolved.map(q=>'enemy:'+q.domain+':'+q.status)],
          {conditionalFlag:enemy.conditionalFlag??null,template:enc.creatureTemplates?.[enemy.id]??enemy.appliedTemplate??null,requirements:unresolved});
        for (const [i,a] of arr(enemy.abilities).entries()) {
          // Exact occurrence and save-source match, not merely a shared root or name.
          const q=root.requirements.find(q=>q.occurrence==='ability:'+i&&q.name===a.name&&q.status==='scoped-native-evidence'&&q.detail?.saveSourceId===a.publishedSaveSourceId&&a.publishedSaveSourceId);
          const variation=root.requirements.some(q=>q.domain==='placement-variation'&&q.detail?.placement===placement.placement&&q.occurrence.endsWith(':ability:'+i));
          add(where,'ability','ability:'+i,a.name,a.publishedSaveSourceId??a.spell?.publishedSpellSourceId,
            q&&!variation?'partial':'manual',[a.type==='manual'?'manual-ability':'ability-campaign-route-verification-required',...(variation?['placement-variation']:[])],
            {abilityType:a.type,ruleSlug:a.ruleSlug??null});
        }
        for (const [i,w] of arr(enemy.weapons).entries()) add(where,'ability','strike:'+i,w.name,w.equipmentSourceId,'manual',['strike-campaign-route-verification-required'],{abilityType:'strike'});
      }
      const hazards=(tiles,origin,flag=null)=>{
        for (const [i,t] of arr(tiles).entries()) if(t.terrain==='hazard'||t.hazardKind) {
          add({session:sn,nodeId,encounterId:enc.id},'hazard',origin+':'+i,t.label??'Hazard at '+t.x+','+t.y,null,'manual',
            ['hazard-campaign-route-verification-required',...(!t.hazardKind?['unclassified-hazard']:[])],{x:t.x,y:t.y,flag,hazardKind:t.hazardKind??null,dc:t.hazardDC??null});
        }
      };
      hazards(enc.terrainTiles,'base');
      for(const [i,m] of arr(enc.terrainModifications).entries()) hazards(m.tiles,'modification:'+i,m.flag);
    }
  }
  entries.sort((a,b)=>a.session-b.session||sort(a.id,b.id));
  const counts=rows=>({total:rows.length,automated:rows.filter(r=>r.status==='automated').length,partial:rows.filter(r=>r.status==='partial').length,manual:rows.filter(r=>r.status==='manual').length});
  const byKind=Object.fromEntries(unique(entries.map(e=>e.kind)).map(kind=>[kind,counts(entries.filter(e=>e.kind===kind))]));
  const bySession=Object.fromEntries(sessions.map(s=>[s.sessionNumber,counts(entries.filter(e=>e.session===s.sessionNumber))]));
  const blocked=new Map();
  for(const e of entries) for(const blocker of e.blockers) {
    const b=blocked.get(blocker)??{blocker,occurrences:0,firstSession:e.session,sourceIds:new Set()};
    b.occurrences++; if(e.sourceId)b.sourceIds.add(e.sourceId); blocked.set(blocker,b);
  }
  const priorities=[...blocked.values()].map(b=>({...b,sourceIds:undefined,uniqueExactSources:b.sourceIds.size})).sort((a,b)=>b.occurrences-a.occurrences||a.firstSession-b.firstSession||sort(a.blocker,b.blocker));
  const registryAdmission=Object.fromEntries(unique(entries.filter(e=>e.registryAdmission).map(e=>e.registryAdmission.status)).map(status=>[status,entries.filter(e=>e.registryAdmission?.status===status).length]));
  const implicitClassFeatures=counts(entries.filter(e=>e.implicitClassFeature));
  const registrySources=new Map();
  for(const e of entries)if(e.sourceId&&e.registryAdmission?.blockers?.length){
    const row=registrySources.get(e.sourceId)??{sourceId:e.sourceId,name:e.name,occurrences:0,firstSession:e.session,blockers:new Set()};
    row.occurrences++;for(const b of e.registryAdmission.blockers)row.blockers.add(b.key+':'+b.code);registrySources.set(e.sourceId,row);
  }
  const registryBlockedSources=[...registrySources.values()].map(r=>({...r,blockers:unique(r.blockers)})).sort((a,b)=>b.occurrences-a.occurrences||a.firstSession-b.firstSession||sort(a.sourceId,b.sourceId));
  return {schemaVersion:1,revision,registryAdmission,implicitClassFeatures,registryBlockedSources,playerEvidenceRevision:playerReport.sourceCommit,archiveRevision:playerReport.archiveRevision,
    scope:'Default authored active party at each session level; all combat nodes, placements, abilities, strikes, and explicit hazard tiles, including conditional routes. Occurrences, not unique roots.',
    limitations:['No campaign-specific whole-route evidence adapter yet: existing reviewed or scoped evidence is partial, never automated. Manual includes unverified, not only known unsupported mechanics.','Inventory is default starting gear plus native level advancement, not purchases or player choices. Mandatory class progression edges are inventoried; unmatched or decorated feature labels and equipment stay unresolved.','Narrative-only hazards, unselected grants and equipment acquisition are not yet independently censused.'],
    counts:counts(entries),byKind,bySession,priorities,findings:enemyAudit.findings,entries};
}
