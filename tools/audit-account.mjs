import {readFileSync} from 'node:fs';
import {importAccount} from '../account-import.js';
const [path]=process.argv.slice(2);
if(!path){console.error('Usage: node tools/audit-account.mjs private-export.json');process.exitCode=1}
else{
 const a=importAccount(JSON.parse(readFileSync(path,'utf8')));
 // No raw values, raw export, or player identifiers in this coverage report.
 console.log(JSON.stringify({version:a.version,versionStatus:a.versionStatus,summary:a.summary,issues:a.issues,fields:a.coverage,arraySlots:a.arrayCoverage},null,2));
}
