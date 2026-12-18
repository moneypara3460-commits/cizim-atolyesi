// Çok açılı fotoğraftan tahmini CAD modeli.
// Dört zorunlu görünüş: front, top, side, perspective. En fazla 8 görüntü.
// Ölçüler yalnız kullanıcı referans ölçüsü verdiğinde o referansa göre ölçeklenir;
// diğer ölçüler her durumda görüntüden çıkarılmış tahmindir. Görünmeyen iç geometri uydurulmaz.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { jsonOku, kullanici, aiHataMesaji } from '../_shared/istek.ts';
import { aiKapisi, aiSonrasi, butceBirak } from '../_shared/ai-ortak.ts';
import { KIMLIK_ISTEGI, kimlikTemizle } from '../_shared/parca-kimlik.ts';
import { TAMAMLA_ISTEGI, onarimTemizle, indeksHaritasi } from '../_shared/tamamla.ts';
import { OZELLIK_ISTEGI, ozellikTemizle, disTemizle } from '../_shared/ozellik.ts';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info',
  'access-control-allow-methods': 'POST, OPTIONS',
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } });
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const REQUIRED = ['front', 'top', 'side', 'perspective'];
const TYPES = ['box', 'cylinder', 'cone', 'tube', 'sphere', 'sketch', 'revolve', 'sweep', 'gear'];
const IMG = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;
const N = (v: unknown, lo: number, hi: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : null;

const prompt = (hint: string, known: number | null, axis: string | null, kirik = false) => `You are a senior mechanical CAD reconstruction engineer. You receive 4-8 photographs of THE SAME physical object, each labeled with its camera view. Analyze them together, not independently.
Required views: front, top, side, perspective. Optional views may include back, bottom and details.
User description: ${hint || 'Not provided'}.
${known ? `A measured reference dimension is ${known} mm along ${axis || 'the longest overall dimension'}. Use it to establish scale, but label all other inferred dimensions as estimates.` : 'No physical reference dimension was supplied. You MUST treat every dimension as an estimate in arbitrary inferred millimetre scale and set confidence low. Do not imply dimensional accuracy.'}
Reconcile the silhouettes and visible features across views. Identify planes, cylinders, cones, holes, slots, pockets, fillets, chamfers, concave/convex surfaces and symmetry. Do not infer hidden internal geometry unless visible in a view (reconstructing broken / missing regions is required, see below). If a feature is ambiguous, omit it and explain uncertainty.
Output coordinate system: X width, Y vertical/up, Z depth; base at Y=0, centered X=Z=0.
Allowed primitives (read the position rules carefully):
- box: {type:"box",op:"add|sub",w,h,l,x,y,z,r?,c?}  (w = X size, h = Y size, l = Z size; x,z = centre, y = BOTTOM of the box, not its centre)
- cylinder: {type:"cylinder",op:"add|sub",axis:"x|y|z",d,h,x,y,z}  (x,y,z = centre of its START face; it extends h in the +axis direction)
- cone: {type:"cone",op:"add|sub",axis:"x|y|z",d,d2,h,x,y,z}  (same placement as cylinder; d at start, d2 at end)
- tube: {type:"tube",op:"add",axis:"x|y|z",d,di,h,x,y,z}  (same placement as cylinder)
- sphere: {type:"sphere",op:"add",d,x,y,z}  (y = BOTTOM of the sphere)
- sweep: {type:"sweep",op:"add",d,path:[[x,y,z],...],r?}  (round rod of diameter d along an absolute 3D centre-line path, 2-30 points, r = corner radius) for cup / mug handles, wire hooks, bent pipes, rails, rings. A mug handle is ONE sweep whose path starts 2-3 mm INSIDE the wall at the upper joint, curves outwards and returns 2-3 mm INSIDE the wall at the lower joint; on a conical cup use the wall radius at each joint height. Never build a handle from boxes.
- gear: {type:"gear",op:"add|sub",axis:"x|y|z",teeth,d,h,x,y,z}  (teeth = tooth count, COUNT them carefully using the face-on view and extrapolate over 360° if partly hidden; d = TIP / outside diameter; h = face width; x,y,z = centre of its START face like a cylinder). Use it for EVERY toothed section (spur gears, cluster / double gears with two toothed rings, sprocket-like rings). Never approximate teeth with boxes and never model a toothed ring as a plain cylinder. A splined or serrated bore (internal teeth inside the hole) is a sub gear with the spline tooth count and its major diameter, running through the whole part.
- sketch: {type:"sketch",op:"add|sub",pts:[[x,z],...],y,h}  (constant-section outline seen from above, absolute X/Z, extruded from y by h)
- revolve: {type:"revolve",op:"add|sub",axis:"x|y|z",prof:[[r,v],...],x,y,z}  (closed half-section polygon, 3-60 points; r = distance from axis >= 0, v = along the axis from the base point x,y,z)
${OZELLIK_ISTEGI}
Coordinates and dimensions in mm. Use a meaningful decomposition, not a generic cylinder if visible contours require more. Max 60 primitives. Bolt / screw holes use "hole"; other through holes use subtractive cylinders extending beyond both faces.
For rotationally symmetric shapes (bowls, ashtrays, funnels, cups, knobs, pulleys, turned shafts) use revolve and trace the real outline from the side view, including curved walls, conical/funnel bottoms and lips, as many short straight segments. A hollow vessel is one add revolve whose profile is the wall cross-section, or an add revolve plus a sub revolve for the cavity. Do not claim true NURBS/freeform reconstruction from photographs; for non-rotational freeform surfaces say so in notes.
Every add primitive MUST touch or overlap at least one other add primitive so the result is ONE connected solid resting on Y=0: no floating parts, no gaps between features that are joined in the photos (let joined parts overlap by about 1 mm).
${KIMLIK_ISTEGI}
${TAMAMLA_ISTEGI(kirik)}
Return ONLY JSON:
{"identity":{...},"repair":{...},"kind":"prizmatik|torna|sac|karma|diger","confidence":"high|medium|low","notes":"Turkish uncertainty and geometry notes, max 500 chars","view":"views used","reference":{"axis":"x|y|z|diameter|length|width|height","mm":number}|null,"parts":[...]}
`;

function clean(p: Record<string, unknown>) {
  const ham = (Array.isArray(p.parts) ? p.parts : []).slice(0, 60).map((q: Record<string, unknown>) => {
    const oz = ozellikTemizle(q); if (oz !== undefined) return oz;
    if (!q || !TYPES.includes(q.type as string)) return null;
    const o: Record<string, unknown> = { type: q.type, op: q.op === 'sub' ? 'sub' : 'add', axis: ['x','y','z'].includes(q.axis as string) ? q.axis : 'y' };
    if ((q.type === 'cylinder' || q.type === 'tube') && q.op !== 'sub') { const t = disTemizle(q.thread); if (t) o.thread = t; }
    for (const k of ['w','h','l','d','d2','di']) { const v=N(q[k],0,5000); if(v!==null)o[k]=v; }
    for (const k of ['x','y','z']) o[k]=N(q[k],-5000,5000) ?? 0;
    for (const k of ['r','c']) { const v=N(q[k],0,500); if(v)o[k]=v; }
    if(q.type==='sketch') {
      const pts=(Array.isArray(q.pts)?q.pts:[]).slice(0,60)
        .map((t)=>Array.isArray(t)?[N(t[0],-5000,5000),N(t[1],-5000,5000)]:null)
        .filter((t)=>t&&t[0]!==null&&t[1]!==null);
      if(pts.length<3)return null; o.pts=pts;
    }
    if(q.type==='revolve') {
      const prof=(Array.isArray(q.prof)?q.prof:[]).slice(0,60)
        .map((t)=>Array.isArray(t)?[N(t[0],0,5000),N(t[1],-5000,5000)]:null)
        .filter((t)=>t&&t[0]!==null&&t[1]!==null);
      if(prof.length<3)return null; o.prof=prof;
    }
    if(q.type==='gear') {
      const t=N(q.teeth,6,400);
      if(t===null||!N(q.d,1,5000)||!N(q.h,0.5,5000))return null; o.teeth=Math.round(t);
    }
    if(q.type==='sweep') {
      const path=(Array.isArray(q.path)?q.path:[]).slice(0,30)
        .map((t)=>Array.isArray(t)?[N(t[0],-5000,5000),N(t[1],-5000,5000),N(t[2],-5000,5000)]:null)
        .filter((t)=>t&&t.every((v)=>v!==null));
      if(path.length<2||!N(q.d,0.5,500))return null; o.path=path; o.d=N(q.d,0.5,500); o.op='add';
    }
    return o;
  });
  const harita=indeksHaritasi(ham);
  const parts=ham.filter(Boolean) as Record<string, unknown>[];
  const txt=(v:unknown,n:number)=>typeof v==='string'?v.replace(/[<>]/g,'').slice(0,n):'';
  return {
    kind:['prizmatik','torna','sac','karma','diger'].includes(p.kind as string)?p.kind:'diger',
    confidence:['high','medium','low'].includes(p.confidence as string)?p.confidence:'low',
    notes:txt(p.notes,500), view:txt(p.view,120), parts, identity:kimlikTemizle(p.identity), repair:onarimTemizle(p.repair,harita,parts),
  };
}

Deno.serve(async (req) => {
  if(req.method==='OPTIONS')return new Response(null,{headers:CORS});
  if(req.method!=='POST')return json(405,{error:'Yalnız POST'});
  const key=Deno.env.get('ANTHROPIC_API_KEY');
  if(!key)return json(503,{error:'Yapay zekâ henüz açılmadı (anahtar ayarlanmadı).'});
  const uid=await kullanici(req,admin);
  if(!uid)return json(401,{error:'Yapay zekâ için önce Google ile giriş yap.'});
  const parsed=await jsonOku(req,26_000_000);
  if(parsed.status===413)return json(413,{error:'Fotoğrafların toplam boyutu çok büyük.'});
  if(!parsed.body||typeof parsed.body!=='object')return json(400,{error:'Geçersiz istek'});
  const body=parsed.body as {images?:unknown;hint?:unknown;known?:{mm?:unknown;axis?:unknown};kirik?:unknown};
  const kirik=body.kirik===true;
  if(!Array.isArray(body.images)||body.images.length<4||body.images.length>8)
    return json(400,{error:'Ön, üst, yan ve perspektif olmak üzere en az 4 fotoğraf gerekli.'});
  const images: {view:string;media_type:string;data:string}[]=[];
  const seenViews=new Set<string>();
  for(const item of body.images) {
    if(!item||typeof item!=='object')return json(400,{error:'Fotoğraf kaydı geçersiz.'});
    const v=item as {view?:unknown;image?:unknown};
    if(typeof v.view!=='string'||!['front','top','side','perspective','back','bottom','detail1','detail2'].includes(v.view))
      return json(400,{error:'Fotoğraf görünüş etiketi geçersiz.'});
    if(seenViews.has(v.view))return json(400,{error:'Aynı görünüş için yalnızca bir fotoğraf yükle.'});
    seenViews.add(v.view);
    const m=typeof v.image==='string'?IMG.exec(v.image):null;
    if(!m||m[2].length>4_700_000)return json(400,{error:'Fotoğraf JPEG, PNG veya WebP olmalı ve her biri 3,5 MB sınırını aşmamalı.'});
    images.push({view:v.view,media_type:m[1],data:m[2]});
  }
  for(const v of REQUIRED)if(!images.some(i=>i.view===v))return json(400,{error:'Eksik görünüş: '+v});
  const hint=typeof body.hint==='string'?body.hint.replace(/[<>]/g,'').slice(0,300):'';
  const known=N(body.known?.mm,1,5000);
  const rawAxis=typeof body.known?.axis==='string'?body.known.axis:null;
  const axis=rawAxis&&['x','y','z','diameter','length','width','height'].includes(rawAxis)?rawAxis:null;
  if(known!==null&&!axis)return json(400,{error:'Referans ölçü ekseni geçersiz.'});
  const kapi = await aiKapisi(admin, uid, 'foto_cok');   // erişim + bütçeden yer ayırma (yarışsız)
  if (kapi.red) return json(kapi.red.status, kapi.red.body);
  const {data:allowed,error:le}=await admin.rpc('ai_take_user',{p_uid:uid,p_kind:'foto',p_paid_limit:10,p_trial_limit:5,p_new_limit:2,p_global:100});
  if (le) { console.error(le); await butceBirak(admin, kapi.id); return json(500, { error: 'Sınır kontrolü yapılamadı' }); }
  if (!allowed) { await butceBirak(admin, kapi.id); return json(429, {error:'Bugünkü fotoğraftan model sınırına ulaşıldı, yarın tekrar dene.'}); }
  const content:any[]=[];
  for(const im of images){content.push({type:'text',text:'IMAGE VIEW: '+im.view});content.push({type:'image',source:{type:'base64',media_type:im.media_type,data:im.data}});}
  content.push({type:'text',text:prompt(hint,known,axis,kirik)});
  let response:Response;
  try {
    response=await fetch('https://api.anthropic.com/v1/messages',{
      method:'POST',
      headers:{'x-api-key':key,'anthropic-version':'2023-06-01','content-type':'application/json'},
      body:JSON.stringify({model:Deno.env.get('AI_MODEL')||'claude-sonnet-5-5',max_tokens:9000,messages:[{role:'user',content}]}),
    });
  } catch (e) { console.error(e); await butceBirak(admin, kapi.id); return json(502, { error: 'Yapay zekâ servisine ulaşılamadı' }); }
  const out=await response.json().catch(()=>({}));
  await aiSonrasi(admin, uid, 'foto_cok', Deno.env.get('AI_MODEL') || 'claude-sonnet-5-5', response.ok, out, kapi.id);
  if(!response.ok){console.error('anthropic',response.status,out?.error?.type);return json(502,{error:aiHataMesaji(response.status,out)});}
  const answer=(out.content||[]).filter((c:{type:string})=>c.type==='text').map((c:{text:string})=>c.text).join('');
  const match=/\{[\s\S]*\}/.exec(answer);
  if(!match)return json(502,{error:'Yapay zekâ yanıtı anlaşılamadı'});
  let decoded:Record<string,unknown>;
  try{decoded=JSON.parse(match[0]);}catch{return json(502,{error:'Yapay zekâ yanıtı anlaşılamadı'});}
  const result=clean(decoded);
  if(!result.parts.some((p:any)=>p.op==='add'))return json(502,{error:'Görüntülerden model çıkarılamadı. Daha net ve farklı açılardan fotoğraf yükle.'});
  return json(200,{ok:true,result,photoCount:images.length,referenceProvided:known!==null});
});
