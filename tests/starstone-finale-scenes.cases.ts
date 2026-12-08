import assert from 'node:assert/strict';
import { createCampaignState } from '../src/data/campaigns/factory';
import { buildRoadmapSessionModule, findRoadmapChapterByNumber } from '../src/lib/roadmapSessionBuilder';
import { triangulationSolved, routeProgress, routeSolved } from '../src/lib/optionalPuzzleMechanics';

const campaign = createCampaignState();
for (let n=21; n<=26; n++) {
  const s=buildRoadmapSessionModule(findRoadmapChapterByNumber(campaign,n)!,campaign);
  const id=(suffix:string)=>`node-s${n}-${suffix}`;
  const normal=(suffix:string)=>s.nodes[id(suffix)];
  const combat=Object.values(s.nodes).filter(node=>node.type==='combat');
  assert.equal(combat.length,3);
  assert.equal(combat.reduce((sum,node)=>sum+node.encounter.xpReward,0),n===24||n===26?320:280);
  for(const r of s.alternateRoutes??[]) {
    assert.ok(s.nodes[r.fromNodeId]&&s.nodes[r.defaultTargetId]&&s.nodes[r.targetNodeId]);
  }
  // Walk each normal and flagged route, with explicit failure/default paths.
  const walk=(flags:string[])=>{
    let next=s.startNodeId;
    const seen=new Set<string>();
    for(let i=0;i<20;i++){
      assert.ok(!seen.has(next),'cycle: '+next);
      seen.add(next);
      const node=s.nodes[next];
      assert.ok(node);
      if(node.type==='debrief')return seen;
      assert.ok('nextNodeId' in node && node.nextNodeId);
      const target=node.nextNodeId;
      next=s.alternateRoutes?.find(r=>r.fromNodeId===node.id&&r.defaultTargetId===target&&flags.includes(r.requiresFlag))?.targetNodeId??target;
    }
    throw Error('Debrief unreachable');
  };
  const defaultPath=walk([]);
  assert.equal(combat.filter(node=>defaultPath.has(node.id)).length,3);
  if(n===21) {
    const reverse=[...walk(['s21_vault_first'])];
    assert.ok(reverse.indexOf(id('gauntlet'))<reverse.indexOf(id('skirmish')));
    assert.ok(reverse.includes(id('climax')));
  }
  if(n===22) {
    assert.ok(!walk(['s22_echoes_respected']).has(id('skirmish')));
    assert.ok(walk(['s22_echoes_respected']).has(id('gauntlet')));
  }
  if(n===24) {
    const evacuation=normal('evacuation');
    assert.ok(evacuation.type==='exploration');
    assert.deepEqual(evacuation.hotspots.map(h=>h.skill),['athletics','medicine','diplomacy','survival']);
    assert.equal(evacuation.minHotspotsRequired,2);
    assert.ok(defaultPath.has(id('relief-supplies')));
  }
  if(n===23||n===25||n===26) {
    const scene=normal(n===26?'camp':'recon');
    assert.ok(scene.type==='exploration'&&scene.optionalPuzzle);
    const puzzle=scene.optionalPuzzle;
    assert.equal(puzzle.bypassDc,n===23?43:45);
    assert.ok(puzzle.failureHint);
    if(n===23){
      assert.ok(puzzle.mechanic?.kind==='triangulation');
      const m=puzzle.mechanic;
      const matches=[];
      for(let x=0;x<m.size;x++)for(let y=0;y<m.size;y++)if(triangulationSolved(m,x,y))matches.push([x,y]);
      assert.deepEqual(matches,[[4,4]]);
    }
    if(n===25){
      assert.ok(puzzle.mechanic?.kind==='route');
      const m=puzzle.mechanic;
      const solutions:string[][]=[];
      const search=(path:string[])=>{
        const r=routeProgress(m,path);
        if(!r.valid)return;
        if(routeSolved(m,path)){solutions.push(path);return;}
        const last=path[path.length-1];
        for(const e of m.passages){
          if(e.from!==last&&e.to!==last)continue;
          search([...path,e.from===last?e.to:e.from]);
        }
      };
      search([m.start]);
      assert.deepEqual(solutions,[['entry','conduit','gallery','vault','bridge','cistern','entry']]);
      assert.ok(!walk([puzzle.setsFlagOnSolve]).has(id('skirmish')));
    }
    if(n===26){
      const names=puzzle.dials[0].options;
      const perm=(remaining:string[]):string[][]=>remaining.length===0?[[]]:remaining.flatMap((name,i)=>perm(remaining.filter((_,j)=>i!==j)).map(tail=>[name,...tail]));
      const solutions=perm(names).filter(p=>{
        const at=(name:string)=>p.indexOf(name);
        return at('Cipher')-at('Anchor')===2&&at('Mirror')-at('Key')===1&&
          at('Failsafe')>at('Cipher')&&at('Bell')<at('Key')&&at('Mirror')!==5&&at('Bell')!==0;
      });
      assert.deepEqual(solutions,[['Anchor','Bell','Cipher','Key','Mirror','Failsafe']]);
      assert.deepEqual(puzzle.dials.map(d=>d.correctOption),solutions[0]);
      assert.ok(defaultPath.has(id('final-preparation'))&&defaultPath.has(id('homecoming')));
    }
  }
}
console.log('Starstone finale draft: all normal and alternate routes reach debrief, existing fights preserved, puzzle solutions verified');
