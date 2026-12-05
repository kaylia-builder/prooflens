import './build-cloudflare.mjs';
import {cp,mkdir,writeFile} from 'node:fs/promises';

await mkdir('dist/pages-public',{recursive:true});
await cp('dist/cloudflare-public','dist/pages-public',{recursive:true});
// The gateway preserves the original Worker and immutable registered Card URLs.
// No signing credentials or database bindings are copied into Pages.
await writeFile('dist/pages-public/_worker.js',"export { default } from '../../cloudflare/pages-gateway.mjs';\n");
await writeFile('dist/pages-public/_routes.json',JSON.stringify({version:1,
 include:['/api/*','/entrypoints/*','/agent-cards/*','/.well-known/*','/assurance/*'],exclude:[]},null,2)+'\n');
console.log('Prepared Pages assets and advanced-mode worker; runtime secrets excluded.');
