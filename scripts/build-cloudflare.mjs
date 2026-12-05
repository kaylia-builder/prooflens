import './build-client.mjs';
import {cp,mkdir} from 'node:fs/promises';
await mkdir('dist/cloudflare-public/workbench',{recursive:true});
await cp('public/assurance','dist/cloudflare-public/workbench',{recursive:true});
for(const file of ['index.html','sw.js','manifest.webmanifest'])await cp(`public/assurance/${file}`,`dist/cloudflare-public/${file}`);
console.log('Prepared Workers assets; private local data excluded.');
