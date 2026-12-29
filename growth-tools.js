(function(root){
'use strict';
const channels=Object.freeze({instagram:'Instagram',facebook:'Facebook',google:'Google / search',friend_family:'Friend or family',returning_customer:'Returning customer',website:'Website',other:'Other'});
const source=v=>typeof v==='string'&&Object.hasOwn(channels,v)?v:null;
const label=v=>channels[source(v)]||'Not recorded';
function campaignLink(v){const key=source(v);return 'https://rootedfamilies.world/'+(key?'?source='+encodeURIComponent(key):'')+'#booking'}
const templates=Object.freeze({
family:'Make time for the moments that matter. Rooted Families Photo Studios helps you capture the connections that last. Request a family photography session:',
portrait:'Your story deserves to be remembered. Explore individual and couples portraits with Rooted Families Photo Studios. Request a session:',
graduation:'Celebrate the work, the milestone, and the next chapter. Request graduation photography with Rooted Families Photo Studios:',
event:'Preserve the special moments and people who make your celebration memorable. Tell Rooted Families Photo Studios about your event:',
referral:'Know someone looking for a photographer? Share Rooted Families Photo Studios with them. Capturing the connections that last:'
});
function draft(kind,channel){return (typeof kind==='string'&&Object.hasOwn(templates,kind)?templates[kind]:templates.family)+'\n\n'+campaignLink(channel)}
function report(rows,B){
 const counts=Object.keys(channels).concat('unknown').map(key=>({key,label:key==='unknown'?'Not recorded':channels[key],requests:0,approved:0}));
 const map=new Map(counts.map(r=>[r.key,r]));
 for(const r of rows){const c=map.get(source(r.referral_source)||'unknown');c.requests++;if(B.statusOf(r.status)==='approved')c.approved++;}
 const {contacts,noEmail}=B.groupContacts(rows);
 const repeat=contacts.map(c=>({name:c.name,email:c.email,requests:c.rows.length,approved:c.rows.filter(r=>B.statusOf(r.status)==='approved').length})).filter(c=>c.requests>1).sort((a,b)=>b.approved-a.approved||b.requests-a.requests||a.name.localeCompare(b.name));
 return {total:rows.length,known:rows.length-map.get('unknown').requests,contacts:contacts.length,repeat,repeatApproved:repeat.filter(c=>c.approved>=2).length,noEmail,counts};
}
function csv(r){const rows=[['Channel','Booking requests','Approved requests'],...r.counts.map(x=>[x.label,x.requests,x.approved]),[],['Distinct email contacts',r.contacts],['Repeat request contacts',r.repeat.length],['Contacts with 2+ approved requests',r.repeatApproved],['Requests without valid email',r.noEmail],['Note','Self-reported channel; approvals are not proof of completed sessions or marketing permission.']];return rows.map(a=>a.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n')}
root.RFGrowth={channels,source,label,campaignLink,draft,report,csv};
})(typeof window!=='undefined'?window:globalThis);
