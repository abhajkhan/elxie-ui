/* Derive every platform icon from the same approved mascot. Sharp is already installed by Next. */
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../public', import.meta.url));
const dir = path.join(root, 'brand');
const source = path.join(dir, 'elxie-happy.svg');
const ivory = '#F7F3EA';
async function icon(size, ratio) {
  const extent = Math.floor(size * ratio);
  const mascot = await sharp(source).resize(extent, extent, { fit: 'inside' }).png().toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: ivory } }).composite([{ input: mascot, gravity: 'centre' }]).png().toBuffer();
}
async function main() {
  await mkdir(dir, { recursive: true });
  for (const [name, size, ratio] of [['elxie-192.png',192,.84],['elxie-512.png',512,.84],['elxie-apple.png',180,.84],['elxie-maskable-512.png',512,.92],['elxie-favicon-32.png',32,.94]]) {
    await writeFile(path.join(dir, name), await icon(size, ratio));
  }
  const images = await Promise.all([16,32].map(size => icon(size,.94)));
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(1,2); header.writeUInt16LE(images.length,4);
  let offset = header.length;
  images.forEach((png,i) => {
    const at = 6 + i*16, size = [16,32][i];
    header[at]=size; header[at+1]=size;
    header.writeUInt16LE(1,at+4); header.writeUInt16LE(32,at+6);
    header.writeUInt32LE(png.length,at+8); header.writeUInt32LE(offset,at+12);
    offset += png.length;
  });
  await writeFile(path.join(root,'favicon.ico'), Buffer.concat([header,...images]));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
