import assert from 'node:assert/strict';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {COMMANDER_TACTICS,EXPERT_TACTICIAN,ownedCommanderTacticNames} from '../src/lib/commanderTactics';

{
 const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Commander',1));
 const names=ownedCommanderTacticNames(pc);
 assert.equal(names.length,5);
 const parent=pc.feats.find(f=>f.publishedFeatSourceId===COMMANDER_TACTICS&&f.id.startsWith('class-edge:'))!;
 assert.ok(parent);
 const tactic=pc.feats.find(f=>f.id===parent.id+':grant:'+f.publishedFeatSourceId&&f.publishedFeatSourceId?.startsWith('actions:')&&names.includes(f.name))!;
 assert.ok(tactic);
 const project=(feats:typeof pc.feats)=>ownedCommanderTacticNames({...pc,feats});
 assert.equal(project([...pc.feats,tactic]).includes(tactic.name),false);
 assert.equal(project(pc.feats.map(f=>f.id===tactic.id?{...f,actions:'passive'}:f)).includes(tactic.name),false);
 assert.equal(project(pc.feats.map(f=>f.id===tactic.id?{...f,level:7}:f)).includes(tactic.name),false);
 assert.deepEqual(project(pc.feats.filter(f=>f.publishedFeatSourceId!==COMMANDER_TACTICS)),[]);
}
{
 const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Commander',7));
 assert.equal(ownedCommanderTacticNames(pc).length,7);
 const seek=pc.feats.find(f=>f.publishedFeatSourceId==='actions:h3NqgU6MEEF7mgzH');
 assert.equal(seek?.sourceBook,"Pathfinder #223: Hell's Destiny");
 assert.ok(ownedCommanderTacticNames(pc).includes('Seek and Destroy'));
 const noExpert={...pc,feats:pc.feats.filter(f=>f.publishedFeatSourceId!==EXPERT_TACTICIAN)};
 assert.equal(ownedCommanderTacticNames(noExpert).length,5);
}
