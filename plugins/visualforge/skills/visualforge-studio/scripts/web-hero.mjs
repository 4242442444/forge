import { readFile, stat } from 'node:fs/promises';
import { contained, publicLink, sha256 } from './files.mjs';

const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const safeSelector=s=>typeof s==='string'&&/^#[a-z][\w-]{0,63}$/i.test(s);
export function validateWebHero(policy,assetPaths) {
  if(!policy || !['image-led','typography-led'].includes(policy.mode)) throw new Error('Invalid Web visual policy');
  if(!safeSelector(policy.titleSelector)||!safeSelector(policy.ctaSelector))
    throw new Error('Web policy requires explicit H1 and CTA IDs');
  if(policy.mode==='typography-led') {
    if(typeof policy.reason!=='string'||policy.reason.trim().length<16) throw new Error('Typography-led jobs require a design reason');
  } else if(!safeSelector(policy.imageSelector)||typeof policy.assetPath!=='string'||
    !/\.(?:jpe?g|png|webp|avif)$/i.test(policy.assetPath)||!assetPaths.includes(policy.assetPath)||
    !integer(policy.minSourceWidth,640,8192)||!integer(policy.maxBytes,4000,3*1024*1024)||
    !(Number.isFinite(policy.minPixelRatio)&&policy.minPixelRatio>=1&&policy.minPixelRatio<=3)||
    (policy.allowTextOverlay!==undefined&&typeof policy.allowTextOverlay!=='boolean')) {
    throw new Error('Web image policy requires a declared raster asset, IDs, pixel and byte budgets');
  }
}

export async function webHeroSource(root,policy,records) {
  if(policy.mode==='typography-led') return {ok:true,detail:'Explicit typography-led layout; no raster hero required'};
  const asset=records?.assets?.find(x=>x.path===policy.assetPath);
  if(!asset || !['photo','scan','licensed-render','supplied-photo'].includes(asset.mediaOrigin) ||
     !['open','permission','original'].includes(asset.origin)||!publicLink(asset.url))
    return {ok:false,detail:'Hero artwork requires a real source record and a viewable origin; generated or procedural artwork is not eligible'};
  const p=await contained(root,policy.assetPath);
  const info=await stat(p);
  if(!info.isFile()||info.size>policy.maxBytes)return {ok:false,detail:'Hero image exceeds byte budget or is missing'};
  const hash=sha256(await readFile(p));
  if(asset.sha256!==hash)return {ok:false,detail:'Hero file differs from its recorded source checksum'};
  return {ok:true,hash,detail:'Hero has declared source and verified local bytes'};
}

export function evaluateWebHero(policy,observation,source) {
  if(!observation)return {status:'missing',detail:['Capture the actual page with this Web policy']};
  const failures=[];
  if(!observation.title?.visible||observation.title.tag!=='H1'||observation.visibleH1!==1)failures.push('Show one visible main H1');
  if(!observation.cta?.visible||!observation.cta.actionable||!observation.cta.centerUncovered)failures.push('Primary CTA must be visible, actionable and not covered');
  if(policy.mode==='image-led'){
    const i=observation.image;
    if(!i?.loaded||i?.tag!=='IMG'||!i.visible||!i.alt||!i.centerUncovered)failures.push('Use a visible, decoded, unobscured IMG with alt text; SVG, canvas and CSS substitutes do not qualify');
    if(!source?.ok||!source.hash||i?.sha256!==source.hash||!i.sameOrigin)failures.push('Rendered hero must load the same licensed local file');
    if(!(i?.naturalWidth>=policy.minSourceWidth)||!(i?.pixelRatio>=policy.minPixelRatio))failures.push('Hero resolution is below the display budget');
    if(!policy.allowTextOverlay && observation.textImageOverlap)failures.push('Image overlaps headline or primary CTA');
  }
  return {status:failures.length?'fail':'pass',detail:failures.length?failures:{proof:'Measured in browser',image:observation.image??null}};
}

// Serialized into the loopback-only browser. Keep helpers inside this function.
export async function observeWebHero(policy) {
  const select=id=>document.querySelector(id);
  const dims = node => {
    if(!node)return {visible:false};
    const r=node.getBoundingClientRect(), css=getComputedStyle(node);
    let x=Math.max(0,r.left), y=Math.max(0,r.top), x2=Math.min(innerWidth,r.right),y2=Math.min(innerHeight,r.bottom);
    for(let parent=node.parentElement;parent;parent=parent.parentElement){
      const rule=getComputedStyle(parent), pr=parent.getBoundingClientRect();
      if (/^(hidden|clip|auto|scroll)$/.test(rule.overflowX)){x=Math.max(x,pr.left);x2=Math.min(x2,pr.right);}
      if (/^(hidden|clip|auto|scroll)$/.test(rule.overflowY)){y=Math.max(y,pr.top);y2=Math.min(y2,pr.bottom);}
    }
    const w=Math.max(0,x2-x),h=Math.max(0,y2-y);
    const hit=w&&h?document.elementFromPoint(x+w/2,y+h/2):null;
    let ancestor=node,shown=true;
    while(ancestor){const s=getComputedStyle(ancestor);if(s.visibility==='hidden'||s.visibility==='collapse'||Number(s.opacity)<.05){shown=false;break}ancestor=ancestor.parentElement}
    return {tag:node.tagName,visible:shown&&css.display!=='none'&&w*h>=16,
      centerUncovered:!!hit&&node.contains(hit),left:x,right:x2,top:y,bottom:y2,width:r.width,height:r.height};
  };
  const titleNode=select(policy.titleSelector),ctaNode=select(policy.ctaSelector), title=dims(titleNode),cta=dims(ctaNode);
  cta.actionable=!!ctaNode && !ctaNode.disabled &&
    ((cta.tag==='A'&&!!ctaNode.getAttribute('href')&&ctaNode.getAttribute('href')!=='#')||cta.tag==='BUTTON');
  const out={title,cta,visibleH1:[...document.querySelectorAll('h1')].filter(node=>dims(node).visible).length};
  if(policy.mode!=='image-led')return out;
  const node=select(policy.imageSelector),image=dims(node);
  image.loaded=node instanceof HTMLImageElement&&node.complete&&!!node.naturalWidth;
  if(image.loaded) {
    image.alt=(node.getAttribute('alt')??'').trim().length>0;
    image.naturalWidth=node.naturalWidth; image.naturalHeight=node.naturalHeight;
    image.pixelRatio=Math.min(node.naturalWidth/image.width,node.naturalHeight/image.height);
    const u=new URL(node.currentSrc,location.href);
    image.sameOrigin=u.origin===location.origin && u.protocol==='http:';
    if(image.sameOrigin) {
      try{
        const r=await fetch(u,{signal:AbortSignal.timeout(3500)});
        if(r.ok && /^image\/(?:jpeg|png|webp|avif)$/i.test(r.headers.get('content-type')??'') &&
            Number(r.headers.get('content-length'))<=policy.maxBytes){
          const bytes=await r.arrayBuffer();
          if(bytes.byteLength<=policy.maxBytes)image.sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
        }
      }catch{}
    }
  }
  const intersects=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>2 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2;
  out.textImageOverlap=intersects(title,image)||intersects(cta,image);
  out.image=image;
  return out;
}
