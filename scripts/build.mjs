import { build } from 'esbuild';
import { build as vite } from 'vite';
import path from 'node:path';

await vite({ root: path.resolve('apps/web') });
await build({
  entryPoints: {main:'apps/desktop/src/main.ts',preload:'apps/desktop/src/preload.ts',worker:'apps/desktop/src/worker.ts',server:'apps/api/src/server.ts'},
  platform:'node',target:'node24',format:'cjs',bundle:true,
  outdir:'dist',outExtension:{'.js':'.cjs'},external:['electron','./server.cjs'],
  loader:{'.sql':'text'},
});
