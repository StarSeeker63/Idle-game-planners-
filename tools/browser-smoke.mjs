import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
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
 await page.setViewportSize({width:390,height:844});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.getByRole('button',{name:'Clear account'}).click();
 assert.equal(await page.locator('#result').isHidden(),true);
 await page.getByRole('button',{name:'Calculate plan'}).click();
 assert.match(await page.locator('#status').innerText(),/Load an account first/);
 assert.equal(errors.length,0,errors.join('\n'));
 console.log('Experimental browser: demo, local worker, mobile viewport, clearing account and missing-input status passed');
}finally{await browser.close()}
