import {readFileSync} from 'node:fs';

// Original user-reported synthetic PDF, copied byte-for-byte. The JSON records
// actual PDF.js output before the fix, not geometry chosen to fit the parser.
export const novemberPdf=readFileSync(new URL('./VibeLab_Sample_Bank_Statement_Nov_2026.pdf',import.meta.url));
export const novemberExtracted=JSON.parse(readFileSync(new URL('./november-statement-extracted.json',import.meta.url),'utf8'));
export const novemberExpected=[
  ['2026-11-01','PAYROLL DEPOSIT',200000,'income','Salary'],
  ['2026-11-02','MONTHLY RENT',80000,'expense','Housing'],
  ['2026-11-04','GROCERY MARKET',8550,'expense','Groceries'],
  ['2026-11-06','CITY TRANSIT PASS',4200,'expense','Transport'],
  ['2026-11-09','COFFEE SHOP',1275,'expense','Dining'],
  ['2026-11-12','FREELANCE PAYMENT',25000,'income','Freelance Income'],
  ['2026-11-15','ONLINE SHOPPING',6525,'expense','Shopping'],
  ['2026-11-18','RESTAURANT DINNER',3840,'expense','Dining'],
  ['2026-11-21','GROCERY MARKET',5410,'expense','Groceries'],
  ['2026-11-25','MOBILE PHONE BILL',4500,'expense','Utilities']
];
export const transactionFields=rows=>rows.map(r=>[r.date,r.description,r.amount,r.type,r.category]);
