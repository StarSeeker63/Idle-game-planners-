import {readFileSync} from 'node:fs';
import {auditObservation,measuredProfile} from '../observation-model.js';
const [path,options]=process.argv.slice(2);
if(!path){console.error('Usage: node tools/calibrate-account.mjs local-observation.json [local-profile-options.json]');process.exitCode=1}
else {const o=JSON.parse(readFileSync(path,'utf8'));console.log(JSON.stringify(options?measuredProfile(o,JSON.parse(readFileSync(options,'utf8'))):auditObservation(o),null,2))}
