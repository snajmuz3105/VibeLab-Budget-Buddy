import {chromium} from '../.tools/qa/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {demoState} from '../core.mjs';
import {canadianStatement,makeStatementPdf,debitHeader,bankRow,row,signedHeader,signedRow} from './fixtures/statements.mjs';
await mkdir('test-results/worlds',{recursive:true});
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const context=await browser.newContext({viewport:{width:1440,height:1050},timezoneId:'America/Vancouver'});
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.clock.install({time:new Date('2026-11-05T12:00:00-08:00')});
const seed=demoState('2026-11-05');seed.demo=false;seed.started=true;seed.setupComplete=true;delete seed.hiddenMetrics;seed.rewards.push({id:'synthetic-theme-funds',coins:300,label:'Synthetic test funds'});
await context.addInitScript(seed=>{if(!localStorage.getItem('vibelab.budget.v1'))localStorage.setItem('vibelab.budget.v1',JSON.stringify({state:seed,revision:1,cloudVersion:0,dirty:false}));},seed);
const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('vibelab.budget.v1')).state);
const financial=s=>JSON.stringify({profile:s.profile,transactions:s.transactions,budgets:s.budgets,goals:s.goals,rewards:s.rewards});
const action=name=>page.locator(`[data-action="${name}"]`).filter({visible:true}).first().click();
const upload=async(buffer,name='synthetic.pdf')=>{await action('import');await page.locator('#pdf-file').setInputFiles({name,mimeType:'application/pdf',buffer});await page.getByRole('heading',{name:'Check your statement transactions'}).waitFor();};
const confirmImport=async()=>{await page.locator('#review-confirm').check();await action('save-import');};
function colour(value){const parts=value.match(/[\d.]+/g).map(Number);return value.startsWith('color(')?parts.slice(0,3).map(x=>x*255):parts.slice(0,3);}
function contrast(a,b){const luminance=x=>colour(x).map(c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;}).reduce((n,c,i)=>n+c*[.2126,.7152,.0722][i],0);const [x,y]=[luminance(a),luminance(b)].sort((a,b)=>b-a);return (x+.05)/(y+.05);}
try{
 const response=await page.goto('http://localhost:8000',{waitUntil:'networkidle'});assert.equal(response.status(),200);assert.equal(await page.title(),"Mario's Budget · Your budget adventure");
 const original=financial(await saved()),backgrounds=new Set();let expectedCoins=350;
 for(const [theme,price] of [['kingdom',0],['underwater',50],['desert',100],['castle',150]]){
   await page.locator('[data-view=shop]').click();const before=JSON.stringify(await saved());
   await page.locator(`[data-action="preview-theme"][data-id="${theme}"]`).click();assert.equal(await page.locator(`.world-preview-shell[data-preview="${theme}"]`).count(),1);assert.equal(JSON.stringify(await saved()),before,'preview must not alter saved state');await page.getByRole('button',{name:'Done',exact:true}).click();
   if(price){await page.locator(`[data-action="theme"][data-id="${theme}"]`).click();await page.locator('#confirm-action').click();expectedCoins-=price;}
   assert.equal(await page.locator('body').getAttribute('data-theme'),theme);assert.equal(await page.locator('#coin-total').innerText(),String(expectedCoins));assert.equal(financial(await saved()),original,'financial data/reward history preserved');
   await page.locator('[data-view=dashboard]').click();assert.equal(await page.locator(`#view .adventure-banner .scene-${theme}`).count(),1);
   await page.emulateMedia({reducedMotion:'no-preference'});
   assert.ok(await page.locator('#view .world-scene').evaluateAll(scenes=>scenes.flatMap(s=>[...s.querySelectorAll('*')]).some(el=>getComputedStyle(el).animationName!=='none')));
   await page.emulateMedia({reducedMotion:'reduce'});
   await page.waitForTimeout(50);
   backgrounds.add(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor));
   for(const [fg,bg] of [['.metric-value','.metric'],['.panel-subtitle','.panel'],['.nav-item.active','.nav-item.active'],['.level-card strong','.level-card']]){const colours=await page.evaluate(([fg,bg])=>[getComputedStyle(document.querySelector(fg)).color,getComputedStyle(document.querySelector(bg)).backgroundColor],[fg,bg]);assert.ok(contrast(...colours)>=4.5,`${theme} contrast ${fg}: ${contrast(...colours)} ${JSON.stringify(colours)}`);}
   await page.screenshot({path:`test-results/worlds/${theme}-desktop.png`,animations:'disabled'});
   await action('transaction');const colours=await page.locator('#modal-form input[name=amount]').evaluate(el=>[getComputedStyle(el).color,getComputedStyle(el).backgroundColor]);assert.ok(contrast(...colours)>=4.5);await page.getByRole('button',{name:'Cancel',exact:true}).click();
   await page.setViewportSize({width:390,height:844});
   for(const view of ['dashboard','transactions','budgets','goals','shop']){await page.locator(`[data-view=${view}]`).click();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${theme}/${view} mobile overflow`);}
   await page.locator('[data-view=dashboard]').click();await page.screenshot({path:`test-results/worlds/${theme}-mobile.png`,animations:'disabled'});await page.setViewportSize({width:1440,height:1050});
 }
 assert.equal(backgrounds.size,4);const purchases=(await saved()).purchases;assert.equal(purchases.length,3);
 for(const theme of ['kingdom','underwater','desert','castle']){await page.locator('[data-view=shop]').click();await page.locator(`[data-action="theme"][data-id="${theme}"]`).click();assert.equal(await page.locator('#coin-total').innerText(),'50');}
 await page.reload({waitUntil:'networkidle'});assert.equal(await page.locator('body').getAttribute('data-theme'),'castle');assert.deepEqual((await saved()).purchases,purchases);assert.equal(financial(await saved()),original);
 await page.emulateMedia({reducedMotion:'reduce'});await page.locator('[data-view=dashboard]').click();assert.ok(await page.locator('.world-scene').evaluateAll(scenes=>scenes.flatMap(s=>[...s.querySelectorAll('*')]).every(el=>getComputedStyle(el).animationName==='none')));await page.emulateMedia({reducedMotion:'no-preference'});
 console.log('PASS: all four worlds distinct, accurate/free previews, one-time purchases, persistence, old-data compatibility, readable contrast, reduced motion, desktop/mobile layouts');
 await page.locator('[data-view=transactions]').click();await upload(makeStatementPdf(canadianStatement));assert.equal(await page.locator('[data-import-row]').count(),8);assert.equal(await page.locator('[data-verify-row]').count(),0);
 assert.deepEqual(await page.locator('[data-import-row] input[name=amount]').evaluateAll(inputs=>inputs.map(i=>i.value)),['65.25','38.40','54.10','45.00','1500.00','25.00','3.50','3.50']);
 assert.match(await page.locator('#import-summary').innerText(),/1,525\.00/);assert.match(await page.locator('#import-summary').innerText(),/209\.75/);
 const count=(await saved()).transactions.length;await action('save-import');assert.match(await page.locator('#form-error').innerText(),/final review confirmation/);assert.equal((await saved()).transactions.length,count);
 await page.screenshot({path:'test-results/worlds/pdf-review.png',animations:'disabled'});await confirmImport();assert.equal((await saved()).transactions.length,count+8);assert.equal((await saved()).transactions.filter(t=>t.description==='TRANSIT FARE').length,2);
 await page.locator('[data-view=dashboard]').click();assert.match(await page.locator('.metrics').innerText(),/3,525\.00/);assert.match(await page.locator('.metrics').innerText(),/709\.75/);assert.match(await page.locator('.metrics').innerText(),/2,815\.25/);
 await page.locator('[data-view=transactions]').click();await upload(makeStatementPdf(canadianStatement));assert.match(await page.locator('#import-summary-note').innerText(),/8 already recorded/);await confirmImport();assert.match(await page.locator('#form-error').innerText(),/already recorded/);assert.equal((await saved()).transactions.length,count+8);await page.getByRole('button',{name:'Cancel import'}).click();
 console.log('PASS: real column-position extraction, exact CAD amounts, category/direction suggestions, totals, confirmation, duplicates/repeated purchases, dashboard updates');
 // Full-line text intentionally lacks trustworthy column geometry.
 await upload(makeStatementPdf(['VibeLab synthetic CAD','02/11/2026 UNCLEAR SHOPPING 65.25 2244.50']));
 const draft=page.locator('[data-import-row]');assert.equal(await draft.locator('[name=amount]').inputValue(),'');assert.equal(await draft.locator('[name=type]').inputValue(),'');assert.equal(await draft.locator('[name=date]').inputValue(),'');
 await draft.locator('[name=description]').fill('Verified synthetic purchase');await page.locator('#date-order').selectOption('DMY');await action('reparse');assert.equal(await draft.locator('[name=date]').inputValue(),'2026-11-02');assert.equal(await draft.locator('[name=description]').inputValue(),'Verified synthetic purchase');
 await draft.locator('[name=amount]').fill('65.25');await draft.locator('[name=type]').selectOption('expense');await confirmImport();assert.match(await page.locator('#form-error').innerText(),/Verify the flagged row/);assert.equal((await saved()).transactions.length,count+8);
 await page.locator('[data-verify-row]').check();await page.locator('#review-confirm').check();await draft.locator('[name=amount]').fill('65.26');assert.equal(await page.locator('#review-confirm').isChecked(),false);assert.equal(await page.locator('[data-verify-row]').isChecked(),false);
 await draft.locator('[name=amount]').fill('65.25');await page.locator('[data-verify-row]').check();await confirmImport();assert.equal((await saved()).transactions.length,count+9);
 // A mapped amount with inconsistent reconciliation is still blocked until checked.
 await upload(makeStatementPdf([debitHeader,bankRow('2026-11-01','Opening balance','','','100.00'),bankRow('2026-11-02','Mismatch purchase','40.00','','70.00')]));assert.equal(await page.locator('[data-import-row] [name=amount]').inputValue(),'40.00');assert.match(await page.locator('.review-warnings').innerText(),/does not reconcile/);await confirmImport();assert.match(await page.locator('#form-error').innerText(),/Verify the flagged row/);await page.getByRole('button',{name:'Cancel import'}).click();
 await upload(makeStatementPdf([signedHeader,signedRow('2026-11-03','Signed grocery','-12.35','100.00'),signedRow('2026-11-04','Signed refund','+5.25','105.25')]));assert.equal(await page.locator('[data-verify-row]').count(),0);await confirmImport();assert.equal((await saved()).transactions.length,count+11);
 console.log('PASS: ambiguity requires row verification, date confirmation preserves other edits, edits revoke confirmation, balance mismatches stay blocked, signed-column refunds');
 await upload(makeStatementPdf(['Synthetic CAD statement','2026-11-05 Unused row -1.00']));await page.locator('[data-import-row] [name=selected]').uncheck();await action('add-review-row');
 let manual=page.locator('[data-import-row]').nth(1);await manual.locator('[name=date]').fill('2026-11-05');await manual.locator('[name=description]').fill('Manual exact cents');await manual.locator('[name=type]').selectOption('expense');await manual.locator('[name=amount]').fill('1.005');await page.locator('[data-verify-row]').check();await confirmImport();assert.match(await page.locator('#form-error').innerText(),/two decimal places/);
 await action('add-review-row');assert.equal(await manual.locator('[name=amount]').inputValue(),'1.005','invalid draft must never be rounded while adding another row');await page.locator('[data-import-row]').nth(2).locator('[name=selected]').uncheck();await manual.locator('[name=amount]').fill('1.01');await page.locator('[data-verify-row]').first().check();await confirmImport();assert.equal((await saved()).transactions.at(-1).amount,101);
 console.log('PASS: manual additions retain exact drafts, reject excess decimal places, and save only verified exact-cent amounts');

 assert.deepEqual(errors,[]);console.log('PASS: no browser JavaScript errors');
}finally{await browser.close();}
