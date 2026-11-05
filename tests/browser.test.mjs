import {chromium} from '../.tools/qa/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
await mkdir('test-results',{recursive:true});
function makePdf(lines){
 const escape=t=>t.replace(/[()\\]/g,'\\$&');
 const stream=`BT /F1 12 Tf 50 750 Td ${lines.map((line,i)=>`${i?'0 -24 Td ':''}(${escape(line)}) Tj`).join('\n')} ET`;
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',`<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`];
 let data='%PDF-1.4\n',offsets=[0];objects.forEach((o,i)=>{offsets.push(Buffer.byteLength(data));data+=`${i+1} 0 obj\n${o}\nendobj\n`;});const xref=Buffer.byteLength(data);data+=`xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map(o=>`${String(o).padStart(10,'0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;return Buffer.from(data);
}
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const context=await browser.newContext({viewport:{width:1440,height:1100},timezoneId:'America/Vancouver'});
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.clock.install({time:new Date('2026-11-02T12:00:00-08:00')});
const clickAction=(name)=>page.locator(`[data-action="${name}"]`).filter({visible:true}).first().click();
const form=()=>page.locator('#modal-form');
const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('vibelab.budget.v1')).state);
try{
 await page.goto('http://localhost:8000',{waitUntil:'networkidle'});
 await page.getByRole('button',{name:'Explore the demo',exact:true}).click();
 await page.screenshot({path:'test-results/dashboard-desktop.png',fullPage:true});
 assert.match(await page.locator('.metrics').innerText(),/2,000\.00/);
 await clickAction('transaction');await form().locator('[name=amount]').fill('40');await form().locator('[name=description]').fill('Acceptance groceries');await form().getByRole('button',{name:'Add transaction',exact:true}).click();
 assert.match(await page.locator('.metrics').innerText(),/540\.00/);assert.match(await page.locator('.metrics').innerText(),/1,460\.00/);assert.equal(await page.locator('#coin-total').innerText(),'50');
 await page.locator('[data-view=budgets]').click();assert.match(await page.locator('.budget-card').first().innerText(),/160\.00 left/);
 await page.locator('.budget-card').first().getByRole('button',{name:'Adjust limit'}).click();await form().locator('[name=limit]').fill('150');await form().getByRole('button',{name:'Update limit'}).click();assert.match(await page.locator('.notice-list').innerText(),/93% used/);
 await page.locator('[data-view=transactions]').click();await page.getByRole('button',{name:'Edit Acceptance groceries',exact:true}).click();await form().locator('[name=amount]').fill('160');await form().getByRole('button',{name:'Save changes'}).click();
 await page.locator('[data-view=budgets]').click();assert.match(await page.locator('.notice-list').innerText(),/110\.00 over budget/);
 await page.locator('[data-view=transactions]').click();await page.getByRole('button',{name:'Delete Acceptance groceries',exact:true}).click();await page.locator('#confirm-action').click();assert.equal((await saved()).transactions.length,7);
 await page.locator('[data-view=goals]').click();await clickAction('goal');await form().locator('[name=name]').fill('Test savings milestone');await form().locator('[name=target]').fill('50');await form().getByRole('button',{name:'Create goal'}).click();
 let goal=page.locator('.goal-mini').filter({has:page.getByRole('heading',{name:'Test savings milestone',exact:true})});await goal.getByRole('button',{name:'Add savings',exact:true}).click();await form().locator('[name=amount]').fill('50');await form().getByRole('button',{name:'Add savings',exact:true}).click();assert.equal(await page.locator('#coin-total').innerText(),'150');
 await page.locator('[data-view=shop]').click();await page.getByRole('button',{name:'Unlock for 50 coins',exact:true}).click();await page.locator('#confirm-action').click();assert.equal(await page.locator('body').getAttribute('data-theme'),'underwater');assert.equal(await page.locator('#coin-total').innerText(),'100');
 await page.reload({waitUntil:'networkidle'});assert.equal(await page.locator('#coin-total').innerText(),'100');assert.equal(await page.locator('body').getAttribute('data-theme'),'underwater');
 await page.locator('[data-view=goals]').click();await page.getByRole('button',{name:'Edit Test savings milestone',exact:true}).click();await form().locator('[name=target]').fill('100');await form().getByRole('button',{name:'Save goal'}).click();
 goal=page.locator('.goal-mini').filter({has:page.getByRole('heading',{name:'Test savings milestone',exact:true})});await goal.getByRole('button',{name:'Add savings',exact:true}).click();await form().locator('[name=amount]').fill('50');await form().getByRole('button',{name:'Add savings',exact:true}).click();assert.equal(await page.locator('#coin-total').innerText(),'100');
 console.log('PASS: grocery scenario, edit/delete, budget warnings, savings, one-time coins, theme purchase and persistence');
 await page.locator('[data-view=transactions]').click();await clickAction('import');
 const fixture=makePdf(['VibeLab test statement - CAD','2026-11-01 PDF payroll +1000.00','2026-11-02 PDF groceries -40.00']);
 await page.locator('#pdf-file').setInputFiles({name:'test-statement.pdf',mimeType:'application/pdf',buffer:fixture});await page.getByRole('heading',{name:'Check your statement transactions'}).waitFor();assert.equal(await page.locator('[data-import-row]').count(),2);await page.locator('#review-confirm').check();await clickAction('save-import');assert.equal((await saved()).transactions.length,9);
 await clickAction('import');await page.locator('#pdf-file').setInputFiles({name:'test-statement.pdf',mimeType:'application/pdf',buffer:fixture});await page.getByRole('heading',{name:'Check your statement transactions'}).waitFor();await page.locator('#review-confirm').check();await clickAction('save-import');assert.match(await page.locator('#form-error').innerText(),/already recorded/);await page.getByRole('button',{name:'Cancel import'}).click();assert.equal((await saved()).transactions.length,9);
 await clickAction('import');await page.locator('#pdf-file').setInputFiles({name:'invalid.pdf',mimeType:'application/pdf',buffer:Buffer.from('not a PDF')});await page.waitForFunction(()=>document.querySelector('#form-error')?.textContent.includes('not a valid PDF'));await page.getByRole('button',{name:'Cancel',exact:true}).click();
 console.log('PASS: real PDF extraction, reviewed import, duplicate protection, invalid-PDF handling');
 await page.locator('[data-view=dashboard]').click();await clickAction('customize');await page.getByLabel('Monthly comparison',{exact:true}).uncheck();await page.getByLabel('Total expenses',{exact:true}).uncheck();await page.getByRole('button',{name:'Move Savings goals up',exact:true}).click();await page.getByRole('button',{name:'Done',exact:true}).click();assert.equal(await page.locator('.widget-comparison').count(),0);assert.equal(await page.locator('.metric').count(),3);assert.deepEqual((await saved()).widgets,['overview','budgets','goals','comparison','transactions']);
 await clickAction('help');await page.locator('[name=question]').fill('How much do I have left this month?');await page.getByRole('button',{name:'Ask your budget buddy'}).click();assert.match(await page.locator('#help-answer').innerText(),/recorded income/);
 await clickAction('setup');assert.equal((await saved()).transactions.length,0);assert.equal((await saved()).rewards.length,0);assert.equal((await saved()).purchases.length,0);await form().locator('[name=name]').fill('Sakib');await form().getByRole('button',{name:'Continue →',exact:true}).click();await clickAction('setup-import');await page.locator('#pdf-file').setInputFiles({name:'setup-statement.pdf',mimeType:'application/pdf',buffer:makePdf(['VibeLab test statement - CAD','2026-10-01 Setup payroll +1000.00','2026-10-02 Setup groceries -40.00'])});await page.getByRole('heading',{name:'Check your statement transactions'}).waitFor();await page.locator('#review-confirm').check();await clickAction('save-import');await page.getByRole('heading',{name:'Bring your budget to life.'}).waitFor();assert.equal((await saved()).transactions.length,2);await form().locator('[name=limit]').fill('300');await form().getByRole('button',{name:'Save budget & continue →'}).click();await clickAction('finish-setup');assert.equal((await saved()).setupComplete,true);assert.equal((await saved()).budgets.length,1);assert.equal((await saved()).budgets[0].month,'2026-11');assert.equal(await page.locator('#demo-banner').isVisible(),false);assert.equal(await page.locator('#profile-name').innerText(),'Sakib');
 console.log('PASS: dashboard customization, contextual help, setup clears demo and saves profile/budget');
 await page.setViewportSize({width:390,height:844});await page.waitForTimeout(300);await page.screenshot({path:'test-results/dashboard-mobile.png'});
 for(const name of ['dashboard','transactions','budgets','goals','shop']){await page.locator(`[data-view=${name}]`).click();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`mobile overflow on ${name}`);}
 assert.deepEqual(errors,[]);console.log('PASS: mobile views have no horizontal overflow; no browser JavaScript errors');
 await writeFile('test-results/test-statement.pdf',fixture);
}finally{await browser.close();}
