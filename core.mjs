// All money is stored as whole cents to avoid floating-point rounding errors.
export const CATEGORIES = ['Groceries', 'Housing', 'Transport', 'Dining', 'Shopping', 'Entertainment', 'Health', 'Utilities', 'Travel', 'Other'];
export const WIDGETS = ['overview', 'budgets', 'comparison', 'goals', 'transactions'];
export const THEMES = [
  { id: 'kingdom', name: 'Mushroom Kingdom', subtitle: 'Blue skies. A fresh start.', price: 0, icon: 'mushroom' },
  { id: 'underwater', name: 'Underwater World', subtitle: 'Make waves with your savings.', price: 50, icon: 'wave' },
  { id: 'desert', name: 'Desert Land', subtitle: 'A golden hour for your goals.', price: 100, icon: 'sun' },
  { id: 'castle', name: 'Bowser’s Castle', subtitle: 'Take your budget to the next level.', price: 150, icon: 'castle' }
];
export function id() { return crypto.randomUUID(); }
export function localDate(date = new Date()) { return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`; }
export function previousMonth(month) { const [y,m] = month.split('-').map(Number); return `${m===1?y-1:y}-${String(m===1?12:m-1).padStart(2,'0')}`; }
export function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y,m,d] = value.split('-').map(Number);
  const date = new Date(y,m-1,d);
  return y >= 1900 && y <= 2100 && date.getFullYear()===y && date.getMonth()===m-1 && date.getDate()===d;
}
export function moneyToCents(value, allowZero = false) {
  const str = String(value).trim();
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(str)) throw new Error('Enter an amount with up to two decimal places.');
  const [whole, fraction = ''] = str.split('.');
  const cents = Number(whole)*100 + Number(fraction.padEnd(2,'0'));
  if (cents < (allowZero?0:1) || cents > 999999999) throw new Error('Enter an amount between $0.01 and $9,999,999.99.');
  return cents;
}
export function emptyState() {
  return { version:1, demo:false, started:true, setupComplete:false, profile:{name:'Player',currency:'CAD'}, transactions:[], budgets:[], goals:[], rewards:[], purchases:[], theme:'kingdom', motion:true, widgets:[...WIDGETS], hidden:[], hiddenMetrics:[] };
}
export function demoState(today = localDate()) {
  const state=emptyState(), month=today.slice(0,7), prev=previousMonth(month);
  state.demo=true; state.started=false; state.profile.name='Player';
  state.transactions = [
    ['income',200000,'Salary','Monthly pay',`${month}-01`],
    ['expense',40000,'Housing','Rent contribution',`${month}-01`],
    ['expense',10000,'Groceries','Weekly groceries',today],
    ['income',180000,'Salary','Monthly pay',`${prev}-01`],
    ['expense',40000,'Housing','Rent contribution',`${prev}-01`],
    ['expense',15000,'Groceries','Groceries',`${prev}-12`],
    ['expense',10000,'Transport','Transit pass & rides',`${prev}-18`]
  ].map(([type,amount,category,description,date])=>({id:id(),type,amount,category,description,date}));
  state.budgets = [['Groceries',30000],['Housing',60000],['Transport',15000],['Dining',15000]].map(([category,limit])=>({id:id(),month,category,limit}));
  state.goals=[{id:id(),name:'Next adventure',kind:'Vacation / trip',target:120000,deadline:`${Number(month.slice(0,4))+1}-07-01`,contributions:[{id:id(),amount:40000,date:`${prev}-20`},{id:id(),amount:10000,date:today}]},{id:id(),name:'Emergency fund',kind:'Savings',target:200000,deadline:'',contributions:[]}];
  state.rewards=[{id:'demo-welcome',coins:50,label:'Demo starting coins'}];
  return state;
}
export function summary(state, month) {
  const list=state.transactions.filter(t=>t.date.startsWith(month));
  const income=list.filter(t=>t.type==='income').reduce((n,t)=>n+t.amount,0);
  const expenses=list.filter(t=>t.type==='expense').reduce((n,t)=>n+t.amount,0);
  const saved=state.goals.flatMap(g=>g.contributions).filter(c=>c.date.startsWith(month)).reduce((n,c)=>n+c.amount,0);
  return {income,expenses,remaining:income-expenses,saved};
}
export function availableCash(state, through=localDate()) {
  return state.transactions.filter(t=>t.date<=through).reduce((n,t)=>n+(t.type==='income'?t.amount:-t.amount),0)-state.goals.flatMap(g=>g.contributions).filter(c=>c.date<=through).reduce((n,c)=>n+c.amount,0);
}
export function goalTotal(goal) { return goal.contributions.reduce((n,c)=>n+c.amount,0); }
export function spending(state, month, category) { return state.transactions.filter(t=>t.type==='expense'&&t.date.startsWith(month)&&t.category.toLowerCase()===category.toLowerCase()).reduce((n,t)=>n+t.amount,0); }
export function coins(state) { return state.rewards.reduce((n,r)=>n+r.coins,0)-state.purchases.reduce((n,p)=>n+p.price,0); }
export function awardMilestones(state,today=localDate()) {
  const earned=[];
  const award=(key,value,label)=>{ if(!state.rewards.some(r=>r.id===key)) { const reward={id:key,coins:value,label}; state.rewards.push(reward); earned.push(reward); } };
  for(const goal of state.goals) if(goalTotal(goal)>=goal.target) award(`goal:${goal.id}`,100,`Completed ${goal.name}`);
  for(const budget of state.budgets) {
    const spent=spending(state,budget.month,budget.category);
    if(budget.month<today.slice(0,7)&&spent>0&&spent<=budget.limit) award(`budget:${budget.month}:${budget.category.toLowerCase()}`,25,`${budget.category} within budget · ${budget.month}`);
  }
  return earned;
}
export function validateTransaction(input) {
  if (!['income','expense'].includes(input.type)) throw new Error('Choose income or expense.');
  if (!validDate(input.date)) throw new Error('Choose a valid transaction date.');
  const category=String(input.category||'').trim(),description=String(input.description||'').trim();
  if(!category||category.length>60) throw new Error('Enter a category (up to 60 characters).');
  if(!description||description.length>160) throw new Error('Enter a description (up to 160 characters).');
  if(!Number.isSafeInteger(input.amount)||input.amount<=0||input.amount>999999999) throw new Error('Enter a valid positive amount.');
  return {...input,category,description};
}
export function checkState(s) {
  if(!s||s.version!==1||!s.profile||!['CAD','USD','GBP','EUR'].includes(s.profile.currency)) throw new Error('The saved budget format is not supported.');
  if(typeof s.profile.name!=='string'||!s.profile.name.trim()||s.profile.name.length>40) throw new Error('The saved profile name is invalid.');
  if(['demo','started','setupComplete','motion'].some(k=>typeof s[k]!=='boolean')) throw new Error('Saved settings are invalid.');
  for(const k of ['transactions','budgets','goals','rewards','purchases','widgets','hidden']) if(!Array.isArray(s[k])) throw new Error(`Saved ${k} data is missing.`);
  if(s.widgets.length!==WIDGETS.length||new Set(s.widgets).size!==WIDGETS.length||s.widgets.some(w=>!WIDGETS.includes(w))||s.hidden.some(w=>!WIDGETS.includes(w))) throw new Error('The saved dashboard layout is invalid.');
  if(s.hiddenMetrics && (!Array.isArray(s.hiddenMetrics)||s.hiddenMetrics.some(k=>!['income','expenses','remaining','saved'].includes(k)))) throw new Error('Saved metric preferences are invalid.');
  s.transactions.forEach(validateTransaction);
  for(const b of s.budgets) if(!validDate(`${b.month}-01`)||typeof b.category!=='string'||!b.category.trim()||b.category.length>60||!Number.isSafeInteger(b.limit)||b.limit<=0||b.limit>999999999) throw new Error('A saved budget is invalid.');
  if(new Set(s.budgets.map(b=>`${b.month}:${b.category.toLowerCase()}`)).size!==s.budgets.length) throw new Error('Saved category budgets are duplicated.');
  for(const g of s.goals) if(typeof g.name!=='string'||!g.name.trim()||g.name.length>80||typeof g.kind!=='string'||(g.deadline&&!validDate(g.deadline))||!Number.isSafeInteger(g.target)||g.target<=0||g.target>999999999||!Array.isArray(g.contributions)||g.contributions.some(c=>typeof c.id!=='string'||!validDate(c.date)||!Number.isSafeInteger(c.amount)||c.amount<=0||c.amount>999999999)||new Set(g.contributions.map(c=>c.id)).size!==g.contributions.length) throw new Error('A saved goal is invalid.');
  if(!THEMES.some(t=>t.id===s.theme)||s.rewards.some(r=>!Number.isSafeInteger(r.coins)||r.coins<0)||s.purchases.some(p=>!THEMES.some(t=>t.id===p.id&&t.price===p.price))) throw new Error('Saved rewards are invalid.');
  for(const key of ['transactions','budgets','goals','rewards','purchases']) if(s[key].some(v=>typeof v.id!=='string'||!v.id)||new Set(s[key].map(v=>v.id)).size!==s[key].length) throw new Error('Saved data contains invalid or duplicate identifiers.');
  if(coins(s)<0) throw new Error('Saved coin balance is invalid.');
  return s;
}
export function transactionFingerprint(t) { return [t.date,t.type,t.amount,t.description.trim().toLowerCase()].join('|'); }

// Preserve the original import API while keeping extraction separate from finance.
export { parseStatementLines } from './statement.mjs';

// Preserve repeated purchases within a statement, skipping the number already saved.
export function planTransactionImport(candidates, existing, allowDuplicates = false) {
  const remaining = new Map();
  for (const t of existing) { const key=transactionFingerprint(t); remaining.set(key,(remaining.get(key)||0)+1); }
  let skipped=0;
  const additions=candidates.filter(t=>{
    const key=transactionFingerprint(t), count=remaining.get(key)||0;
    if(!allowDuplicates&&count>0){remaining.set(key,count-1);skipped++;return false;}
    return true;
  });
  return { additions, skipped, income:additions.filter(t=>t.type==='income').reduce((n,t)=>n+t.amount,0), expenses:additions.filter(t=>t.type==='expense').reduce((n,t)=>n+t.amount,0) };
}
