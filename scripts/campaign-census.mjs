// Campaign occurrence inventory. This report never authorizes runtime content.
import {readFileSync} from 'node:fs';
const creatureSpells=JSON.parse(readFileSync(new URL('../src/data/compendium/creature-spells.json',import.meta.url),'utf8')).records;
const innateSpellFacts=root=>(creatureSpells[root]?.spells??[]).filter(s=>creatureSpells[root].entries[s[2]].kind==='innate'&&s[4]>0).map(([name,itemId,index,spellSourceId,rank,dailyUses])=>{const {id,dc,attack,tradition}=creatureSpells[root].entries[index];return {name,itemId,entryId:id,spellSourceId,rank,dc,attack,dailyUses,tradition};});
import {textCoverage} from './owned-text-coverage.mjs';
import {campaignImplementationCrosswalk} from './campaign-implementation-crosswalk.mjs';
import {registryCensusWorklists} from './campaign-census-registry-worklists.mjs';
const arr = value => Array.isArray(value) ? value : [];
const key = (...parts) => JSON.stringify(parts);
const unique = values => [...new Set(values)].sort();
const sort = (a,b) => a.localeCompare(b,'en');

import {createCampaignSourceReview,nameKey} from './campaign-census-source-review.mjs';
export {createCampaignSourceReview};
import {noteCovered,foundryAction,isAbilityRequirement,abilityRequirementSatisfied} from './campaign-census-enemy.mjs';
import {addPartyEquipment} from './campaign-census-equipment.mjs';
import {campaignProbeCoverage,inventoryCampaignScenes} from './campaign-census-probe-coverage.mjs';
import {createLabelIdentity} from './campaign-census-identity.mjs';
export {noteCovered,foundryAction};

export function buildCampaignCensus({sessions, parties, playerReport, enemyAudit, revision, archiveSources=[], enemyStrikes, enemyAbilities, enemyTurns, enemyArchive, integrability, contentDni, hazardProbes, sceneProbes}) {
  const entries = [], seen = new Set();
  const sourceReview=createCampaignSourceReview(archiveSources);
  const ownedSources=new Map(archiveSources.filter(r=>['feats','class-features','ancestry-features'].includes(r.pack)).map(r=>[r.id,r]));
  const actionSources=new Map(archiveSources.filter(r=>r.pack==='actions').map(r=>[r.id,r]));
  const equipmentSources=new Map(archiveSources.filter(r=>r.pack==='equipment').map(r=>[r.id,r]));
  const identity=createLabelIdentity(archiveSources,nameKey,arr);
  const evidence = new Map();
  for (const row of playerReport.rows) {
    const id = row.archiveSource?.id;
    if (!id) continue;
    if (evidence.has(id)) throw Error('Duplicate player source '+id);
    evidence.set(id,row);
  }
  const sceneEvidence=new Map();
  for(const p of arr(sceneProbes)){
    if(!['exploration-check','dialogue-check','puzzle-bypass','alternate-route','puzzle-mechanism'].includes(p.kind))continue;
    const id=key(p.session,p.nodeId,p.kind,p.occurrence),rows=sceneEvidence.get(id)??[];
    if(rows.some(r=>r.level===p.level))throw Error('Duplicate scene probe '+id);
    rows.push(p);sceneEvidence.set(id,rows);
  }
  const roots = new Map(enemyAudit.roots.map(r=>[r.id,r]));
  const placements = new Map(enemyAudit.placements.map(p=>[p.placement,p]));
  const strikeCapability = enemyStrikes ? new Map(enemyStrikes.map(r=>[key(r.session,r.nodeId,r.enemyId,r.index),r.issues])) : undefined;
  const abilityProbes = new Map(arr(enemyAbilities).map(r=>[key(r.session,r.nodeId,r.enemyId,r.index),r.issues]));
  const hazardProbeByPlacement=new Map();
  for(const p of arr(hazardProbes)){
    const id=key(p.session,p.nodeId,p.placementId);
    if(hazardProbeByPlacement.has(id))throw Error('Duplicate hazard probe '+id);
    hazardProbeByPlacement.set(id,p);
  }
  const turnCapability = enemyTurns ? new Map(enemyTurns.map(r=>[key(r.session,r.nodeId,r.enemyId),r])) : undefined;
  const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  // Whole-archive scan marks: strong tiers block automation unless a
  // recorded decision overturns them.
  const STRONG_INTEGRABILITY=new Set(['not-integrable','needs-ruling','likely-not-integrable']);
  const integrabilityById=new Map(), integrabilityByAbility=new Map();
  for (const r of integrability?.rows??[]) {
    if (r.root) integrabilityByAbility.set(key(r.root,String(r.ability).toLowerCase()),r);
    else integrabilityById.set(r.id,r);
  }
  const dniById=new Map(), dniByAbility=new Map(), dniByEmbeddedId=new Map();
  for(const r of contentDni?.entries??[]) {
    if(r.status!=='DNI') continue;
    if(r.id.includes('#'))dniByEmbeddedId.set(r.id.replace('#','/item:'),r);
    if(r.root) dniByAbility.set(key(r.root,String(r.ability).toLowerCase()),r);
    else dniById.set(r.id,r);
  }
  const add = (where,kind,occurrence,name,sourceId,status,blockers,details={}) => {
    // Exact decorated name within the pinned creature's embedded spell inventory.
    // The authored identity, when present, remains authoritative.
    if(kind==='ability'&&!sourceId&&details.integrabilityRoot){
      const matches=innateSpellFacts(details.integrabilityRoot).filter(s=>s.name===name);
      if(matches.length===1)sourceId=matches[0].spellSourceId;
    }
    const dni=(details.integrabilityRoot?dniById.get(details.integrabilityRoot):undefined)??(sourceId?dniById.get(sourceId):undefined)??(details.integrabilityRoot?dniByAbility.get(key(details.integrabilityRoot,String(name).toLowerCase())):undefined);
    const mark=details.integrabilityRoot?integrabilityByAbility.get(key(details.integrabilityRoot,String(name).toLowerCase())):sourceId?integrabilityById.get(sourceId):undefined;
    // Retain the eligible portion of a mixed ability and report the exact
    // user-excluded clause separately, never as a whole-ability DNI.
    if(kind==='ability'&&details.integrabilityRoot){
      const clauses=(contentDni?.clauseExclusions??[]).filter(r=>r.status==='DNI'&&r.root===details.integrabilityRoot&&String(r.ability).toLowerCase()===String(name).toLowerCase());
      if(clauses.length)details={...details,excludedClauses:clauses.map(({id,clause,status,reason})=>({id,clause,status,reason}))};
    }
    delete details.integrabilityRoot;
    if (mark) {
      details={...details,integrability:{status:mark.status,codes:mark.codes??mark.flags.map(f=>f.code)}};
      if (STRONG_INTEGRABILITY.has(mark.status)&&mark.decision!=='integrable') { blockers=[...blockers,'integrability:'+mark.status]; if (status==='automated') status='partial'; }
    }
    if(dni) {
      details={...details,suitability:{status:'DNI',id:dni.id,reason:dni.reason}};
      blockers=['integrability:DNI'];
      status='manual'; // historical inventory status; suitability excludes it from implementation
    }
    const id = key(where.session,where.nodeId??null,where.ownerId??null,where.level??null,kind,occurrence);
    if (seen.has(id)) throw Error('Duplicate campaign occurrence '+id);
    if (!name || !blockers.length && status!=='automated') throw Error('Missing census disposition '+id);
    seen.add(id);
    entries.push({id,...where,kind,occurrence,name,sourceId:sourceId??null,status,blockers:unique(blockers),...details});
  };
  const noMechanicsEntries=[];
  const noMechanics=(where,kind,occurrence,name,sourceId)=>{
    if(dniById.has(sourceId))return add(where,kind,occurrence,name,sourceId,'manual',['integrability:DNI']);
    noMechanicsEntries.push({id:key(where.session,where.nodeId??null,where.ownerId??null,where.level??null,kind,occurrence),...where,kind,occurrence,name,sourceId});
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
  const CAST_A_SPELL='actions:aBQ8ajvEBByv45yz',DRAIN_BONDED_ITEM='actions:v82XtjAVN4ffgVVR';
  const ownedActionProbe=(defense,sourceId)=> {
    if(!sourceId)return undefined;
    const all=[...arr(defense?.reactions),...arr(defense?.actions)];
    const direct=all.filter(p=>p.sourceId===sourceId);
    // A class feature whose only rule grants the probed action is credited
    // through the class progression path that granted it.
    const granted=direct.length?[]:all.filter(p=>arr(p.grantPath).includes(sourceId)).map(p=>({...p,grantedBy:sourceId}));
    const matches=direct.length?direct:granted;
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
      const source=ownedSources.get(sourceId)??actionSources.get(sourceId);
      const issues=[...actionProbe.issues,
        ...(!source||nameKey(source.name)!==nameKey(entry.name)?['bind:owned-action-source-not-exact']:[]),
        ...(arr(source?.system?.rules).filter(r=>!(actionProbe.grantedBy&&r.key==='GrantItem')).length?['bind:additional-rule-elements-unverified']:[])];
      if(!issues.length){status='automated';blockers=[];}
      else if(status!=='automated'){
        if(actionProbe.verified===true&&source&&nameKey(source.name)===nameKey(entry.name))status='partial';
        blockers.push(...issues);
      }
      details={...details,actionRoute:actionProbe.route??null,actionProbe:issues,...(actionProbe.verified===true?{actionScopeVerified:true}:{})};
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
    for (const {level, characters,admission,classFeatures,spellProbes,bondProbes,weaponProbes,defenseProbes} of parties.filter(p=>p.session===sn)) {
      for (const pc of characters) {
        if (pc.level!==level) throw Error('Incorrect projected campaign level for '+pc.id);
        const where={session:sn,ownerId:pc.id,ownerName:pc.name,level,className:pc.className??null};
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
        // Cast a Spell granted through the owned acquisition graph is the
        // native casting route itself: it is verified exactly when at least
        // one of this character's spells settles through the spell probes.
        // Drain Bonded Item is verified by the bonded-recall cast plan probe.
        const grantedActionProbe=(row)=>{
          const actions=arr(row.grantedActions);
          if(actions.length!==1)return undefined;
          if(actions[0]===CAST_A_SPELL&&spellProbes){
            const issues=arr(spellProbes[pc.id]).some(p=>!arr(p.issues).length)?[]:['bind:no-castable-spell'];
            return {sourceId:CAST_A_SPELL,grantedBy:row.edge.id,route:'spell:cast',issues,verified:!issues.length};
          }
          if(actions[0]===DRAIN_BONDED_ITEM&&bondProbes){
            const issues=arr(bondProbes[pc.id]);
            return {sourceId:DRAIN_BONDED_ITEM,grantedBy:row.edge.id,route:'spell:bonded-recall',issues,verified:!issues.length};
          }
          return undefined;
        };
        for(const row of implied){
          const {edge,admission:edgeAdmission}=row;
          const matches=labels.filter(name=>labelOf(name,edge));
          const exactLabels=matches.filter(name=>implied.filter(row=>labelOf(name,row.edge)).length===1);
          for(const name of exactLabels)names.add(name);
          player(where,'feature','class-edge:'+edge.classId+':'+edge.edge,{name:edge.sourceName},edge.id,edgeAdmission,
            {implicitClassFeature:true,progressionEdge:edge.edge,classSourceId:edge.classId,acquiredAtLevel:edge.level,authoredLabels:exactLabels},undefined,ownedActionProbe(defense,edge.id)??grantedActionProbe(row));
        }
        // Decorated specials need an exact authored identity.
        for (const [i,name] of labels.entries()) {
          const linked=identity.special(pc,name);
          if (!names.has(name)) player(where,'feature','special:'+i,{name:linked?.name??name},linked?.id??null,undefined,linked?{authoredLabel:name}:{},undefined,ownedActionProbe(defense,linked?.id));
        }
        for (const [i,caster] of arr(pc.spellcasters).entries()) {
          for (const [j,s] of arr(caster.spells).entries()) player(where,'spell','caster:'+i+':'+j,s,s.publishedSpellSourceId,undefined,{spellTradition:caster.tradition??s.tradition??null},spellProbe(spellProbes,pc.id,s,i));
        }
        for (const [i,s] of arr(pc.focusSpells).entries()) player(where,'spell','focus:'+i,s,s.publishedSpellSourceId,undefined,{spellTradition:'focus'},spellProbe(spellProbes,pc.id,s,-1));
        for (const [i,name] of arr(pc.rituals).entries()) player(where,'spell','ritual:'+i,{name},null);
        addPartyEquipment({pc,where,weaponProbes,defense,equipmentSources,identity,sourceReview,add,noMechanics});
      }
    }
    const addSceneCheck=(nodeId,kind,occurrence,name)=>{
      const rows=sceneEvidence.get(key(sn,nodeId,kind,occurrence))??[];
      const exact=rows.filter(r=>r.name===name);
      const pass=exact.some(r=>r.status==='scoped-pass'&&!arr(r.issues).length);
      const blockers=['scene-lifecycle-verification-required',
        ...(rows.length!==exact.length?['probe:scene-identity-mismatch']:[]),
        ...(!exact.length?['probe:scene-not-run']:exact.flatMap(r=>[...(r.status==='scoped-pass'?[]:['probe:scene-'+r.status]),...arr(r.issues)]))];
      add({session:sn,nodeId},kind,occurrence,name,null,pass?'partial':'manual',blockers,
        {sceneProbe:exact,...(pass?{sceneScopeVerified:true}:{})});
    };
    for(const [i,r] of arr(session.alternateRoutes).entries())addSceneCheck(r.fromNodeId,'alternate-route',String(i),r.label??r.targetNodeId);
    for (const [nodeId,node] of Object.entries(session.nodes)) {
      if(node.type==='exploration'){
        for(const h of arr(node.hotspots))if(h.skill||h.dc!==undefined||h.alternateLore||h.checkAction||h.isSecret||h.squeeze||h.utilitySpell)
          addSceneCheck(nodeId,'exploration-check',h.id,h.label);
        if(node.optionalPuzzle){
          addSceneCheck(nodeId,'puzzle-mechanism',node.optionalPuzzle.id,node.optionalPuzzle.title);
          if(node.optionalPuzzle.bypassSkill)addSceneCheck(nodeId,'puzzle-bypass',node.optionalPuzzle.id,node.optionalPuzzle.title);
        }
      }
      if(node.type==='conversation')for(const [turnId,turn] of Object.entries(node.turns??{}))for(const o of arr(turn.options))
        if(o.skill||o.isSecret||o.checkAction||o.dc!==undefined)addSceneCheck(nodeId,'dialogue-check',turnId+':'+o.id,o.label);
      // A published placement is distinct from an environmental tile. Count
      // it once per scene, not per party level, character or simulator run.
      for(const h of arr(node.hazardPlacements)){
        const candidate=hazardProbeByPlacement.get(key(sn,nodeId,h.id));
        const probe=candidate&&h.sourceId&&candidate.sourceId===h.sourceId?candidate:undefined;
        const scoped=probe?.status==='resolved'&&arr(probe.actions).length>0;
        const blockers=['hazard-lifecycle-verification-required',...(!h.sourceId?['missing-exact-source-identity']:[]),
          ...(candidate&&!probe?['probe:hazard-source-mismatch']:probe?scoped?[]:['probe:hazard-'+probe.status]:['probe:hazard-not-run'])];
        add({session:sn,nodeId},'hazard','published:'+h.id,h.name,h.sourceId,scoped?'partial':'manual',blockers,
          {hazardPlacementId:h.id,authoredResolution:h.resolution,complex:h.complex,...(probe?{hazardProbe:probe}:{}),...(scoped?{hazardScopeVerified:true}:{})});
      }
      if (node.type!=='combat') continue;
      const enc=node.encounter;
      for (const enemy of enc.enemies) {
        const where={session:sn,nodeId,encounterId:enc.id,ownerId:enemy.id,ownerName:enemy.name,creatureLevel:enemy.level};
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
          add(where,'ability','ability:'+i,a.name,a.publishedSaveSourceId??a.spell?.publishedSpellSourceId??a.publishedSpellSourceId,
            greenlit?'automated':q&&!variation?'partial':'manual',greenlit?[]:[a.type==='manual'?'manual-ability':'ability-campaign-route-verification-required',...(route?[route]:[]),...(variation?['placement-variation']:[]),...arr(probe).map(x=>'ability:'+slug(x))],
            {abilityType:a.type,ruleSlug:a.ruleSlug??null,...(probe?{abilityProbe:probe}:{}),integrabilityRoot:enemy.compendiumId??null,...(action?{foundryAction:{id:action.id,name:action.name,readable:action.readable}}:{})});
        }
        const abilityRows=entries.slice(abilityStart);
        const defenseGreen=q=>q.domain==='defense'&&arr(turn?.defenseEvidence).some(p=>(enemy.compendiumId?p.published&&q.occurrence.startsWith(p.occurrence.split(':')[0]+':'):!p.published&&p.occurrence===q.occurrence)&&(typeof q.detail==='string'?p.type===q.detail&&p.value===undefined:Object.keys(q.detail??{}).every(k=>k==='type'||k==='value')&&p.type===q.detail?.type&&p.value===q.detail?.value));
        // Published (compendium) domains resolved by execution evidence or by
        // an executed owner of the same mechanic on this placement.
        const evidence=arr(turn?.publishedEvidence);
        const strikeAt=i=>root.requirements.find(r=>r.domain==='strike'&&r.occurrence==='strike:'+i);
        const mundane=d=>!d?.material?.type&&!d?.material?.grade&&Object.entries(d?.runes??{}).every(([k,v])=>Array.isArray(v)?!v.length:k==='property'?!v:!v);
        const publishedGreen=q=>{
          if(!enemy.compendiumId||!turn)return false;
          if(q.domain==='archive-defense'&&q.occurrence.startsWith('archive:resistances:')&&q.detail?.conditional===true)return arr(turn.defenseEvidence).some(p=>p.published&&p.occurrence===q.occurrence&&p.conditionalRow?.type===q.detail.row.type&&p.conditionalRow.value===q.detail.row.value&&JSON.stringify(p.conditionalRow.exceptions)===JSON.stringify(q.detail.row.exceptions)&&JSON.stringify(p.conditionalRow.doubleVs)===JSON.stringify(q.detail.row.doubleVs));
          if(q.domain==='archive-defense'&&q.occurrence.startsWith('archive:immunities:')&&q.detail?.conditional===false)return arr(turn.defenseEvidence).some(p=>p.published&&p.occurrence.startsWith('immunities:')&&p.type===q.detail.row.type);
          const weaponGreen=id=>{
            const i=arr(enemy.weapons).findIndex(w=>w.id===id);
            return i>=0&&strikeCapability?.get(key(sn,nodeId,enemy.id,i))?.length===0;
          };
          if(q.domain==='missing-strike')return evidence.some(p=>['physical-mode','carried-throw'].includes(p.domain)&&q.detail?.itemId===enemy.compendiumId+'/item:'+p.thrownId&&weaponGreen(p.thrownId)&&(p.domain==='carried-throw'||weaponGreen(p.meleeId)));
          if(q.domain==='source-note'){
            const matches=root.requirements.filter(r=>r.domain==='strike'&&q.name==='Review additional damage/effects on '+r.name+'.');
            return matches.length===1&&strikeGreen(matches[0])&&evidence.some(p=>p.domain==='secondary-damage'&&p.weaponId===matches[0].detail.id);
          }
          if(q.domain==='senses')return evidence.some(p=>p.domain==='senses'&&p.occurrence===q.occurrence&&p.type===q.name);
          if(q.domain==='movement'||q.domain==='archive-movement'){const sp=q.domain==='movement'?q.detail:q.detail?.speed;return evidence.some(p=>p.domain==='movement'&&p.type===sp?.type&&p.value===sp?.value);}
          if(q.domain==='strike-rider'){const [,i]=q.occurrence.split(':');const s=strikeAt(i);return !!s&&strikeGreen(s)&&arr(arr(enemy.weapons)[Number(i)]?.attackEffects).includes(q.name);}
          if(q.domain==='archive-rule'){const id=String(q.detail?.itemId??'').replace('/item:','/');return abilityRows.some(r=>((r.status==='automated'||r.suitability?.status==='DNI')&&r.foundryAction?.id===id)||(r.suitability?.status==='DNI'&&r.suitability.id.replace('#','/')===id));}
          if(q.domain==='archive-casting'){
            // Innate entries without a shared slot pool are fully accounted
            // for only when every exact spell occurrence has passing owned
            // execution evidence or a recorded DNI exclusion.
            const system=q.detail?.system, castingId=q.detail?.itemId?.split('/item:')[1];
            const embedded=arr(enemyArchive?.get(enemy.compendiumId)?.items).filter(i=>i.type==='spell'&&i.system?.location?.value===castingId);
            if(system?.prepared?.value!=='innate'||Object.keys(system.slots??{}).length||arr(system.rules).length||!embedded.length)return false;
            return embedded.every(i=>{
              const matching=root.requirements.filter(r=>r.domain==='spell'&&r.name===i.name&&r.detail?.sourceOccurrence?.location===castingId);
              return matching.length===1&&abilityRequirementSatisfied(matching[0],abilityRows,enemy.abilities);
            });
          }
          if(q.domain==='archive-inventory'){
            if(dniByEmbeddedId.has(q.detail?.itemId))return true;
            if(q.detail?.type==='consumable'&&mundane(q.detail)&&evidence.some(p=>p.domain==='consumable-stock'&&q.detail.itemId===enemy.compendiumId+'/item:'+p.itemId&&q.detail.quantity===p.quantity))return true;
          }
          if(q.domain==='archive-inventory'&&mundane(q.detail)&&evidence.some(p=>p.domain==='carried-throw'&&q.detail?.itemId===enemy.compendiumId+'/item:'+p.itemId&&q.detail.quantity===p.quantity&&weaponGreen(p.thrownId)))return true;
          if(q.domain==='archive-inventory'&&mundane(q.detail)&&arr(q.detail?.quantity===undefined?[1]:[q.detail.quantity]).every(n=>n>=1)){
            if(q.detail.type==='armor')return executed.includes('statblock')&&!arr(turn.statblock).length;
            if(q.detail.type==='weapon')return evidence.some(p=>p.domain==='physical-mode'&&q.detail.itemId===enemy.compendiumId+'/item:'+p.itemId&&q.detail.quantity===p.quantity&&weaponGreen(p.meleeId)&&weaponGreen(p.thrownId))||arr(enemy.weapons).some((w,i)=>w.name.toLowerCase()===q.name.toLowerCase()&&strikeAt(i)&&strikeGreen(strikeAt(i)));
          }
          return false;
        };
        const unresolved=root.requirements.filter(q=>!executed.includes(q.domain)&&!strikeGreen(q)&&!defenseGreen(q)&&!publishedGreen(q)&&!(q.domain==='source-note'&&noteCovered(q.name,domains))&&(isAbilityRequirement(q)?!abilityRequirementSatisfied(q,abilityRows,enemy.abilities):q.status!=='scoped-native-evidence'));
        const turnBlockers=executed.flatMap(d=>turn[d].map(x=>'enemy-greenlight:'+d+':'+slug(x)));
        const enemyBlockers=[...turnBlockers,...unresolved.map(q=>'enemy:'+q.domain+':'+q.status)];
        add(where,'enemy','statblock',enemy.name,enemy.compendiumId,!enemyBlockers.length&&turn?'automated':scoped?'partial':'manual',
          enemyBlockers.length||!turn?['whole-enemy-verification-required',...enemyBlockers]:[],
          {conditionalFlag:enemy.conditionalFlag??null,template:enc.creatureTemplates?.[enemy.id]??enemy.appliedTemplate??null,requirements:unresolved,excludedDniInventory:root.requirements.filter(q=>q.domain==='archive-inventory'&&dniByEmbeddedId.has(q.detail?.itemId)).map(q=>({name:q.name,id:dniByEmbeddedId.get(q.detail.itemId).id})),excludedDniAbilities:abilityRows.filter(r=>r.suitability?.status==='DNI').map(r=>({name:r.name,id:r.suitability.id}))});
        for (const [i,w] of arr(enemy.weapons).entries()) {
          // Default-on: a placed Strike whose weapon passes every static native
          // gate runs through the native resolver in an ordinary context.
          const issues=strikeCapability?.get(key(sn,nodeId,enemy.id,i));
          if (strikeCapability && !issues) throw Error('Missing strike capability '+key(sn,nodeId,enemy.id,i));
          add(where,'ability','strike:'+i,w.name,w.equipmentSourceId,issues&&!issues.length?'automated':'manual',
            issues?issues.map(x=>'strike:'+slug(x)):['strike-campaign-route-verification-required'],{abilityType:'strike',integrabilityRoot:enemy.compendiumId??null});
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
  const {priorities,registryAdmission,registryRootWorklist}=registryCensusWorklists(entries);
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
  const dniOccurrences=entries.filter(e=>e.suitability?.status==='DNI');
  const integrabilityCounts=Object.fromEntries(unique(entries.filter(e=>e.integrability).map(e=>e.integrability.status)).map(st=>[st,entries.filter(e=>e.integrability?.status===st).length]));
  const implementation=campaignImplementationCrosswalk(entries,playerReport,contentDni);
  return {schemaVersion:1,revision,...(implementation?{implementation}:{}),registryAdmission,implicitClassFeatures,integrabilityCounts,dniOccurrences,registryRootWorklist,sourceReviewByKind,sourceReviewWorklist,playerEvidenceRevision:playerReport.sourceCommit,archiveRevision:playerReport.archiveRevision,
    scope:'Default authored active party at each session level; all combat nodes, placements, abilities, strikes, explicit hazard tiles, authored published hazard placements, exploration checks, dialogue checks, puzzle mechanisms and bypasses, and conditional routes. Occurrences, not unique roots.',
    limitations:['Automated means default-on registry admission of the whole exact source (handler-proven element types). Other reviewed or scoped evidence remains partial until its route is native and default-on. A placed enemy Strike is automated when its weapon passes every static native Strike gate (strikeWeaponNativeIssues); context-dependent windows can still route an individual Strike to the legacy board path at runtime. Manual includes unverified, not only known unsupported mechanics.','Inventory is default starting gear plus native level advancement, not purchases or player choices. Mandatory class progression edges are inventoried; unmatched/decorated feature labels and equipment stay unresolved.','Gear whose exact source states no rule is listed under noCombatMechanics, outside counts.','Scoped scene probes verify checks or route selection, not full story progression or reward settlement. Published hazard placements are counted separately from terrain tiles; a bounded simulator run is scoped evidence only, not full lifecycle automation. Narrative-only hazards without placements, unselected grants and equipment acquisition are not yet independently censused. Archive display matches are review leads only and never authorize execution or change automation status.'],
    noCombatMechanics:{total:noMechanicsEntries.length,entries:noMechanicsEntries},
    counts:counts(entries),byKind,bySession,priorities,probeCoverage:campaignProbeCoverage(entries),sceneInventory:inventoryCampaignScenes(sessions),findings:enemyAudit.findings,entries};
}
