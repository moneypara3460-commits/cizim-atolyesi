// Yapay zekânın makine özelliklerini (standart delik, kama kanalı, dış diş) uygulamanın gerçek parçalarına açar.
// Saf fonksiyonlar (tests/ozellik.test.mjs). Ölçüler uygulamanın doğrulanmış tablolarından: delik.js (ISO 273 geçiş,
// kılavuz matkabı, ISO 4762 kademesi, ISO 15065 / 10642 havşası), kanal.js (DIN 6885-1 kama kanalı), dis.js (ISO 261 adımı).
// Standart çaplar fotoğraf ölçeğiyle büyütülmez; yalnız konum ve derinlik ölçeklenir.

import * as DLK from '../delik.js?v=20261120b';
import { milKama, gobekKama } from '../kanal.js?v=20261129k';
const { KABA } = DLK;

const r3 = (v) => Math.round(v * 1000) / 1000;
const IX = { x: 0, y: 1, z: 2 };
const HW_ROL = { kademe: 'kademe', havsa: 'havşa', uc: 'matkap ucu' };

// eksen boyunca ilerleyen kesici: taban (derin uç) koordinatı, boy, malzemeden DIŞARI bakan yerel +y yönü
// cıkış = +1: yerel +y = +eksen (dönüş yok ya da eksen dönüşü); -1: yerel +y = −eksen
function eksenDonus(axis, cikis) {
  if (cikis > 0) return axis === 'x' ? { rz: -90 } : axis === 'z' ? { rx: 90 } : {};
  return axis === 'x' ? { rz: 90 } : axis === 'z' ? { rx: -90 } : { rx: 180 };
}

// Delik: q = { kind, std | d, axis, dir (malzemeye giriş yönü), x, y, z (giriş yüzeyindeki merkez), depth | through }
// E: giriş noktası (uygulama koordinatı), derinlik: ölçeklenmiş, boydan: boydan boya için kullanılacak boy
export function delikParcalari(q, E, derinlik, boydan) {
  const axis = q.axis in IX ? q.axis : 'y', u = q.dir === -1 ? -1 : 1, ai = IX[axis];
  let k;
  if (q.std) {
    k = DLK.delikKesiti({ tur: q.kind, olcu: q.std, seri: 'orta', derinlik, boydan: !!q.through, uc: !q.through }, boydan);
    if (k.hata) return { parts: [], hata: k.hata };
  } else {
    const L = q.through ? boydan : derinlik;
    k = { segs: [{ kind: 'cyl', d: q.d, top: 1, bottom: -L, rol: 'govde' }], d: q.d, label: 'Ø' + String(r3(q.d)).replace('.', ',') + ' delik' + (q.through ? ' · boydan boya' : ' · derinlik ' + String(r3(L)).replace('.', ',')), thread: null };
  }
  const donus = eksenDonus(axis, -u), parts = [];
  for (const sg of k.segs) {
    // malzemeye giriş derinliği: −top … −bottom; derin uç (taban) −bottom
    const taban = [...E];
    taban[ai] = E[ai] + u * -sg.bottom;
    const p = { type: sg.kind === 'cyl' ? 'cylinder' : 'cone', op: 'sub', x: r3(taban[0]), y: r3(taban[1]), z: r3(taban[2]), h: r3(sg.top - sg.bottom), ...donus };
    if (sg.kind === 'cyl') p.d = r3(sg.d);
    else { p.d = r3(sg.dBottom); p.d2 = r3(sg.dTop); }
    if (sg.rol === 'govde') {
      p.name = k.label;
      p.hole = { ...(k.o || {}), d: k.d, thread: k.thread, kademe: k.kademe || null, havsa: k.havsa || null, label: k.label };
    } else p.name = k.label + ' · ' + HW_ROL[sg.rol];
    parts.push(p);
  }
  return { parts, label: k.label };
}

// Kama kanalı: q = { on: shaft|hub, d, axis, x,y,z (eksen üstünde başlangıç), l, side }. P0: uygulama koordinatı
export function kamaParcasi(q, P0, d, L) {
  const axis = q.axis in IX ? q.axis : 'y', ai = IX[axis];
  const yan = /^[+-][xyz]$/.test(q.side) && q.side[1] !== axis ? q.side : (axis === 'x' ? '+y' : '+x');
  const bi = IX[yan[1]], sg = yan[0] === '-' ? -1 : 1, ci = [0, 1, 2].find((i) => i !== ai && i !== bi);
  const mil = q.on !== 'hub', o = mil ? milKama(d) : gobekKama(d);
  if (!o) return { hata: 'Kama kanalı için çap 6–150 mm arasında olmalı' };
  const r = d / 2, ic = mil ? r - o.t1 : r - 1, dis = mil ? r + 1 : r + o.t2;   // radyal aralık (kesici 1 mm taşar)
  const boy = [0, 0, 0], mer = [...P0];
  boy[ai] = L; mer[ai] = P0[ai] + L / 2;
  boy[bi] = dis - ic; mer[bi] = P0[bi] + sg * (ic + dis) / 2;
  boy[ci] = o.b;
  const label = (mil ? 'Mil' : 'Göbek') + ' kama kanalı DIN 6885 ' + o.b + ' × ' + String(mil ? o.t1 : o.t2).replace('.', ',') + ' (Ø' + String(r3(d)).replace('.', ',') + ')';
  return {
    part: { type: 'box', op: 'sub', name: label, w: r3(boy[0]), h: r3(boy[1]), l: r3(boy[2]), x: r3(mer[0]), y: r3(mer[1] - boy[1] / 2), z: r3(mer[2]), kama: { on: mil ? 'mil' : 'gobek', d: r3(d), b: o.b, t: mil ? o.t1 : o.t2 } },
    label,
  };
}

// Silindir / boru dış dişi: standart dış çapa oturtur (fark %15'ten azsa), kozmetik diş ekler
export function disEkle(o, std) {
  if (!KABA[std]) return null;
  const D = parseFloat(std.slice(1));
  if (Math.abs(o.d - D) / D <= 0.15) o.d = D;
  o.threads = [{ yan: 'dis', olcu: std, d: D, P: KABA[std], bas: 0, boy: o.h }];
  return std;
}
