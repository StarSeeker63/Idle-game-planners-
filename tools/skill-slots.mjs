import {skills} from './catalog.mjs'
import {writeFileSync} from 'node:fs'
const rows=skills().filter(x=>x.labelMatch).map(x=>[x.guideCandidate.index,x.id,x.name,x.cap,x.guideCandidate.line])
writeFileSync('skill-slots.js','// Generated from pages 9167 and 9931. See wiki/NOTICE.md for attribution and license.\nexport default '+JSON.stringify(rows)+'\n')
