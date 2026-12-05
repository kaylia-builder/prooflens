import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) { crc ^= byte; for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const name = Buffer.from(type), length = Buffer.alloc(4), crc = Buffer.alloc(4);
  length.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, crc]);
}
function curve(a, b, c, d) {
  return Array.from({ length: 41 }, (_, i) => { const t = i / 40, u = 1 - t;
    return [0, 1].map(k => u*u*u*a[k] + 3*u*u*t*b[k] + 3*u*t*t*c[k] + t*t*t*d[k]); });
}
const outer = [[10,24],[10,8],[17,8], ...curve([17,8],[24,8],[24,18],[17,18]),[13,18],[13,24]];
const hole = [[13,15],[17,15], ...curve([17,15],[20,15],[20,11],[17,11]),[13,11]];
function inside(x, y, polygon) {
  let yes = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [a,b] = polygon[i], [c,d] = polygon[j];
    if ((b > y) !== (d > y) && x < (c-a)*(y-b)/(d-b)+a) yes = !yes;
  }
  return yes;
}
function icon(size, opaque) {
  const rows = Buffer.alloc((size*4+1)*size);
  for (let y=0; y<size; y++) for (let x=0; x<size; x++) {
    let alpha=0, color=0;
    for (let sy=0;sy<2;sy++) for(let sx=0;sx<2;sx++) {
      const px=(x+(sx+.5)/2)*32/size, py=(y+(sy+.5)/2)*32/size;
      const dx=Math.max(6-px,0,px-26), dy=Math.max(6-py,0,py-26);
      if (opaque || dx*dx+dy*dy<=36) { alpha++; color += inside(px,py,outer)&&!inside(px,py,hole) ? 255 : 17; }
    }
    const offset=y*(size*4+1)+1+x*4;
    rows.fill(alpha ? Math.round(color/alpha) : 0, offset, offset+3); rows[offset+3]=Math.round(alpha*255/4);
  }
  const header=Buffer.alloc(13); header.writeUInt32BE(size);header.writeUInt32BE(size,4);header[8]=8;header[9]=6;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]);
}
export async function buildPwa() {
  await mkdir('public/assurance/icons',{recursive:true});
  for(const [name,size,opaque] of [['icon-192',192,false],['icon-512',512,false],['maskable-512',512,true],['apple-touch-icon',180,true]])
    await writeFile(`public/assurance/icons/${name}.png`,icon(size,opaque));
  const source=await readFile('client/service-worker.js','utf8');
  const hash=createHash('sha256').update(source).update(await readFile('public/assurance/offline.html')).update(await readFile('public/assurance/manifest.webmanifest'));
  for(const file of ['icon-192','icon-512','maskable-512','apple-touch-icon']) hash.update(await readFile(`public/assurance/icons/${file}.png`));
  await writeFile('public/assurance/sw.js',source.replace('__CACHE_VERSION__',hash.digest('hex').slice(0,16)));
}
