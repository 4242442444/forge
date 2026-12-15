import { contained, json, publicLink, requireThat } from './files.mjs';

const roles=['hero','content','interaction'];
const lanes=['official','alternatives','content','design'];
const rights=['reference-only','redistributable','unverified'];
const text=(x,n=10)=>typeof x==='string'&&x.trim().length>=n&&x.length<=640;
const key=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(x);
const normalized=x=>x.trim().toLowerCase().normalize('NFKC').replace(/\s+/g,' ');
const host=x=>new URL(x).hostname.toLowerCase().replace(/^www\./,'');
const unique=x=>new Set(x).size===x.length;
function urlKey(x){
  const u=new URL(x);
  const path=decodeURI(u.pathname).replace(/\/$/,'');
  for(const p of [...u.searchParams.keys()])if(/^utm_|^(ref|source|gclid|fbclid)$/i.test(p))u.searchParams.delete(p);
  u.searchParams.sort();
  return host(x)+path+u.search;
}
function pathOk(x){
  return typeof x==='string'&&/^[a-z0-9_.-]+(?:\/[a-z0-9_.-]+)*$/i.test(x)&&
    !x.split('/').some(p=>p==='.'||p==='..');
}
const issue=(problems,status='needs-research')=>({status,problems,scope:'Recorded discovery and comparison only; this does not independently verify web observations or license claims.'});

export function webResearchReport(d) {
  requireThat(d?.schema===1&&text(d.subject,3)&&text(d.goal),'Web research board needs schema, subject and a concrete visitor goal');
  requireThat(Array.isArray(d.passes)&&d.passes.length<=24&&d.passes.every(p=>
    key(p?.id)&&lanes.includes(p.lane)&&text(p.query,5)&&text(p.outcome,8))&&unique(d.passes.map(p=>p.id))&&
    unique(d.passes.map(p=>normalized(p.query))),'Invalid or repeated web research passes');
  const passBy=new Map(d.passes.map(p=>[p.id,p]));
  requireThat(Array.isArray(d.candidates)&&d.candidates.length<=30&&d.candidates.every(c=>
    key(c?.id)&&roles.includes(c.role)&&passBy.has(c.pass)&&publicLink(c.url)&&text(c.publisher,2)&&
    ['visual','read','unavailable'].includes(c.observed)&&rights.includes(c.use)&&
    (c.observed!=='unavailable'||c.use==='unverified')&&text(c.observation)&&text(c.opportunity)&&text(c.tradeoff)&&
    (c.use!=='redistributable'||(c.observed==='visual'&&publicLink(c.licenseUrl)&&text(c.obligations)))),'Invalid research candidate: record source, observation, improvement, drawback and applicable rights evidence');
  requireThat(unique(d.candidates.map(c=>c.id))&&unique(d.candidates.map(c=>urlKey(c.url))),
    'Mirrors with duplicate links or tracking variants do not count as different candidates');
  const by=new Map(d.candidates.map(c=>[c.id,c]));
  const usable=c=>c.role==='content'?c.observed==='read':c.observed==='visual';
  const observed=d.candidates.filter(usable);
  const gaps=[];
  for(const lane of lanes)if(!d.passes.some(p=>p.lane===lane))gaps.push('Missing search lane: '+lane);
  for(const role of roles){
    const rows=observed.filter(c=>c.role===role);
    if(rows.length<2||!unique(rows.map(c=>normalized(c.observation)))||!unique(rows.map(c=>normalized(c.opportunity))))
      gaps.push('Compare distinct observed '+role+' candidates, not repeated notes or unseen results');
    if(role!=='content'&&new Set(rows.map(c=>normalized(c.publisher))).size<2)
      gaps.push('Find a second independently published '+role+' option');
  }
  if(!observed.some(c=>c.role==='content'&&passBy.get(c.pass).lane==='official'))
    gaps.push('Read at least one primary/official content source');
  if(!observed.some(c=>c.role==='hero'&&passBy.get(c.pass).lane==='alternatives'))
    gaps.push('Inspect an actual alternative visual before choosing the hero');
  if(!observed.some(c=>c.role==='interaction'&&passBy.get(c.pass).lane==='design'))
    gaps.push('Observe a design/interaction reference, not a title or search snippet');
  if(gaps.length)return issue(gaps);
  const pick=d.decision;
  if(!pick)return issue(['Decide what to use and what the alternatives would change']);
  requireThat(pick.mode==='asset-led'||pick.mode==='type-led','Choose asset-led or type-led');
  requireThat(!Array.isArray(pick)&&roles.every(r=>{
    const p=pick[r], a=by.get(p?.candidate), alt=by.get(p?.insteadOf);
    return a&&alt&&a.id!==alt.id&&a.role===r&&alt.role===r&&usable(a)&&usable(alt)&&
      text(p.reason,14)&&text(p.applied,12);
  }),'For each lane record a primary choice, the real candidate it beat, why, and the concrete change this makes');
  const chosen=by.get(pick.hero.candidate);
  if(pick.mode==='asset-led'){
    requireThat(chosen.use==='redistributable'&&pathOk(pick.hero.assetPath),'Chosen primary asset needs verified redistribution metadata and an inventory path');
  }else{
    requireThat(pick.hero.assetPath===undefined&&text(pick.noHeroReason,22),
      'Type-led needs a deliberate rationale and must not smuggle in a hero asset');
  }
  return {status:'ready',mode:pick.mode,counts:Object.fromEntries(roles.map(r=>[r,observed.filter(c=>c.role===r).length])),
    selections:Object.fromEntries(roles.map(r=>[r,{id:pick[r].candidate,source:by.get(pick[r].candidate).url,comparedWith:by.get(pick[r].insteadOf).url,applied:pick[r].applied}])),
    ...(pick.mode==='asset-led'?{assetPath:pick.hero.assetPath,licenseUrl:chosen.licenseUrl}:{}),
    scope:'Recorded discovery and comparison only; this does not independently verify web observations or license claims.'};
}

export async function webResearch(root,path='web-research.json'){
  return webResearchReport(await json(await contained(root,path)));
}

export function bindResearch(report,spec,records){
  if(report.status!=='ready')return issue(report.problems,'fail');
  if(report.mode==='type-led'){
    return spec.webHero?.mode==='image-led'?issue(['Type-led research conflicts with the image-led delivery policy'],'fail'): {status:'pass',detail:'Compared sources; intentional type-led choice'};
  }
  const entry=Array.isArray(records?.assets)&&records.assets.find(a=>a.path===report.assetPath);
  if(!spec.assetPaths.includes(report.assetPath)||!entry||!publicLink(entry.url)||
    urlKey(entry.url)!==urlKey(report.selections.hero.source)||!publicLink(entry.licenseUrl)||
    urlKey(entry.licenseUrl)!==urlKey(report.licenseUrl)||
    (spec.webHero!==undefined&&(spec.webHero.mode!=='image-led'||spec.webHero.assetPath!==report.assetPath))){
    return issue(['The winning visual source, permission link and file must match the real job inventory and hero policy'],'fail');
  }
  return {status:'pass',detail:{counts:report.counts,applied:Object.values(report.selections).map(s=>s.applied)}};
}