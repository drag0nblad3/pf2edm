// Campaign occurrence inventory. This report never authorizes runtime content.
import {textCoverage} from './owned-text-coverage.mjs';
const arr = value => Array.isArray(value) ? value : [];
const key = (...parts) => JSON.stringify(parts);
const unique = values => [...new Set(values)].sort();
const sort = (a,b) => a.localeCompare(b,'en');

import {createCampaignSourceReview,nameKey} from './campaign-census-source-review.mjs';
export {createCampaignSourceReview};
import {noteCovered,foundryAction,isAbilityRequirement,abilityRequirementGreen} from './campaign-census-enemy.mjs';
import {createLabelIdentity} from './campaign-census-identity.mjs';
export {noteCovered,foundryAction};

export function buildCampaignCensus({sessions, parties, playerReport, enemyAudit, revision, archiveSources=[], enemyStrikes, enemyAbilities, enemyTurns, enemyArchive, integrability}) {
  const entries = [], seen = new Set();
  const sourceReview=createCampaignSourceReview(archiveSources);
  const ownedSources=new Map(archiveSources.filter(r=>['feats','class-features','ancestry-features'].includes(r.pack)).map(r=>[r.id,r]));
  const equipmentSources=new Map(archiveSources.filter(r=>r.pack==='equipment').map(r=>[r.id,r]));
  const identity=createLabelIdentity(archiveSources,nameKey,arr);
  const evidence = new Map();
  for (const row of playerReport.rows) {
    const id = row.archiveSource?.id;
    if (!id) continue;
    if (evidence.has(id)) throw Error('Duplicate player source '+id);
    evidence.set(id,row);
  }
  const roots = new Map(enemyAudit.roots.map(r=>[r.id,r]));
  const placements = new Map(enemyAudit.placements.map(p=>[p.placement,p]));
  const strikeCapability = enemyStrikes ? new Map(enemyStrikes.map(r=>[key(r.session,r.nodeId,r.enemyId,r.index),r.issues])) : undefined;
  const abilityProbes = new Map(arr(enemyAbilities).map(r=>[key(r.session,r.nodeId,r.enemyId,r.index),r.issues]));
  const turnCapability = enemyTurns ? new Map(enemyTurns.map(r=>[key(r.session,r.nodeId,r.enemyId),r])) : undefined;
  const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  // Integrability marks from the whole-archive scan. Strong tiers block
  // automation: the mechanic needs a redesigned alternative or removal.
  const STRONG_INTEGRABILITY=new Set(['not-integrable','needs-ruling','likely-not-integrable']);
  const integrabilityById=new Map(), integrabilityByAbility=new Map();
  for (const r of integrability?.rows??[]) {
    if (r.root) integrabilityByAbility.set(key(r.root,String(r.ability).toLowerCase()),r);
    else integrabilityById.set(r.id,r);
  }
  const add = (where,kind,occurrence,name,sourceId,status,blockers,details={}) => {
    const mark=details.integrabilityRoot?integrabilityByAbility.get(key(details.integrabilityRoot,String(name).toLowerCase())):sourceId?integrabilityById.get(sourceId):undefined;
    delete details.integrabilityRoot;
    if (mark) {
      details={...details,integrability:{status:mark.status,codes:mark.codes??mark.flags.map(f=>f.code)}};
      if (STRONG_INTEGRABILITY.has(mark.status)) { blockers=[...blockers,'integrability:'+mark.status]; if (status==='automated') status='partial'; }
    }
    const id = key(where.session,where.nodeId??null,where.ownerId??null,where.level??null,kind,occurrence);
    if (seen.has(id)) throw Error('Duplicate campaign occurrence '+id);
    if (!name || !blockers.length && status!=='automated') throw Error('Missing census disposition '+id);
    seen.add(id);
    entries.push({id,...where,kind,occurrence,name,sourceId:sourceId??null,status,blockers:unique(blockers),...details});
  };
  // Spell greenlight results are per character and campaign level; undefined
  // when probes were not supplied (older inputs keep evidence-only status).
  const spellProbe=(probes,pcId,entry,casterIndex)=>{
    if(!probes)return undefined;
    const matches=arr(probes[pcId]).filter(p=>p.name===entry.name&&
      (p.casterIndex===undefined||p.casterIndex===casterIndex)&&
      (!p.sourceId||!entry.publishedSpellSourceId||p.sourceId===entry.publishedSpellSourceId));
    if(!matches.length)return {issues:['bind:not-castable']};
    const routes=unique(matches.map(p=>p.route).filter(Boolean));
    return {issues:unique(matches.flatMap(p=>p.issues)),route:routes.length===1?routes[0]:undefined,
      testedModes:matches.flatMap(p=>arr(p.testedModes))};
  };
  const ownedActionProbe=(defense,sourceId)=> {
    if(!sourceId)return undefined;
    const matches=[...arr(defense?.reactions),...arr(defense?.actions)].filter(p=>p.sourceId===sourceId);
    return matches.length===1?matches[0]:matches.length?{issues:['bind:ambiguous-owned-action-evidence']}:undefined;
  };
  function player(where,kind,occurrence,entry,sourceId,admission,details={},probe,actionProbe) {
    const row = sourceId ? evidence.get(sourceId) : undefined;
    const valid = row && row.name===entry.name && (kind==='spell' ? row.kind==='spell' : row.kind==='feat'||row.kind==='archive');
    let status='manual', blockers=[], textGaps;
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
        // Default-on (AGENTS.md top priority): every rule element of this
        // exact source has a production RuleRegistry handler proven by
        // handler tests plus published samples, and runtime admission runs
        // the whole source. No per-item route review is required.
        // Rule elements are often a partial encoding of the published text:
        // every mechanical sentence must be claimed by an element.
        const coverage=textCoverage(ownedSources.get(sourceId));
        if(coverage.status==='covered'){status='automated';blockers=[];}
        else{status='partial';blockers=['text-coverage:'+coverage.status];textGaps=coverage.uncovered;}
      }else if(admission.status==='blocked'||admission.status==='implicit-unbound'){
        for(const b of admission.blockers??[])blockers.push('registry:'+b.key+':'+b.code);
      }else if(admission.status==='transitional-override')blockers.push('registry:transitional-override');
      else if(admission.status==='no-rule-inventory')blockers.push('registry:no-rule-inventory');
    }
    if (probe) {
      // Proof by execution replaces evidence review for spells.
      if (!probe.issues.length) { status='automated'; blockers=[]; }
      else { status=status==='partial'?'partial':'manual'; blockers=[...blockers.filter(b=>!b.startsWith('player-evidence:')&&b!=='no-matching-player-evidence'),...probe.issues]; }
      details={...details,spellRoute:probe.route??null,...(probe.testedModes?.length?{spellModes:probe.testedModes}:{})};
    }
    if(actionProbe){
      const source=ownedSources.get(sourceId);
      const issues=[...actionProbe.issues,
        ...(!source||nameKey(source.name)!==nameKey(entry.name)?['bind:owned-action-source-not-exact']:[]),
        ...(arr(source?.system?.rules).length?['bind:additional-rule-elements-unverified']:[])];
      if(!issues.length){status='automated';blockers=[];}
      else if(status!=='automated')blockers.push(...issues);
      details={...details,actionRoute:actionProbe.route??null,actionProbe:issues};
    }
    if (entry.manualOnly) blockers.push('manual-cast-fallback');
    if (status==='automated'&&blockers.length) status='partial';
    add(where,kind,occurrence,entry.name,sourceId,status,blockers,{
      ...(!sourceId&&kind==='spell'?{sourceReview:sourceReview(kind,entry,occurrence.startsWith('ritual:')?'ritual':'spell')}:{}),
      ...details,...(textGaps?{textGaps}:{}),registryAdmission:admission??null,evidenceStatus:valid?row.status:null, evidenceNote:valid?row.review?.note??null:null,
      evidenceTest:valid?row.review?.test??null:null, ...(kind==='spell'?{rank:entry.rank}:{}),
    });
  }
  for (const session of sessions) {
    const sn=session.sessionNumber;
    for (const {level, characters,admission,classFeatures,spellProbes,weaponProbes,defenseProbes} of parties.filter(p=>p.session===sn)) {
      for (const pc of characters) {
        if (pc.level!==level) throw Error('Incorrect projected campaign level for '+pc.id);
        const where={session:sn,ownerId:pc.id,ownerName:pc.name,level};
        const defense=defenseProbes?.[pc.id];
        for (const [i,f] of arr(pc.feats).entries()){
          const sourceId=f.sourceLink?.documentId??f.publishedFeatSourceId??(typeof f.id==='string'&&f.id.startsWith('feats:')?f.id:undefined);
          player(where,f.category==='Feature'?'feature':'feat','feat:'+i,f,sourceId,admission?.[pc.id]?.[i],{},undefined,ownedActionProbe(defense,sourceId));
        }
        // Mandatory class progression edges supply exact identity independently
        // of whether the sheet stores the feature as a derived special label.
        const implied=arr(classFeatures?.[pc.id]);
        const names=new Set(arr(pc.feats).map(f=>f.name));
        const labels=arr(pc.specials);
        identity.validate(pc);
        const labelOf=(name,edge)=>name===edge.name||name===edge.sourceName||identity.special(pc,name)?.id===edge.id;
        for(const {edge,admission:edgeAdmission} of implied){
          const matches=labels.filter(name=>labelOf(name,edge));
          const exactLabels=matches.filter(name=>implied.filter(row=>labelOf(name,row.edge)).length===1);
          for(const name of exactLabels)names.add(name);
          player(where,'feature','class-edge:'+edge.classId+':'+edge.edge,{name:edge.sourceName},edge.id,edgeAdmission,
            {implicitClassFeature:true,progressionEdge:edge.edge,classSourceId:edge.classId,acquiredAtLevel:edge.level,authoredLabels:exactLabels},undefined,ownedActionProbe(defense,edge.id));
        }
        // Decorated specials need an exact authored identity.
        for (const [i,name] of labels.entries()) {
          const linked=identity.special(pc,name);
          if (!names.has(name)) player(where,'feature','special:'+i,{name:linked?.name??name},linked?.id??null,undefined,linked?{authoredLabel:name}:{},undefined,ownedActionProbe(defense,linked?.id));
        }
        for (const [i,caster] of arr(pc.spellcasters).entries()) {
          for (const [j,s] of arr(caster.spells).entries()) player(where,'spell','caster:'+i+':'+j,s,s.publishedSpellSourceId,undefined,{},spellProbe(spellProbes,pc.id,s,i));
        }
        for (const [i,s] of arr(pc.focusSpells).entries()) player(where,'spell','focus:'+i,s,s.publishedSpellSourceId,undefined,{},spellProbe(spellProbes,pc.id,s,-1));
        for (const [i,name] of arr(pc.rituals).entries()) player(where,'spell','ritual:'+i,{name},null);
        // Prefer structured inventory records. The equipment array is a display
        // inventory; retain unmatched labels without pretending they have IDs.
        const structured=[...arr(pc.weapons).filter(w=>w.weaponCategory!=='unarmed'&&!w.requiresStance&&!w.requiresBeastkinHybrid&&!w.bestialRageAttack),...arr(pc.consumables)];
        const structuredNames=new Set(structured.map(i=>i.name));
        for (const [i,item] of structured.entries()) {
          const isWeapon=typeof item.damageDie==='number';
          const source=equipmentSources.get(item.equipmentSourceId);
          const matching=arr(weaponProbes?.[pc.id]).filter(p=>p.weaponId===item.id&&p.sourceId===item.equipmentSourceId);
          const probe=isWeapon&&weaponProbes?matching.length===1?matching[0]:{issues:['bind:missing-or-ambiguous-weapon-probe']}:undefined;
          // A passing Strike alone cannot certify an unrelated or activated
          // item. Match the exact archive weapon and reject extra rule/link
          // mechanics rather than silently ignoring them.
          const sourceIssues=probe?[
            ...(!item.equipmentSourceId||source?.type!=='weapon'||nameKey(source.name)!==nameKey(item.name)?['bind:weapon-source-not-exact']:[]),
            ...(arr(source?.system?.rules).length||/@(?:UUID|Check|Damage|Template)\[|<hr\b/i.test(source?.system?.description?.value??'')?['bind:additional-equipment-mechanics-unverified']:[]),
          ]:[];
          const blockers=probe?[...probe.issues,...sourceIssues]:
            [item.equipmentSourceId?'equipment-runtime-verification-required':'missing-exact-source-identity','equipment-evidence-not-yet-indexed'];
          add(where,'item','structured:'+i,item.name,item.equipmentSourceId,probe&&!blockers.length?'automated':'manual',blockers,
            {...(item.equipmentSourceId?{}:{sourceReview:sourceReview('item',item,isWeapon?'weapon':item.quantity!==undefined?'consumable':undefined)}),...(probe?{equipmentRoute:'weapon-strike',equipmentProbe:probe.issues}:{})});
          for (const [j,rune] of arr(item.propertyRunes).entries()) add(where,'item','rune:'+i+':'+j,rune.name,null,'manual',['rune-source-and-runtime-verification-required'],{sourceReview:sourceReview('item',rune)});
        }
        function shieldEvidence(sourceId,label){
          const probe=defense?.shield;
          if(!probe||!sourceId||probe.sourceId!==sourceId||pc.shield?.equipmentSourceId!==sourceId||pc.shield?.name!==label)return undefined;
          const source=equipmentSources.get(sourceId);
          const issues=[...probe.issues,
            ...(!source||!(source.type==='shield'||source.type==='armor'&&source.system?.category==='shield')||nameKey(source.name)!==nameKey(label)?['bind:shield-source-not-exact']:[]),
            ...(arr(source?.system?.rules).length||/@(?:UUID|Check|Damage|Template)\[|<hr\b/i.test(source?.system?.description?.value??'')?['bind:additional-equipment-mechanics-unverified']:[])];
          return {issues};
        }
        for (const [i,name] of arr(pc.equipment).entries()) {
          const label=name.replace(/\s*\(×\d+\)\s*$/,'');
          const exactSource=(pc.shield?.name===label?pc.shield.equipmentSourceId:undefined)??identity.equipment(pc,label);
          const proof=shieldEvidence(exactSource,label);
          if (!structuredNames.has(label)) add(where,'item','label:'+i,name,exactSource??null,proof&&!proof.issues.length?'automated':'manual',proof?proof.issues:[exactSource?'equipment-runtime-verification-required':'missing-exact-source-identity','equipment-evidence-not-yet-indexed'],
            {...(exactSource?{}:{sourceReview:sourceReview('item',{name:label})}),...(proof?{equipmentRoute:'shield-defense',equipmentProbe:proof.issues}:{})});
        }
        if (pc.shield && !arr(pc.equipment).includes(pc.shield.name) && !structuredNames.has(pc.shield.name)) {
          const sourceId=pc.shield.equipmentSourceId,proof=shieldEvidence(sourceId,pc.shield.name);
          add(where,'item','shield',pc.shield.name,sourceId??null,proof&&!proof.issues.length?'automated':'manual',proof?proof.issues:[sourceId?'equipment-runtime-verification-required':'missing-exact-source-identity'],{...(sourceId?{}:{sourceReview:sourceReview('item',pc.shield,'shield')}),...(proof?{equipmentRoute:'shield-defense',equipmentProbe:proof.issues}:{})});
        }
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
        // Whole-enemy greenlight by execution (enemyGreenlight.ts): statblock,
        // tactical AI and checkpoint are resolved by a passing run, or become
        // named execution blockers. Import notes are resolved when a more
        // specific requirement of the same root carries the same concern.
        const turn=turnCapability?.get(key(sn,nodeId,enemy.id));
        if (turnCapability && !turn) throw Error('Missing enemy turn greenlight '+key(sn,nodeId,enemy.id));
        const executed=turn?['statblock','ai','persistence']:[];
        const domains=new Set(root.requirements.map(q=>q.domain));
        const strikeGreen=q=>q.domain==='strike'&&(()=>{const i=Number(q.occurrence.split(':')[1]);return arr(enemy.weapons)[i]?.id===q.detail?.id&&strikeCapability?.get(key(sn,nodeId,enemy.id,i))?.length===0;})();
        const abilityStart=entries.length;
        for (const [i,a] of arr(enemy.abilities).entries()) {
          // Exact occurrence and save-source match, not merely a shared root or name.
          const q=root.requirements.find(q=>q.occurrence==='ability:'+i&&q.name===a.name&&q.status==='scoped-native-evidence'&&q.detail?.saveSourceId===a.publishedSaveSourceId&&a.publishedSaveSourceId);
          const variation=root.requirements.some(q=>q.domain==='placement-variation'&&q.detail?.placement===placement.placement&&q.occurrence.endsWith(':ability:'+i));
          // Ability greenlight by execution (abilityGreenlight.ts) replaces
          // route review for abilities a native primitive family claims.
          const probe=abilityProbes.get(key(sn,nodeId,enemy.id,i));
          const greenlit=!!probe&&!probe.length&&!variation;
          // Link the authored ability to the action item of its pinned Foundry
          // creature, and classify how machine-readable that item is.
          const action=enemyArchive&&enemy.compendiumId?foundryAction(enemyArchive.get(enemy.compendiumId),a.name):undefined;
          const route=action?'foundry-action:'+action.readable+'-not-run':enemyArchive&&enemy.compendiumId?'foundry-action:unmatched':null;
          add(where,'ability','ability:'+i,a.name,a.publishedSaveSourceId??a.spell?.publishedSpellSourceId,
            greenlit?'automated':q&&!variation?'partial':'manual',greenlit?[]:[a.type==='manual'?'manual-ability':'ability-campaign-route-verification-required',...(route?[route]:[]),...(variation?['placement-variation']:[]),...arr(probe).map(x=>'ability:'+slug(x))],
            {abilityType:a.type,ruleSlug:a.ruleSlug??null,...(probe?{abilityProbe:probe}:{}),integrabilityRoot:enemy.compendiumId??null,...(action?{foundryAction:{id:action.id,name:action.name,readable:action.readable}}:{})});
        }
        const abilityRows=entries.slice(abilityStart);
        const unresolved=root.requirements.filter(q=>!executed.includes(q.domain)&&!strikeGreen(q)&&!(q.domain==='source-note'&&noteCovered(q.name,domains))&&(isAbilityRequirement(q)?!abilityRequirementGreen(q,abilityRows,enemy.abilities):q.status!=='scoped-native-evidence'));
        const turnBlockers=executed.flatMap(d=>turn[d].map(x=>'enemy-greenlight:'+d+':'+slug(x)));
        const enemyBlockers=[...turnBlockers,...unresolved.map(q=>'enemy:'+q.domain+':'+q.status)];
        add(where,'enemy','statblock',enemy.name,enemy.compendiumId,!enemyBlockers.length&&turn?'automated':scoped?'partial':'manual',
          enemyBlockers.length||!turn?['whole-enemy-verification-required',...enemyBlockers]:[],
          {conditionalFlag:enemy.conditionalFlag??null,template:enc.creatureTemplates?.[enemy.id]??enemy.appliedTemplate??null,requirements:unresolved});
        for (const [i,w] of arr(enemy.weapons).entries()) {
          // Default-on: a placed Strike whose weapon passes every static native
          // gate runs through the native resolver in an ordinary context.
          const issues=strikeCapability?.get(key(sn,nodeId,enemy.id,i));
          if (strikeCapability && !issues) throw Error('Missing strike capability '+key(sn,nodeId,enemy.id,i));
          add(where,'ability','strike:'+i,w.name,w.equipmentSourceId,issues&&!issues.length?'automated':'manual',
            issues?issues.map(x=>'strike:'+slug(x)):['strike-campaign-route-verification-required'],{abilityType:'strike'});
        }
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
  // Keep exact occurrence counts and actionable roots separate. A root
  // blocked by multiple keys is not a one-handler unlock.
  const registryRoots=new Map();
  for(const e of entries){
    if(!e.sourceId||!e.registryAdmission)continue;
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
  const sourceReviewByKind=Object.fromEntries(['spell','item'].map(kind=>{
    const rows=entries.filter(e=>e.kind===kind);
    const counts={exact:0,'unique-candidate':0,ambiguous:0,unmatched:0,'not-searched':0};
    for(const e of rows)counts[e.sourceId?'exact':e.sourceReview?.status??'not-searched']++;
    return [kind,counts];
  }));
  const unresolvedSourceWorklist=new Map();
  for(const e of entries){
    if(e.sourceId||!e.sourceReview)continue;
    const k=key(e.kind,e.name,e.sourceReview.candidates.map(c=>c.id));
    const r=unresolvedSourceWorklist.get(k)??{kind:e.kind,name:e.name,...e.sourceReview,occurrences:0,sessions:new Set()};
    r.occurrences++;r.sessions.add(e.session);unresolvedSourceWorklist.set(k,r);
  }
  const sourceReviewWorklist=[...unresolvedSourceWorklist.values()].map(r=>({...r,sessions:[...r.sessions].sort((a,b)=>a-b)})).sort((a,b)=>b.occurrences-a.occurrences||sort(a.name,b.name)||sort(a.kind,b.kind));
  const implicitClassFeatures=counts(entries.filter(e=>e.implicitClassFeature));
  const integrabilityCounts=Object.fromEntries(unique(entries.filter(e=>e.integrability).map(e=>e.integrability.status)).map(st=>[st,entries.filter(e=>e.integrability?.status===st).length]));
  return {schemaVersion:1,revision,registryAdmission,implicitClassFeatures,integrabilityCounts,registryRootWorklist,sourceReviewByKind,sourceReviewWorklist,playerEvidenceRevision:playerReport.sourceCommit,archiveRevision:playerReport.archiveRevision,
    scope:'Default authored active party at each session level; all combat nodes, placements, abilities, strikes, and explicit hazard tiles, including conditional routes. Occurrences, not unique roots.',
    limitations:['Automated means default-on registry admission of the whole exact source (handler-proven element types). Other reviewed or scoped evidence remains partial until its route is native and default-on. A placed enemy Strike is automated when its weapon passes every static native Strike gate (strikeWeaponNativeIssues); context-dependent windows can still route an individual Strike to the legacy board path at runtime. Manual includes unverified, not only known unsupported mechanics.','Inventory is default starting gear plus native level advancement, not purchases or player choices. Mandatory class progression edges are inventoried; unmatched/decorated feature labels and equipment stay unresolved.','Narrative-only hazards, unselected grants and equipment acquisition are not yet independently censused. Archive display matches are review leads only and never authorize execution or change automation status.'],
    counts:counts(entries),byKind,bySession,priorities,findings:enemyAudit.findings,entries};
}
