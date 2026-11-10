import {chromium} from '../.tools/qa/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {demoState} from '../core.mjs';
import {novemberPdf,novemberExtracted,novemberExpected,transactionFields} from './fixtures/november-statement.mjs';

await mkdir('test-results/november-import',{recursive:true});
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const context=await browser.newContext({viewport:{width:1440,height:1050},timezoneId:'America/Vancouver'});
const page=await context.newPage(),errors=[];
page.on('pageerror',e=>errors.push(e.message));
await page.clock.install({time:new Date('2026-11-09T12:00:00-08:00')});
const seed=demoState('2026-11-09');seed.demo=false;seed.started=true;seed.setupComplete=true;
await context.addInitScript(seed=>{
 if(!localStorage.getItem('vibelab.budget.v1'))localStorage.setItem('vibelab.budget.v1',JSON.stringify({state:seed,revision:1,cloudVersion:0,dirty:false}));
},seed);
const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('vibelab.budget.v1')).state);
const action=name=>page.locator(`[data-action="${name}"]`).filter({visible:true}).first().click();
const upload=async()=>{
 await action('import');
 await page.locator('#pdf-file').setInputFiles({name:'VibeLab_Sample_Bank_Statement_Nov_2026.pdf',mimeType:'application/pdf',buffer:novemberPdf});
 await page.getByRole('heading',{name:'Check your statement transactions'}).waitFor();
};
try{
 assert.equal((await page.goto('http://localhost:8000',{waitUntil:'networkidle'})).status(),200);
 const before=await saved();
 // Exercise production PDF.js + extractPdf directly, then the complete review UI.
 const extracted=await page.evaluate(async bytes=>{
   const {extractPdf}=await import('/pdf.mjs');const {parseStatementLines}=await import('/statement.mjs');
   const lines=await extractPdf(new File([new Uint8Array(bytes)],'original.pdf',{type:'application/pdf'}));
   return {lines,rows:parseStatementLines(lines,{currency:'CAD'})};
 },[...novemberPdf]);
 assert.deepEqual(extracted.lines,novemberExtracted,'PDF.js must reproduce the original captured geometry');
 assert.deepEqual(transactionFields(extracted.rows),novemberExpected);
 assert.ok(extracted.rows.every(r=>!r.needsReview&&r.warnings.length===0&&r.evidence.some(e=>e.includes('reconciles'))));
 await writeFile('test-results/november-import/extraction.json',JSON.stringify(extracted,null,2));
 await page.locator('[data-view=transactions]').click();await upload();
 const review=page.locator('[data-import-row]');assert.equal(await review.count(),10);
 assert.equal(await page.locator('[data-verify-row]').count(),0);
 const fields=await review.evaluateAll(rows=>rows.map(row=>['date','description','amount','type','category'].map(name=>row.querySelector(`[name=${name}]`).value)));
 assert.deepEqual(fields,novemberExpected.map(([date,description,amount,type,category])=>[date,description,(amount/100).toFixed(2),type,category]));
 assert.match(await page.locator('#import-summary').innerText(),/2,250\.00/);
 assert.match(await page.locator('#import-summary').innerText(),/1,143\.00/);
 assert.deepEqual(await saved(),before,'opening a review must not alter existing data');
 await action('save-import');assert.match(await page.locator('#form-error').innerText(),/final review confirmation/);
 assert.deepEqual(await saved(),before,'unconfirmed import must not alter existing data');
 await page.screenshot({path:'test-results/november-import/review.png',fullPage:true,animations:'disabled'});
 await page.locator('#review-confirm').check();await action('save-import');
 const after=await saved();
 assert.deepEqual(after.transactions.slice(0,before.transactions.length),before.transactions);
 assert.deepEqual(transactionFields(after.transactions.slice(before.transactions.length)),novemberExpected);
 const withoutTransactions=({transactions,...rest})=>rest;
 assert.deepEqual(withoutTransactions(after),withoutTransactions(before),'themes, rewards, goals, budgets and settings must stay unchanged');
 await page.reload({waitUntil:'networkidle'});assert.deepEqual(await saved(),after);
 await page.locator('[data-view=transactions]').click();await upload();
 assert.match(await page.locator('#import-summary-note').innerText(),/10 already recorded/);
 await page.locator('#review-confirm').check();await action('save-import');
 assert.match(await page.locator('#form-error').innerText(),/already recorded/);assert.deepEqual(await saved(),after);
 assert.deepEqual(errors,[]);
 console.log('PASS: original PDF -> PDF.js positions -> all 10 exact dates, descriptions, amounts, types and categories');
 console.log('PASS: income $2,250.00, expenses $1,143.00, closing $2,107.00; opening/closing/totals excluded');
 console.log('PASS: no unnecessary row flags; final confirmation enforced; exact saved transactions; reimport skips all 10');
 console.log('PASS: existing transactions, themes, rewards, budgets, goals and settings preserved; reload persists; no JavaScript errors');
}finally{await browser.close();}
