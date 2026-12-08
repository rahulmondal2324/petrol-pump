import test from 'node:test';
import assert from 'node:assert/strict';
import {activeOffer,stationMatches,distanceKm,type Station} from '../lib/site-data.ts';
import {contentInput,contactInput} from '../lib/website-validation.ts';
test('offers are visible only in the published effective interval',()=>{
  const t=new Date('2026-06-01T00:00:00Z'),s=new Date('2026-05-01'),e=new Date('2026-07-01');
  assert.equal(activeOffer({published:true,startsAt:s,endsAt:e},t),true);
  assert.equal(activeOffer({published:false,startsAt:s,endsAt:e},t),false);
  assert.equal(activeOffer({published:true,startsAt:s,endsAt:t},t),false);
  assert.equal(activeOffer({published:true,startsAt:e,endsAt:null},t),false);
});
test('location filters combine fuel, facilities and opening hours',()=>{
  const s={name:'Sample station',address:'Main road',city:'Hooghly',pin:'712103',hours:'Open 24 hours',grades:['Petrol','Diesel'],facilities:['Air','Water']} as Station;
  assert.equal(stationMatches(s,'Hooghly 712103',['Diesel','Air','24 hours']),true);
  assert.equal(stationMatches(s,'Hooghly',['EV charging']),false);
  assert.ok(distanceKm({lat:0,lng:0},{lat:0,lng:1})>110);
});
test('live offers and testimonials need actual publication fields',()=>{
  const x={kind:'offer',slug:'draft',title:'Example',body:'test',image:'',published:true,sortOrder:0,startsAt:'',endsAt:'',data:{}};
  assert.equal(contentInput.safeParse(x).success,false);
  assert.equal(contentInput.safeParse({...x,published:false}).success,true);
  assert.equal(contentInput.safeParse({...x,kind:'testimonial',data:{rating:5,reviewDate:'2026-11-01'}}).success,false);
  assert.equal(contentInput.safeParse({...x,kind:'testimonial',data:{rating:5,reviewDate:'2026-11-01',demo:true}}).success,true);
});
test('website forms require consent and five feedback ratings',()=>{
  const x={kind:'FEEDBACK',name:'Demo visitor',email:'visitor@example.test',phone:'1234567890',station:'station',category:'General feedback',subject:'Demo subject',message:'Demo message',consent:true};
  assert.equal(contactInput.safeParse(x).success,false);
  assert.equal(contactInput.safeParse({...x,ratings:{overall:5,fuel:4,staff:5,cleanliness:4,facility:5}}).success,true);
  assert.equal(contactInput.safeParse({...x,consent:false,ratings:{overall:5,fuel:4,staff:5,cleanliness:4,facility:5}}).success,false);
});
