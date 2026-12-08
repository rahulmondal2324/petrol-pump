import {test,expect,type Page} from '@playwright/test';
const password=process.env.DEMO_PASSWORD;
test.skip(!password,'Run a seeded synthetic demo');
const gauge=(p:Page)=>p.getByTestId('fuel-loader');
const delay=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
async function signIn(page:Page){await page.goto('/login');await page.getByLabel('Email',{exact:true}).fill('owner@forecourt.example');await page.getByLabel('Password',{exact:true}).fill(password!);await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page).toHaveURL(/\/admin$/);await expect(gauge(page)).toHaveCount(0)}
async function reports(page:Page){await signIn(page);await page.goto('/admin/digital-reports?report=stations');await expect(page.getByRole('heading',{name:'Station directory',exact:true})).toBeVisible()}

test('slow login displays one branded gauge; confirmed login and rejected login dismiss it',async({page})=>{
 await page.route('**/login',async route=>{if(route.request().method()==='POST')await delay(800);await route.continue()});
 await page.goto('/login');await page.getByLabel('Email',{exact:true}).fill('owner@forecourt.example');await page.getByLabel('Password',{exact:true}).fill('not-correct');await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await expect(gauge(page)).toHaveCount(1);await expect(gauge(page)).toContainText('Signing in securely...');await expect(gauge(page).locator('svg')).toBeVisible();await expect(page.locator('.admin-provider-content')).toHaveAttribute('inert','');
 await expect(page.locator('.admin-toast.failure')).toContainText('Check your credentials');await expect(gauge(page)).toHaveCount(0);
 await page.getByLabel('Email',{exact:true}).fill('owner@forecourt.example');await page.getByLabel('Password',{exact:true}).fill(password!);await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(gauge(page)).toContainText('Signing in securely...');await expect(page).toHaveURL(/\/admin$/);await expect(gauge(page)).toHaveCount(0);
});

test('Excel succeeds, PDF cancels, network errors recover, expired session gives error',async({page})=>{
 await reports(page);const endpoint='**/api/digital-export?**';
 await page.route(endpoint,async route=>{await delay(900);await route.continue().catch(()=>{})});
 const dl=page.waitForEvent('download');await page.getByRole('button',{name:'Excel',exact:true}).click();await expect(gauge(page)).toContainText('Preparing your Excel file...');await expect(gauge(page)).toHaveCount(1);expect((await dl).suggestedFilename()).toMatch(/\.xlsx$/);await expect(page.locator('.admin-toast.success')).toContainText('Report exported successfully.');await expect(gauge(page)).toHaveCount(0);
 await page.getByRole('button',{name:'PDF',exact:true}).click();await expect(gauge(page)).toContainText('Preparing your PDF report...');await gauge(page).getByRole('button',{name:'Cancel download'}).click();await expect(page.locator('.admin-toast.failure')).toContainText('Report download cancelled.');await expect(gauge(page)).toHaveCount(0);await expect(page.getByRole('button',{name:'PDF',exact:true})).toBeEnabled();
 await page.unroute(endpoint);await page.route(endpoint,async route=>{await delay(450);await route.abort('failed')});await page.getByRole('button',{name:'PDF',exact:true}).click();await expect(gauge(page)).toBeVisible();await expect(page.locator('.admin-toast.failure').last()).toContainText('Unable to export this report.');await expect(gauge(page)).toHaveCount(0);
 await page.unroute(endpoint);await page.context().clearCookies();await page.getByRole('button',{name:'CSV',exact:true}).click();await expect(page.locator('.admin-toast.failure').last()).toContainText('Session expired or access denied.');await expect(gauge(page)).toHaveCount(0);
});

test('actual report generation and website upload use contextual loader with reduced motion and mobile layout',async({page})=>{
 await reports(page);await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});
 await page.route('**/admin/digital-reports?**',async route=>{await delay(750);await route.continue()});
 await page.getByLabel('Status',{exact:true}).selectOption('Inactive');await page.getByRole('button',{name:'Generate report',exact:true}).click();await expect(gauge(page)).toContainText('Generating report...');await expect(gauge(page).locator('.fuel-needle')).toHaveCSS('animation-name','none');await expect(page).toHaveURL(/status=Inactive/);await expect(gauge(page)).toHaveCount(0);await expect(page.getByText('No records match this report.')).toBeVisible();
 await page.goto('/admin/website?tab=media');await page.route('**/admin/website?**',async route=>{if(route.request().method()==='POST')await delay(800);await route.continue()});
 await page.getByLabel(/Image \(JPEG/).setInputFiles('public/marketing/petrol.webp');await page.getByLabel('Descriptive alt text').fill('Phase 3.1 synthetic gauge upload');await page.getByRole('button',{name:'Upload public image'}).click();await expect(gauge(page)).toContainText('Uploading images...');const bounds=await gauge(page).locator('.fuel-loader-card').boundingBox();expect(bounds!.width).toBeLessThanOrEqual(390);await expect(page.locator('.admin-toast.success')).toContainText('Image saved');await expect(gauge(page)).toHaveCount(0);
});

test('report timeout dismisses overlay and permits retry',async({page})=>{
 await page.addInitScript(()=>{const original=AbortSignal.timeout.bind(AbortSignal);AbortSignal.timeout=(ms:number)=>original(ms===60000?650:ms)});
 await reports(page);await page.route('**/api/digital-export?**',async route=>{await delay(1500);await route.continue().catch(()=>{})});await page.getByRole('button',{name:'PDF',exact:true}).click();await expect(gauge(page)).toBeVisible();await expect(page.locator('.admin-toast.failure')).toContainText('Report download timed out.');await expect(gauge(page)).toHaveCount(0);await expect(page.getByRole('button',{name:'PDF',exact:true})).toBeEnabled();
});

test('concurrent report navigation and PDF export share one loader until both settle',async({page})=>{
 await reports(page);await page.route('**/admin/digital-reports?**',async r=>{await delay(650);await r.continue()});await page.route('**/api/digital-export?**',async r=>{await delay(1800);await r.continue().catch(()=>{})});await page.getByLabel('Status',{exact:true}).selectOption('Inactive');
 const download=page.waitForEvent('download');await page.evaluate(()=>{const pdf=Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='PDF');const report=Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='Generate report');pdf?.click();report?.click()});
 await expect(gauge(page)).toHaveCount(1);await expect(gauge(page)).toContainText('2 operations in progress');await expect(page).toHaveURL(/status=Inactive/);await expect(gauge(page)).toContainText('Preparing your PDF report...');expect((await download).suggestedFilename()).toMatch(/\.pdf$/);await expect(gauge(page)).toHaveCount(0);
});

test('network failure during a server-action form becomes a toast and releases the loader',async({page})=>{
 await page.goto('/login');await page.route('**/login',async route=>{if(route.request().method()==='POST'){await delay(500);await route.abort('failed')}else await route.continue()});await page.getByLabel('Email',{exact:true}).fill('owner@forecourt.example');await page.getByLabel('Password',{exact:true}).fill(password!);await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(gauge(page)).toContainText('Signing in securely...');await expect(page.locator('.admin-toast.failure')).toContainText('Server confirmation unavailable');await expect(gauge(page)).toHaveCount(0);await expect(page.getByRole('button',{name:'Sign in',exact:true})).toBeEnabled();
});
