(function(root){
'use strict';
const fields={
 subscribers:['email','first_name','preferences','status','consent_version','requested_at','verified_at','unsubscribed_at'],
 campaign_plans:['campaign_key','holiday_name','occasion_date','planned_date','kind','subject','body','state','date_confirmed','created_at','audience_preference'],
 referral_links:['code','label','created_at','archived_at'],
 session_feedback:['booking_id','rating','comment','submitted_at'],
 contact_permissions:['contact_email','marketing_permission','marketing_permission_at'],
 booking_growth:['id','referral_source','referral_code','marketing_requested','marketing_requested_at','marketing_consent_version','session_completed_at']
};
const primary={subscribers:'email',campaign_plans:'campaign_key',referral_links:'code',session_feedback:'booking_id',contact_permissions:'contact_email',booking_growth:'id'};
const keys=Object.keys(fields);
function exactKeys(o,expected){return o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===expected.length&&expected.every(k=>Object.prototype.hasOwnProperty.call(o,k));}
function validateSnapshot(s){
 if(!exactKeys(s,['format','schema_version','generated_at','counts','data','restore_mode','live_sending_enabled'])||s.format!=='rooted-families-growth-backup'||s.schema_version!==1||s.restore_mode!=='manual-review-only'||s.live_sending_enabled!==false||typeof s.generated_at!=='string'||!Number.isFinite(Date.parse(s.generated_at))||!exactKeys(s.data,keys)||!exactKeys(s.counts,keys))throw Error('Unsupported or incomplete growth backup.');
 for(const k of keys){
  const rows=s.data[k],n=s.counts[k];if(!Array.isArray(rows)||!Number.isSafeInteger(n)||n<0||n>5000||rows.length!==n)throw Error('Incomplete record count: '+k);
  const seen=new Set();for(const row of rows){
   if(!exactKeys(row,fields[k])||typeof row[primary[k]]!=='string'||!row[primary[k]]||seen.has(row[primary[k]]))throw Error('Invalid or duplicate record: '+k);
   seen.add(row[primary[k]]);
   if(k==='subscribers'&&(!['verified','pending','unsubscribed'].includes(row.status)||!Array.isArray(row.preferences)||!row.preferences.length||row.preferences.some(p=>!['seasonal','national','cultural','studio'].includes(p))))throw Error('Invalid subscriber record.');
   if(k==='campaign_plans'&&!['draft','planned','paused'].includes(row.state))throw Error('Invalid campaign status.');
   if(k==='referral_links'&&!/^[a-f0-9]{32}$/.test(row.code))throw Error('Invalid referral code.');
   if(k==='session_feedback'&&(!Number.isInteger(row.rating)||row.rating<1||row.rating>5))throw Error('Invalid feedback rating.');
  }
 }
 return s.counts;
}
async function hash(s){const bytes=new TextEncoder().encode(JSON.stringify(s));const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));return Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('');}
async function pack(snapshot){validateSnapshot(snapshot);return {snapshot,sha256:await hash(snapshot)};}
async function verify(pkg){if(!exactKeys(pkg,['snapshot','sha256'])||typeof pkg.sha256!=='string'||!/^[a-f0-9]{64}$/.test(pkg.sha256))throw Error('Missing backup checksum.');const counts=validateSnapshot(pkg.snapshot);if(await hash(pkg.snapshot)!==pkg.sha256)throw Error('Backup integrity check failed: file was changed or damaged.');return counts;}
function summary(counts){return [counts.subscribers+' subscribers',counts.campaign_plans+' plans',counts.referral_links+' referral links',counts.session_feedback+' feedback records',counts.contact_permissions+' contact permissions',counts.booking_growth+' booking growth records'].join(' · ');}
function mount(client,authorized,download){
 const $=id=>document.getElementById(id),button=$('growth-backup'),input=$('growth-backup-file'),status=$('growth-backup-status');
 let generation=0,busy=false;function reset(){generation++;busy=false;button.disabled=false;input.disabled=false;input.value='';status.textContent='';}
 function lock(value){busy=value;button.disabled=input.disabled=value;}
 button.addEventListener('click',async()=>{if(!authorized()||busy)return;const g=++generation;lock(true);status.textContent='Preparing the private growth backup…';try{const {data,error}=await client.rpc('rf_growth_backup_snapshot');if(g!==generation||!authorized())return;if(error||!data)throw Error('Could not prepare a complete snapshot.');const pkg=await pack(data);if(g!==generation||!authorized())return;download(JSON.stringify(pkg,null,2),'rooted-families-growth-backup-'+data.generated_at.slice(0,10)+'.json','application/json');status.textContent='Backup prepared. '+summary(data.counts)+'. Keep it private.';}catch(e){if(g===generation&&authorized())status.textContent='Growth backup not created. '+(e.message||'Please retry.');}finally{if(g===generation&&authorized())lock(false);}});
 input.addEventListener('change',async()=>{if(!authorized()||busy)return;const f=input.files&&input.files[0];if(!f)return;const g=++generation;lock(true);status.textContent='Validating this file locally…';try{if(f.size>20*1024*1024)throw Error('File exceeds validation size limit.');const pkg=JSON.parse(await f.text());const counts=await verify(pkg);if(g!==generation||!authorized())return;status.textContent='Backup structure and checksum valid. '+summary(counts)+'. No data restored or uploaded.';}catch(e){if(g===generation&&authorized())status.textContent='Backup validation failed. '+(e.message||'Invalid file.');}finally{if(g===generation&&authorized()){lock(false);input.value='';}}});
 reset();return{reset};
}
const api={validateSnapshot,pack,verify,summary,mount};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RFGrowthBackup=api;
})(typeof window!=='undefined'?window:globalThis);
