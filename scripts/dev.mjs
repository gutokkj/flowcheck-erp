import {randomBytes} from 'node:crypto';
import {build} from 'esbuild';
import {createServer} from 'vite';
import path from 'node:path';
import {createRequire} from 'node:module';

const test = process.argv.includes('--test');
const environment = test ? 'TEST' : 'DEV';
const token = test ? process.env.FLOWCHECK_TOKEN : randomBytes(32).toString('hex');
await build({entryPoints:['apps/api/src/server.ts'],bundle:true,platform:'node',format:'cjs',target:'node24',outfile:'dist/server.cjs',loader:{'.sql':'text'}});
const {start} = createRequire(import.meta.url)('../dist/server.cjs');
const api = await start({environment,token,webRoot:path.resolve('apps/web/dist')});
process.env.FLOWCHECK_TOKEN = token;
process.env.FLOWCHECK_API_PORT = String(api.port);
const web = await createServer({root:path.resolve('apps/web'),server:{open:test ? false : '/#access='+token}});
await web.listen();

async function close(){await web.close();await api.close();process.exit(0);}
process.once('SIGINT',close);
process.once('SIGTERM',close);

