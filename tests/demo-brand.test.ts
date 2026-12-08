import test from 'node:test';
import assert from 'node:assert/strict';
import {BRAND_NAME,retiredWebsiteContent,stationOwnership} from '../lib/brand.ts';
import {contactInput} from '../lib/website-validation.ts';

test('station directory remains available without franchise sales marketing',()=>{
 assert.equal(BRAND_NAME,'Rahul Power Station');
 assert.equal(retiredWebsiteContent({kind:'station',slug:'main',title:BRAND_NAME}),false);
 assert.equal(retiredWebsiteContent({kind:'page',slug:'home-franchise'}),true);
 assert.equal(retiredWebsiteContent({kind:'faq',slug:'partnership',data:{category:'Franchise'}}),true);
 assert.equal(stationOwnership('Franchise-operated'),'Owner-operated');
 assert.equal(stationOwnership('Owner-operated'),'Owner-operated');
});
test('retired application type cannot be submitted even by an old client',()=>{
 const input={kind:'CONTACT',name:'Demo visitor',email:'visitor@example.test',phone:'9999999999',station:'',category:'General enquiry',subject:'Question',message:'Please tell me the opening hours.',consent:true};
 assert.equal(contactInput.safeParse(input).success,true);
 assert.equal(contactInput.safeParse({...input,kind:'FRANCHISE'}).success,false);
});
