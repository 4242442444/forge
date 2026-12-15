import { readFile, stat } from 'node:fs/promises';
import { contained, publicLink, sha256 } from './files.mjs';

const manifestLayers = {web:['focus','annotation','grade','motion','decorative-svg'],
  game3d:['materials','lighting','camera','geometry-detail','animation','composite']};
const presets = ['source','guided','expressive'];
const id = x => typeof x === 'string' && /^[a-z][a-z0-9-]{0,39}$/.test(x);
const int = x => Number.isInteger(x) && x >= 0 && x <= 100;
const shape = (obj,allowed) => obj && typeof obj==='object' && !Array.isArray(obj) && Object.keys(obj).every(k=>allowed.includes(k));
export function compileComposition(plan,prefs={}) {
  if (!shape(plan,['schema','route','foundation','layers','presets','default','intent']) ||
      plan.schema!==1 || !Object.hasOwn(manifestLayers,plan.route) ||
      typeof plan.intent!=='string' || plan.intent.trim().length<12 || plan.intent.length>350)
    throw new Error('Expected an explicit Web or 3D composition intent');
  const base=plan.foundation;
  if (!shape(base,['file','sha256','origin','sourceUrl','license']) || typeof base.file!=='string'||
      !/^[a-f0-9]{64}$/.test(base.sha256??'') || !['open','user','original'].includes(base.origin)||
      typeof base.license!=='string'||!base.license.trim()||(base.origin==='open'&&!publicLink(base.sourceUrl)))
    throw new Error('Foundation needs a file, checksum and source record');
  if(!Array.isArray(plan.layers) || plan.layers.length>12)throw new Error('Expected at most twelve bounded layers');
  const known=new Map();
  for(const x of plan.layers){
    if(!shape(x,['id','kind','strength','purpose'])||!id(x.id)||known.has(x.id)||
       !manifestLayers[plan.route].includes(x.kind)||!int(x.strength)||
       typeof x.purpose!=='string'||x.purpose.trim().length<8||x.purpose.length>200)
      throw new Error('Unknown, duplicate or malformed enhancement layer');
    known.set(x.id,x);
  }
  if(!shape(plan.presets,['guided','expressive']))throw new Error('Only guided and expressive presets can select layers');
  for(const items of [plan.presets.guided,plan.presets.expressive])
    if(!Array.isArray(items)||new Set(items).size!==items.length||items.some(x=>!known.has(x)))
      throw new Error('Preset references unknown or repeated layers');
  if(!shape(prefs,['preset','intensity','overrides']) || !shape(plan.default??{},['preset','intensity']))
    throw new Error('Unsupported composition preference');
  const active=prefs.preset??plan.default?.preset??'guided', intensity=prefs.intensity??plan.default?.intensity??65;
  if(!presets.includes(active)||!int(intensity)) throw new Error('Unknown preset or intensity outside 0-100');
  const overrides=prefs.overrides??{};
  if(!shape(overrides,[...known.keys()])||Object.values(overrides).some(v=>typeof v!=='boolean'))
    throw new Error('Overrides must name declared layers and use booleans');
  const profiles={source:[],guided:[...plan.presets.guided],expressive:[...plan.presets.expressive]};
  const chosen=new Set(profiles[active]);
  if(active!=='source')for(const [name,on] of Object.entries(overrides)){if(on)chosen.add(name);else chosen.delete(name);}
  return {schema:'visualforge.composition/v1',route:plan.route,intent:plan.intent,foundation:{...base,readOnly:true},
    catalog:[...known.values()],profiles,preference:{preset:active,intensity},
    layers:[...known.values()].filter(x=>chosen.has(x.id)).map(x=>({...x,effectiveStrength:Math.round(x.strength*intensity/100)}))};
}
async function jsonAt(root,file) {
  const p=await contained(root,file);
  const info=await stat(p);
  if(!info.isFile()||info.size>65536)throw new Error('Composition JSON missing or exceeds 64 KiB');
  return JSON.parse(await readFile(p,'utf8'));
}
export async function compositionPlan(root,file,prefsFile) {
  const plan=compileComposition(await jsonAt(root,file),prefsFile?await jsonAt(root,prefsFile):{});
  const asset=await contained(root,plan.foundation.file);
  const info=await stat(asset);
  if(!info.isFile()||info.size>128*1024*1024)throw new Error('Foundation must be a bounded asset file');
  if(sha256(await readFile(asset))!==plan.foundation.sha256)throw new Error('Foundation changed. Review provenance before deriving a new version');
  return plan;
}
