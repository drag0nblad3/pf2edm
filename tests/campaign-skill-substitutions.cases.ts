import assert from 'node:assert/strict';
import type {ExplorationHotspot,DialogueOption} from '../src/types/pf2e';
import {createStarterRoster} from '../src/data/characterBuilder/iconics/roster/starter';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {resolveExplorationCheck,resolveExplorationAttempt,resolveDialogueCheck,resolveDialogueAttempt} from '../src/lib/campaignExploration';
import {ownedToolkit} from '../src/lib/equipmentToolkits';
import {ensureCharacterInventory} from '../src/lib/inventorySynthesis';
import {authoredSkillChoices} from '../src/lib/rules/exploration/authoredSkillActions';

const base=createStarterRoster(1).find(p=>p.id==='iconic-merisiel')!;
const speaker={...base,level:2,skills:{...base.skills,deception:{profRank:4 as const,modifier:11},diplomacy:{profRank:4 as const,modifier:7}},feats:[classifyImportedFeat('Half-Truths','Skill',2)]};
const request:DialogueOption={id:'request',label:'Request passage',skill:'diplomacy',checkAction:'request',dc:20,outcomes:{success:'Allowed',failure:'Refused'}};
assert.equal(resolveDialogueCheck(request,[speaker],'auto')?.label,'Deception · Request');
assert.equal(resolveDialogueAttempt(request,[speaker],'auto',()=>10)?.succeeded,true);
assert.equal(resolveDialogueCheck(request,[{...speaker,feats:[]}],'auto')?.label,'Diplomacy · Request');
assert.equal(resolveDialogueCheck(request,[{...speaker,skills:{...speaker.skills,diplomacy:{profRank:2,modifier:7}}}],'auto')?.label,'Diplomacy · Request');
assert.equal(resolveDialogueCheck({...request,checkAction:'make-impression'},[speaker],'auto')?.label,'Diplomacy · Make an Impression');

const lock:ExplorationHotspot={id:'lock',label:'Lock',description:'Open the door',skill:'thievery',checkAction:'pick-a-lock',dc:22,outcomes:{success:'Open',failure:'Locked'}};
const mechanic={...base,level:7,skills:{...base.skills,crafting:{profRank:6 as const,modifier:15},thievery:{profRank:0 as const,modifier:2}},feats:[classifyImportedFeat('Expert Disassembly','Skill',7)]};
const kit=ownedToolkit([mechanic],'thievery')!;
assert.ok(kit);
assert.equal(resolveExplorationCheck(lock,[mechanic],'auto')?.label,'Crafting · Pick a Lock');
assert.equal(resolveExplorationCheck({...lock,checkAction:'disable-a-device'},[mechanic],'auto')?.label,'Crafting · Disable a Device');
assert.equal(resolveExplorationAttempt(lock,resolveExplorationCheck(lock,[mechanic],'auto'),()=>10)?.succeeded,true);
assert.equal(resolveExplorationCheck(lock,[{...mechanic,skills:{...mechanic.skills,crafting:{profRank:4,modifier:15}}}],'auto'),undefined);
const dropped={...mechanic,inventory:ensureCharacterInventory(mechanic).map(i=>i.id===kit.itemId?{...i,carryState:'dropped' as const}:i)};
assert.equal(resolveExplorationCheck(lock,[dropped],'auto'),undefined);

const writing:ExplorationHotspot={id:'writing',label:'Decipher the letter',description:'Read the cipher',skill:'society',checkAction:'decipher-writing',dc:25,outcomes:{success:'Read',failure:'Unclear',criticalFailure:'Misread'}};
const reader={...base,level:4,skills:{...base.skills,society:{profRank:2 as const,modifier:4},occultism:{profRank:4 as const,modifier:10},religion:{profRank:2 as const,modifier:5}},feats:[classifyImportedFeat('Text Decoder','Skill',4)]};
assert.deepEqual(authoredSkillChoices(writing,reader,undefined),['society','occultism','religion']);
assert.equal(resolveExplorationCheck(writing,[reader],'auto')?.label,'Occultism · Decipher Writing');
assert.equal(resolveExplorationAttempt(writing,resolveExplorationCheck(writing,[reader],'auto'),()=>1)?.narrative,'Unclear');
assert.equal(resolveExplorationAttempt(writing,resolveExplorationCheck(writing,[{...reader,feats:[]}],'auto'),()=>1)?.narrative,'Misread');
assert.deepEqual(authoredSkillChoices({...writing,skill:'occultism'},reader,undefined),['occultism','religion']);

const acrobat={...base,level:1,skills:{...base.skills,acrobatics:{profRank:2 as const,modifier:7},performance:{profRank:2 as const,modifier:3}},feats:[classifyImportedFeat('Acrobatic Performer','Skill',1)]};
const show:ExplorationHotspot={id:'show',label:'Perform',description:'Impress the crowd',checkAction:'perform',skill:'performance',dc:18,outcomes:{success:'Applause',failure:'Silence'}};
assert.equal(resolveExplorationCheck(show,[acrobat],'auto')?.label,'Acrobatics · Perform');
assert.equal(resolveExplorationCheck(show,[acrobat],'auto')?.modifier,8);
assert.equal(resolveExplorationAttempt(show,resolveExplorationCheck(show,[acrobat],'auto'),()=>10)?.succeeded,true);
const untrainedPerformance={...acrobat,skills:{...acrobat.skills,performance:{profRank:0 as const,modifier:1}}};
assert.equal(resolveExplorationCheck(show,[untrainedPerformance],'auto')?.modifier,7);
assert.equal(resolveExplorationCheck({...show,skill:'acrobatics',checkAction:undefined},[acrobat],'auto')?.modifier,7);
const shameless={...speaker,level:7,skills:{...speaker.skills,diplomacy:{profRank:6 as const,modifier:12}},feats:[classifyImportedFeat('Shameless Request','Skill',7)]};
const riskyRequest={...request,dc:30,outcomes:{success:'Allowed',failure:'Refused',criticalFailure:'Angered'}};
assert.equal(resolveDialogueAttempt(riskyRequest,[shameless],'auto',()=>1)?.narrative,'Refused');
assert.equal(resolveDialogueAttempt(riskyRequest,[{...shameless,feats:[]}],'auto',()=>1)?.narrative,'Angered');
