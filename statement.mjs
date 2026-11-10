// Conservative statement extraction. Geometry and explicit ledger labels outrank
// descriptions. A warning is an import gate, not merely a decorative confidence score.
const MONTHS = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
const DATE_SOURCE = '(?:\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?|[A-Za-z]{3,9}\\s+\\d{1,2}(?:,?\\s+\\d{4})?|\\d{1,2}\\s+[A-Za-z]{3,9}(?:\\s+\\d{4})?)';
const HEADER_RE = /\b(transaction\s+date|posting\s+date|post\s+date|date|description|details|withdrawals?|debits?|money\s+out|deposits?|credits?|money\s+in|transaction\s+amount|amount|running\s+balance|balance)\b/gi;
const SUMMARY_RE = /^(?:(?:opening|closing|beginning|ending|previous|new|available|current|starting|final)\s+(?:account\s+)?balance|balance\s+(?:forward|brought|carried|as\s+of|owing)|(?:sub\s*)?total\b|summary\b|(?:daily|account)\s+balance\b)/i;
const normalize = text => String(text || '').replace(/[−–]/g,'-').replace(/\u00a0/g,' ');
function validDate(value) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y,m,d]=value.split('-').map(Number), date=new Date(y,m-1,d);
  return y>=1900&&y<=2100&&date.getFullYear()===y&&date.getMonth()===m-1&&date.getDate()===d;
}
export function parseStatementMoney(text) {
  let raw=normalize(text).trim().toUpperCase();
  const indicators=[];
  if(/CR\s*$/.test(raw)) indicators.push('income');
  if(/DR\s*$/.test(raw)) indicators.push('expense');
  raw=raw.replace(/\s*(?:CR|DR)\s*$/,'').trim();
  if(/^\(.*\)$/.test(raw)){indicators.push('expense');raw=raw.slice(1,-1).trim();}
  // Currency can precede or follow an explicit leading sign.
  raw=raw.replace(/^(?:CAD|CA\$|C\$|\$)\s*/,'');
  if(/^[+-]/.test(raw)){indicators.push(raw[0]==='+'?'income':'expense');raw=raw.slice(1).trim();}
  raw=raw.replace(/^(?:CAD|CA\$|C\$|\$)\s*/,'');
  if(/[-+]$/.test(raw)){indicators.push(raw.endsWith('+')?'income':'expense');raw=raw.slice(0,-1).trim();}
  if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)\.\d{2}$/.test(raw)) return null;
  const [whole,fraction]=raw.replaceAll(',','').split('.'), cents=Number(whole)*100+Number(fraction);
  if(!Number.isSafeInteger(cents)||cents>999999999) return null;
  return {cents,type:indicators[0]||'',conflict:new Set(indicators).size>1,negative:indicators.includes('expense')};
}
function moneyMatches(text) {
  // The surrounding-boundary check prevents parsing part of 1,23.45 or 10.999.
  const pattern=/(?:\(?\s*(?:(?:CAD|CA\$|C\$|\$)\s*)?[+-]?\s*(?:(?:CAD|CA\$|C\$|\$)\s*)?)(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2}(?:\s*\))?(?:[-+]|\s*(?:CR|DR)\b)?/gi;
  return [...text.matchAll(pattern)].flatMap(match=>{
    const leading=match[0].length-match[0].trimStart().length;
    const start=match.index+leading, end=match.index+match[0].length;
    if(/[\d.,A-Za-z]/.test(text[start-1]||'')||/[\d.,]/.test(text[end]||'')) return [];
    const raw=match[0].trim(), value=parseStatementMoney(raw);
    return value?[{...value,raw,start,end}]:[];
  });
}
export function statementText(lines) { return lines.map(row=>typeof row==='string'?row:row.text||'').join('\n'); }
function normalizeRow(input) {
  if(typeof input==='string') {
    // Explicit tab/pipe delimiters preserve blank columns. Ordinary spaces do not.
    const separator=input.includes('\t')?'\t':input.includes('|')?'|':null;
    if(separator) return normalizeRow({page:1,items:input.split(separator).map((text,i)=>({text,x:i*120,width:Math.min(110,text.length*5)}))});
    return {text:normalize(input).trim(),items:[],page:1};
  }
  const items=(input.items||[]).filter(i=>String(i.text||'').trim()).map(i=>({...i,text:normalize(i.text).trim()})).sort((a,b)=>a.x-b.x);
  let text='';
  for(const item of items){if(text)text+='  ';item.start=text.length;text+=item.text;item.end=text.length;}
  return {page:input.page||1,text:items.length?text:normalize(input.text).trim(),items};
}
function position(row,start,end,header=false) {
  const first=row.items.find(i=>start>=i.start&&start<i.end);
  const last=row.items.find(i=>end>i.start&&end<=i.end);
  if(!first||!last||first.estimated||last.estimated) return null;
  // Entire cells and isolated values have reliable extents. A whole line inside
  // a single PDF text item is not a trustworthy substitute for column geometry.
  const before=row.text.slice(first.start,start).trim(),after=row.text.slice(end,last.end).trim();
  const annotation=header&&first===last&&!before&&/^\(?\s*(?:DD\/MM\/YYYY|MM\/DD\/YYYY|YYYY-MM-DD|CAD|\$)\s*\)?$/i.test(after);
  if((before||after)&&!annotation) return null;
  return {left:first.x,right:last.x+last.width,center:(first.x+last.x+last.width)/2};
}
function headerFor(row) {
  const found=[...row.text.matchAll(HEADER_RE)].map(m=>{
    const label=m[0].toLowerCase();let role;
    if(label.includes('date'))role=label.includes('transaction')?'transactionDate':label.includes('post')?'postingDate':'date';
    else if(/description|details/.test(label))role='description';
    else if(/withdraw|debit|out/.test(label))role='debit';
    else if(/deposit|credit|in$/.test(label))role='credit';
    else if(label.includes('balance'))role='balance';else role='amount';
    return {role,label,...(position(row,m.index,m.index+m[0].length,true)||{})};
  });
  if(!found.some(h=>/date/i.test(h.role))||!found.some(h=>['debit','credit','amount','balance'].includes(h.role)))return null;
  const positioned=found.every(h=>Number.isFinite(h.center));
  const roles=found.map(h=>h.role),unique=roles.filter(r=>!['date','postingDate','transactionDate'].includes(r));
  const usable=positioned&&new Set(unique).size===unique.length;
  const sorted=found.sort((a,b)=>(a.center||0)-(b.center||0));
  return {columns:sorted,usable,hasBalance:roles.includes('balance'),signature:roles.join('|')};
}
function columnFor(schema,extent,layout='labelGaps') {
  if(!schema?.usable||!extent)return null;
  const columns=schema.columns;
  for(let i=0;i<columns.length;i++){
    // Header text is not the cell boundary. Some PDFs left-align headings but
    // right-align numbers across the full cell, beyond the label-gap midpoint.
    // The header-start layout is only accepted with exact balance reconciliation.
    const left=layout==='headerStarts'?columns[i].left:i?(columns[i-1].right+columns[i].left)/2:-Infinity;
    const right=i<columns.length-1?(layout==='headerStarts'?columns[i+1].left:(columns[i].right+columns[i+1].left)/2):Infinity;
    // Never assign a value crossing a boundary to its nearest heading.
    if(extent.left>=left-2&&extent.right<=right+2)return columns[i].role;
  }
  return null;
}
function mappedAmounts(row,schema,layout) {
  return moneyMatches(row.text).map(m=>({...m,role:columnFor(schema,position(row,m.start,m.end),layout)}));
}
function transactionCandidate(amounts) {
  const transactions=amounts.filter(a=>['debit','credit','amount'].includes(a.role)&&a.cents!==0);
  const unknown=amounts.filter(a=>!['debit','credit','amount','balance'].includes(a.role));
  const balances=amounts.filter(a=>a.role==='balance');
  return transactions.length===1&&!unknown.length&&balances.length<=1?transactions[0]:null;
}
function runningBalance(amounts) {
  const balances=amounts.filter(a=>a.role==='balance');
  return balances.length===1&&!balances[0].conflict?(balances[0].negative?-1:1)*balances[0].cents:null;
}
function reconciledMapping(amounts,previousBalance) {
  const chosen=transactionCandidate(amounts),balance=runningBalance(amounts);
  if(!chosen||balance===null||chosen.conflict)return null;
  // Reconciliation must match a printed transaction value, never invent one
  // from a balance delta or override a conflicting sign / possible reversal.
  if(chosen.role==='debit'&&/[\-(]/.test(chosen.raw))return null;
  let type=chosen.role==='debit'?'expense':chosen.role==='credit'?'income':chosen.type;
  if(chosen.type&&type&&chosen.type!==type)return null;
  const delta=balance-previousBalance;
  if(!delta||Math.abs(delta)!==chosen.cents)return null;
  const direction=delta>0?'income':'expense';
  if(type&&type!==direction)return null;
  type=direction;
  const balanceToken=amounts.find(a=>a.role==='balance');
  return {amounts,type,key:`${chosen.start}:${chosen.end}:${type}:${balanceToken.start}:${balanceToken.end}`};
}
function openingBalance(body) {
  const match=body.match(/^(?:(?:opening|beginning|starting|previous)\s+(?:account\s+)?balance|balance\s+(?:forward|brought(?:\s+forward)?))\s*:?\s*(.*)$/i);
  const value=match&&parseStatementMoney(match[1]);
  return value&&!value.conflict?(value.negative?-1:1)*value.cents:null;
}
function leadingDates(text) {
  const dates=[];let offset=0;
  for(let count=0;count<2;count++) {
    const match=text.slice(offset).match(new RegExp(`^(${DATE_SOURCE})(?=\\s|$)\\s*`));
    if(!match)break;
    // Reject arbitrary words which merely resemble named months.
    if(/[A-Za-z]/.test(match[1])&&!MONTHS.some(m=>match[1].toLowerCase().includes(m)))break;
    dates.push({raw:match[1],start:offset,end:offset+match[1].length});offset+=match[0].length;
  }
  return {dates,offset};
}
function parseDate(text,{year,dateOrder}) {
  let y=year,m,d;const warnings=[];
  if(/^\d{4}-/.test(text))[y,m,d]=text.split('-').map(Number);
  else if(/^\d+[/-]/.test(text)){
    const [a,b,c]=text.split(/[/-]/).map(Number);
    if(c!==undefined){
      if(c<100){
        if(year&&year%100===c)y=year;
        else return {date:'',warnings:['The two-digit year needs confirmation. Enter the full statement year.']};
      }else y=c;
    }
    let order=dateOrder;
    if(!order){if(a>12&&b<=12)order='DMY';else if(b>12&&a<=12)order='MDY';else if(a===b)order='MDY';}
    if(!order){warnings.push('Confirm the numeric date order (day/month or month/day).');return {date:'',warnings};}
    [m,d]=order==='DMY'?[b,a]:[a,b];
  } else {
    const parts=text.replace(',','').split(/\s+/);
    if(/^\d/.test(parts[0])){d=Number(parts[0]);m=MONTHS.indexOf(parts[1].slice(0,3).toLowerCase())+1;}
    else {m=MONTHS.indexOf(parts[0].slice(0,3).toLowerCase())+1;d=Number(parts[1]);}
    if(parts[2])y=Number(parts[2]);
  }
  if(!y){warnings.push('The date has no year. Confirm the statement year.');return {date:'',warnings};}
  const date=`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
  if(!validDate(date))warnings.push('The extracted date is invalid. Enter the date from the statement.');
  return {date:warnings.length?'':date,warnings};
}
export function suggestCategory(description,type,existing=[]) {
  const text=description.toLowerCase();let suggested='Other';
  if(type==='income'){
    if(/\b(salary|payroll|paycheque|paycheck)\b/.test(text))suggested='Salary';
    else if(/\bfreelance\b/.test(text))suggested='Freelance Income';
    else suggested='Other income';
  }else{
    const rules=[['Groceries',/\b(grocery|groceries|supermarket|grocery market)\b/],['Dining',/\b(restaurant|dinner|cafe|coffee|pizza|dining)\b/],['Shopping',/\b(shopping|retail|clothing)\b/],['Utilities',/\b(phone|mobile|internet|electric|hydro|utility|utilities)\b/],['Housing',/\b(rent|mortgage)\b/],['Transport',/\b(transit|bus|train|fare|taxi|uber|parking)\b/],['Health',/\b(pharmacy|medical|dentist)\b/],['Entertainment',/\b(netflix|spotify|cinema|movie)\b/],['Travel',/\b(hotel|airline|flight)\b/]];
    suggested=rules.find(([,pattern])=>pattern.test(text))?.[0]||'Other';
  }
  return existing.find(c=>c.toLowerCase()===suggested.toLowerCase())||suggested;
}
function contextOptions(rows,options){
  const context=rows.filter(r=>/statement\s+(?:period|year)|date\s+format|dd\/mm\/yyyy|mm\/dd\/yyyy/i.test(r.text)).map(r=>r.text).join(' ');
  const years=[...new Set(context.match(/\b(?:19|20)\d{2}\b/g)||[])];
  const hasDMY=/DD\/MM\/YYYY/i.test(context),hasMDY=/MM\/DD\/YYYY/i.test(context);
  return {year:options.year||(years.length===1?Number(years[0]):null),dateOrder:options.dateOrder||(hasDMY!==hasMDY?(hasDMY?'DMY':'MDY'):null)};
}
export function parseStatementLines(input,options={}) {
  const lines=input.map(normalizeRow),datesContext=contextOptions(lines,options),output=[];
  const creditCard=lines.some(l=>/credit\s+card\s+statement|minimum\s+payment|balance\s+owing/i.test(l.text));
  const currencies=[...new Set(statementText(lines).match(/\b(?:CAD|USD|EUR|GBP)\b/g)||[])];
  const currencyConflict=currencies.length>1||(options.currency&&currencies.some(c=>c!==options.currency));
  let schema=null,page=null,previousBalance=null,previousDate='',previousIsOpening=false;
  for(const row of lines){
    if(row.page!==page){schema=null;previousBalance=null;previousDate='';previousIsOpening=false;page=row.page;}
    const leading=leadingDates(row.text);
    if(!leading.dates.length){
      const header=headerFor(row);
      if(header){schema=header;if(!previousIsOpening){previousBalance=null;previousDate='';}continue;}
      // Partial/wrapped headers cannot authorize guessing the sole remaining
      // number: that number could be a negative running balance.
      if(/\bbalance\b/i.test(row.text)&&!/\d/.test(row.text)&&!SUMMARY_RE.test(row.text)){
        schema={usable:false,hasBalance:true,columns:[]};previousBalance=null;previousIsOpening=false;continue;
      }
    }
    const body=row.text.slice(leading.offset).trim();
    let amounts=mappedAmounts(row,schema);
    if(SUMMARY_RE.test(body)){
      // A standalone labelled opening balance above the table is explicit
      // evidence even without column geometry. It is never an imported row.
      previousBalance=openingBalance(body);previousIsOpening=previousBalance!==null;
      previousDate=leading.dates[0]?parseDate(leading.dates[0].raw,datesContext).date:'';
      continue;
    }
    if(!leading.dates.length) {
      // A non-header monetary continuation may be a wrapped or missed row.
      // Break reconciliation so the next row is not compared across missing data.
      if(amounts.length){previousBalance=null;previousIsOpening=false;}
      continue;
    }
    const warnings=[],evidence=[];
    let dateToken=leading.dates[0];
    if(leading.dates.length>1){
      dateToken=leading.dates.find(d=>columnFor(schema,position(row,d.start,d.end))==='transactionDate')||leading.dates.find(d=>columnFor(schema,position(row,d.start,d.end))==='postingDate');
      if(!dateToken)warnings.push('Two dates were found without reliable date headings. Choose the transaction date.');
    }
    const parsedDate=dateToken?parseDate(dateToken.raw,datesContext):{date:'',warnings:[]};warnings.push(...parsedDate.warnings);
    const canReconcile=previousBalance!==null&&parsedDate.date&&(previousDate?previousDate<=parsedDate.date:previousIsOpening);
    let reconciledType='',ambiguousMapping=false;
    if(schema?.usable&&canReconcile&&!creditCard){
      const alternatives=[amounts,mappedAmounts(row,schema,'headerStarts')]
        .map(values=>reconciledMapping(values,previousBalance)).filter(Boolean);
      const matches=[...new Map(alternatives.map(result=>[result.key,result])).values()];
      if(matches.length===1){
        amounts=matches[0].amounts;reconciledType=matches[0].type;
        evidence.push('Column positions and exact running-balance change identify the transaction.');
      }else if(matches.length>1){
        ambiguousMapping=true;
        warnings.push('More than one column interpretation reconciles. Verify the transaction amount and direction.');
      }
    }
    const descriptionItems=schema?.usable?row.items.filter(i=>columnFor(schema,{left:i.x,right:i.x+i.width})==='description'):[];
    let description=descriptionItems.length?descriptionItems.map(i=>i.text).join(' '):row.text.slice(leading.offset,amounts[0]?.start??row.text.length).trim();
    description=description.replace(/\s+/g,' ').trim();
    if(SUMMARY_RE.test(description))continue;
    if(!description)warnings.push('The transaction description could not be read.');
    let chosen=null,type='',amount=null;
    if(schema?.usable){
      const transactions=amounts.filter(a=>['debit','credit','amount'].includes(a.role)&&a.cents!==0);
      const unknown=amounts.filter(a=>!['debit','credit','amount','balance'].includes(a.role));
      if(ambiguousMapping){/* Keep both fields unresolved. */}
      else if(transactionCandidate(amounts)){chosen=transactionCandidate(amounts);evidence.push(`Value in the ${chosen.role} column; balance column excluded.`);}
      else if(transactions.length>1)warnings.push('More than one debit, credit, or amount value appears in this row. Verify the transaction amount.');
      else if(unknown.length)warnings.push('A monetary value crosses or does not match the detected columns. Verify the amount.');
      else warnings.push('No transaction amount was found in the amount/debit/credit columns. A balance is never used instead.');
    }else if(!schema&&amounts.length===1){chosen=amounts[0];evidence.push('One monetary value on a dated row.');}
    else warnings.push(schema?'Column headings were found, but their positions are unclear. Verify the amount manually.':amounts.length>1?'Multiple amounts without reliable columns. Verify the transaction amount; a running balance may be present.':'No complete transaction amount was found.');
    if(chosen){
      type=reconciledType||(chosen.role==='debit'?'expense':chosen.role==='credit'?'income':chosen.type);
      if(chosen.conflict||(chosen.type&&type&&chosen.type!==type)){
        warnings.push('The amount sign conflicts with the debit/credit information. Verify the amount and direction.');type='';
      }else{amount=chosen.cents;if(chosen.type)evidence.push(`Explicit ${chosen.type==='income'?'credit / positive':'debit / negative'} indicator.`);}
      if(chosen.role==='debit'&&/[\-(]/.test(chosen.raw)){
        type='';warnings.push('A negative value in a separate debit column may be a reversal. Confirm the money direction.');
      }
      if(!type)warnings.push('Income or expense is unclear. Descriptions alone do not determine money direction.');
      if(amount===0){amount=null;warnings.push('A zero value is not an importable transaction.');}
    }
    if(creditCard){amount=null;type='';warnings.push('Credit-card or balance-owing layout detected. Verify amount and direction; cash-account debit/credit rules may not apply.');}
    if(currencyConflict)warnings.push(`Statement currency (${currencies.join(', ')}) needs verification against ${options.currency||'your ledger currency'}. Amounts are not converted automatically.`);
    const balance=ambiguousMapping?null:runningBalance(amounts);
    if(balance!==null&&canReconcile&&amount!==null&&type){
      const change=type==='income'?amount:-amount;
      if(previousBalance+change!==balance)warnings.push('The running balance does not reconcile with the preceding row. Check for a missing row or incorrect value.');
      else evidence.push('Amount reconciles with the preceding running balance.');
    }
    previousBalance=balance;previousDate=parsedDate.date;previousIsOpening=false;
    output.push({id:crypto.randomUUID(),raw:row.text,page:row.page,date:parsedDate.date,description,amount,type,
      category:suggestCategory(description,type,options.categories||[]),options:amounts.map(a=>a.raw),selected:true,
      warnings:[...new Set(warnings)],evidence,needsReview:warnings.length>0,verified:false});
  }
  return output;
}
