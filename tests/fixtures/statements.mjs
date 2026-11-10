// Synthetic Canadian bank data. No real account information.
const cell=(text,x,width=String(text).length*5)=>({text:String(text),x,width});
export const row=(cells,page=1)=>({page,items:cells.map(c=>cell(...c))});
export const debitHeader=row([['Transaction Date',36,80],['Description',130,55],['Debit',355,25],['Credit',425,28],['Running Balance',500,75]]);
export const bankRow=(date,description,debit,credit,balance,page=1)=>row([
  [date,36,55],[description,130,Math.min(190,description.length*5)],
  ...(debit?[[debit,400-debit.length*5,debit.length*5]]:[]),
  ...(credit?[[credit,470-credit.length*5,credit.length*5]]:[]),
  ...(balance?[[balance,575-balance.length*5,balance.length*5]]:[])
],page);
export const canadianStatement=[
  "Mario's Budget synthetic Canadian bank statement - CAD", debitHeader,
  bankRow('2026-11-01','Opening balance','','','2,309.75'),
  bankRow('2026-11-15','ONLINE SHOPPING','65.25','','2,244.50'),
  bankRow('2026-11-18','RESTAURANT DINNER','38.40','','2,206.10'),
  bankRow('2026-11-21','GROCERY MARKET','54.10','','2,152.00'),
  bankRow('2026-11-25','MOBILE PHONE BILL','45.00','','2,107.00'),
  bankRow('2026-11-26','SALARY DEPOSIT','','1,500.00','3,607.00'),
  bankRow('2026-11-27','SHOPPING REFUND','','25.00','3,632.00'),
  bankRow('2026-11-28','TRANSIT FARE','3.50','','3,628.50'),
  bankRow('2026-11-28','TRANSIT FARE','3.50','','3,625.00'),
  bankRow('2026-11-30','Closing balance','','','3,625.00'),
  'Total credits 1,525.00', 'Total debits 209.75'
];
export const signedHeader=row([['Date',36,25],['Description',130,55],['Amount',380,40],['Balance',500,40]]);
export const signedRow=(date,description,amount,balance)=>row([[date,36,55],[description,130,150],[amount,430-amount.length*5,amount.length*5],[balance,570-balance.length*5,balance.length*5]]);
export function makeStatementPdf(rows){
  const esc=t=>String(t).replace(/[()\\]/g,'\\$&');
  const pageNumbers=[...new Set(rows.map(r=>typeof r==='string'?1:r.page||1))];
  const objects=[];objects[0]='<< /Type /Catalog /Pages 2 0 R >>';
  objects[1]=`<< /Type /Pages /Kids [${pageNumbers.map((_,i)=>`${4+i*2} 0 R`).join(' ')}] /Count ${pageNumbers.length} >>`;
  objects[2]='<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  pageNumbers.forEach((number,i)=>{
    const pageRows=rows.filter(r=>(typeof r==='string'?1:r.page||1)===number);
    const content=pageRows.flatMap((r,index)=>{
      const cells=typeof r==='string'?[cell(r,36)]:r.items;
      return cells.map(c=>`BT /F1 9 Tf 1 0 0 1 ${c.x} ${750-index*25} Tm (${esc(c.text)}) Tj ET`);
    }).join('\n');
    objects[3+i*2]=`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5+i*2} 0 R >>`;
    objects[4+i*2]=`<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`;
  });
  let data='%PDF-1.4\n',offsets=[0];objects.forEach((object,i)=>{offsets.push(Buffer.byteLength(data));data+=`${i+1} 0 obj\n${object}\nendobj\n`;});
  const xref=Buffer.byteLength(data);data+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n${offsets.slice(1).map(o=>`${String(o).padStart(10,'0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(data);
}
