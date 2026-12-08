import {test,expect,type Page} from '@playwright/test';
const password=process.env.DEMO_PASSWORD;
test.skip(!password,'Run seeded demo');
async function login(page:Page,role='owner'){await page.goto('/login');await page.getByLabel('Email',{exact:true}).fill(role+'@forecourt.example');await page.getByLabel('Password',{exact:true}).fill(password!);await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page).toHaveURL(/\/(admin|staff)$/)}
test('admin theme, navigation, responsive layout and real report exports',async({page})=>{
 await page.setViewportSize({width:1440,height:1000});await login(page);
 await expect(page.getByRole('heading',{name:'Outlet overview'})).toBeVisible();await expect(page.getByRole('heading',{name:'Revenue trend'})).toBeVisible();
 await page.getByRole('button',{name:'Switch to dark mode'}).click();await expect(page.locator('.workspace')).toHaveClass(/dark/);
 await page.getByRole('link',{name:'30 days',exact:true}).click();await expect(page.locator('.trend-column')).toHaveCount(30);await expect(page.locator('.workspace')).toHaveClass(/dark/);
 await page.getByRole('button',{name:'Switch to light mode'}).click();
 await page.goto('/admin/digital-reports?report=stations');await expect(page.getByRole('heading',{name:'Station directory',exact:true})).toBeVisible();await expect(page.getByText('Riverbend Fuel Station',{exact:true}).first()).toBeVisible();
 for(const [format,mime] of [['csv','text/csv'],['xlsx','spreadsheetml'],['pdf','application/pdf']]){const res=await page.request.get('/api/digital-export?report=stations&format='+format);expect(res.ok()).toBeTruthy();expect(res.headers()['content-type']).toContain(mime);expect((await res.body()).length).toBeGreaterThan(50)}
 await page.goto('/admin/team');await expect(page.getByRole('heading',{name:'Users & permissions'})).toBeVisible();
 await page.goto('/admin/activity');await expect(page.getByRole('heading',{name:'Activity log'})).toBeVisible();
 await page.setViewportSize({width:390,height:844});await page.goto('/admin');await page.getByRole('button',{name:'Toggle navigation'}).click();await expect(page.locator('.workspace')).toHaveClass(/mobile-open/);await page.getByRole('button',{name:'Close navigation'}).click();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBeTruthy();
});
test('login error shows toast and recovery is non-enumerating',async({page})=>{
 await page.goto('/login');await page.getByLabel('Email',{exact:true}).fill('owner@forecourt.example');await page.getByLabel('Password',{exact:true}).fill('not-correct');await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await expect(page.locator('.admin-toast.failure')).toContainText('Check your credentials');await expect(page.locator('.admin-loading')).toHaveCount(0);
 await page.getByRole('link',{name:'Forgot password?'}).click();await expect(page).toHaveURL(/\/forgot-password$/);await expect(page.getByRole('heading',{name:'Forgot password?'})).toBeVisible();await page.getByLabel('Email',{exact:true}).fill('unknown@example.test');await page.getByRole('button',{name:'Send recovery link'}).click();await expect(page.getByRole('status')).toContainText('If an eligible account exists');
});
test('digital exports and user management are owner-only',async({page})=>{await login(page,'cashier');expect((await page.request.get('/api/digital-export?report=stations')).status()).toBe(403);await page.goto('/admin/team');await expect(page).not.toHaveURL(/\/admin\/team/);});

