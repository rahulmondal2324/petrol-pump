import { z } from 'zod';
import { entryTypes } from './site-data.ts';
import {retiredWebsiteContent} from './brand.ts';
const short=z.string().trim().max(200);
const long=z.string().trim().max(8000);
const phone=z.string().trim().max(25).refine(v=>!v||/^[+\d() -]{7,25}$/.test(v),'Enter a valid phone number.');
const optionalEmail=z.string().trim().max(200).refine(v=>!v||z.email().safeParse(v).success,'Enter a valid email.');
const url=z.string().trim().max(500).refine(v=>!v||/^https:\/\//i.test(v),'Use an HTTPS address.');
const date=z.string().trim().refine(v=>!v||Number.isFinite(Date.parse(v)),'Invalid date.');
const checkbox=z.boolean();
export const contentInput=z.object({
  id:z.string().uuid().optional(),kind:z.enum(entryTypes),slug:z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100),
  title:short.min(2),body:long,image:z.string().max(300).refine(v=>!v||/^\/marketing\/[a-z0-9-]+\.webp$|^\/api\/website\/media\/[0-9a-f-]{36}$/.test(v),'Choose a local media image.'),
  published:checkbox,sortOrder:z.coerce.number().int().min(0).max(9999),
  startsAt:date,endsAt:date,
  data:z.object({
    subtitle:short.optional(),eyebrow:short.optional(),benefit:short.optional(),category:short.optional(),
    stations:short.optional(),terms:long.optional(),redemption:long.optional(),rating:z.coerce.number().int().min(1).max(5).optional(),
    reviewDate:date.optional(),station:short.optional(),demo:checkbox.optional(),verified:checkbox.optional(),featured:checkbox.optional(),
    address:short.optional(),city:short.optional(),pin:z.string().regex(/^\d{6}$|^$/).optional(),hours:short.optional(),phone:phone.optional(),
    type:short.optional(),facilities:long.optional(),grades:short.optional(),lat:z.coerce.number().min(-90).max(90).optional(),lng:z.coerce.number().min(-180).max(180).optional(),
    email:optionalEmail.optional(),socialFacebook:url.optional(),socialInstagram:url.optional(),socialLinkedIn:url.optional(),seoTitle:short.optional(),seoDescription:short.optional(),
    footer:long.optional(),process:long.optional(),eligibility:long.optional(),regions:short.optional(),mission:long.optional(),vision:long.optional(),history:long.optional(),values:long.optional()
  })
}).superRefine((x,ctx)=>{
  if(retiredWebsiteContent(x))ctx.addIssue({code:'custom',path:['slug'],message:'This legacy content type is retired.'});
  if(x.startsAt&&x.endsAt&&Date.parse(x.startsAt)>=Date.parse(x.endsAt))ctx.addIssue({code:'custom',path:['endsAt'],message:'End must be later than start.'});
  if(x.kind==='offer'&&x.published&&(!x.startsAt||!x.endsAt||!x.data.terms||!x.data.benefit||!x.data.redemption))ctx.addIssue({code:'custom',path:['data'],message:'Published offers require dates, benefit, terms and redemption details.'});
  if(x.kind==='testimonial'&&x.published&&(!x.data.rating||!x.data.reviewDate||(!x.data.demo&&!x.data.verified)))ctx.addIssue({code:'custom',path:['data'],message:'Published testimonials require a review date, rating and confirmed authenticity or demo label.'});
  if(x.kind==='station'&&/franchise/i.test(x.data.type??''))ctx.addIssue({code:'custom',path:['data','type'],message:'Enter the owner-operated station type.'});
  if(x.kind==='station'&&x.slug!=='main'&&x.published&&(!x.data.address||!x.data.city||!x.data.hours))ctx.addIssue({code:'custom',path:['data'],message:'Published stations require address, city and opening hours.'});
  if((x.data.lat===undefined)!==(x.data.lng===undefined))ctx.addIssue({code:'custom',path:['data'],message:'Enter both coordinates or neither.'});
});
export const contactInput=z.object({
  kind:z.enum(['CONTACT','FEEDBACK']),name:short.min(2),email:z.email().max(200),phone:phone.min(7),station:short,
  category:short.min(2),subject:short.min(2),message:long.min(5).max(4000),consent:z.literal(true),
  visitDate:date.optional(),visitTime:z.string().regex(/^\d{2}:\d{2}$|^$/).optional(),
  ratings:z.record(z.string(),z.coerce.number().int().min(1).max(5)).optional(),

}).superRefine((x,ctx)=>{
  if(x.kind==='FEEDBACK'&&(!x.station||!x.ratings||!['overall','fuel','staff','cleanliness','facility'].every(k=>x.ratings?.[k])))ctx.addIssue({code:'custom',path:['ratings'],message:'Select a station and all five ratings.'});

});
