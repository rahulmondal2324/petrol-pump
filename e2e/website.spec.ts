import { test,expect,type Page } from '@playwright/test';
const password=process.env.DEMO_PASSWORD;
test.skip(!password,'Set DEMO_PASSWORD and run a seeded demo instance');
async function login(page:Page,role='owner'){await page.goto('/login');await page.getByLabel('Email').fill(role+'@forecourt.example');await page.getByLabel('Password',{exact:true}).fill(password!);await page.getByRole('button',{name:'Sign in'}).click();await expect(page).toHaveURL(/\/(admin|staff)$/)}
const runId=Date.now().toString();
async function contactFields(page:Page,title:string){await page.getByLabel('Full name').fill('Synthetic Phase 2 Visitor');await page.getByLabel('Email address').fill(title.toLowerCase()+runId+'@example.test');await page.getByLabel('Phone number').fill('9000000000');await page.getByLabel('Subject').fill(title+' '+runId);await page.getByRole('checkbox').check();}
test('all public routes, images and responsive navigation work',async({page})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/');await expect(page.getByRole('heading',{level:1})).toContainText('Fuel your journey');
  await expect(page.locator('.m-hero img')).toBeVisible();await expect.poll(()=>page.locator('.m-hero img').evaluate((el:HTMLImageElement)=>el.naturalWidth)).toBeGreaterThan(0);
  for(const path of ['/about','/stations','/services','/offers','/franchise','/feedback','/contact','/privacy','/terms']){
    const res=await page.goto(path);expect(res?.status()).toBe(200);await expect(page.getByRole('heading',{level:1})).toBeVisible();
  }
  await page.setViewportSize({width:390,height:844});await page.goto('/');
  await expect(page.getByRole('button',{name:'Open menu'})).toBeVisible();
  await page.getByRole('button',{name:'Open menu'}).click();await expect(page.getByRole('navigation',{name:'Mobile navigation'})).toBeVisible();
  await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('link',{name:'Find a station'}).click();await expect(page).toHaveURL(/\/stations$/);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
  expect(errors).toEqual([]);
});
test('station finder filters, map fallback and station/service detail',async({page})=>{
  await page.goto('/stations');await page.getByRole('textbox',{name:'Search stations'}).fill('Hooghly');await expect(page.getByText('1 station found')).toBeVisible();
  await page.getByRole('button',{name:'EV charging',exact:true}).click();await expect(page.getByText('No stations match your search.')).toBeVisible();
  await page.getByRole('button',{name:'EV charging',exact:true}).click();await page.getByRole('button',{name:'Map',exact:true}).click();await expect(page.getByText('Map coordinates have not been verified',{exact:false})).toBeVisible();
  await page.getByRole('link',{name:'View station'}).click();await expect(page.getByRole('heading',{name:'Riverbend Fuel Station'})).toBeVisible();await expect(page.getByRole('heading',{name:'Verified fuel prices'})).toBeVisible();
  await page.goto('/services/petrol');await expect(page.getByRole('heading',{level:1})).toHaveText('Regular petrol');
});
test('contact, feedback and franchise persist and owner can review',async({page})=>{
  await page.goto('/contact');await contactFields(page,'Contact');await page.getByLabel('Your message').fill('Synthetic contact test.');await page.getByRole('button',{name:/Send enquiry/}).click();await expect(page.getByRole('status')).toContainText('Enquiry reference');
  await page.goto('/feedback?category=complaint');await contactFields(page,'Feedback');await page.getByLabel('Station (required)').selectOption({label:'Riverbend Fuel Station'});await expect(page.getByLabel('Enquiry category')).toHaveValue('Service complaint');for(const group of ['Overall experience','Fuel service','Staff behaviour','Cleanliness','Facilities'])await page.getByRole('group',{name:group}).getByRole('radio',{name:'5 stars'}).check();await page.getByLabel('Complaint details').fill('Synthetic feedback test.');await page.getByRole('button',{name:/Submit feedback/}).click();await expect(page.getByRole('status')).toContainText('Feedback reference');
  await page.goto('/franchise');await contactFields(page,'Franchise');await page.getByLabel('Preferred location').fill('Hooghly');await page.getByLabel('Business experience').fill('Synthetic business experience');await page.getByLabel('Additional information').fill('Synthetic franchise test.');await page.getByRole('button',{name:/Send franchise enquiry/}).click();await expect(page.getByRole('status')).toContainText('Enquiry reference');
  await login(page);await page.goto('/admin/website?tab=inbox');const row=page.locator('details').filter({hasText:'Contact '+runId});await expect(row).toBeVisible();await row.locator('summary').click();await row.getByLabel('Status').selectOption('RESOLVED');await row.getByLabel('Customer reply').fill('Synthetic response.');await row.getByRole('button',{name:'Save status and reply'}).click();await expect(row.getByRole('status')).toContainText('Enquiry updated');
});
test('CMS publishes and unpublishes time-bounded offers',async({page})=>{
  await login(page);await page.goto('/admin/website');await page.getByLabel('Content type',{exact:true}).selectOption('offer');const slug='qa-offer-'+runId;
  await page.getByLabel('Slug',{exact:true}).fill(slug);await page.getByLabel('Title',{exact:true}).fill('Synthetic offer '+runId);
  await page.getByLabel('Body / description').fill('Synthetic promotional fixture.');
  const stamp=(d:Date)=>new Date(d.getTime()+330*60000).toISOString().slice(0,16);
  await page.getByLabel('Starts at (IST)').fill(stamp(new Date(Date.now()-86400000)));await page.getByLabel('Ends at (IST)').fill(stamp(new Date(Date.now()+86400000)));
  await page.getByLabel('Promotional benefit').fill('Synthetic benefit');await page.getByLabel('How to redeem').fill('Synthetic redemption');await page.getByLabel('Terms and conditions').fill('Synthetic test terms');await page.getByLabel('Publish this content').check();
  await page.getByRole('button',{name:'Save content'}).click();await expect(page.getByRole('status')).toContainText('Website content saved');
  await page.goto('/offers/'+slug);await expect(page.getByRole('heading',{level:1})).toContainText('Synthetic offer');
  await page.goto('/admin/website?kind=offer');const row=page.locator('tbody tr').filter({hasText:slug});await row.getByRole('link',{name:'Edit'}).click();await expect(page.getByRole('heading',{name:'Edit Synthetic offer '+runId})).toBeVisible();
  await page.getByLabel('Starts at (IST)').fill(stamp(new Date(Date.now()-3*86400000)));await page.getByLabel('Ends at (IST)').fill(stamp(new Date(Date.now()-2*86400000)));await page.getByRole('button',{name:'Save content'}).click();await expect(page.getByRole('status')).toContainText('Website content saved');
  expect((await page.goto('/offers/'+slug))?.status()).toBe(404);
});
test('cashier cannot access website CMS',async({page})=>{await login(page,'cashier');await page.goto('/admin/website');await expect(page).not.toHaveURL(/\/admin\/website/);});
test('owner uploads a validated website media image',async({page})=>{
  await login(page);await page.goto('/admin/website?tab=media');await page.getByLabel(/Image \(JPEG/).setInputFiles('public/marketing/petrol.webp');
  await page.getByLabel('Descriptive alt text').fill('Synthetic petrol dispenser image');await page.getByRole('button',{name:'Upload public image'}).click();await expect(page.getByRole('status')).toContainText('Image saved');
  const uploaded=page.getByRole('img',{name:/petrol\.webp\s+\u00b7\s+Synthetic petrol dispenser image/});await expect(uploaded).toBeVisible();
  const src=await uploaded.getAttribute('src');expect((await page.request.get(src!)).status()).toBe(200);
});
