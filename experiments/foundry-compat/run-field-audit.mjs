import {writeFileSync} from 'node:fs';
import {readFieldAudit} from './modifier-fields.mjs';

const args=process.argv.slice(2);
if(args.length!==2)throw Error('Usage: node experiments/foundry-compat/run-field-audit.mjs <archive-dir> <new-report.json>');
const report=readFieldAudit(args[0]);
writeFileSync(args[1],JSON.stringify(report,null,2)+'\n',{flag:'wx'});
const top=m=>Object.fromEntries(Object.entries(m).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,20));
const {audit}=report;
console.log(JSON.stringify({scope:report.scope,revision:report.revision,
 activeFlatOccurrences:audit.activeFlatOccurrences,recovered:audit.recovered,regressed:audit.regressed,
 distinctRecoveredRoots:audit.distinctRecoveredRoots,distinctRecoveredLowRoots:audit.distinctRecoveredLowRoots,
 extraFieldCounts:top(audit.extraFieldCounts),extraFieldPatterns:top(audit.extraFieldPatterns),
 extraFieldValueShapes:top(audit.extraFieldValueShapes),explicitDefaultsRemoved:audit.explicitDefaultsRemoved,
 recoveredFieldCounts:audit.recoveredFieldCounts,transitions:audit.transitions,remainingBlockers:report.profile.flatBlockers},null,2));
