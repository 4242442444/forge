import { json, contained, publicLink } from './files.mjs';

const families = new Set(['curved-route','depth','sequence','editorial','utility-grid','asymmetric-poster']);
const safeId=x=>typeof x==='string'&&/^#[a-z][a-z0-9_-]{0,50}$/i.test(x);
const phrase=(x,n)=>typeof x==='string'&&x.trim().length>=n&&x.length<=380;

export function validateCreativeBrief(d) {
  if(!d||d.schema!==1||!['experience','editorial','utility'].includes(d.intent)||
     !phrase(d.subject,3)||!phrase(d.firstMeaningfulAction,10)||
     !Array.isArray(d.references)||d.references.length<2||
     !d.references.every(x=>publicLink(x?.url)&&phrase(x.takeaway,12))) throw new Error('Creative brief needs a purpose, first action and two source-linked observations');
  if(!Array.isArray(d.directions)||d.directions.length<2||d.directions.length>4||
     !d.directions.every(x=>families.has(x?.family)&&phrase(x.composition,14)&&phrase(x.readingOrder,10))||
     new Set(d.directions.map(x=>x.family)).size!==d.directions.length||
     new Set(d.directions.map(x=>x.readingOrder.trim().toLowerCase())).size!==d.directions.length||
     !d.directions.some(x=>x.family===d.selected)||!phrase(d.selectionReason,14))
    throw new Error('Compare two different visual structures and reading orders, not variants of one template');
  if(d.intent==='experience'&&d.selected==='utility-grid') throw new Error('Interactive experience needs a non-grid default direction');
  if(d.selected==='curved-route'&&(!safeId(d.curveSelector)||!phrase(d.curveRole,14)))
    throw new Error('A curved route needs a visible path and a reason for the shape');

  if (d.signature !== undefined) {
    const s=d.signature, id=x=>typeof x==='string'&&/^[a-z0-9_-]{1,64}$/i.test(x);
    if(d.intent!=='experience'||!s||!['input','response','reason','fallback'].every(k=>phrase(s[k],8))||
       !Array.isArray(s.proof)||s.proof.length<2||s.proof.length>16||
       !s.proof.every(x=>['main','fallback'].includes(x?.kind)&&id(x.target)&&id(x.action))||
       !s.proof.some(x=>x.kind==='main')||!s.proof.some(x=>x.kind==='fallback')||
       new Set(s.proof.map(x=>x.target+':'+x.action)).size!==s.proof.length)
      throw new Error('Signature needs themed behavior, a fallback and separate main/fallback browser proofs');
  }
  return d;
}
export async function readCreativeBrief(root,path,targets) {
  const d=validateCreativeBrief(await json(await contained(root,path)));
  if(targets&&d.signature?.proof.some(p=>!targets.some(t=>t.id===p.target&&t.requiredActions.includes(p.action))))
    throw new Error('Each signature proof must name a target and required action declared by the job');
  return d;
}

export function creativeResult(policy,measurement,capture,target){
  if(!policy)return null;

  const signatureProof=policy.signature?.proof.filter(p=>p.target===target.id)??[];
  if(signatureProof.some(p=>capture.actions?.[p.action]!=='pass'))
    return {status:'fail',detail:'Missing the specific browser action for the signature or its fallback'};
  if(policy.intent==='experience' && (!target.requiredActions.length ||
    !target.requiredActions.every(id=>capture.actions?.[id]==='pass')))
    return {status:'fail',detail:'Prove the meaningful interaction in the actual browser'};
  if(policy.selected==='curved-route') {
    if(!measurement)return {status:'missing',detail:'Capture a browser view with curved-geometry observation'};
    if(!measurement.visible||!measurement.bends||measurement.length<75)
      return {status:'fail',detail:'Expected a visible nonlinear SVG route, not a box, straight line or hidden path'};
  }
  return {status:'pass',detail:policy.selected==='curved-route'?{family:policy.selected,curve:measurement}:
    {family:policy.selected,scope:'Creative brief/interaction verified; aesthetic judgement is separate'}};
}
export function observeCreativeRoute(selector){
 const node=document.querySelector(selector);
 if(!node||node.tagName.toLowerCase()!=='path')return {visible:false,bends:false,length:0};
 const css=getComputedStyle(node),r=node.getBoundingClientRect();
 let visible=css.display!=='none'&&css.visibility==='visible'&&Number(css.opacity)>0&&r.width>12&&r.height>8&&
    r.left<innerWidth&&r.right>0&&r.top<innerHeight&&r.bottom>0;
 for(let a=node.parentElement;a;a=a.parentElement){
   const s=getComputedStyle(a);if(s.display==='none'||s.visibility==='hidden'||Number(s.opacity)===0)visible=false;
 }
 const d=node.getAttribute('d')??'', length=node.getTotalLength(), points=[];
 for(let i=0;i<=24;i++)points.push(node.getPointAtLength(length*i/24));
 const chords=[];
 for(let i=1;i<points.length;i++)chords.push(Math.atan2(points[i].y-points[i-1].y,points[i].x-points[i-1].x));
 const turns=chords.slice(1).map((a,i)=>Math.abs(Math.atan2(Math.sin(a-chords[i]),Math.cos(a-chords[i]))));
 const bends=/[cqsat]/i.test(d)&&turns.filter(a=>a>.015&&a<.6).length>=5;
 return {visible,bends,length:Math.round(length)};
}
