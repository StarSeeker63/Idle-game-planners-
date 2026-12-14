import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {prototypeFixture,skillFixture} from '../prototype-fixture.js';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:8000/experimental.html');
 await page.getByRole('button',{name:'Load fictional demo'}).click();
 await page.getByRole('button',{name:'Calculate plan'}).click();
 await page.getByText('Plan found and replayed.',{exact:false}).waitFor({timeout:30000});
 assert.match(await page.locator('#resultMetrics').innerText(),/2\.02/);
 assert.ok(await page.locator('#steps tbody tr').count()>0);
 await page.getByRole('button',{name:'Create blank observation template'}).click();
 const template=JSON.parse(await page.locator('#obsData').inputValue());
 assert.equal(template.realHours,null);assert.equal(template.constantConditions,false);
 assert.ok(Object.values(template.wallet.after).every(x=>x===null));
 const f=prototypeFixture(),zero=Object.fromEntries(f.scenario.resourceScope.map(k=>[k,0]));
 await page.locator('#obsData').fill(JSON.stringify({...template,conditionId:'synthetic-browser-observation',realHours:1,constantConditions:true,wallet:{before:zero,after:{...zero,'Topaz.ore':500,'Obsidian.ore':500},adjustments:zero}}));
 await page.locator('#obsTolerance').fill('0');
 await page.getByRole('button',{name:'Audit observation'}).click();assert.match(await page.locator('#obsStatus').innerText(),/Observation audited/);
 await page.getByRole('button',{name:'Prepare calibrated configuration'}).click();assert.match(await page.locator('#obsStatus').innerText(),/Calibrated configuration prepared/);
 const c=JSON.parse(await page.locator('#config').inputValue());assert.equal(c.scenario.profiles[16].find(r=>r.mode==='active').status,'measured');
 await page.getByRole('button',{name:'Use advanced configuration'}).click();
 await page.getByRole('button',{name:'Calculate plan'}).click();
 await page.getByText('Plan found and replayed.',{exact:false}).waitFor({timeout:30000});
 await page.getByRole('button',{name:'Load fictional demo'}).click();
 await page.locator('#goalKind').selectOption('obelisk');
 assert.equal(await page.locator('#combatFields').isVisible(),true);
 await page.locator('#target').fill('11');
 for(const [id,value] of Object.entries({combatHP:100,combatArmor:50,combatReady:0,combatDuration:30,combatAttack:1,combatCooldown:1200,combatClock:1,combatCooldownClock:1}))await page.locator('#'+id).fill(String(value));
 for(let i=0;i<4;i++){await page.locator('#combatChance'+i).fill('0');await page.locator('#combatMulti'+i).fill('1');}
 await page.locator('#combatConvention').check();
 await page.getByRole('button',{name:'Prepare relevant inputs'}).click();
 for(const k of f.scenario.resourceScope)await page.locator('[id="wallet:'+k+'"]').fill('0');
 for(const k of Object.keys(f.scenario.barCards))await page.locator('[id="card:'+k+'"]').fill('1');
 for(const floor of f.scenario.accessibleFloors){await page.locator('[id="status:'+floor+'"]').selectOption('synthetic');await page.locator('[id="rate:'+floor+':active"]').fill('1000');}
 await page.getByRole('button',{name:'Calculate plan'}).click();
 await page.getByText('Plan found and replayed.',{exact:false}).waitFor({timeout:30000});
 assert.match(await page.locator('#resultMetrics').innerText(),/Expected remaining HP[\s]+0/);
 assert.match(await page.locator('#steps tbody').innerText(),/fight/);
 await page.locator('#combatHP').fill('200');assert.equal(await page.locator('#result').isHidden(),true);
 await page.setViewportSize({width:390,height:844});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.getByRole('button',{name:'Clear account'}).click();
 assert.equal(await page.locator('#result').isHidden(),true);assert.equal(await page.locator('#obsData').inputValue(),'');
 await page.getByRole('button',{name:'Calculate plan'}).click();
 assert.match(await page.locator('#status').innerText(),/Load an account first/);
 await page.locator('#exportFile').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(skillFixture().exportData))})
 await page.getByText(/Loaded synthetic/).waitFor()
 await page.selectOption('#skillGoal','skill:3')
 await page.fill('#skillGate','4')
 await page.fill('#skillPoints','3')
 await page.click('#skillPlan')
 assert.match(await page.innerText('#skillResult'),/Swing Harder.*0 left/)
 const {exportData,...skillConfig}=skillFixture()
 if(!await page.locator('#advanced').evaluate(x=>x.open))await page.click('#advanced summary')
 await page.fill('#config',JSON.stringify(skillConfig))
 await page.click('#useConfig')
 await page.getByRole('button',{name:'Calculate plan'}).click()
 await page.getByText('Plan found and replayed.',{exact:false}).waitFor({timeout:30000})
 assert.match(await page.innerText('#resultMetrics'),/Final skill level\s+1/)
 assert.match(await page.innerText('#steps tbody'),/combineSkillBits/)
 await page.click('#clear')
 assert.equal(await page.innerText('#skillResult'),'')
 assert.equal(await page.inputValue('#skillPoints'),'')
 assert.equal(errors.length,0,errors.join('\n'));
 console.log('Experimental browser: demo, local worker, calibrated config replay, mobile viewport, clearing account and missing-input status passed');
}finally{await browser.close()}
