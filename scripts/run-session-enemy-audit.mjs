// Bundle the real session graph (not a regex approximation), replacing artwork only.
import {build} from './bundle.mjs';
import {mkdtempSync,writeFileSync,rmSync,readdirSync,readFileSync} from 'node:fs';
import {auditSessionEnemies} from './session-enemy-inventory.mjs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {buildCampaignCensus} from './campaign-census.mjs';
import {readSourcePacks} from './audit-content-fidelity.mjs';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const throughNine=process.argv.includes('--through-session-9');
const args=process.argv.slice(2).filter(arg=>arg!=='--through-session-9');
const openingMode=args[0]==='--opening-census';
const censusMode=args[0]==='--campaign-census'||openingMode;
const levelMode=args[0]==='--enemy-level';
const sessionMode=args[0]==='--enemy-sessions';
const fullMode=process.argv.includes('--all-sessions');
if(censusMode&&(fullMode||throughNine))throw Error('Player census remains scoped to sessions 1–6');
if(fullMode&&throughNine)throw Error('Choose one enemy scope: --all-sessions or --through-session-9');
const lastSession=throughNine?9:6;
const enemyLevel=levelMode?Number(args[1]):undefined;
if(levelMode&&(!/^-?\d+$/.test(args[1]??'')||!Number.isSafeInteger(enemyLevel)))throw Error('Usage: --enemy-level <integer> [report.json]');
// A deliberate enemy-only session selection reuses the exact live probes but
// does not advance/build the player roster or run the player-wide census.
if(sessionMode&&(fullMode||throughNine))throw Error('Choose exact sessions or a broad scope, not both');
const sessionNumbers=sessionMode?(args[1]??'').split(',').map(Number):undefined;
if(sessionMode&&(!/^\d+(,\d+)*$/.test(args[1]??'')||sessionNumbers.some(n=>!Number.isSafeInteger(n)||n<0)||new Set(sessionNumbers).size!==sessionNumbers.length))throw Error('Usage: --enemy-sessions <session[,session...]> [report.json]');
const probeMode=censusMode||levelMode||sessionMode;
const temp=mkdtempSync(join(tmpdir(),'session-enemy-audit-'));
try{
 const {outputFiles}=await build({
  absWorkingDir:root,bundle:true,platform:'node',format:'esm',write:false,
  stdin:{resolveDir:root,sourcefile:'session-audit-entry.ts',loader:'ts',contents:`
    import {createInitialCampaignState} from './src/data/campaigns/starstone/initialState';
    import creatures from './src/data/compendium/creatures.json';
    import saves from './src/data/compendium/runtime-monster-save-rules.json';
    const campaign=createInitialCampaignState();
    export const allSessionNumbers=campaign.sessions.map(s=>s.sessionNumber);
    // Keep the established six-session census baseline; opt in to the
    // expanded enemy priority scope without including tutorial/later sessions.
    export const sessions=${sessionMode}?campaign.sessions.filter(s=>${JSON.stringify(sessionNumbers??[])}.includes(s.sessionNumber)):${fullMode}?campaign.sessions:campaign.sessions.filter(s=>s.sessionNumber>=${openingMode?0:1}&&s.sessionNumber<=${lastSession});
    const enemyLevel=${JSON.stringify(enemyLevel)??'undefined'};
    export {creatures,saves};
    ${probeMode?`
    import {inspectCombatOwnedFeats} from './src/lib/rules/imports/runtimeModifiers';
    import {inspectImplicitClassFeatures} from './src/lib/rules/imports/ownedActorValues';
    import {applyPf2eLevelUp} from './src/lib/campaigns/characterAdvancement';
    import {initializeCombatants} from './src/lib/rules/combat/encounterInitialization';
    import {probeCasterSpellbook as probeCasterSpells,probeBondedRecall} from './src/lib/rules/integration/spellbookGreenlight';
    // Spell greenlight: project each party member onto a probe arena and
    // execute every castable option through its native route.
    const spellProbeArena={id:'spell-greenlight',gridWidth:12,gridHeight:12,enemies:[],terrainTiles:[],ambientLight:'bright',pcSpawns:[{x:0,y:0},{x:1,y:1},{x:0,y:2},{x:1,y:3},{x:0,y:4},{x:1,y:5}]};
    const spellProbesFor=characters=>Object.fromEntries(initializeCombatants(characters,spellProbeArena,[]).filter(c=>c.side==='pc'&&c.sourceCharacterId).map(c=>[c.sourceCharacterId,probeCasterSpells(c)]));
    import {spawnEncounterEnemies} from './src/lib/rules/combat/encounterEnemies';
    import {strikeGreenlightIssues} from './src/lib/rules/integration/strikeGreenlight';
    import {probePartyWeapons} from './src/lib/rules/integration/partyWeaponGreenlight';
    import {probePartyDefense} from './src/lib/rules/integration/partyDefenseGreenlight';
    import {probeMovementReaction} from './src/lib/rules/integration/partyMovementReactionGreenlight';
    import {probePartyConsumables} from './src/lib/rules/integration/partyConsumableGreenlight';
    import {withTorchProbe} from './src/lib/rules/integration/partyTorchGreenlight';
    import {probePartyArmor} from './src/lib/rules/integration/partyArmorGreenlight';
    import {probePartyActions} from './src/lib/rules/integration/partyActionGreenlight';
    import {probePartyItemActivations} from './src/lib/rules/integration/partyItemActivationGreenlight';
    import {probePassiveFeats} from './src/lib/rules/integration/partyPassiveFeatGreenlight';
    const partyProbesFor=characters=>{
      const actors=initializeCombatants(characters,spellProbeArena,[]).filter(c=>c.side==='pc'&&c.sourceCharacterId);
      return {weaponProbes:Object.fromEntries(actors.map(c=>[c.sourceCharacterId,probePartyWeapons(c,spellProbeArena)])),defenseProbes:Object.fromEntries(actors.map(c=>[c.sourceCharacterId,{...probePartyDefense(c,spellProbeArena),actions:[...probePartyActions(c,spellProbeArena),...probeMovementReaction(c,spellProbeArena),...probePassiveFeats(characters.find(pc=>pc.id===c.sourceCharacterId),c)],consumables:withTorchProbe(probePartyConsumables(c,spellProbeArena),characters.find(pc=>pc.id===c.sourceCharacterId),characters,c),activations:probePartyItemActivations(characters.find(pc=>pc.id===c.sourceCharacterId),spellProbeArena),armor:probePartyArmor(characters.find(pc=>pc.id===c.sourceCharacterId),c,spellProbeArena)}]))};
    };
    import {isDniMonsterAbility} from './src/lib/monsterSpells';
    import {abilityGreenlightIssues} from './src/lib/rules/integration/abilityGreenlight';
    // Automatic greenlight: each placed weapon from the real enemy spawn
    // projection (both conditional-flag states) must pass the static native
    // gates and settle real native Strikes through the resolver.
    const spawnedEnemies=enc=>{
      const flags=[...new Set(enc.enemies.map(e=>e.conditionalFlag).filter(Boolean))],spawned=[];
      for(const fs of [[],flags])spawnEncounterEnemies(spawned,enc,fs,new Set(fs),new Map(),'none',undefined,undefined,()=>10);
      return spawned;
    };
    export const enemyStrikes=sessions.flatMap(s=>Object.entries(s.nodes).filter(([,n])=>n.type==='combat').flatMap(([nodeId,n])=>{
      const enc=n.encounter,spawned=spawnedEnemies(enc);
      return enc.enemies.flatMap((e,idx)=>{
        if(enemyLevel!==undefined&&e.level!==enemyLevel)return [];
        const actor=spawned.find(c=>c.id==='comb-en-'+e.id+'-'+idx);
        return (e.weapons??[]).map((w,index)=>{
          const owned=actor?.weapons.find(x=>x.id===w.id);
          return {session:s.sessionNumber,nodeId,enemyId:e.id,index,issues:!actor?['Enemy not spawned']:!owned?['Weapon not projected']:strikeGreenlightIssues(actor,owned.id,enc)};
        });
      });
    }));
    // Ability greenlight: only abilities a native primitive family claims get
    // a row; the census keeps its prior disposition for the rest.
    export const enemyAbilities=sessions.flatMap(s=>Object.entries(s.nodes).filter(([,n])=>n.type==='combat').flatMap(([nodeId,n])=>{
      const enc=n.encounter,spawned=spawnedEnemies(enc);
      return enc.enemies.flatMap((e,idx)=>{
        if(enemyLevel!==undefined&&e.level!==enemyLevel)return [];
        const actor=spawned.find(c=>c.id==='comb-en-'+e.id+'-'+idx);
        return (e.abilities??[]).flatMap((a,index)=>{
          if(isDniMonsterAbility(e.compendiumId,a))return [];
          const owned=actor?.abilities?.filter(x=>x.name===a.name&&x.ruleSlug===a.ruleSlug&&x.description===a.description);
          const issues=!actor?['Enemy not spawned']:owned?.length!==1?['Ability not projected exactly once']:abilityGreenlightIssues(actor,owned[0],enc);
          return issues?[{session:s.sessionNumber,nodeId,enemyId:e.id,index,issues}]:[];
        });
      });
    }));
    import {enemyTurnIssues,enemyEncounterTurnIssues,statblockIssues,archiveStatistics} from './src/lib/rules/integration/enemyGreenlight';
    import {authoredDefenseGreenlight} from './src/lib/rules/integration/enemyDefenseGreenlight';
    import {publishedEnemyGreenlight} from './src/lib/rules/integration/enemyPublishedGreenlight';
    import {buildTileMap} from './src/lib/rules/combat/gridGeometry';
    export {statblockIssues,archiveStatistics};
    // Whole-enemy greenlight: the production-spawned actor's statistics, its
    // tactical AI turns through the native resolver, and checkpoint restore.
    export const enemyTurns=sessions.flatMap(s=>Object.entries(s.nodes).filter(([,n])=>n.type==='combat').flatMap(([nodeId,n])=>{
      const enc=n.encounter,flags=[...new Set(enc.enemies.map(e=>e.conditionalFlag).filter(Boolean))];
      const tiles=buildTileMap(enc.terrainTiles??[]);
      // Never spawn mutually exclusive flag variants into the same roster.
      const variants=(flags.length?[[],flags]:[[]]).map(fs=>{
        const spawned=[];spawnEncounterEnemies(spawned,enc,fs,new Set(fs),tiles,'none',undefined,undefined,()=>10);
        return {spawned,group:enemyEncounterTurnIssues(spawned,enc,tiles)};
      });
      return enc.enemies.flatMap((e,idx)=>{
        if(enemyLevel!==undefined&&e.level!==enemyLevel)return [];
        const id='comb-en-'+e.id+'-'+idx,contexts=variants.filter(v=>v.spawned.some(c=>c.id===id));
        const actor=contexts[0]?.spawned.find(c=>c.id===id);
        const isolated=actor?enemyTurnIssues(actor,enc,tiles):{ai:['Enemy not spawned'],persistence:[]};
        const turn={ai:[...new Set([...isolated.ai,...contexts.flatMap(v=>v.group.get(id)?.ai??['Missing group probe'])])],
          persistence:[...new Set([...isolated.persistence,...contexts.flatMap(v=>v.group.get(id)?.persistence??[])])]};
        return [{session:s.sessionNumber,nodeId,enemyId:e.id,authored:e,actor,defenseEvidence:authoredDefenseGreenlight(e,actor),publishedEvidence:publishedEnemyGreenlight(e,actor,enc),...turn}];
      });
    }));
    `:''}
    ${censusMode?`
    const defaultParty=campaign.activePartyIds.map(id=>{const pc=campaign.roster.find(p=>p.id===id);if(!pc)throw Error('Missing active party member '+id);return pc;});
    import {probeOpeningScenes} from './src/lib/campaigns/openingSceneGreenlight';
    import {probeSpecialHotspot,probePuzzle} from './scripts/campaign-sim/scenes';
    export const partyProjectionFailures=[];
    export const parties=sessions.flatMap(s=>Array.from({length:s.levelRange.max-s.levelRange.min+1},(_,i)=>{
      const level=s.levelRange.min+i;
      const project=starts=>{
        const characters=starts.map(start=>{let pc=structuredClone(start);while(pc.level<level){const next=applyPf2eLevelUp(pc);if(next.level!==pc.level+1)throw Error('Advancement stalled '+pc.id);pc=next;}if(pc.level!==level)throw Error('Incorrect projected level '+pc.id);return pc;});
        return {session:s.sessionNumber,level,characters,admission:Object.fromEntries(characters.map(pc=>[pc.id,inspectCombatOwnedFeats(pc)])),classFeatures:Object.fromEntries(characters.map(pc=>[pc.id,inspectImplicitClassFeatures(pc)])),spellProbes:spellProbesFor(characters),bondProbes:Object.fromEntries(characters.map(pc=>[pc.id,probeBondedRecall(pc)])),...partyProbesFor(characters)};
      };
      if(!${openingMode})return [project(defaultParty)];
      // Probe every selectable iconic independently: no phantom party slots,
      // no extra copies of campaign enemies, and isolate failed projections.
      return campaign.roster.flatMap(start=>{
        try{return [project([start])];}
        catch(error){partyProjectionFailures.push({session:s.sessionNumber,level,ownerId:start.id,ownerName:start.name,error:String(error)});return [];}
      });
    }).flat());
    // Reuse the campaign simulator's existing native hazard lifecycle
    // probes. One deterministic default-party run per authored placement
    // at the opening level is scoped evidence, not full automation.
    import {simulateHazard} from './scripts/campaign-sim/hazards';
    export const hazardProbes=${censusMode}?sessions.flatMap(s=>{
      const level=s.levelRange.min;
      const roster=parties.filter(p=>p.session===s.sessionNumber&&p.level===level).flatMap(p=>p.characters);
      const party=defaultParty.map(p=>roster.find(c=>c.id===p.id)).filter(Boolean);
      return Object.entries(s.nodes).flatMap(([nodeId,node])=>node.type==='exploration'?(node.hazardPlacements??[]).map(h=>{
        const result=party.length===defaultParty.length&&party.length
          ?simulateHazard(s,node,h.id,party,137,40)
          :{placementId:h.id,status:'blocked',actions:[],reason:'Incomplete default party projection'};
        return {session:s.sessionNumber,nodeId,sourceId:h.sourceId,level,...result};
      }):[]);
    }):undefined;
    export const openingSceneProbes=${censusMode}?sessions.flatMap(s=>{
      const levels=[...new Set(parties.filter(p=>p.session===s.sessionNumber).map(p=>p.level))];
      return levels.flatMap(level=>{
        const roster=parties.filter(p=>p.session===s.sessionNumber&&p.level===level).flatMap(p=>p.characters);
        const party=defaultParty.map(p=>roster.find(c=>c.id===p.id)).filter(Boolean);
        const basic=probeOpeningScenes(s,level,party,roster);
        const special=Object.entries(s.nodes).flatMap(([nodeId,node])=>{
          if(node.type!=='exploration')return [];
          const rows=(node.hotspots??[]).filter(h=>h.squeeze||h.utilitySpell).map(h=>{
            const p=probeSpecialHotspot(h,party);
            return {session:s.sessionNumber,level,nodeId,kind:'exploration-check',occurrence:h.id,name:h.label,
              status:p.status==='resolved'?'scoped-pass':'blocked',issues:p.status==='resolved'?[]:['probe:special-hotspot:'+p.status+':'+(p.detail??'unknown')],detail:p.detail};
          });
          const puzzle=node.optionalPuzzle;
          if(!puzzle)return rows;
          const p=probePuzzle(puzzle,party,137);
          return [...rows,{session:s.sessionNumber,level,nodeId,kind:'puzzle-mechanism',occurrence:puzzle.id,name:puzzle.title,
            status:p.status==='solvable'?'scoped-pass':'blocked',issues:p.status==='solvable'?[]:['probe:puzzle-mechanism:'+(p.reason??'not-solved')],detail:p.kind}];
        });
        // Replace only the matching unprobed placeholder; do not duplicate
        // the occurrence or let a special approach certify another check.
        const replaced=new Set(special.map(p=>JSON.stringify([p.nodeId,p.kind,p.occurrence])));
        return [...basic.filter(p=>!replaced.has(JSON.stringify([p.nodeId,p.kind,p.occurrence]))),...special];
      });
    }):undefined;
    `:''}
  `},
  define:{'import.meta.env':'{}','import.meta.glob':'__auditAssetGlob'},
  banner:{js:'const __auditAssetGlob=()=>({});'},
  plugins:[{name:'audit-art-only',setup(b){
   b.onResolve({filter:/\.(png|jpe?g|webp|gif|svg)(\?url)?$/i},args=>({path:args.path,namespace:'audit-art'}));
   b.onLoad({filter:/.*/,namespace:'audit-art'},args=>({contents:'export default '+JSON.stringify('audit-art:'+args.path),loader:'js'}));
  }}]
 });
 const output=join(temp,'audit.mjs');
 writeFileSync(output,outputFiles[0].text);
const {sessions,allSessionNumbers,creatures,saves,parties,partyProjectionFailures,openingSceneProbes,hazardProbes,enemyStrikes,enemyAbilities,enemyTurns:rawEnemyTurns,statblockIssues,archiveStatistics}=await import(pathToFileURL(output).href);
 const used=new Set(sessions.flatMap(s=>Object.values(s.nodes).filter(n=>n.type==='combat').flatMap(n=>n.encounter.enemies.map(e=>e.compendiumId).filter(Boolean))));
 const archiveDir=join(root,'data/pf2e-source'),packs=new Set([...used].map(id=>id.split(':')[0])),archiveRoots=[];
 for(const file of readdirSync(archiveDir).sort()){
  const match=/^(.+)-\d+\.jsonl$/.exec(file);
  if(!match||!packs.has(match[1]))continue;
  for(const line of readFileSync(join(archiveDir,file),'utf8').split('\n')){
   if(!line.trim())continue;
   const item=JSON.parse(line);
   if(item.parentId===null&&item.type==='npc'&&used.has(item.id))archiveRoots.push(item);
  }
 }
 const report=auditSessionEnemies(sessions,creatures,saves.records,archiveRoots);
 report.revision=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
 const expectedSessions=sessionMode?sessionNumbers:fullMode?allSessionNumbers:Array.from({length:lastSession+(openingMode?1:0)},(_,i)=>i+(openingMode?0:1));
 if(report.sessionNumbers.length!==expectedSessions.length||!expectedSessions.every(n=>report.sessionNumbers.includes(n)))throw Error('Incomplete requested campaign enemy scope');
 if(levelMode||sessionMode){
  const archiveById=new Map(archiveRoots.map(r=>[r.id,r]));
  const turns=rawEnemyTurns.map(({authored,actor,...r})=>({...r,statblock:statblockIssues(authored,actor,authored.compendiumId?(archiveById.has(authored.compendiumId)?archiveStatistics(archiveById.get(authored.compendiumId)):undefined):undefined)}));
  const expected=levelMode?report.placements.filter(p=>p.level===enemyLevel):report.placements;
  if(!expected.length||turns.length!==expected.length)throw Error('Incomplete enemy execution scope: '+(levelMode?enemyLevel:sessionNumbers.join(',')));
  report.execution={...(levelMode?{level:enemyLevel}:{sessions:sessionNumbers}),turns,strikes:enemyStrikes,abilities:enemyAbilities};
 }
 if(censusMode){
  if(!parties?.length||sessions.length!==(openingMode?7:6))throw Error('Incomplete campaign scope');
  execFileSync('bun',['scripts/player-automation-report.ts',temp],{cwd:root,stdio:['ignore','ignore','inherit']});
  const playerReport=JSON.parse(readFileSync(join(temp,'player-automation-report.json'),'utf8'));
  const revision=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
  const manifest=JSON.parse(readFileSync(join(archiveDir,'manifest.json'),'utf8'));
  if(manifest.revision!==playerReport.archiveRevision)throw Error('Campaign census archive revision mismatch');
  const archiveSources=readSourcePacks(archiveDir,manifest,['spells','equipment','feats','class-features','ancestry-features','actions']);
  const integrability=JSON.parse(readFileSync(join(root,'src/data/compendium/integrability-scan.json'),'utf8'));
  if(integrability.archiveRevision!==manifest.revision)throw Error('Integrability scan archive revision mismatch');
  const archiveById=new Map(archiveRoots.map(r=>[r.id,r]));
  const enemyTurns=rawEnemyTurns.map(({authored,actor,...r})=>({...r,statblock:statblockIssues(authored,actor,authored.compendiumId?(archiveById.has(authored.compendiumId)?archiveStatistics(archiveById.get(authored.compendiumId)):undefined):undefined)}));
  const contentDni=JSON.parse(readFileSync(join(root,'src/data/compendium/content-dni.json'),'utf8'));
  if(contentDni.archiveRevision!==manifest.revision)throw Error('DNI catalog archive revision mismatch; review identities before refreshing');
  const census=buildCampaignCensus({sessions,parties,playerReport,enemyAudit:report,revision,archiveSources,enemyStrikes,enemyAbilities,enemyTurns,enemyArchive:archiveById,integrability,contentDni,hazardProbes,sceneProbes:openingSceneProbes});
  if(openingMode){
    census.scope='Sessions 0–6; every authored iconic independently projected at each session level; campaign enemy and hazard placements counted once.';
    census.partyProjectionFailures=partyProjectionFailures;
    census.scopeComplete=partyProjectionFailures.length===0;
    census.openingSceneProbes=openingSceneProbes;
    census.openingSceneProbeSummary={};
    for(const row of openingSceneProbes){const group=census.openingSceneProbeSummary[row.session]??={};const kind=group[row.kind]??={};kind[row.status]=(kind[row.status]??0)+1;}
  }
  const dest=args[1]??(openingMode?'opening-census.json':'campaign-census.json');
  writeFileSync(dest,JSON.stringify(census,null,2)+'\n');
  const enemyCompletionBySession=Object.fromEntries(sessions.map(s=>{const rows=census.entries.filter(e=>e.session===s.sessionNumber&&e.kind==='enemy');return [s.sessionNumber,{total:rows.length,eligible:rows.filter(e=>e.suitability?.status!=='DNI').length,excludedDni:rows.filter(e=>e.suitability?.status==='DNI').length,automated:rows.filter(e=>e.status==='automated').length,remaining:rows.filter(e=>e.status!=='automated'&&e.suitability?.status!=='DNI').map(e=>({name:e.name,ownerId:e.ownerId,nodeId:e.nodeId,status:e.status,blockers:e.blockers,requirements:e.requirements,abilities:census.entries.filter(a=>a.kind==='ability'&&a.session===e.session&&a.nodeId===e.nodeId&&a.ownerId===e.ownerId&&a.status!=='automated'&&a.suitability?.status!=='DNI').map(a=>({name:a.name,status:a.status,blockers:a.blockers,probe:a.abilityProbe}))}))}];}));
  console.log(JSON.stringify({revision,counts:census.counts,byKind:census.byKind,bySession:census.bySession,enemyCompletionBySession,...(census.implementation?{implementation:{total:census.implementation.total,byKind:census.implementation.byKind,bySession:census.implementation.bySession,prioritySources:census.implementation.worklist.slice(0,20)}}:{}),probeCoverage:census.probeCoverage.bySessionAndKind,sceneInventorySummary:census.sceneInventory.summary,...(openingMode?{scopeComplete:census.scopeComplete,partyProjectionFailures,openingSceneProbeSummary:census.openingSceneProbeSummary}:{}),priorities:census.priorities,registryAdmission:census.registryAdmission,integrabilityCounts:census.integrabilityCounts,dniOccurrences:census.dniOccurrences,implicitClassFeatures:census.implicitClassFeatures,registryRootWorklist:census.registryRootWorklist,sourceReviewByKind:census.sourceReviewByKind,sourceReviewWorklist:census.sourceReviewWorklist,findings:census.findings},null,2));
  if(report.findings.length)process.exitCode=1;
 }else{
 const dest=sessionMode?(args[2]??'session-enemy-'+sessionNumbers.join('-')+'.json'):levelMode?((args[2]==='--all-sessions'?undefined:args[2])??'session-enemy-level-'+enemyLevel+'.json'):(args[0]==='--all-sessions'?undefined:args[0]);
 if(dest)writeFileSync(dest,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify({revision:report.revision,counts:report.counts,sessionNumbers:report.sessionNumbers,byLevel:report.byLevel,archiveCoverage:report.archiveCoverage,statuses:report.statuses,priorities:report.priorities,worklist:report.worklist.map(({requirements,...summary})=>summary),findings:report.findings,...((levelMode||sessionMode)?{execution:report.execution}:{})},null,2));
 if(report.findings.length||!report.counts.encounters)process.exitCode=1;
 }
}finally{rmSync(temp,{recursive:true,force:true});}
