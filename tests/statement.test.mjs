import test from 'node:test';
import assert from 'node:assert/strict';
import {parseStatementLines,parseStatementMoney,suggestCategory} from '../statement.mjs';
import {planTransactionImport,summary,emptyState} from '../core.mjs';
import {debitHeader,bankRow,signedHeader,signedRow,canadianStatement,row} from './fixtures/statements.mjs';
import {novemberExtracted,novemberExpected,transactionFields} from './fixtures/november-statement.mjs';
test('Canadian debit/credit columns exclude running balances, opening/closing lines and totals',()=>{
 const rows=parseStatementLines(canadianStatement);
 assert.equal(rows.length,8);assert.deepEqual(rows.slice(0,4).map(r=>r.amount),[6525,3840,5410,4500]);
 assert.deepEqual(rows.slice(0,4).map(r=>r.description),['ONLINE SHOPPING','RESTAURANT DINNER','GROCERY MARKET','MOBILE PHONE BILL']);
 assert.deepEqual(rows.slice(0,4).map(r=>r.category),['Shopping','Dining','Groceries','Utilities']);
 assert.equal(rows[0].date,'2026-11-15');assert.ok(rows.every(r=>!r.needsReview),JSON.stringify(rows.map(r=>r.warnings)));
 assert.equal(rows[4].type,'income');assert.equal(rows[5].type,'income');
 const plan=planTransactionImport(rows,[]);assert.equal(plan.income,152500);assert.equal(plan.expenses,20975);
 const state=emptyState();state.transactions=rows;assert.equal(summary(state,'2026-11').remaining,131525);
});
test('transaction can exceed running balance; never choose the smaller value',()=>{const [r]=parseStatementLines([debitHeader,bankRow('2026-11-02','RENT PAYMENT','2,000.00','','50.00')]);assert.equal(r.amount,200000);assert.equal(r.type,'expense');assert.equal(r.category,'Housing');assert.equal(r.needsReview,false);});
test('signed amount column excludes balance and handles positive refunds',()=>{const r=parseStatementLines([signedHeader,signedRow('2026-11-02','GROCERY MARKET','-54.10','145.90'),signedRow('2026-11-03','REFUND','+25.00','170.90')]);assert.deepEqual(r.map(t=>[t.amount,t.type,t.needsReview]),[[5410,'expense',false],[2500,'income',false]]);});
test('unsigned amount needs direction; salary description must not invent income',()=>{const [r]=parseStatementLines([signedHeader,signedRow('2026-11-02','SALARY DEPOSIT','500.00','600.00')]);assert.equal(r.amount,50000);assert.equal(r.type,'');assert.equal(r.needsReview,true);});
test('explicit debit overrides salary description and credit refund overrides shopping wording',()=>{const rows=parseStatementLines([debitHeader,bankRow('2026-11-02','SALARY CORRECTION','50.00','','100.00'),bankRow('2026-11-03','ONLINE SHOPPING REFUND','','10.00','110.00')]);assert.equal(rows[0].type,'expense');assert.equal(rows[1].type,'income');});
test('conflicting signs and debit/credit columns cannot be silently imported',()=>{const r=parseStatementLines([debitHeader,bankRow('2026-11-02','Correction','','-50.00','100.00')])[0];assert.equal(r.amount,null);assert.equal(r.type,'');assert.equal(r.needsReview,true);});
test('simultaneous nonzero debit and credit require review; a zero placeholder is ignored',()=>{assert.equal(parseStatementLines([debitHeader,bankRow('2026-11-02','Mixed','10.00','5.00','100.00')])[0].amount,null);const [r]=parseStatementLines([debitHeader,bankRow('2026-11-02','Deposit','0.00','5.00','100.00')]);assert.equal(r.amount,500);assert.equal(r.type,'income');});
test('balance-only dated row does not turn into a transaction amount',()=>{const [r]=parseStatementLines([debitHeader,bankRow('2026-11-02','Unknown row','','','99.00')]);assert.equal(r.amount,null);assert.equal(r.type,'');assert.equal(r.needsReview,true);});
test('inconsistent balances require verification rather than adjusting the amount',()=>{const r=parseStatementLines([debitHeader,bankRow('2026-11-01','Opening balance','','','100.00'),bankRow('2026-11-02','GROCERIES','40.00','','70.00')])[0];assert.equal(r.amount,4000);assert.ok(r.warnings.some(w=>w.includes('does not reconcile')));assert.equal(r.needsReview,true);});
test('unlabelled multiple amounts and loss of column geometry stay ambiguous',()=>{for(const lines of [['2026-11-02 Shopping 65.25 2244.50'],['Date Description Debit Credit Balance','2026-11-02 Shopping 65.25 2244.50']]){const [r]=parseStatementLines(lines);assert.equal(r.amount,null);assert.equal(r.needsReview,true);}});
test('ambiguous numeric dates and missing years need explicit context or confirmation',()=>{let [r]=parseStatementLines(['02/11/2026 Coffee -5.00']);assert.equal(r.date,'');assert.equal(r.needsReview,true);assert.equal(parseStatementLines(['02/11/2026 Coffee -5.00'],{dateOrder:'DMY'})[0].date,'2026-11-02');assert.equal(parseStatementLines(['02/11/2026 Coffee -5.00'],{dateOrder:'MDY'})[0].date,'2026-02-11');assert.equal(parseStatementLines(['Date format DD/MM/YYYY','02/11/2026 Coffee -5.00'])[0].date,'2026-11-02');assert.equal(parseStatementLines(['15/11/2026 Coffee -5.00'])[0].date,'2026-11-15');assert.equal(parseStatementLines(['Nov 2 Coffee -5.00'])[0].date,'');assert.equal(parseStatementLines(['Nov 2 Coffee -5.00'],{year:2026})[0].date,'2026-11-02');});
test('two date columns choose the explicitly labelled transaction date',()=>{const header=row([['Transaction Date',20,80],['Posting Date',120,65],['Description',220,60],['Amount',400,35],['Balance',510,40]]);const line=row([['2026-11-01',20,55],['2026-11-03',120,55],['Coffee',220,35],['-5.00',400,30],['95.00',510,30]]);assert.equal(parseStatementLines([header,line])[0].date,'2026-11-01');assert.equal(parseStatementLines(['2026-11-01 2026-11-03 Coffee -5.00'])[0].date,'');});
test('exact money parser handles CAD, grouping, signs, parentheses and DR/CR',()=>{for(const value of ['CAD 1,234.56','C$1,234.56','CA$ 1,234.56','$1,234.56'])assert.equal(parseStatementMoney(value).cents,123456);for(const value of ['(40.00)','−40.00','40.00-','40.00 DR'])assert.equal(parseStatementMoney(value).type,'expense');assert.equal(parseStatementMoney('25.00 CR').type,'income');for(const value of ['1,23.45','1.001','NaN','1e3','-5'])assert.equal(parseStatementMoney(value),null);assert.equal(parseStatementMoney('-40.00 CR').conflict,true);});
test('malformed amounts are never truncated to an apparently valid value',()=>{for(const amount of ['1,23.45','10.999','1,234.567']){const [r]=parseStatementLines([`2026-11-02 Coffee ${amount}`]);assert.equal(r.amount,null);assert.equal(r.needsReview,true);}});
test('new page requires its own headers before choosing among multiple numbers',()=>{const r=parseStatementLines([debitHeader,bankRow('2026-11-02','Shopping','10.00','','90.00'),bankRow('2026-11-03','Shopping','10.00','','80.00',2)]);assert.equal(r[0].amount,1000);assert.equal(r[1].amount,null);});
test('credit card conventions require manual verification',()=>{const [r]=parseStatementLines(['Credit card statement',debitHeader,bankRow('2026-11-02','Payment','','50.00','100.00')]);assert.equal(r.amount,null);assert.equal(r.type,'');assert.ok(r.warnings.some(w=>w.includes('Credit-card')));});
test('categories reuse existing spelling and uncertain descriptions stay Other',()=>{assert.equal(suggestCategory('GROCERY MARKET','expense',['groceries']),'groceries');assert.equal(suggestCategory('FREELANCE PAYMENT','income',[]),'Freelance Income');assert.equal(suggestCategory('UNKNOWN 1234','expense',[]),'Other');});
test('duplicate counting preserves legitimate repeated rows and skips reimports',()=>{const repeated=parseStatementLines(canadianStatement).filter(r=>r.description==='TRANSIT FARE');assert.equal(planTransactionImport(repeated,[]).additions.length,2);assert.equal(planTransactionImport(repeated,repeated).additions.length,0);assert.equal(planTransactionImport(repeated,[repeated[0]]).additions.length,1);assert.equal(planTransactionImport(repeated,repeated,true).additions.length,2);});
test('partial balance headers never permit a lone negative balance as an expense',()=>{const [r]=parseStatementLines(['Description Debit Credit Balance','2026-11-02 UNKNOWN -99.00']);assert.equal(r.amount,null);assert.equal(r.type,'');assert.equal(r.needsReview,true);});
test('negative debits can represent reversals and require direction confirmation',()=>{const [r]=parseStatementLines([debitHeader,bankRow('2026-11-02','REVERSAL','-40.00','','100.00')]);assert.equal(r.type,'');assert.ok(r.warnings.some(w=>w.includes('reversal')));});
test('mixed or mismatched statement currency needs explicit verification',()=>{const [r]=parseStatementLines(['Statement currency USD','2026-11-02 Shopping -40.00'],{currency:'CAD'});assert.equal(r.needsReview,true);assert.ok(r.warnings.some(w=>w.includes('currency')));});
test('heading date-format and currency annotations retain trustworthy geometry',()=>{const header=row([['Date (DD/MM/YYYY)',36,90],['Description',150,55],['Amount (CAD)',380,65],['Balance',510,40]]);const line=row([['02/11/2026',36,55],['Coffee',150,35],['-5.00',390,30],['95.00',510,30]]);const [r]=parseStatementLines([header,line]);assert.equal(r.date,'2026-11-02');assert.equal(r.amount,500);assert.equal(r.needsReview,false);});
test('two-digit years do not silently assume a century',()=>{assert.equal(parseStatementLines(['11/15/26 Coffee -5.00'])[0].date,'');assert.equal(parseStatementLines(['11/15/26 Coffee -5.00'],{year:2026})[0].date,'2026-11-15');});

test('original November PDF geometry resolves all ten transactions and excludes every summary',()=>{
 const rows=parseStatementLines(novemberExtracted,{currency:'CAD'});
 assert.deepEqual(transactionFields(rows),novemberExpected);
 assert.ok(rows.every(r=>!r.needsReview&&r.warnings.length===0));
 assert.ok(rows.every(r=>r.evidence.some(e=>e.includes('reconciles'))));
 const plan=planTransactionImport(rows,[]);
 assert.equal(plan.income,225000);assert.equal(plan.expenses,114300);
 assert.equal(100000+plan.income-plan.expenses,210700);
});
test('left-heading/right-number layout needs balance evidence, not a widened guess',()=>{
 const lines=novemberExtracted.filter(r=>!r.text.startsWith('Opening balance:'));
 const rows=parseStatementLines(lines);
 assert.equal(rows[0].amount,null);assert.equal(rows[0].type,'');assert.equal(rows[0].needsReview,true);
 assert.deepEqual(transactionFields(rows.slice(1)),novemberExpected.slice(1));
});
test('a one-cent discrepancy cannot authorize a different column layout',()=>{
 const lines=structuredClone(novemberExtracted);
 lines.find(r=>r.text.includes('PAYROLL DEPOSIT')).items.at(-1).text='3,000.01';
 const rows=parseStatementLines(lines);
 assert.equal(rows[0].amount,null);assert.equal(rows[0].needsReview,true);
 assert.equal(rows[1].amount,null);assert.equal(rows[1].needsReview,true);
 assert.deepEqual(transactionFields(rows.slice(2)),novemberExpected.slice(2));
});
test('opening balance before headings is retained, but malformed or multiple values are not',()=>{
 for(const opening of ['Opening balance: $1,000.001','Opening balance: $1,000.00 $2,000.00']){
   const lines=structuredClone(novemberExtracted);
   lines.find(r=>r.text.startsWith('Opening balance:')).items[0].text=opening;
   assert.equal(parseStatementLines(lines)[0].amount,null);
 }
});
test('reconciliation selects the printed transaction even when larger than or equal to the balance',()=>{
 for(const [opening,balance] of [['1,000.00','200.00'],['1,600.00','800.00']]){
   const lines=structuredClone(novemberExtracted);
   const header=lines.find(r=>r.text.startsWith('Date  Description'));
   const rent=lines.find(r=>r.text.includes('MONTHLY RENT'));rent.items.at(-1).text=balance;
   const [result]=parseStatementLines([`Opening balance: ${opening}`,header,rent]);
   assert.equal(result.amount,80000);assert.equal(result.type,'expense');assert.equal(result.needsReview,false);
 }
});
test('unsigned Amount direction can be established by an exact adjacent balance change',()=>{
 const rows=parseStatementLines(['Opening balance: 100.00',signedHeader,
   signedRow('2026-11-02','Purchase','40.00','60.00'),signedRow('2026-11-03','Refund','25.00','85.00')]);
 assert.deepEqual(rows.map(r=>[r.amount,r.type,r.needsReview]),[[4000,'expense',false],[2500,'income',false]]);
});
test('reconciliation cannot fill absent amounts or override contradictory signs',()=>{
 for(const replacement of ['', '-2,000.00']){
   const lines=structuredClone(novemberExtracted);
   lines.find(r=>r.text.includes('PAYROLL DEPOSIT')).items[2].text=replacement;
   const [result]=parseStatementLines(lines);
   assert.equal(result.amount,null);assert.equal(result.type,'');assert.equal(result.needsReview,true);
 }
});
test('no reconciliation across unknown or decreasing dates, monetary continuations, or pages',()=>{
 const source=structuredClone(novemberExtracted);
 const header=source.find(r=>r.text.startsWith('Date  Description'));
 const payroll=source.find(r=>r.text.includes('PAYROLL DEPOSIT'));
 const rent=source.find(r=>r.text.includes('MONTHLY RENT'));
 for(const firstDate of ['2026-11-31','2026-11-03']){
   const prior=structuredClone(payroll);prior.items[0].text=firstDate;
   assert.equal(parseStatementLines(['Opening balance: 1,000.00',header,prior,rent])[1].amount,null);
 }
 assert.equal(parseStatementLines(['Opening balance: 1,000.00',header,payroll,'Unidentified continuation 10.00',rent])[1].amount,null);
 const nextPage={...rent,page:2};
 assert.equal(parseStatementLines(['Opening balance: 1,000.00',header,payroll,nextPage])[1].amount,null);
});
