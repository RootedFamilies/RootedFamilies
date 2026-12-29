(function(root){
  'use strict';
  const ZONE = 'America/New_York';
  const categoryLabels = ['Individual Portrait','Family Portrait','Pet Photography','Maternity','Couples','Graduation','Birthday / Event','Commercial / Branding','Other','Singles & Couples','Family','Pets','Graduations','Portraits','Events'];
  const categoryMap = new Map(categoryLabels.map(x=>[x.toLowerCase(),x]));
  const norm = value => String(value??'').trim().toLowerCase();
  const validEmail = value => {
    const email=norm(value);
    return email.length<=254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)?email:null;
  };
  const statusOf = value => {
    const s=norm(value);
    return ['pending','approved','declined'].includes(s)?s:'other';
  };
  const statusLabel = value => ({pending:'Pending',approved:'Approved',declined:'Declined',other:'Other / unknown'})[statusOf(value)];
  function dateKey(value=new Date()){
    const date=value instanceof Date?value:new Date(value);
    if(Number.isNaN(date.getTime())) return null;
    const parts=new Intl.DateTimeFormat('en-US',{timeZone:ZONE,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
    const read=t=>parts.find(p=>p.type===t)?.value;
    return [read('year'),read('month'),read('day')].join('-');
  }
  function validDate(value){
    if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
    const d=new Date(value+'T12:00:00Z');
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0,10)===value;
  }
  function addDays(day,n){
    const date=new Date(day+'T12:00:00Z');
    date.setUTCDate(date.getUTCDate()+n);
    return date.toISOString().slice(0,10);
  }
  function prettyDate(value){
    if(!validDate(value))return 'Date not set';
    return new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'short',day:'numeric',year:'numeric'}).format(new Date(value+'T12:00:00Z'));
  }
  function prettyTime(value){
    const m=String(value||'').match(/^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/);
    if(!m||+m[1]>23||+m[2]>59)return 'Time not set';
    return (+m[1]%12||12)+':'+m[2]+' '+(+m[1]>=12?'PM':'AM');
  }
  function createdEpoch(row){const t=Date.parse(row.created_at);return Number.isFinite(t)?t:0;}
  function newest(a,b){return createdEpoch(b)-createdEpoch(a)||String(b.id).localeCompare(String(a.id),'en',{numeric:true});}
  function schedule(a,b){
    return (validDate(a.date)?a.date:'9999-99-99').localeCompare(validDate(b.date)?b.date:'9999-99-99')||
      String(a.time||'99:99').localeCompare(String(b.time||'99:99'))||newest(a,b);
  }
  function groupContacts(rows){
    const groups=new Map();let noEmail=0;
    for(const row of [...rows].sort(newest)){
      const email=validEmail(row.email);
      if(!email){noEmail++;continue;}
      if(!groups.has(email))groups.set(email,{email,rows:[],names:new Set(),phones:new Set()});
      const g=groups.get(email);
      g.rows.push(row);
      if(norm(row.name))g.names.add(String(row.name).trim());
      if(norm(row.phone))g.phones.add(String(row.phone).trim());
    }
    const contacts=[...groups.values()].map(g=>({...g,name:[...g.names][0]||'Unnamed contact',phone:[...g.phones][0]||'',names:[...g.names],phones:[...g.phones],latest:g.rows[0]}));
    return {contacts,noEmail};
  }
  function totals(rows,today=dateKey()){
    const counts={pending:0,approved:0,declined:0,other:0};
    for(const r of rows)counts[statusOf(r.status)]++;
    const {contacts,noEmail}=groupContacts(rows);
    const coming=rows.filter(r=>validDate(r.date)&&r.date>=today&&r.date<=addDays(today,29)&&['pending','approved'].includes(statusOf(r.status))).sort(schedule);
    return {...counts,total:rows.length,contacts:contacts.length,repeat:contacts.filter(g=>g.rows.length>1).length,noEmail,coming,
      approvalRate:counts.approved+counts.declined?counts.approved/(counts.approved+counts.declined):null};
  }
  function filterBookings(rows,filters,today=dateKey()){
    const query=norm(filters.search), status=filters.status||'all',category=filters.category||'all',sort=filters.sort||'latest';
    const list=rows.filter(r=>{
      if((status==='upcoming'||status==='next30')&&!(validDate(r.date)&&r.date>=today&&(status==='upcoming'||r.date<=addDays(today,29))&&['pending','approved'].includes(statusOf(r.status))))return false;
      if(status!=='all'&&status!=='upcoming'&&status!=='next30'&&statusOf(r.status)!==status)return false;
      if(category!=='all'&&reportCategory(r.category)!==category)return false;
      if(query&&![r.id,r.name,r.email,r.phone,r.category,r.date].some(v=>norm(v).includes(query)))return false;
      return true;
    });
    return list.sort(sort==='schedule'?schedule:newest);
  }
  function reportCategory(value){return categoryMap.get(norm(value))||'Other / uncategorized';}
  function report(rows,period,today=dateKey()){
    const start=period==='all'?null:addDays(today,-Math.max(0,Number(period)-1));
    const selected=rows.filter(r=>{const d=r.created_at?dateKey(r.created_at):null;return start===null||Boolean(d&&d>=start&&d<=today);});
    const stats=totals(selected,today);
    const monthStarts=[];
    const end=new Date(today.slice(0,7)+'-01T12:00:00Z');
    for(let i=11;i>=0;i--){
      const d=new Date(end);d.setUTCMonth(d.getUTCMonth()-i);
      const month=d.toISOString().slice(0,7);
      if(!start||month>=start.slice(0,7))monthStarts.push(month);
    }
    const byMonth=new Map(monthStarts.map(m=>[m,0])),byCategory=new Map();
    for(const r of selected){
      const d=r.created_at?dateKey(r.created_at):null;
      const m=d?.slice(0,7);
      if(byMonth.has(m))byMonth.set(m,byMonth.get(m)+1);
      const c=reportCategory(r.category);byCategory.set(c,(byCategory.get(c)||0)+1);
    }
    return {start,today,period,stats,months:[...byMonth].map(([label,count])=>({label,count})),categories:[...byCategory].map(([label,count])=>({label,count})).sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label))};
  }
  function csvReport(data){
    const cell=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
    const rows=[['Section','Metric','Value'],['Period','Start',data.start||'All dates'],['Period','End',data.today]];
    for(const [label,value] of [['Requests',data.stats.total],['Pending',data.stats.pending],['Approved',data.stats.approved],['Declined',data.stats.declined],['Other / unknown',data.stats.other],['Distinct email contacts',data.stats.contacts],['Repeat email contacts',data.stats.repeat],['Approval rate among decided requests',data.stats.approvalRate===null?'N/A':(data.stats.approvalRate*100).toFixed(1)+'%']])rows.push(['Summary',label,value]);
    for(const r of data.months)rows.push(['Requests by received month',r.label,r.count]);
    for(const r of data.categories)rows.push(['Requests by session category',r.label,r.count]);
    return rows.map(row=>row.map(cell).join(',')).join('\r\n');
  }
  root.RFBusiness={ZONE,norm,validEmail,statusOf,statusLabel,dateKey,validDate,addDays,prettyDate,prettyTime,newest,schedule,groupContacts,totals,filterBookings,reportCategory,report,csvReport};
})(typeof window!=='undefined'?window:globalThis);
