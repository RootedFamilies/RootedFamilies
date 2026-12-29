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
function latestRequest(rows){return rows.filter(r=>r.marketing_requested===true&&r.marketing_consent_version==='email-updates-2026-12-29'&&Number.isFinite(Date.parse(r.marketing_requested_at))).map(r=>r.marketing_requested_at).sort((a,b)=>Date.parse(b)-Date.parse(a))[0]||null}
function completed(row,B){return B.statusOf(row.status)==='approved'&&Number.isFinite(Date.parse(row.session_completed_at))}
function report(rows,B,notes=null){
 const counts=Object.keys(channels).concat('unknown').map(key=>({key,label:key==='unknown'?'Not recorded':channels[key],requests:0,approved:0}));
 const map=new Map(counts.map(r=>[r.key,r]));
 for(const r of rows){const c=map.get(source(r.referral_source)||'unknown');c.requests++;if(B.statusOf(r.status)==='approved')c.approved++;}
 const {contacts,noEmail}=B.groupContacts(rows);
 const repeat=contacts.map(c=>({name:c.name,email:c.email,requests:c.rows.length,approved:c.rows.filter(r=>B.statusOf(r.status)==='approved').length,completed:c.rows.filter(r=>completed(r,B)).length})).filter(c=>c.requests>1).sort((a,b)=>b.completed-a.completed||b.approved-a.approved||b.requests-a.requests||a.name.localeCompare(b.name));
 const requested=contacts.filter(c=>latestRequest(c.rows));
 const verified=notes?requested.filter(c=>{const p=notes.get(c.email);return p?.marketing_permission==='verified'&&c.rows.some(r=>latestRequest([r])&&Date.parse(r.marketing_requested_at)<=Date.parse(p.marketing_permission_at))}).length:null;
 const blocked=notes?[...notes.values()].filter(p=>p.marketing_permission==='blocked').length:null;
 return {total:rows.length,known:rows.length-map.get('unknown').requests,contacts:contacts.length,repeat,repeatApproved:repeat.filter(c=>c.approved>=2).length,completed:rows.filter(r=>completed(r,B)).length,repeatCompleted:repeat.filter(c=>c.completed>=2).length,marketingRequested:requested.length,marketingVerified:verified,marketingBlocked:blocked,noEmail,counts};
}
function csv(r){const rows=[['Channel','Booking requests','Approved requests'],...r.counts.map(x=>[x.label,x.requests,x.approved]),[],['Distinct email contacts',r.contacts],['Repeat request contacts',r.repeat.length],['Contacts with 2+ approved requests',r.repeatApproved],['Recorded completed sessions',r.completed],['Repeat completed-session contacts',r.repeatCompleted],['Marketing requests (contacts)',r.marketingRequested],['Verified permissions (contacts)',r.marketingVerified??'Unavailable'],['Blocked contacts',r.marketingBlocked??'Unavailable'],['Requests without valid email',r.noEmail],['Note','Self-reported channel; approvals are not proof of completed sessions or marketing permission.']];return rows.map(a=>a.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n')}
function calendar(rows,B,now=new Date()){
 const ts=now.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Rooted Families//Approved Session Export//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:Rooted Families sessions','X-WR-TIMEZONE:America/New_York','BEGIN:VTIMEZONE','TZID:America/New_York','BEGIN:DAYLIGHT','DTSTART:20070311T020000','RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU','TZOFFSETFROM:-0500','TZOFFSETTO:-0400','TZNAME:EDT','END:DAYLIGHT','BEGIN:STANDARD','DTSTART:20071104T020000','RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU','TZOFFSETFROM:-0400','TZOFFSETTO:-0500','TZNAME:EST','END:STANDARD','END:VTIMEZONE'];
 for(const r of rows){const id=String(r.id),time=String(r.time||'').match(/^(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/);
 if(B.statusOf(r.status)!=='approved'||!B.validDate(r.date)||r.date<B.dateKey(now)||!time||+time[1]>23||+time[2]>59||+(time[3]||0)>59||!/^\d+$/.test(id)||completed(r,B))continue;
 lines.push('BEGIN:VEVENT','UID:booking-'+id+'@rootedfamilies.world','DTSTAMP:'+ts,'DTSTART;TZID=America/New_York:'+r.date.replace(/-/g,'')+'T'+time[1]+time[2]+(time[3]||'00'),'SUMMARY:Rooted Families session #'+id,'DESCRIPTION:Approved booking. Check the private dashboard for details.','STATUS:CONFIRMED','END:VEVENT');
 }
 return lines.concat('END:VCALENDAR','').join('\r\n');
}
root.RFGrowth={channels,source,label,campaignLink,draft,report,csv,latestRequest,completed,calendar};
})(typeof window!=='undefined'?window:globalThis);
