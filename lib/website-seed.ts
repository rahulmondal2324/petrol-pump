import { database } from './db.ts';
import { imagePaths } from './site-data.ts';
export async function seedWebsite(outletId:string){
  const db=database(),now=new Date();
  const items=[
    {kind:'settings',slug:'website',title:'Riverbend website',body:'Demo settings',data:{footer:'Fuel, service and a better stop on every journey.',seoTitle:'Riverbend Fuel & Energy',seoDescription:'Explore Riverbend stations, fuels, services and customer support.'}},
    {kind:'hero',slug:'home',title:'Fuel your journey. Power your everyday.',body:'Discover quality fuels, helpful service and convenient locations designed to keep you moving.',image:imagePaths.bannerOne,data:{eyebrow:'A new energy for every journey'}},
    {kind:'hero',slug:'next-stop',title:'Every road. A better stop.',body:'Plan your journey around published station facilities and verified fuel information.',image:imagePaths.bannerTwo,data:{eyebrow:'Find your next stop'}},
    {kind:'about',slug:'our-story',title:'More than a place to refuel.',body:'Every journey deserves a dependable stop. Riverbend is a fictional dealership demonstration focused on transparent information, helpful service and convenient facilities.',image:imagePaths.story,data:{mission:'Make everyday journeys more convenient.',vision:'A customer-first fuel and services network.',history:'This demonstration shows a single synthetic outlet. Real history and milestones require the owner’s approval.',values:'Clear information, respect for customers and responsible practices.'}},
    {kind:'station',slug:'main',title:'Riverbend Fuel Station',body:'Demonstration forecourt serving the Hooghly district. The generated images illustrate a potential brand design.',image:imagePaths.exterior,data:{type:'Dealer-operated',facilities:'Air, drinking water',pin:'',featured:true}},
    {kind:'service',slug:'petrol',title:'Regular petrol',body:'Find your station and check the latest verified price advice.',image:imagePaths.petrol,data:{category:'Petrol'}},
    {kind:'service',slug:'diesel',title:'Diesel',body:'Plan the next part of your journey and check the station-specific diesel rate.',image:imagePaths.diesel,data:{category:'Diesel'}},
    {kind:'service',slug:'air-water',title:'Air & water',body:'Check the listed facilities at your chosen station.',image:imagePaths.air,data:{category:'Air'}},
    {kind:'testimonial',slug:'demo-review-1',title:'Demo motorist',body:'The station finder made it easy to plan my next stop.',data:{rating:5,reviewDate:now.toISOString().slice(0,10),station:'Riverbend demonstration outlet',demo:true,verified:false}},
    {kind:'testimonial',slug:'demo-review-2',title:'Demo fleet visitor',body:'I could easily check the listed fuel types and opening hours before visiting.',data:{rating:4,reviewDate:now.toISOString().slice(0,10),station:'Riverbend demonstration outlet',demo:true,verified:false}},
    {kind:'faq',slug:'nearest-station',title:'How can I find my nearest petrol station?',body:'Use the station locator to search by locality, city, PIN code or name. Coordinates can be added and verified by the owner.',data:{}},
    {kind:'faq',slug:'fuel-availability',title:'Which fuels are available?',body:'Open the station detail page to see the grades and facilities currently published for that outlet.',data:{}},
    {kind:'faq',slug:'opening-hours',title:'Are all stations open 24 hours?',body:'Opening hours vary by outlet. Check the individual station listing.',data:{}},
    {kind:'faq',slug:'report-issue',title:'How can I report an issue?',body:'Complete the feedback form to receive a unique reference number.',data:{}},
    {kind:'faq',slug:'promotions',title:'Where can I see promotions?',body:'Only currently active published offers appear on the offers page.',data:{}},
    {kind:'faq',slug:'franchise',title:'How do I apply for a franchise?',body:'Share your preferred location and business experience in the franchise enquiry form. An enquiry is not a commercial commitment.',data:{category:'Franchise'}},
    {kind:'faq',slug:'payments',title:'Which payment methods are accepted?',body:'Confirm accepted payment methods with the selected station before refuelling.',data:{}},
    {kind:'safety',slug:'our-approach',title:'Responsibility at every stop.',body:'Clear information and responsible service matter to every journey. Specific safety and environmental achievements require verified business evidence before publication.',image:imagePaths.delivery,data:{}}
  ];
  for(let i=0;i<items.length;i++){
    const e=items[i];
    await db.websiteEntry.upsert({where:{outletId_kind_slug:{outletId,kind:e.kind,slug:e.slug}},update:{},create:{outletId,...e,published:true,sortOrder:i,data:JSON.parse(JSON.stringify(e.data))}});
  }
  await db.websiteEntry.upsert({where:{outletId_kind_slug:{outletId,kind:'offer',slug:'example-promotion'}},update:{},create:{outletId,kind:'offer',slug:'example-promotion',title:'Example campaign (draft)',body:'Editable demonstration offer. Add verified commercial terms before publishing.',image:imagePaths.offer,published:false,data:{benefit:'Set approved benefit',terms:'Set approved terms',redemption:'Set approved redemption instructions'}}});
}
