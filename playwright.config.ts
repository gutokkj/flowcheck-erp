import {defineConfig} from '@playwright/test';
import {randomBytes} from 'node:crypto';
process.env.FLOWCHECK_TOKEN ||= randomBytes(32).toString('hex');
process.env.FLOWCHECK_WEB_PORT='5187';
export default defineConfig({testDir:'tests/e2e',testMatch:'web.spec.ts',use:{baseURL:'http://127.0.0.1:5187'},webServer:{command:'node scripts/dev.mjs --test',url:'http://127.0.0.1:5187',reuseExistingServer:false}});
