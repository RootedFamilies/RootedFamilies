const assert=require('node:assert/strict');
require('../business-tools.js');require('../growth-tools.js');
const B=global.RFBusiness,G=global.RFGrowth,now=new Date('2026-12-29T15:00:00Z');
const consent={marketing_requested:true,marketing_requested_at:'2026-12-29T12:00:00Z',marketing_consent_version:'email-updates-2026-12-29'};
const rows=[
{id:1,email:'synthetic@example.invalid',name:'Synthetic',category:'Family Portrait',status:'approved',date:'2026-12-28',time:'10:30:00',session_completed_at:'2026-12-28T18:00:00Z',...consent},
{id:2,email:'SYNTHETIC@example.invalid',name:'Synthetic',status:'approved',date:'2026-12-29',time:'11:00:00',session_completed_at:'2026-12-29T14:30:00Z'},
{id:3,email:'second@example.invalid',name:'Second',status:'Approved',date:'2027-01-15',time:'08:05:00',referral_source:'instagram',...consent},
{id:4,email:'second@example.invalid',name:'Second',status:'Pending',date:'2027-01-15',time:'13:00:00'},
{id:5,email:'third@example.invalid',status:'Declined',date:'2027-01-15',time:'10:00:00',session_completed_at:'2026-12-29T13:00:00Z'}];
const notes=new Map([['synthetic@example.invalid',{marketing_permission:'verified',marketing_permission_at:'2026-12-29T13:00:00Z'}],['second@example.invalid',{marketing_permission:'blocked',marketing_permission_at:'2026-12-29T14:00:00Z'}]]);
const r=G.report(rows,B,notes);assert.equal(r.completed,2);assert.equal(r.repeatCompleted,1);assert.equal(r.marketingRequested,2);assert.equal(r.marketingVerified,1);assert.equal(r.marketingBlocked,1);assert.equal(G.report(rows,B).marketingVerified,null);
assert.equal(G.latestRequest([rows[0]]),consent.marketing_requested_at);assert.equal(G.latestRequest([{...consent,marketing_consent_version:'invalid'}]),null);
assert(!G.csv(r).includes('example.invalid'));assert.match(G.csv(r),/Recorded completed sessions/);
const ics=G.calendar(rows,B,now);assert.match(ics,/UID:booking-3@rootedfamilies.world/);assert.match(ics,/DTSTART;TZID=America\/New_York:20270115T080500/);assert.equal((ics.match(/BEGIN:VEVENT/g)||[]).length,1);assert(!ics.includes('example.invalid'));assert(!ics.includes('Synthetic'));assert(!ics.includes('ATTENDEE'));assert.match(ics,/METHOD:PUBLISH/);assert.match(ics,/DTSTAMP:20261229T150000Z/);
assert.equal(G.source('constructor'),null);assert.match(G.draft('family','instagram'),/source=instagram/);
console.log('Consent, suppression, completed-session loyalty, aggregate privacy and calendar tests passed.');