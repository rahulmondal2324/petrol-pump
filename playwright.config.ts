import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir:'./e2e',
  workers:1,
  timeout:60_000,
  use:{
    baseURL:process.env.FORECOURT_BASE_URL??'http://127.0.0.1:3000',
    viewport:{width:900,height:1100},
    launchOptions:{executablePath:process.env.FORECOURT_BROWSER},
  },
});
