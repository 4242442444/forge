import { createHash } from 'node:crypto';
import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';

export const routes = ['web', 'game2d', 'game3d'];
export const dimensions = ['intent', 'hierarchy', 'coherence', 'readability', 'finish'];
export const id = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(value);
export const hasText = value => typeof value === 'string' && value.trim().length > 0;
export function requireThat(condition, message) {
  if (!condition) throw new Error(message);
}
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
export const redistributionAllowed = asset => !['unclear', 'no-redistribution', 'reference-only', 'noncommercial'].includes(asset.distribution)
  && !/unknown|unverified|unclear|未确认|不明确|不详/i.test(asset.license ?? '');
export const json = async path => JSON.parse((await readFile(path, 'utf8')).replace(/^\uFEFF/, ''));
export async function save(path, value) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(value, null, 2) + '\n', { flag: 'wx' });
}
export async function contained(root, file) {
  requireThat(hasText(file) && !isAbsolute(file) && !file.includes(':'), 'Expected a relative file path');
  const canonicalRoot = await realpath(root);
  const canonicalFile = await realpath(resolve(canonicalRoot, file));
  const location = relative(canonicalRoot, canonicalFile);
  requireThat(location && location !== '..' && !location.startsWith('..' + sep) && !isAbsolute(location),
    'Path escapes evidence directory: ' + file);
  return canonicalFile;
}
export function publicLink(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname.includes('.') && !url.username && !url.password;
  } catch {
    return false;
  }
}

// Keep pixel and color data while removing textual metadata from review copies.
export function png(bytes) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  requireThat(bytes.subarray(0, 8).equals(signature), 'Expected PNG evidence');
  const keep = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'sRGB', 'gAMA', 'cHRM', 'iCCP', 'cICP']);
  const chunks = [signature];
  let offset = 8;
  let header;
  let hasPixels = false;
  while (offset + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(offset);
    const end = offset + 12 + length;
    const name = bytes.toString('ascii', offset + 4, offset + 8);
    requireThat(end <= bytes.length && /^[a-zA-Z]{4}$/.test(name), 'Invalid PNG chunk');
    if (!header) {
      requireThat(name === 'IHDR' && length === 13, 'Invalid PNG header');
      header = { width: bytes.readUInt32BE(offset + 8), height: bytes.readUInt32BE(offset + 12) };
      requireThat(header.width > 0 && header.height > 0, 'Invalid PNG dimensions');
    }
    if (name === 'IDAT' && length > 0) hasPixels = true;
    if (keep.has(name)) chunks.push(bytes.subarray(offset, end));
    if (name === 'IEND') {
      requireThat(end === bytes.length && length === 0 && hasPixels, 'Invalid PNG ending');
      return { ...header, bytes: Buffer.concat(chunks) };
    }
    offset = end;
  }
  throw new Error('Incomplete PNG');
}
