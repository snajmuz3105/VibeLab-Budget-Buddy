import { demoState, checkState } from './core.mjs';
const KEY='vibelab.budget.v1';
let raw=null;
export let record;
export function loadLocal(){
  raw=localStorage.getItem(KEY);
  record=raw?JSON.parse(raw):{state:demoState(),revision:0,cloudVersion:0,dirty:false};
  checkState(record.state);
  return structuredClone(record.state);
}
export function saveLocal(state,{cloudVersion=record.cloudVersion,dirty=true}={}){
  if(localStorage.getItem(KEY)!==raw) throw new Error('Your budget changed in another tab. Reload this page before making more changes.');
  checkState(state);
  const next={state,revision:record.revision+1,cloudVersion,dirty};
  const nextRaw=JSON.stringify(next);
  localStorage.setItem(KEY,nextRaw); // Do not update memory if storage is full or blocked.
  record=structuredClone(next);raw=nextRaw;
}
export function onOtherTab(callback){addEventListener('storage',event=>{if(event.key===KEY)callback();});}

// Supabase uses an anonymous authenticated identity with owner-only RLS policies.
// No bank PDF or extracted raw text is sent to the database.
export class CloudStore {
  constructor(config,onStatus){
    this.url=(config.supabaseUrl||'').replace(/\/$/,'');this.key=config.supabasePublishableKey||'';
    this.enabled=Boolean(this.url&&this.key);this.status=onStatus;this.session=null;this.busy=false;this.stopped=false;
    if(this.enabled&&(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(this.url)||this.key.startsWith('sb_secret_'))) throw new Error('Use a Supabase project URL and publishable key in config.js.');
    if(this.enabled&&this.key.startsWith('ey')){try{if(JSON.parse(atob(this.key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role==='service_role')throw new Error('Never use a service-role key in config.js.');}catch(e){if(e.message.includes('service-role'))throw e;}}
    this.sessionKey=`vibelab.session.${this.url}`;
  }
  async request(path,{method='GET',body,auth=true}={}){
    const headers={apikey:this.key,'Content-Type':'application/json'};
    if(auth){await this.authenticate();headers.Authorization=`Bearer ${this.session.access_token}`;}
    const response=await fetch(`${this.url}${path}`,{method,headers,...(body!==undefined?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(15000)});
    const text=await response.text();let data;try{data=text?JSON.parse(text):null;}catch{data=null;}
    if(!response.ok)throw new Error(response.status===409||data?.message==='VERSION_CONFLICT'?'Cloud conflict: a newer budget exists. Open storage settings to review it.':`Supabase: ${data?.msg||data?.message||data?.error_description||response.statusText}`);
    return data;
  }
  async authenticate(){
    if(!this.session){const saved=localStorage.getItem(this.sessionKey);if(saved)this.session=JSON.parse(saved);}
    if(this.session&&this.session.expires_at>Date.now()/1000+90)return;
    const refreshing=Boolean(this.session?.refresh_token);
    this.session=await this.request(refreshing?'/auth/v1/token?grant_type=refresh_token':'/auth/v1/signup',{method:'POST',auth:false,body:refreshing?{refresh_token:this.session.refresh_token}:{data:{app:'VibeLab'}}});
    if(!this.session.access_token||!this.session.user?.id)throw new Error('Enable anonymous sign-ins in your Supabase project.');
    this.session.expires_at ||= Math.floor(Date.now()/1000)+this.session.expires_in;
    localStorage.setItem(this.sessionKey,JSON.stringify(this.session));
  }
  async pull(){await this.authenticate();const rows=await this.request(`/rest/v1/budget_states?user_id=eq.${encodeURIComponent(this.session.user.id)}&select=payload,version`);return rows[0]||null;}
  async push(state,version){
    const result=await this.request('/rest/v1/rpc/save_budget_state',{method:'POST',body:{new_payload:state,expected_version:version}});
    return Number(result);
  }
}
