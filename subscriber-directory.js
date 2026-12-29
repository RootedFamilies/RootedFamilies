(function(){
'use strict';
window.RFSubscriberDirectory={mount(client,authorized){
 const $=id=>document.getElementById(id),list=$('subscriber-list'),feedback=$('subscriber-feedback'),next=$('subscriber-next'),prev=$('subscriber-prev'),refresh=$('subscriber-refresh');
 let generation=0,page=0,loaded=false,busy=false;
 const text=(tag,value)=>{const e=document.createElement(tag);e.textContent=value;return e};
 function reset(){generation++;page=0;loaded=false;busy=false;list.replaceChildren();feedback.textContent='';for(const id of ['subscriber-verified','subscriber-pending','subscriber-unsubscribed'])$(id).textContent='—';next.disabled=prev.disabled=true;refresh.disabled=false;}
 async function load(){
  if(!authorized()||busy)return;busy=true;const g=++generation;refresh.disabled=next.disabled=prev.disabled=true;feedback.textContent='Loading subscriber records…';
  try{
   const statuses=['verified','pending','unsubscribed'];
   const [records,...counts]=await Promise.all([client.from('marketing_subscribers').select('email,first_name,preferences,status,requested_at,verified_at,unsubscribed_at').order('requested_at',{ascending:false}).order('email').range(page*25,page*25+24),...statuses.map(status=>client.from('marketing_subscribers').select('status',{head:true,count:'exact'}).eq('status',status))]);
   if(g!==generation||!authorized())return;
   if(records.error||counts.some(r=>r.error))throw Error('Could not load subscriber records.');
   counts.forEach((r,i)=>$('subscriber-'+statuses[i]).textContent=String(r.count??0));
   list.replaceChildren();
   const labels={national:'U.S. holidays',seasonal:'Seasonal',cultural:'Cultural and faith celebrations',studio:'Studio holiday offers'};
   for(const row of records.data||[]){
    const el=document.createElement('div');el.className='subscriber-entry';el.append(text('strong',row.first_name?row.first_name+' · '+row.email:row.email),text('span',row.status[0].toUpperCase()+row.status.slice(1)+' · '+(row.preferences||[]).map(p=>labels[p]||p).join(', ')));list.append(el);
   }
   if(!records.data.length)list.append(text('p','No subscriber records on this page.'));
   const total=counts.reduce((n,r)=>n+(r.count??0),0);
   feedback.textContent=total?'Page '+(page+1)+' · '+total+' total records':'No subscribers yet.';
   prev.disabled=page===0;next.disabled=(page+1)*25>=total;loaded=true;
  }catch(e){if(g===generation&&authorized()){list.replaceChildren();feedback.textContent='Could not load subscriber records. Refresh to retry.';loaded=false;}}
  finally{if(g===generation&&authorized()){busy=false;refresh.disabled=false;}}
 }
 refresh.addEventListener('click',()=>{page=0;load()});prev.addEventListener('click',()=>{if(page>0){page--;load()}});next.addEventListener('click',()=>{page++;load()});
 reset();return{activate(){if(!loaded&&!busy)load()},reset};
}};
})();
