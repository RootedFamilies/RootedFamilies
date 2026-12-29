(function(){
'use strict';
window.RFReferralLinks={mount(client,authorized){
 const $=id=>document.getElementById(id),label=$('rf-link-label'),create=$('rf-link-create'),refresh=$('rf-link-refresh'),list=$('rf-link-list'),status=$('rf-link-status'),prev=$('rf-link-prev'),next=$('rf-link-next');
 let page=0,loaded=false,busy=false,generation=0;
 const node=(tag,content)=>{const e=document.createElement(tag);e.textContent=content;return e;};
 const current=g=>authorized()&&g===generation;
 function lock(value){busy=value;create.disabled=refresh.disabled=value;prev.disabled=next.disabled=true;for(const b of list.querySelectorAll('button'))b.disabled=value;}
 function reset(){generation++;page=0;loaded=false;busy=false;label.value='';list.replaceChildren();status.textContent='';lock(false);}
 function draw(rows,total){
  list.replaceChildren();
  for(const item of rows){
   const row=document.createElement('article');row.className='rf-link-row';
   row.append(node('strong',item.label),node('p',(item.archived_at?'Archived':'Active')+' · '+item.requests+' request(s) · '+item.approved+' approved · '+item.completed+' completed'));
   if(!item.archived_at){
    const input=document.createElement('input');input.type='url';input.readOnly=true;input.setAttribute('aria-label','Referral link for '+item.label);input.value='https://rootedfamilies.world/?source=friend_family&ref='+encodeURIComponent(item.code)+'#booking';row.append(input);
    const actions=document.createElement('div');actions.className='rf-link-actions';
    const copy=node('button','Copy link');copy.type='button';copy.className='light-button';copy.addEventListener('click',async()=>{if(!authorized()||busy)return;try{await navigator.clipboard.writeText(input.value);if(authorized())status.textContent='Link copied.';}catch{input.focus();input.select();status.textContent='Select and copy the link manually.';}});
    const archive=node('button','Archive link');archive.type='button';archive.className='light-button';archive.addEventListener('click',async()=>{if(!authorized()||busy||!window.confirm('Archive this link? Future bookings will no longer count toward it. Past counts stay.'))return;const g=generation;lock(true);status.textContent='Archiving…';try{const {data,error}=await client.rpc('rf_archive_referral_link',{p_code:item.code});if(!current(g))return;if(error||data!==true)throw Error();lock(false);await load('Link archived.');}catch{if(current(g)){lock(false);status.textContent='Could not archive the link. Refresh and retry.';}}});
    actions.append(copy,archive);row.append(actions);
   }
   list.append(row);
  }
  if(!rows.length)list.append(node('p','No referral links on this page.'));
  prev.disabled=page===0;next.disabled=(page+1)*25>=total;
 }
 async function load(message){
  if(!authorized()||busy)return;const g=++generation;lock(true);status.textContent='Loading private referral links…';
  try{const [report,count]=await Promise.all([client.rpc('rf_referral_report',{p_page:page}),client.from('referral_links').select('code',{head:true,count:'exact'})]);if(!current(g))return;if(report.error||count.error||!Array.isArray(report.data))throw Error();lock(false);draw(report.data,count.count??0);loaded=true;status.textContent=(message?message+' ':'')+'Page '+(page+1)+' · '+(count.count??0)+' link(s).';}catch{if(current(g)){lock(false);list.replaceChildren();loaded=false;status.textContent='Could not load referral links. Refresh to retry.';}}
 }
 async function newLink(){
  if(!authorized()||busy)return;const value=label.value.trim();if(!value||value.length>80){status.textContent='Enter a private label up to 80 characters.';return;}
  const g=++generation;lock(true);status.textContent='Creating referral link…';
  try{const {error}=await client.from('referral_links').insert({label:value});if(!current(g))return;if(error)throw Error();label.value='';page=0;lock(false);await load('Link created.');}catch{if(current(g)){lock(false);status.textContent='Could not create the link. Refresh before retrying.';}}
 }
 create.addEventListener('click',newLink);refresh.addEventListener('click',()=>{page=0;load()});prev.addEventListener('click',()=>{if(page>0){page--;load()}});next.addEventListener('click',()=>{page++;load()});
 reset();return{activate(){if(!busy&&!loaded)load()},reset};
}};
})();
