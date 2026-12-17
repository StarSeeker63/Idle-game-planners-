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
 const laterAccount=skillFixture().exportData
 laterAccount.stats.worlds_unlocked=4
 laterAccount.stats.workshop_array=Array(31).fill(0)
 await page.locator('#exportFile').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(laterAccount))})
 await page.getByText(/Loaded synthetic/).waitFor()
 await page.selectOption('#skillGoal','skill:3')
 await page.fill('#skillGate','4')
 await page.fill('#skillPoints','3')
 await page.click('#skillPlan')
 assert.match(await page.innerText('#skillResult'),/Swing Harder.*0 left/)
 await page.fill('#skillPoints','2')
 await page.fill('#skillGems','125')
 await page.click('#skillPlan')
 assert.match(await page.innerText('#skillResult'),/shortfall/)
 await page.fill('#skillPacks','1')
 await page.click('#skillPlan')
 assert.match(await page.innerText('#skillResult'),/Buy 1 pack for 125 gems/)
 await page.selectOption('#goalKind','skill')
 for(const [id,value] of Object.entries({highest:18,floor:16,floors:16,active:24,unattended:0,startHour:0,craftSeconds:0,switchSeconds:0,buySeconds:0,skillSeconds:2,packSeconds:4}))await page.fill('#'+id,String(value))
 for(const [id,value] of Object.entries({founder:'no',transmuter:'no',workshopUnlocked:'no',priceVariant:'wiki-floor',craftRounding:'floor'}))await page.selectOption('#'+id,value)
 await page.check('#candidate')
 await page.check('#fixedSkills')
 await page.click('#build')
 for(const input of await page.locator('#walletInputs input').all())await input.fill('0')
 await page.selectOption('[id="status:16"]','synthetic')
 await page.fill('[id="rate:16:active"]','0')
 await page.click('#run')
 await page.getByText('Plan found and replayed.',{exact:false}).waitFor({timeout:15000})
 assert.match(await page.innerText('#steps tbody'),/buySkillPack/)
 await page.selectOption('#goalKind','workshopUpgrade')
 await page.selectOption('#workshopItem','unlockExperience')
 await page.selectOption('#workshopUnlocked','yes')
 await page.fill('#workshopThrough','2')
 await page.fill('#target','1')
 assert.match(await page.innerText('#workshopBill'),/Total before balances.*Copper bars/)
 await page.check('#fixedWorkshop')
 await page.click('#build')
 for(const input of await page.locator('#walletInputs input').all())await input.fill((await input.getAttribute('id')).startsWith('card:')?'1':'1000')
 await page.selectOption('[id="status:16"]','synthetic')
 await page.fill('[id="rate:16:active"]','0')
 await page.click('#run')
 await page.getByText('Plan found and replayed.',{exact:false}).waitFor({timeout:15000})
 assert.match(await page.innerText('#steps tbody'),/unlockPlenty[\s\S]*unlockExperience/)
 await page.selectOption('#goalKind','damage')
 await page.fill('#target','107')
 await page.click('#damageInvestments summary')
 await page.check('#invest-w3Pickaxe')
 await page.fill('#investmentGate','42')
 await page.click('#build')
 for(const input of await page.locator('#walletInputs input').all()){
  const id=await input.getAttribute('id')
  await input.fill(id.startsWith('card:')?'1':/Arcusite|Phalanxite|Guardium/.test(id)?'10000000000000':'0')
 }
 await page.selectOption('[id="status:16"]','synthetic')
 await page.fill('[id="rate:16:active"]','0')
 await page.click('#run')
 await page.getByText('Plan found and replayed.',{exact:false}).waitFor({timeout:15000})
 assert.match(await page.innerText('#steps tbody'),/w3Pickaxe/)
 await page.uncheck('#invest-w3Pickaxe')
 assert.equal(await page.isHidden('#result'),true)
 await page.selectOption('#goalKind','floor')
 await page.fill('#highest','16')
 await page.fill('#target','18')
 await page.fill('#floorMultiplier','1')
 await page.fill('#initialClears','0')
 await page.selectOption('#floorRounding','ceil')
 await page.selectOption('#floorModes','active')
 await page.check('#floorGate')
 await page.click('#build')
 for(const input of await page.locator('#walletInputs input').all())await input.fill((await input.getAttribute('id')).startsWith('card:')?'1':'0')
 for(const n of [16,17,18]){
  await page.selectOption('[id="status:'+n+'"]','synthetic')
  await page.fill('[id="rate:'+n+':active"]','100')
  if(n<18)await page.fill('[id="clears:'+n+':active"]','90')
 }
 await page.click('#run')
 await page.getByText('Plan found and replayed.',{exact:false}).waitFor({timeout:15000})
 assert.match(await page.innerText('#resultMetrics'),/Highest unlocked floor\s+18/)
 assert.match(await page.innerText('#steps tbody'),/unlocked 17[\s\S]*unlocked 18/)
 await page.selectOption('#goalKind','production')
 await page.selectOption('#goalResource','Topaz.ore')
 await page.fill('#target','500')
 await page.fill('#holdHours','1')
 await page.fill('#floors','16')
 await page.click('#build')
 for(const input of await page.locator('#walletInputs input').all())await input.fill((await input.getAttribute('id')).startsWith('card:')?'1':'0')
 await page.selectOption('[id="status:16"]','synthetic')
 await page.fill('[id="rate:16:active"]','1000')
 await page.click('#run')
 await page.getByText('Plan found and replayed.',{exact:false}).waitFor({timeout:15000})
 assert.match(await page.innerText('#resultMetrics'),/Minimum per real hour\s+500/)
 assert.match(await page.innerText('#steps tbody'),/sustainProduction/)
 const {exportData,...skillConfig}=skillFixture()
 if(!await page.locator('#advanced').evaluate(x=>x.open))await page.click('#advanced summary')
 await page.fill('#config',JSON.stringify(skillConfig))
 await page.click('#useConfig')
 await page.getByRole('button',{name:'Calculate plan'}).click()
 await page.getByText('Plan found and replayed.',{exact:false}).waitFor({timeout:30000})
 assert.match(await page.innerText('#resultMetrics'),/Final skill level\s+1/)
 assert.match(await page.innerText('#steps tbody'),/combineSkillBits/)
 const generatorExport=prototypeFixture().exportData
 Object.assign(generatorExport.stats,{obelisk_level:18,coal_generation_seconds:90,coal_capacity_multi:1})
 await page.setInputFiles('#exportFile',{name:'synthetic-generator.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(generatorExport))})
 await page.selectOption('#goalKind','generatorLevel')
 assert.equal(await page.isVisible('#floorFields'),false)
 assert.equal(await page.isVisible('#build'),false)
 assert.equal(await page.inputValue('#genCycle'),'90')
 assert.equal(await page.isEditable('#genCapacity'),false)
 for(const [id,n] of Object.entries({genLevel:5,target:7,genCoal:50,genGems:105,genFuel:0,
  genExtra:150,genSpeed:1,genSeconds:0,active:24,unattended:0,startHour:0,horizon:12}))await page.fill('#'+id,String(n))
 for(const [id,v] of Object.entries({genDiscount:'no',founder:'no',genModes:'all',genModel:'source-cycle-fluid'}))await page.selectOption('#'+id,v)
 await page.check('#genConfirm')
 assert.match(await page.innerText('#genTotals'),/Total Fuel\s+21/)
 assert.match(await page.innerText('#genTotals'),/Gems to spend\s+105/)
 await page.click('#run')
 await page.getByText('Plan found and replayed.',{exact:false}).waitFor({timeout:15000})
 assert.match(await page.innerText('#resultMetrics'),/Final generator level\s+7/)
 assert.match(await page.innerText('#resultMetrics'),/Best real hours\s+4\.5/)
 assert.match(await page.innerText('#steps tbody'),/level 6[\s\S]*level 7/)
 await page.fill('#target','13')
 assert.equal(await page.isVisible('#result'),false)
 assert.match(await page.innerText('#genPreview'),/Missing generator Fuel price for level 11/)
 await page.click('#run')
 await page.locator('#resultEvidence').filter({hasText:/Missing generator Fuel price for level 11/}).waitFor({timeout:5000})
 await page.click('#clear')
 assert.equal(await page.inputValue('#genLevel'),'')
 assert.equal(await page.inputValue('#genCycle'),'')
 assert.equal(await page.isChecked('#genConfirm'),false)
 await page.click('#generatorDemo')
 await page.click('#run')
 await page.getByText('Plan found and replayed.',{exact:false}).waitFor({timeout:15000})
 assert.match(await page.innerText('#resultMetrics'),/Final generator level\s+7/)
 await page.click('#coalOptions summary')
 for(const [id,n] of Object.entries({genLevel:19,target:20,genCoal:500,genGems:7475,genProductionLevel:0,
  depth:20,width:40,horizon:110,budget:6000}))await page.fill('#'+id,String(n))
 await page.click('#run')
 await page.getByText('Plan found and replayed.',{exact:false}).waitFor({timeout:15000})
 assert.match(await page.innerText('#steps tbody'),/Coal Production level 1/)
 assert.match(await page.innerText('#resultMetrics'),/Final generator level\s+20/)
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))
 await page.click('#clear')
 assert.equal(await page.inputValue('#genProductionLevel'),'')
 await page.click('#coalDemo')
 assert.equal(await page.inputValue('#coalItem'),'coalCapacity')
 assert.equal(await page.isVisible('#genCapacityLevel'),false)
 assert.equal(await page.isVisible('#coalOwned'),true)
 assert.equal(await page.inputValue('#keepCoal'),'100')
 assert.match(await page.innerText('#genTotals'),/Coal for ranks\s+3,000/)
 assert.match(await page.innerText('#genTotals'),/Coal to earn\s+3,300/)
 assert.match(await page.innerText('#genPreview'),/Generator level 5/)
 await page.fill('#keepFuel','2')
 assert.match(await page.innerText('#genPreview'),/reserve exceeds/)
 await page.fill('#keepFuel','1')
 await page.click('#run')
 await page.getByText('Plan found and replayed.',{exact:false}).waitFor({timeout:15000})
 assert.match(await page.innerText('#resultMetrics'),/Coal Capacity rank\s+2/)
 assert.match(await page.innerText('#resultEvidence'),/costs:7850:22/)
 assert.match(await page.innerText('#steps tbody'),/generator level 5[\s\S]*Coal Capacity level 1[\s\S]*Coal Capacity level 2/)
 assert.equal(await page.locator('#coalItem option').count(),16)
 await page.selectOption('#coalItem','droneXP')
 assert.equal(await page.inputValue('#coalOwned'),'')
 assert.equal(await page.isVisible('#result'),false)
 await page.fill('#genLevel','10')
 await page.fill('#target','1')
 await page.fill('#coalOwned','0')
 assert.match(await page.innerText('#genPreview'),/Missing generator Fuel price for level 11/)
 await page.click('#run')
 await page.locator('#resultEvidence').filter({hasText:/Missing generator Fuel price for level 11/}).waitFor({timeout:5000})
 await page.selectOption('#coalItem','suitUpgradeCap')
 assert.equal(await page.isVisible('#suitCap'),true)
 await page.fill('#genLevel','15')
 await page.fill('#target','3')
 await page.fill('#coalOwned','2')
 assert.match(await page.innerText('#genPreview'),/Confirm the available/)
 await page.fill('#suitCap','3')
 assert.match(await page.innerText('#genTotals'),/Coal for ranks\s+37,500/)
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))
 await page.click('#clear')
 for(const field of ['coalOwned','suitCap','keepCoal','keepGems','keepFuel'])assert.equal(await page.inputValue('#'+field),'')
 await page.click('#freebieDemo')
 assert.equal(await page.isChecked('#useFreebies'),true)
 assert.equal(await page.locator('#packCap').isEditable(),false)
 assert.equal(await page.inputValue('#packCooldown'),'600')
 assert.match(await page.innerText('#genTotals'),/New packs needed\s+3/)
 await page.click('#run')
 await page.locator('#resultMetrics').filter({hasText:/Gems collected\s*20/}).waitFor({timeout:7000})
 assert.match(await page.innerText('#resultMetrics'),/Best time\s+25 min 5 s/)
 assert.match(await page.innerText('#steps tbody'),/25 min[\s\S]*Claim 4 banked packs for 20 Gems\s+3 s[\s\S]*\+20 Gems[\s\S]*25 min 5 s/)
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))
 await page.selectOption('#packClock','banked-only')
 assert.equal(await page.isVisible('#packTiming'),false)
 assert.equal(await page.isVisible('#result'),false)
 assert.match(await page.innerText('#genPreview'),/short by 15 Gems/)
 await page.click('#run')
 await page.locator('#resultEvidence').filter({hasText:/15 more Gems/}).waitFor({timeout:5000})
 await page.fill('#packBanked','4')
 await page.click('#run')
 await page.locator('#steps tbody').filter({hasText:/Claim 4 banked packs/}).waitFor({timeout:5000})
 assert.equal(await page.locator('#steps tbody tr').count(),3)
 await page.uncheck('#useFreebies')
 assert.equal(await page.isVisible('#freebieSetup'),false)
 assert.match(await page.innerText('#genPreview'),/Short by 20 Gems/)
 await page.click('#run')
 await page.locator('#resultEvidence').filter({hasText:/20 more Gems/}).waitFor({timeout:5000})
 await page.click('#clear')
 for(const id of ['packBanked','packClock','packGems','packClaim','packCap','packCooldown','packProgress','packModes'])assert.equal(await page.inputValue('#'+id),'')
 assert.equal(await page.isChecked('#useFreebies'),false)
 await page.click('#coalDemo')
 await page.fill('#genGems','5')
 await page.check('#useFreebies')
 await page.selectOption('#packClock','game-seconds')
 assert.equal(await page.locator('#packCap').isEditable(),true)
 await page.selectOption('#packModes','all')
 for(const [key,value] of Object.entries({packBanked:0,packGems:5,packCooldown:600,packCap:3,packProgress:0,packClaim:2}))await page.fill('#'+key,String(value))
 assert.match(await page.innerText('#genTotals'),/New packs needed\s+6/)
 await page.click('#run')
 await page.locator('#resultMetrics').filter({hasText:/Coal Capacity rank\s*2/}).waitFor({timeout:7000})
 assert.match(await page.innerText('#steps tbody'),/Claim [1-3] banked pack[\s\S]*generator level 5[\s\S]*Coal Capacity level 2/)
 await page.click('#clear')
 assert.equal(await page.isChecked('#useFreebies'),false)
 assert.equal(await page.innerText('#skillResult'),'')
 assert.equal(await page.inputValue('#skillPoints'),'')
 assert.equal(await page.inputValue('#skillGems'),'')
 assert.equal(await page.inputValue('#skillPacks'),'0')
 assert.equal(errors.length,0,errors.join('\n'));
 console.log('Experimental browser: demo, local worker, calibrated config replay, generator acquisition, Coal gates and reserves, optional Freebie claims, mobile viewport, clearing account and missing-input status passed');
}finally{await browser.close()}
