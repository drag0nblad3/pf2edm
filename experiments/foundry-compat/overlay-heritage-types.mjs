// Disposable current-main overlay: only the two optional pilot fields.
import fs from 'node:fs';
const file=process.argv[2];
if(!file)throw Error('Expected disposable types file');
let text=fs.readFileSync(file,'utf8');
const edits=[
 ["export interface CharacterSheet {\n  id: string;","export interface CharacterSheet {\n  /** Confirmed Skilled Human choice on freshly built sheets. */\n  heritageSkillChoice?: SkillKey;\n  id: string;"],
 ["export interface Combatant {\n  id: string;","export interface Combatant {\n  id: string;\n  /** Reviewed encounter-local heritage identity; absent in legacy checkpoints. */\n  foundryHeritageId?: string;"]
];
if(/\b(?:heritageSkillChoice|foundryHeritageId)\??:/.test(text))throw Error('Main already defines pilot fields');
for(const [before,after] of edits){
 if(text.split(before).length!==2)throw Error('Main type changed: '+before);
 text=text.replace(before,after);
}
fs.writeFileSync(file,text);
console.log('Applied two optional heritage fields without disturbing main types');
