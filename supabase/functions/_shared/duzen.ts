// Yazıyla model düzenleme (model-duzenle): istek metni, model özeti ve yapay zekâ yanıtının temizlenmesi.
// Yapay zekâ yanıtı güvenilmez girdidir: yalnız bilinen işlemler, bilinen parça kimlikleri ve sınırlı sayılar geçer.

import { OZELLIK_ISTEGI, ozellikTemizle, disTemizle } from './ozellik.ts';

export const ILKEL_TIPLER = ['box', 'cylinder', 'cone', 'tube', 'sphere', 'sketch', 'revolve', 'sweep', 'gear'];
// var olan parçada değiştirilebilen sayısal alanlar
export const AYAR_ALANLARI = ['w', 'h', 'l', 'd', 'd2', 'di', 'x', 'y', 'z', 'r', 'c', 'rx', 'ry', 'rz'];
const MAX_ISLEM = 40, MAX_OZET = 200;

const N = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : null);
const T = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/[<>]/g, '').slice(0, n) : '');
const r2 = (v: number) => Math.round(v * 100) / 100;

// Tek temel şekil (fotoğraftan model fonksiyonlarıyla aynı kurallar)
// deno-lint-ignore no-explicit-any
export function ilkelTemizle(q: any): Record<string, unknown> | null {
  const oz = ozellikTemizle(q); if (oz !== undefined) return oz;
  if (!q || typeof q !== 'object' || !ILKEL_TIPLER.includes(q.type)) return null;
  const o: Record<string, unknown> = { type: q.type, op: q.op === 'sub' ? 'sub' : 'add', axis: ['x', 'y', 'z'].includes(q.axis) ? q.axis : 'y' };
  if ((q.type === 'cylinder' || q.type === 'tube') && q.op !== 'sub') { const t = disTemizle(q.thread); if (t) o.thread = t; }
  for (const k of ['w', 'h', 'l', 'd', 'd2', 'di']) { const v = N(q[k], 0, 5000); if (v !== null) o[k] = v; }
  for (const k of ['x', 'y', 'z']) o[k] = N(q[k], -5000, 5000) ?? 0;
  for (const k of ['r', 'c']) { const v = N(q[k], 0, 500); if (v) o[k] = v; }
  const nokta = (t: unknown, n: number, lo: number) => (Array.isArray(t) && t.length >= n ? t.slice(0, n).map((v, i) => N(v, i === 0 ? lo : -5000, 5000)) : null);
  if (q.type === 'sketch') {
    const pts = (Array.isArray(q.pts) ? q.pts : []).slice(0, 60).map((t: unknown) => nokta(t, 2, -5000)).filter((t: unknown[] | null) => t && t.every((v) => v !== null));
    if (pts.length < 3 || !(typeof q.h === 'number' && q.h > 0)) return null;
    o.pts = pts;
  }
  if (q.type === 'revolve') {
    const prof = (Array.isArray(q.prof) ? q.prof : []).slice(0, 60).map((t: unknown) => nokta(t, 2, 0)).filter((t: unknown[] | null) => t && t.every((v) => v !== null));
    if (prof.length < 3) return null;
    o.prof = prof;
  }
  if (q.type === 'gear') {
    const t = N(q.teeth, 6, 400);
    if (t === null || !N(q.d, 1, 5000) || !N(q.h, 0.5, 5000)) return null;
    o.teeth = Math.round(t);
  }
  if (q.type === 'sweep') {
    const path = (Array.isArray(q.path) ? q.path : []).slice(0, 30).map((t: unknown) => nokta(t, 3, -5000)).filter((t: unknown[] | null) => t && t.every((v) => v !== null));
    if (path.length < 2 || !N(q.d, 0.5, 500)) return null;
    o.path = path; o.d = N(q.d, 0.5, 500); o.op = 'add';
  }
  // ölçüsü sıfır / eksik şekil çizilemez
  const pos = (v: unknown) => typeof v === 'number' && v > 0;
  if (q.type === 'box' && !(pos(q.w) && pos(q.h) && pos(q.l))) return null;
  if (['cylinder', 'cone', 'tube'].includes(q.type) && !(pos(q.d) && pos(q.h))) return null;
  if (q.type === 'sphere' && !pos(q.d)) return null;
  return o;
}

// Uygulamanın gönderdiği model özeti: yalnız beklenen alanlar, sayılar sınırlı
// deno-lint-ignore no-explicit-any
export function ozetTemizle(liste: any): Record<string, unknown>[] {
  if (!Array.isArray(liste)) return [];
  const out: Record<string, unknown>[] = [];
  for (const q of liste.slice(0, MAX_OZET)) {
    if (!q || typeof q !== 'object') continue;
    const id = N(q.id, 1, 1e9);
    if (id === null || !Number.isInteger(id)) continue;
    const o: Record<string, unknown> = { id, name: T(q.name, 50), type: T(q.type, 12).replace(/[^a-z]/g, ''), op: q.op === 'sub' ? 'sub' : 'add' };
    for (const k of AYAR_ALANLARI) { const v = N(q[k], -10000, 10000); if (v !== null && v !== 0) o[k] = r2(v); }
    if (Array.isArray(q.box) && q.box.length === 2) {
      const b = q.box.map((p: unknown) => (Array.isArray(p) && p.length === 3 ? p.map((v) => N(v, -10000, 10000)) : null));
      if (b.every((p: unknown[] | null) => p && p.every((v) => v !== null))) o.box = b.map((p: number[]) => p.map(r2));
    }
    if (q.gear === true) { o.gear = true; const m = N(q.gm, 0.05, 100), z = N(q.gz, 6, 400); if (m) o.module = m; if (z) o.teeth = z; }
    out.push(o);
  }
  return out;
}

export const duzenIstegi = (komut: string, ozet: Record<string, unknown>[]) => `You are a senior mechanical CAD designer editing an existing 3D model for a workshop. The user wrote a command in Turkish; change the model to fulfil it.
User command: "${komut}"
Coordinate system (mm): Y is up, the model rests on y = 0. X to the right, Z towards the viewer.
Current model parts (JSON). "box" is the world bounding box [[minX,minY,minZ],[maxX,maxY,maxZ]] of that part; op "sub" parts are holes / cuts. Field meanings for existing parts: box: w = X size, h = Y size, l = Z size, x/z = centre, y = BOTTOM; cylinder / cone / tube: d, d2, di diameters, h length, x,y,z = centre of the start face, extends along +Y unless rotated (rz = -90 → along +X, rx = 90 → along +Z); sphere: y = bottom; other types (sketch, sweep, sheet, gear…) only by their bounding box; a frame / free-drawn chassis can additionally use the dedicated frame ops below:
${JSON.stringify(ozet)}
Return ONLY JSON, no other text:
{"notes":"short Turkish summary of what you changed and any assumption (max 300 chars)","ops":[...]}
Allowed ops:
- {"action":"add","name":"short Turkish part name","part":PRIMITIVE}  new solid (op "add") or cut / hole (op "sub")
- {"action":"set","id":existing id,"set":{"field":number,...}}  change dimensions or position of an existing part; fields: ${AYAR_ALANLARI.join(', ')}
- {"action":"move","id":existing id,"dx":mm,"dy":mm,"dz":mm}
- {"action":"delete","id":existing id}
- For a free-drawn frame only: {"action":"frame_move_node","id":frame id,"node_id":zero-based source node index,"x":new X,"y":new Y}. The sketch stores X/Y only; do not invent an individual Z move.
- For a free-drawn frame only: {"action":"frame_add_member","id":frame id,"start_node":zero-based source node index,"end_node":zero-based source node index}. Both nodes must already exist and differ.
- For a free-drawn frame only: {"action":"frame_delete_member","id":frame id,"member_index":zero-based source bar index from the frame analysis}.
PRIMITIVE (absolute world coordinates, mm):
- box: {"type":"box","op":"add|sub","w","h","l","x","y":BOTTOM,"z","r"?: edge fillet,"c"?: edge chamfer}
- cylinder: {"type":"cylinder","op":..,"axis":"x|y|z","d","h","x","y","z": centre of its START face; extends h in +axis}
- cone: {"type":"cone","op":..,"axis":..,"d":start diameter,"d2":end diameter,"h","x","y","z"}
- tube: {"type":"tube","op":"add","axis":..,"d":outer,"di":inner,"h","x","y","z"}
- sphere: {"type":"sphere","op":"add","d","x","y":BOTTOM,"z"}
- sketch: {"type":"sketch","op":..,"pts":[[x,z],...] absolute outline seen from above (3-60 points),"y":BOTTOM,"h":height}
- revolve: {"type":"revolve","op":..,"axis":"x|y|z","prof":[[r,v],...] closed half-section (r = distance from axis >= 0, v = along the axis from the base point),"x","y","z"} for caps, knobs, rims, bowls and any turned shape
- sweep: {"type":"sweep","op":"add","d":rod diameter,"path":[[x,y,z],...] 2-30 centre-line points,"r"?: corner radius} for handles, hooks, bent rods
- gear: {"type":"gear","op":"add|sub","axis":"x|y|z","teeth","d":tip diameter,"h":face width,"x","y","z": centre of start face}
${OZELLIK_ISTEGI}
Rules: change only what the command asks; keep every other part as it is. Size new features in proportion to the existing model using the bounding boxes (e.g. a cap / lid sits on the TOP opening of the part it closes: same outline plus a small wall clearance, a few mm thick, and if it is a slip-on cap let it overlap the neck downwards). New solids must touch or overlap the part they belong to (about 1 mm overlap) so the model stays ONE connected solid. Bolt / screw holes ("M6 delik", "havşa", "kılavuz", "kademeli") use "hole"; other through holes: make the sub part 2 mm longer than the material on both sides. Max ${MAX_ISLEM} ops. If the command cannot be done or is unclear, return "ops":[] and explain in notes in Turkish what information is missing.`;

// Yanıt → { notes, ops }. Bilinmeyen kimlikli işlem atılır.
// deno-lint-ignore no-explicit-any
export function duzenTemizle(p: any, idler: Set<number>) {
  const ops: Record<string, unknown>[] = [];
  for (const o of (p && Array.isArray(p.ops) ? p.ops : []).slice(0, MAX_ISLEM)) {
    if (!o || typeof o !== 'object') continue;
    if (o.action === 'add') {
      const part = ilkelTemizle(o.part);
      if (part) ops.push({ action: 'add', name: T(o.name, 40), part });
      continue;
    }
    const id = typeof o.id === 'number' && idler.has(o.id) ? o.id : null;
    if (id === null) continue;
    if (o.action === 'frame_move_node') {
      const node_id = typeof o.node_id === 'number' && Number.isInteger(o.node_id) && o.node_id >= 0 && o.node_id < 400 ? o.node_id : null;
      const x = N(o.x, -5000, 5000), y = N(o.y, -5000, 5000);
      if (node_id !== null && Number.isInteger(node_id) && (x !== null || y !== null)) ops.push({ action: 'frame_move_node', id, node_id, ...(x !== null ? { x } : {}), ...(y !== null ? { y } : {}) });
    } else if (o.action === 'frame_add_member') {
      const start_node = typeof o.start_node === 'number' && Number.isInteger(o.start_node) && o.start_node >= 0 && o.start_node < 400 ? o.start_node : null, end_node = typeof o.end_node === 'number' && Number.isInteger(o.end_node) && o.end_node >= 0 && o.end_node < 400 ? o.end_node : null;
      if (start_node !== null && end_node !== null && Number.isInteger(start_node) && Number.isInteger(end_node) && start_node !== end_node) ops.push({ action: 'frame_add_member', id, start_node, end_node });
    } else if (o.action === 'frame_delete_member') {
      const member_index = typeof o.member_index === 'number' && Number.isInteger(o.member_index) && o.member_index >= 0 && o.member_index < 800 ? o.member_index : null;
      if (member_index !== null && Number.isInteger(member_index)) ops.push({ action: 'frame_delete_member', id, member_index });
    } else if (o.action === 'delete') ops.push({ action: 'delete', id });
    else if (o.action === 'move') {
      const d = ['dx', 'dy', 'dz'].map((k) => N(o[k], -5000, 5000) ?? 0);
      if (d.some((v) => v !== 0)) ops.push({ action: 'move', id, dx: d[0], dy: d[1], dz: d[2] });
    } else if (o.action === 'set' && o.set && typeof o.set === 'object') {
      const set: Record<string, number> = {};
      for (const k of AYAR_ALANLARI) {
        const aci = k === 'rx' || k === 'ry' || k === 'rz', konum = k === 'x' || k === 'y' || k === 'z';
        const v = N(o.set[k], aci ? -360 : konum ? -5000 : 0, aci ? 360 : 5000);
        if (v !== null && (aci || konum || v > 0 || k === 'r' || k === 'c' || k === 'd2')) set[k] = v;
      }
      if (Object.keys(set).length) ops.push({ action: 'set', id, set });
    }
  }
  return { notes: T(p && p.notes, 300), ops };
}
