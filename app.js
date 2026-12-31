import { csvKoru } from './dil/cikti.js?v=20261226a';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { Brush, Evaluator, ADDITION, SUBTRACTION } from 'three-bvh-csg';
import { MeshBVH } from 'three-mesh-bvh';
import { threeYama } from './three-yama.js?v=20261210a';
import {
  TYPE_LABEL, DEFAULTS, heightOf, signedVolume, newPart, History, toSTLBinary, parseVoice,
  UNITS, toUnit, fromUnit, fmtNum, fmtIn, snap, dist3,
  sketchFromDraw, sketchToDraw, revolveProfile, chamferBoxPoints, cylinderProfile, circlePts,
  duplicatePart, mirrorPart, linearArray, circularArray, quatToEulerXYZ,
  VIEW_DIRS, sectionPlane, fovDistance, sheetLayout, scaleLabel, jpegToPdf,
  cornerCut, coneProfile, ringProfile, cornersAbove, classifyLoops, descendantsOf, wouldCycle, cleanLinks,
  sweepTris, loftTris, frameCalc, frameMembers, miterOK, PROFILES, acikProfil, sectionProps, matById, minBendRadius, minTubeCLR, beamCheck, eulerBuckling, judge, sheetCalc, sheetFlatLines, SHEET_PRESETS, MATERIALS, meshProps, massGrams, bomRows, partDims, csvFromRows, dxfFromLayers, packMesh, unpackMesh, VIEW_TO_VIEWER, sheetProject, holeList, viewEdges, chainPolylines, cleanViewLines, sectionFit, profileArea,
} from './logic.js?v=20261204a';
import { openSketch } from './sketch.js?v=20261204a';
import { KENARLAR, KENAR_ADI } from './sac.js?v=20261120c';
import { to3MF, toSTEP } from './export3d.js?v=20261112u';
import { EXAMPLES, buildExample, GUIDE } from './examples.js?v=20261216j';
import { openCad2D } from './cad2d.js?v=20261204c';
import { COMMANDS as CAD2D_COMMANDS } from './cad2d-keys.js?v=20261123a';
import { openHelp, installHelpKey } from './kb/help.js?v=20261123a';
import { openCutOpt } from './cutopt-ui.js?v=20261226a';
import { createMfg } from './mfg-ui.js?v=20261219m';
import { ustaGozu } from './ustagozu.js?v=20261205c';
import { openYardim, adrestenYardim } from './yardim/ui.js?v=20261231g';
import { openSase } from './sase-ui.js?v=20261204a';
import { SASE_HAZIR } from './sase.js?v=20261204a';
import { saseAIozeti } from './muhendis/sase-ozet.js?v=20261209a';
import { createWeldUI, newPlan as newWeldPlan } from './weld-ui.js?v=20261205c';
import { createKalipUI, RENK as KALIP_RENK } from './kalip-ui.js?v=20261205c';
import { drawWeldSymbol, METHODS as WELD_METHODS } from './welds.js?v=20261205c';
import { analyzeWeight } from './weight.js?v=20261112u';
import { createWeightUI, fkg } from './weight-ui.js?v=20261121a';
import { createCostUI } from './cost-ui.js?v=20261112u';
import { computeCost } from './cost.js?v=20261112u';
import { analyzeAssembly } from './assembly.js?v=20261205c';
import { planReport as weldReport } from './welds.js?v=20261205c';
import { altCons as weldAltCons } from './weld-ui.js?v=20261205c';
import { groupKey } from './cutopt.js?v=20261112u';
import { createAssemblyUI } from './assembly-ui.js?v=20261216j';
import { createSimUI } from './sim-ui.js?v=20261204a';
import * as DTR from './disliler.js?v=20261203a';
import * as BORU from './boru.js?v=20261204a';
import { gearOutline, gearDims, centerDistance, COUPLINGS, couplingK, couplingValid, propagate as mechPropagate, rpmToDegPerSec } from './mech.js?v=20261203a';
import { Mesh as CMesh, interference as cInterference, holeAxis as cHoleAxis, analyzeModel as mfgAnalyze } from './mfgcheck.js?v=20261216j';
import { openMuhendis, baglamIzni as muhBaglamIzni } from './muhendis/ui.js?v=20261223b';
// Motion Link (akıllı saat): mühendislik sonuçları saate titreşim + kısa yazı olarak gider (saat bağlı değilse hiçbir şey olmaz)
import { muhendislikOlayi } from './motion-link/olay.js?v=20261219a';
import { disliUyumu, mekanizmaCarpismaOlayi } from './motion-link/kurallar.js?v=20261219a';
import { aracKatmani } from './muhendis/araclar.js?v=20261222a';
import { modelIzi as muhModelIzi } from './muhendis/sohbet.js?v=20261211f';
import { yukTesti, cozWorker } from './muhendis/yuk.js?v=20261205a';
import * as KLP from './kalip.js?v=20261205c';
import { ara as yardimAra, dizinle as yardimDizinle } from './yardim/ara.js?v=20261224b';
import { KONULAR as YARDIM_KONULAR } from './yardim/konular.js?v=20261230b';
import { createCamUI } from './cam-ui.js?v=20261224a';
import { createCam5UI } from './cam5-ui.js?v=20261224a';
import { createLatheUI } from './lathe-ui.js?v=20261224a';
import { machinePose } from './kin.js?v=20261112u';
import { createOcctUI } from './occt-ui.js?v=20261203a';
import * as DLK from './delik.js?v=20261120b';
import * as SACD from './sac-delik.js?v=20261204a';
import * as ABK from './abkant.js?v=20261204a';
import { kesitKontur } from './kesit.js?v=20261204a';
import * as KNL from './kanal.js?v=20261129k';
import * as DH from './disli-hesap.js?v=20261202h';
import * as TK from './teknik.js?v=20261119f';
import { KAGITLAR, resimYerlesim, resimPikselOlcegi, resimPdf, antetSan, antetCells, PAFTA_LIMIT, paftaSan, paftaGuncelle, paftaIslem } from './resim-kagit.js?v=20261231g';
import { REF_LIMIT, refLabel, refKeys, refSan, refGeometry, refProject, edgeRefEligible, edgeRefForPart, refEntryLabel, edgeRadiusOption } from './resim-ref.js?v=20270101a';
import { cutSan, cutPlan } from './resim-kesit.js?v=20261230f';
import { detailSan, detailPlan, clipDetailLine, detailScaleLabel } from './resim-detay.js?v=20261230g';
import { auxSan, auxPlan, auxProject } from './resim-yardimci.js?v=20261231a';
import { vectorSheet, vectorDocument } from './resim-vektor.js?v=20261231f';
import { sectionSurface } from './resim-kesit-vektor.js?v=20261231c';
import { sectionVectorView } from './resim-kesit-gorunus.js?v=20261231e';
import * as STD from './stdparca.js?v=20261216j';
import * as DIS from './dis.js?v=20261213c';
import * as PRM from './degisken.js?v=20261120h';
import { createFemUI } from './fem-ui.js?v=20261223b';
import * as KAYIT from './kayit-depo.js?v=20261222a';
import { openScanImport, openPhotoModel } from './scan/scan-ui.js?v=20261222a';
import { openCanliTarama } from './scan/canli-tarama.js?v=20261217d';
import { openParcaTarama, openMalzemeAnalizi } from './scan/parca-tarama.js?v=20261217d';
import { openLumenTarama } from './scan/lumen-tarama.js?v=20261217d';
import { openAiDuzenle } from './scan/ai-duzenle-ui.js?v=20261210b';
import { modelOzeti, duzenUygula, duzenOzeti } from './scan/ai-duzenle.js?v=20261209a';
import { createMekaUI } from './meka/ui.js?v=20261226a';
import * as ELM from './elemanlar.js?v=20261213c';
import { openElemanlar } from './eleman-ui.js?v=20261213c';
import { pokaYoke } from './pokayoke.js?v=20261210a';
import { openKatalog } from './katalog/ui.js?v=20261216j';
import { openCetvel } from './cetvel/ui.js?v=20261217b';
import { openKalibrasyon } from './scan/kalibrasyon-ui.js?v=20261217b';
import { isEmriVerisi, isEmriSayfalari } from './isemri.js?v=20261210b';
import { pdfFromJpegs } from './cutopt.js?v=20261112u';
import { CommandRegistry, CommandDispatcher, ShortcutResolver, parseCommandLine } from './command-system/core.mjs?v=20261122b';
threeYama(THREE);   // dejenere üçgende CSG ışın hatası (three-yama.js)

const APP_VER = '20261216j'; // index.html, app.js ve içe aktarmalardaki ?v= ile aynı olmalı (önbelleği aşmak için)
const $ = (id) => document.getElementById(id);
const RAD = Math.PI / 180;
const clamp = (v) => (isFinite(v) && v > 0 ? Math.min(v, 100000) : 1); // en fazla 100 m
const pos = (v) => (isFinite(v) ? v : 0);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ================= Durum ================= */
// Uygulama boş çizim alanıyla açılır; son parça da silinebilir.
const freshParts = () => [];
let parts = freshParts();
let sel = 0;
// boş alana dokununca seçim kaldırılır: selOff = seçimi kaldırılan parçanın id'si (sel değişince kendiliğinden geçersiz olur).
// sel değeri korunur (cur() eski davranışla çalışmaya devam eder); yalnızca vurgu ve parça paneli gizlenir.
let selOff = null;
const hasSel = () => !(selOff != null && selOff === sel) && parts.some((p) => p.id === sel);
let nextId = 1;
let mekaPending = null, mekaReady = false;
const mekaReset = () => { if (mekaReady) mekaUI.setProject(null); else mekaPending = null; };   // proje açılmadan önce: eski projede Mekatronik verisi yoksa boş başlasın   // Mekatronik ürün ağacı (proje verisi); arayüz kurulmadan gelen kayıt bekletilir
let projName = 'model';
let tab = 'dims';
// Model boşken parça isteyen kodlar zararsız bir yer tutucu görür (parça listesinde değildir, seçili sayılmaz: hasSel() false).
// Seçim kaldırılmış durumla aynı mantık: parça sekmeleri "Seçili parça yok" gösterir.
const placeholderPart = () => ({ id: 0, type: 'box', op: 'add', w: 80, l: 60, h: 40, d: 50, d2: 0, di: 20, r: 0, c: 0, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 });
const cur = () => parts.find((p) => p.id === sel) || parts[0] || placeholderPart();

const SETTINGS_KEY = 'cizim:settings';
const settings = { unit: 'mm', snap: 1, drag: 'floor', dim: 'off', ortho: false, move: false };
try { Object.assign(settings, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'), { move: false }); } catch (e) { /* varsayılan */ }
// Ayarlar sayfaya HTML olarak yazıldığından yalnız bilinen değerler kabul edilir (kayıt elle değiştirilmiş olabilir).
const UNIT_AD = { mm: 'mm', cm: 'cm', in: 'in' };
settings.unit = UNIT_AD[settings.unit] || 'mm';
if (!Number.isFinite(Number(settings.snap))) settings.snap = 1; else settings.snap = Number(settings.snap);
const saveSettings = () => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* yoksay */ } };

const section = { on: false, axis: 'x', pos: 0, flip: false };
const cp = { n: 3, dx: 40, dy: 0, dz: 0, cn: 6, ang: 360, touched: false, shape: 'round', fd: 10, fw: 10, fl: 10, depth: 5, es: 3,
  pat: 'single', px: 3, py: 2, sx: 20, sy: 20, pn: 6, pr: 20, pd: 40, pa: 0, pspan: 360, pmerk: 'yuz',            // delik deseni
  wall: 2, openTop: true, openBot: false,                                 // kabuk
  mgap: 0, mrot: 0, mcenter: true, mtype: 'coinc', mval: 0, mang: 90, mflip: false,
  fmode: 'basic',                                                         // yüz sekmesi: basit delik / delik sihirbazı / standart parça
  spTur: 'vida', spOlcu: 'M8', spBoy: 25,
  thYan: 'dis', thOlcu: 'M8', thP: 1.25, thD: 21, thBas: 0, thBoy: 20, thAd: '',      // kozmetik diş ekleme formu
  hwTur: 'klavuz', hwOlcu: 'M6', hwAdim: 1, hwSeri: 'orta', hwStd: 'iso15065', hwBoydan: false, hwDer: 12, hwUc: true, hwDis: 0, hwKad: 0,
  knTur: 'uzun', knVida: 'M8', knSeri: 'orta', knAyar: 20, knGen: 10, knBoy: 40, knDer: 5, knUc: 'yuvarlak', knFreze: 6, knYon: 'x', knAci: 0, knKamaBoy: 0 };   // kanal / slot                                      // montaj // çoğaltma + yüz ayarları (mm)

const hist = new History();
let weldPlan = null;   // Akıllı Kaynak Planlama: { welds, set, symbols, ver }
let mechData = { cs: [], motor: null };   // Mekanizma: bağıntılar (dişli, kasnak, kremayer, vida, oran) ve motor
let simData = null;   // Geleceğimi Göster: onay, test kurulumu, saklanan alternatifler
let femData = null;   // 📐 Analiz: kurulum (malzeme, ağ, sınır koşulları) ve sonuç özetleri
let asmAnswers = {};   // Montaj planı: kullanıcının bildirdiği bağlantı türleri { 'a-b': 'kaynak' | 'cıvata' | ... }
// teknik resim ayarları (projeyle saklanır): genel tolerans ISO 2768-1 sınıfı, genel yüzey pürüzlülüğü Ra (µm), parça listesi, delik tablosu
const DRAW_DEF = { tol: 'm', ra: 3.2, bom: true, delik: true, kagit: 'A4', yon: 'yatay', refs: [], sheetMode:'normal', ...antetSan(null), ...cutSan(null), ...detailSan(null), ...auxSan(null) };
let drawCfg = { ...DRAW_DEF }, drawBook = {active:0,pages:[]};
// parametrik model: global değişkenler [{ ad, ifade }] (projeyle saklanır), parça alanları p.eq = { alan: ifade } ile bağlanır.
// geri sarma: modeli yalnız ilk rollTo adımla göster (yalnız görünüm; null = hepsi)
let paramVars = [], paramState = { deger: {}, hata: {}, satir: [] }, paramErr = {}, rollTo = null;
// varyantlar (SolidWorks "konfigürasyon"): { aktif: -1 = Ana | sıra, ana: { gizli }, list: [{ ad, deg: { değişken: ifade }, gizli: [parça id] }] }
let paramCfg = PRM.varyantSan(null);
const drawSan = (o) => {
  const d = { ...DRAW_DEF };
  if (o && typeof o === 'object') {
    if (o.tol === '' || TK.GENEL_TOL_SINIF[o.tol]) d.tol = o.tol;
    if (o.ra === 0 || TK.RA.includes(+o.ra)) d.ra = +o.ra;
    d.bom = o.bom !== false; d.delik = o.delik !== false;
    if (Object.hasOwn(KAGITLAR, o.kagit)) d.kagit = o.kagit;
    if (o.yon === 'dikey') d.yon = 'dikey';
    d.refs = refSan(o.refs);
    d.sheetMode=o.sheetMode==='cut'?'cut':'normal';
    Object.assign(d, antetSan(o), cutSan(o), detailSan(o), auxSan(o));
  }
  return d;
};
const savedBook=()=>paftaGuncelle(drawBook,drawCfg,drawSan);
const snapshot = () => JSON.stringify({ parts, sel, nextId, welds: weldPlan, asm: asmAnswers, sim: simData, mech: mechData, fem: femData, cam5: typeof cam5UI !== 'undefined' ? cam5UI.getCfg() : undefined, draw: drawCfg, drawBook:savedBook(), vars: paramVars, cfg: paramCfg });
// "Tek parça" ağları (üçgen verisi) geri al geçmişine girmesin diye parçada yalnızca anahtar (mk) durur, veri burada tutulur.
// Kaydederken (otomatik kayıt, proje) veri de dosyaya yazılır.
const meshStore = new Map();
function snapshotSave() {
  const o = { parts, sel, nextId, welds: weldPlan, asm: asmAnswers, sim: simData, mech: mechData, fem: femData, cam5: typeof cam5UI !== 'undefined' ? cam5UI.getCfg() : undefined, meka: mekaReady ? mekaUI.getProject() : mekaPending, draw: drawCfg, drawBook:savedBook(), vars: paramVars, cfg: paramCfg };   // cam5: 4/5 eksen CNC ayarları; meka: Mekatronik ürün ağacı ve hesaplar
  const ks = [...new Set(parts.flatMap((q) => [q.mk, q.bk]).filter((k) => k && meshStore.has(k)))];   // bk: OCCT B-Rep metni
  if (ks.length) { o.meshes = {}; ks.forEach((k) => { o.meshes[k] = meshStore.get(k); }); }
  return JSON.stringify(o);
}
function restore(s) {
  const o = JSON.parse(s);
  if (o.meshes) for (const k of Object.keys(o.meshes)) meshStore.set(k, o.meshes[k]);
  parts = o.parts; selOff = null; sel = o.sel; nextId = o.nextId; weldPlan = o.welds || null; asmAnswers = o.asm && typeof o.asm === 'object' ? o.asm : {}; simData = o.sim && typeof o.sim === 'object' ? o.sim : null; mechData = o.mech && Array.isArray(o.mech.cs) ? o.mech : { cs: [], motor: null };
  cleanLinks(parts);
  if (typeof cam5UI !== 'undefined') cam5UI.setCfg(o.cam5);
  femData = o.fem && typeof o.fem === 'object' ? o.fem : null;   // eski projelerde yok: varsayılan (3 eksen)
  drawBook=paftaSan(o.drawBook,o.draw,drawSan); // eski projelerde tek pafta
  drawCfg=drawSan(drawBook.pages[drawBook.active]);
  paramVars = PRM.degiskenSan(o.vars); paramCfg = PRM.varyantSan(o.cfg); rollTo = null; paramState = PRM.degiskenleriCoz(etkinVars());   // eski projelerde yok: boş
  // Mekatronik: yalnız proje kaydında var (geri al anlık görüntüsünde yok → dokunulmaz); 'meka' anahtarı olmayan eski proje boş ağaçla açılır
  if ('meka' in o) { if (mekaReady) mekaUI.setProject(o.meka || null); else mekaPending = o.meka || null; }
  if (!Array.isArray(parts)) parts = [];
  if (!parts.find((p) => p.id === sel)) sel = parts.length ? parts[0].id : 0;
}
const commit = (sirali) => { if (!sirali) kurulumTamam(); if (muhOnizleme) { muhOnizlemeKapat(); toast('Önizleme kapatıldı'); } hist.push(snapshot()); };

/* ================= 3D sahne ================= */
const view = $('view');
const msg = $('msg');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0f172a);
const camera = new THREE.PerspectiveCamera(settings.ortho ? 1.5 : 45, 1, 1, 10000);
camera.position.set(150, 120, 180);
camera.layers.enable(1); // katman 0 = model, katman 1 = yardımcılar (ızgara, hayalet, etiket...)

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.localClippingEnabled = true;
view.insertBefore(renderer.domElement, view.firstChild);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.rotateSpeed = 0.4;
controls.zoomSpeed = 0.8;
controls.panSpeed = 0.8;

const ambLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambLight);
const light = new THREE.DirectionalLight(0xffffff, 0.9);
light.position.set(200, 300, 200);
scene.add(light);
scene.add(light.target);

// Sonsuz zemin ızgarası (kırmızı çizgi X, mavi çizgi Z)
// Izgara: konumlar ızgara merkezine göre KÜÇÜK sayılarla taşınır (vLoc), çizgi deseni için merkez kayması işlemcide hücre
// katına indirgenir (uMod). Telefon GPU'larında ara değişkenler (varying) düşük duyarlıkla taşınabiliyor; büyük dünya
// koordinatıyla (ör. 2000 mm) çizgiler basamaklı / bantlı çıkıyordu, en çok ortografik görünüşte.
const gridMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  uniforms: { uCell: { value: 10 }, uFade: { value: 1 }, uFar: { value: 1000 }, uAcik: { value: 0 }, uOrg: { value: new THREE.Vector3() }, uMod: { value: new THREE.Vector2() }, uCam: { value: new THREE.Vector3() } },
  vertexShader: `
    uniform vec3 uOrg;
    varying vec3 vLoc;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.0);
      vLoc = w.xyz - uOrg;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: `
    varying vec3 vLoc;
    uniform float uCell;
    uniform float uFade;
    uniform float uFar;
    uniform float uAcik;
    uniform vec3 uOrg;
    uniform vec2 uMod;
    uniform vec3 uCam;
    float gridLine(vec2 p, float cell) {
      vec2 c = p / cell;
      vec2 g = abs(fract(c - 0.5) - 0.5) / fwidth(c);
      return 1.0 - min(min(g.x, g.y), 1.0);
    }
    void main() {
      vec2 p = vLoc.xz + uMod;
      float minor = gridLine(p, uCell) * uFade;
      float major = gridLine(p, uCell * 10.0);
      float d = length(vLoc - uCam);
      float fade = 1.0 - smoothstep(uFar * 0.15, uFar, d);
      vec2 aw = fwidth(vLoc.xz) * 1.5;
      float axX = 1.0 - min(abs(vLoc.z + uOrg.z) / max(aw.y, 1e-6), 1.0);
      float axZ = 1.0 - min(abs(vLoc.x + uOrg.x) / max(aw.x, 1e-6), 1.0);
      vec3 col = mix(vec3(0.39, 0.45, 0.55), vec3(0.36, 0.42, 0.52), uAcik);   // açık arka planda biraz koyu, daha belirgin çizgi
      float a = max(minor * mix(0.35, 0.42, uAcik), major * mix(0.7, 0.62, uAcik));
      col = mix(col, vec3(0.94, 0.27, 0.27), axX);
      col = mix(col, vec3(0.23, 0.51, 0.96), axZ);
      a = max(a, max(axX, axZ) * 0.9);
      gl_FragColor = vec4(col, a * fade);
    }`,
});
const gridMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 64, 64).rotateX(-Math.PI / 2), gridMat);
gridMesh.scale.set(400000, 1, 400000);
gridMesh.frustumCulled = false;
gridMesh.renderOrder = -1;
gridMesh.layers.set(1);
scene.add(gridMesh);

// Yakın kesme düzlemi: kamera modelin (ve zemindeki yansımasının) dışındaysa modele kadar ileri alınır.
// Telefonlarda derinlik tamponu çoğu zaman 16 bit; yakın düzlem çok yakınken (uzaklık/400) derinlik çözünürlüğü
// santimetrelere düşüyor, yansıma ve iç içe yüzler kırık kırık / delik delik görünüyordu.
// Sahnedeki bütün görünür nesnelerin (model, montaj, ölçü, CAM yolu, kalıp…) kutusu 250 ms'de bir yeniden hesaplanır;
// yansıma için kutu zemin düzleminde aynalanarak büyütülür. Kamera bu kutunun içindeyse eski davranış (uzaklık/400).
const _yk = { kutu: new THREE.Box3(), t: -1e9, gb: new THREE.Box3() };
const _ykAtla = new Set();
function sahneKutusu(simdi) {
  if (simdi - _yk.t < 250) return _yk.kutu;
  _yk.t = simdi;
  const K = _yk.kutu.makeEmpty(), gb = _yk.gb;
  if (!_ykAtla.size) { _ykAtla.add(gridMesh); _ykAtla.add(golgeZemin); _ykAtla.add(zeminGrp); }
  const gez = (o) => {
    if (!o.visible || _ykAtla.has(o)) return;
    const g = o.geometry;
    if (g && (o.isMesh || o.isLine || o.isPoints || o.isSprite)) {
      if (o.isSprite) { gb.setFromCenterAndSize(new THREE.Vector3(), o.scale).applyMatrix4(o.matrixWorld); K.union(gb); }
      else if (o.isInstancedMesh) { o.computeBoundingBox(); if (o.boundingBox) K.union(gb.copy(o.boundingBox).applyMatrix4(o.matrixWorld)); }
      else { if (!g.boundingBox) g.computeBoundingBox(); if (g.boundingBox && !g.boundingBox.isEmpty()) K.union(gb.copy(g.boundingBox).applyMatrix4(o.matrixWorld)); }
    }
    for (const c of o.children) gez(c);
  };
  for (const c of scene.children) gez(c);
  if (!K.isEmpty() && zemin && zeminGrp.visible) K.min.y = Math.min(K.min.y, 2 * zemin.y - K.max.y);   // yansıma
  return K;
}
function yakinSinir() {
  const K = sahneKutusu(performance.now());
  if (K.isEmpty() || !Number.isFinite(K.min.x) || !Number.isFinite(K.max.x)) return 0;
  const pay = K.getSize(new THREE.Vector3()).length() * 0.05 + 1;
  let d = (K.distanceToPoint(camera.position) - pay) * 0.8;
  if (gridMesh.visible) d = Math.min(d, Math.abs(camera.position.y - gridMesh.position.y) * 0.5);   // yakındaki ızgara kesilmesin
  if (golgeZemin.visible) d = Math.min(d, Math.abs(camera.position.y - golgeZemin.position.y) * 0.5);   // sunum gölge zemini
  return d > 0 ? d : 0;
}
function updateInfinite() {
  const dist = Math.max(camera.position.distanceTo(controls.target), 1);
  // ortografik taklitte (çok dar görüş açısı) ızgara, görünen alana göre ölçeklenir
  const eff = dist * Math.tan(camera.fov * RAD / 2) / Math.tan(22.5 * RAD);
  const e = Math.log10(Math.max(eff, 0.01) / 6);
  const k = Math.floor(e);
  gridMat.uniforms.uCell.value = Math.pow(10, k);
  gridMat.uniforms.uFade.value = 1 - (e - k);
  gridMat.uniforms.uFar.value = dist * 10;
  gridMesh.position.set(controls.target.x, -eff * 0.0004, controls.target.z);
  const U = gridMat.uniforms, P = gridMesh.position, buyuk = U.uCell.value * 10;
  U.uOrg.value.copy(P);
  U.uMod.value.set(((P.x % buyuk) + buyuk) % buyuk, ((P.z % buyuk) + buyuk) % buyuk);   // merkez kayması büyük hücre katına indirgenir
  U.uCam.value.copy(camera.position).sub(P);
  const boy = Math.max(Math.min(dist * 25, eff * 2000), 2000);   // solma mesafesinin (10 × uzaklık) ötesine yeter
  gridMesh.scale.set(boy, 1, boy);
  camera.near = Math.max(0.05, dist / 400, yakinSinir());
  camera.far = Math.max(20000, dist * 400);
  camera.updateProjectionMatrix();
}

/* ---- Kenar çizgileri: ekran uzayında (normal + derinlik farkı) ----
   CSG üçgenleri kenarlarda eşleşmediği için geometriden kenar çıkarmak çirkin çizgiler verir;
   bu yüzden model bir kez normal haritası olarak çizilir ve süreksiz yerlere çizgi konur. */
// Derinlik dokusu KULLANMIYORUZ: telefon GPU'larında 16 bit çıkıp çizgileri bozabiliyor.
// Bunun yerine tek bir RGBA8 hedefe yazıyoruz: R,G = normal (oktahedral), B,A = 16 bit doğrusal derinlik
// (modelin kapladığı aralığa sıkıştırılmış). Arka plan = (0,0,0,0).
const rt = new THREE.WebGLRenderTarget(4, 4, {
  minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, stencilBuffer: true,   // şablon: kesit kapağı bu geçişte de çizilir
});
const normalMat = new THREE.ShaderMaterial({
  clipping: true,
  uniforms: { uDR: { value: new THREE.Vector2(1, 1000) } },
  vertexShader: `
    #include <clipping_planes_pars_vertex>
    varying vec3 vN; varying float vZ;
    void main() {
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      vZ = -mvPosition.z;
      vN = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * mvPosition;
      #include <clipping_planes_vertex>
    }`,
  fragmentShader: `
    #include <clipping_planes_pars_fragment>
    uniform vec2 uDR;
    varying vec3 vN; varying float vZ;
    void main() {
      #include <clipping_planes_fragment>
      vec3 n = normalize(vN);
      if (!gl_FrontFacing) n = -n;
      vec2 e = n.xy / (abs(n.x) + abs(n.y) + abs(n.z));
      if (n.z < 0.0) e = (1.0 - abs(e.yx)) * vec2(e.x >= 0.0 ? 1.0 : -1.0, e.y >= 0.0 ? 1.0 : -1.0);
      float d = clamp((vZ - uDR.x) / uDR.y, 0.0, 1.0);
      float code = floor(d * 65534.0 + 0.5) + 1.0;
      float hi = floor(code / 256.0);
      float lo = code - hi * 256.0;
      gl_FragColor = vec4(e * 0.5 + 0.5, hi / 255.0, lo / 255.0);
    }`,
});
const edgeMat = new THREE.ShaderMaterial({
  transparent: true, depthTest: false, depthWrite: false,
  uniforms: {
    tN: { value: rt.texture },
    uTexel: { value: new THREE.Vector2(1, 1) }, uTan: { value: new THREE.Vector2(1, 1) },
    uDR: { value: new THREE.Vector2(1, 1000) },
    uCos: { value: Math.cos(35 * RAD) }, uTol: { value: 0.0008 },
    uColor: { value: new THREE.Color(0xf1f5f9) }, uAlpha: { value: 0.92 },
  },
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: `
    varying vec2 vUv;
    uniform sampler2D tN;
    uniform vec2 uTexel; uniform vec2 uTan; uniform vec2 uDR;
    uniform float uCos; uniform float uTol;
    uniform vec3 uColor; uniform float uAlpha;
    // piksel çözümü: x = nesne var mı (1/0), yz = normal xy; derinlik ayrı
    float code(vec4 c) { return floor(c.b * 255.0 + 0.5) * 256.0 + floor(c.a * 255.0 + 0.5); }
    float depthOf(vec4 c) { return uDR.x + (code(c) - 1.0) / 65534.0 * uDR.y; }
    vec3 normalOf(vec4 c) {
      vec2 e = c.rg * 2.0 - 1.0;
      vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y));
      if (n.z < 0.0) n.xy = (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0);
      return normalize(n);
    }
    vec3 ray(vec2 uv) { vec2 p = uv * 2.0 - 1.0; return vec3(p.x * uTan.x, p.y * uTan.y, -1.0); }
    float obj(vec2 uv) { return code(texture2D(tN, uv)) > 0.5 ? 1.0 : 0.0; }
    // CSG üçgenleri arasındaki küçük çatlaklar (tek piksellik boşluk) çizgi sayılmasın
    bool hole(vec2 uv) {
      if (obj(uv) > 0.5) return false;
      float s = obj(uv + vec2(uTexel.x, 0.0)) + obj(uv - vec2(uTexel.x, 0.0)) + obj(uv + vec2(0.0, uTexel.y)) + obj(uv - vec2(0.0, uTexel.y));
      return s >= 3.0;
    }
    float edgeTo(vec4 c0, vec3 n0, float z0, vec2 uv1) {
      vec4 c1 = texture2D(tN, uv1);
      float o0 = code(c0) > 0.5 ? 1.0 : 0.0, o1 = code(c1) > 0.5 ? 1.0 : 0.0;
      if (abs(o0 - o1) > 0.5) return hole(uv1) ? 0.0 : 1.0;
      if (o1 < 0.5) return 0.0;
      vec3 n1 = normalOf(c1);
      if (dot(n0, n1) < uCos) return 1.0;
      float den = dot(n0, ray(uv1));
      if (abs(den) < 0.03) return 0.0;
      float zp = dot(n0, ray(vUv) * z0) / den;
      return abs(depthOf(c1) - zp) > uTol * z0 ? 1.0 : 0.0;
    }
    void main() {
      vec4 c0 = texture2D(tN, vUv);
      vec2 a = vUv + vec2(uTexel.x, 0.0), b = vUv + vec2(0.0, uTexel.y);
      float e = 0.0;
      if (code(c0) < 0.5) {
        if (hole(vUv)) discard;
        e = max(abs(0.0 - obj(a)), abs(0.0 - obj(b)));
      } else {
        vec3 n0 = normalOf(c0);
        float z0 = depthOf(c0);
        e = max(edgeTo(c0, n0, z0, a), edgeTo(c0, n0, z0, b));
      }
      if (e < 0.5) discard;
      gl_FragColor = vec4(uColor, uAlpha);
    }`,
});
const edgeScene = new THREE.Scene();
const edgeQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), edgeMat);
edgeQuad.frustumCulled = false;
edgeScene.add(edgeQuad);
const edgeCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

/* ---- Ortam gölgesi (sunum): ekran uzayında, kenar çizgilerinin normal + derinlik dokusundan ----
   Her pikselde yarıçap içindeki komşu yüzeylere bakılır: piksel normalinin önünde kalan yakın yüzey ışığı keser (köşe, birleşim,
   cıvata dibi kararır). Yarım çözünürlükte hesaplanır, birleştirirken yumuşatılır. */
const aoRT = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
const aoMat = new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false,
  uniforms: { tN: { value: rt.texture }, uTan: { value: new THREE.Vector2(1, 1) }, uDR: edgeMat.uniforms.uDR, uR: { value: 30 }, uProj: { value: 500 }, uTexel: { value: new THREE.Vector2(1, 1) } },
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: `
    varying vec2 vUv;
    uniform sampler2D tN; uniform vec2 uTan; uniform vec2 uDR; uniform float uR; uniform float uProj; uniform vec2 uTexel;
    float code(vec4 c) { return floor(c.b * 255.0 + 0.5) * 256.0 + floor(c.a * 255.0 + 0.5); }
    float depthOf(vec4 c) { return uDR.x + (code(c) - 1.0) / 65534.0 * uDR.y; }
    vec3 normalOf(vec4 c) {
      vec2 e = c.rg * 2.0 - 1.0;
      vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y));
      if (n.z < 0.0) n.xy = (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0);
      return normalize(n);
    }
    vec3 ray(vec2 uv) { vec2 p = uv * 2.0 - 1.0; return vec3(p.x * uTan.x, p.y * uTan.y, -1.0); }
    // doku piksel merkezine oturt: konum, derinliği okunan pikselin kendi ışınından kurulmalı (eğik yüzeyde benek olmasın)
    vec2 snap(vec2 uv) { return (floor(uv / uTexel) + 0.5) * uTexel; }
    void main() {
      vec2 uv0 = snap(vUv);
      vec4 c0 = texture2D(tN, uv0);
      if (code(c0) < 0.5) { gl_FragColor = vec4(1.0); return; }
      vec3 n = normalOf(c0);
      float z0 = depthOf(c0);
      vec3 P = ray(uv0) * z0;
      float rPx = min(uR * uProj / z0, 90.0);
      if (rPx < 2.0) { gl_FragColor = vec4(1.0); return; }
      float a0 = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      float occ = 0.0, R2 = uR * uR;
      for (int i = 0; i < 12; i++) {
        float t = (float(i) + 0.5) / 12.0;
        float a = a0 + float(i) * 2.3999632;
        vec2 uv = snap(uv0 + vec2(cos(a), sin(a)) * t * rPx * uTexel);
        vec4 c = texture2D(tN, uv);
        if (code(c) < 0.5) continue;
        vec3 v = ray(uv) * depthOf(c) - P;
        float vv = dot(v, v);
        occ += max(0.0, dot(v, n) * inversesqrt(vv + 1e-6) - 0.15) * max(0.0, 1.0 - vv / R2);
      }
      float g = clamp(1.0 - occ / 12.0 * 3.0, 0.0, 1.0);
      gl_FragColor = vec4(g, g, g, 1.0);
    }`,
});
const aoBirlesMat = new THREE.ShaderMaterial({
  transparent: true, depthTest: false, depthWrite: false,
  uniforms: { tA: { value: aoRT.texture }, uTexel: { value: new THREE.Vector2(1, 1) }, uGuc: { value: 0.85 } },
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: `
    varying vec2 vUv; uniform sampler2D tA; uniform vec2 uTexel; uniform float uGuc;
    void main() {
      vec2 d = uTexel * 1.5;
      float g = (texture2D(tA, vUv + vec2(d.x, d.y)).r + texture2D(tA, vUv + vec2(-d.x, d.y)).r + texture2D(tA, vUv + vec2(d.x, -d.y)).r + texture2D(tA, vUv + vec2(-d.x, -d.y)).r) * 0.25;
      float k = (1.0 - g) * uGuc;
      if (k < 0.004) discard;
      gl_FragColor = vec4(0.0, 0.0, 0.0, k);
    }`,
});
const aoQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), aoMat);
aoQuad.frustumCulled = false;
const aoSahne = new THREE.Scene();
aoSahne.add(aoQuad);
function aoCiz() {
  const v = renderer.getDrawingBufferSize(new THREE.Vector2());
  const w = Math.max(1, Math.round(v.x / 2)), h = Math.max(1, Math.round(v.y / 2));
  if (aoRT.width !== w || aoRT.height !== h) aoRT.setSize(w, h);
  const bb = lastClean && lastClean.boundingBox;
  const R = bb && !bb.isEmpty() ? bb.getSize(new THREE.Vector3()).length() : 500;
  aoMat.uniforms.uR.value = Math.max(2, R * 0.02);                                  // etki yarıçapı: model boyunun ~%1'i
  aoMat.uniforms.uProj.value = v.y / (2 * Math.tan(camera.fov * RAD / 2));        // 1 mm, 1 mm uzaklıkta kaç piksel
  aoMat.uniforms.uTexel.value.set(1 / v.x, 1 / v.y);
  aoQuad.material = aoMat;
  renderer.setRenderTarget(aoRT);
  renderer.render(aoSahne, edgeCam);
  renderer.setRenderTarget(null);
  aoBirlesMat.uniforms.uTexel.value.set(1 / w, 1 / h);
  aoQuad.material = aoBirlesMat;
  renderer.autoClear = false;
  renderer.render(aoSahne, edgeCam);
  renderer.autoClear = true;
}

// Kendini sınama: bilinen bir düzlemi normal geçişiyle çizip geri okur. Cihaz derinliği/normali
// yanlış kodluyorsa (bazı telefon GPU'ları) kenar çizgileri otomatik kapanır, ekran bozulmaz.
let edgesBroken = false;
function selfTestEdges() {
  try {
    const t = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const sc = new THREE.Scene();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), normalMat);
    m.position.z = -5;
    sc.add(m);
    const cam = new THREE.PerspectiveCamera(60, 1, 0.5, 50);
    const keep = normalMat.uniforms.uDR.value.clone(), keepClip = normalMat.clippingPlanes;
    normalMat.uniforms.uDR.value.set(1, 10);
    normalMat.clippingPlanes = [];
    renderer.setRenderTarget(t);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(sc, cam);
    renderer.setRenderTarget(null);
    normalMat.uniforms.uDR.value.copy(keep);
    normalMat.clippingPlanes = keepClip;
    const px = new Uint8Array(16);
    renderer.readRenderTargetPixels(t, 1, 1, 2, 2, px);
    t.dispose(); m.geometry.dispose();
    const code = px[2] * 256 + px[3];
    const want = Math.floor(0.4 * 65534 + 0.5) + 1;
    return Math.abs(code - want) <= 3 && Math.abs(px[0] - 128) <= 2 && Math.abs(px[1] - 128) <= 2;
  } catch (e) { return false; }
}

const lastBg = new THREE.Color(0x0f172a);

/* ---- Sunum görünümü: açık zemin, stüdyo ışığı ve yansıması, gölge, malzemeye göre gerçekçi yüzey ---- */
let sunumEnvTex = null, sunumBg = null;
function sunumOrtam() {
  if (sunumEnvTex) return sunumEnvTex;
  // yumuşak stüdyo: gri oda + tavanda ve yanlarda ışık panelleri (metal yüzeyler bunları yansıtır)
  const env = new THREE.Scene();
  const oda = new THREE.Mesh(new THREE.BoxGeometry(12, 6, 12), new THREE.MeshBasicMaterial({ color: 0xb4bac2, side: THREE.BackSide }));
  oda.position.y = 2.5; env.add(oda);
  const taban = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshBasicMaterial({ color: 0x6b7079 })); taban.rotation.x = -Math.PI / 2; taban.position.y = -0.49; env.add(taban);
  const panel = (w, h, x, y, z, ry, rx, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k * 1.02), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); env.add(m); };
  panel(5, 1.6, 0, 5.4, 0, 0, Math.PI / 2, 6); panel(3, 2.5, -5.9, 2.5, 1, Math.PI / 2, 0, 3.2); panel(3, 2.5, 5.9, 2.0, -1, -Math.PI / 2, 0, 1.6); panel(4, 1.2, 0, 2.2, 5.9, Math.PI, 0, 2.2);
  const pm = new THREE.PMREMGenerator(renderer);
  sunumEnvTex = pm.fromScene(env, 0.035).texture; pm.dispose();
  return sunumEnvTex;
}
function sunumArka() {
  if (sunumBg) return sunumBg;
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.55, '#eef2f6'); gr.addColorStop(1, '#c3ccd7');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  sunumBg = new THREE.CanvasTexture(c); sunumBg.colorSpace = THREE.SRGBColorSpace;
  return sunumBg;
}
// malzemeye göre yüzey: renk verilmişse boyalı (parlak vernik), verilmemişse malzemenin kendi görünüşü
const SUNUM_MALZ = {
  celik: { color: 0xb9bfc6, metalness: 0.9, roughness: 0.34 }, paslanmaz: { color: 0xd8dce1, metalness: 1, roughness: 0.2 },
  aluminyum: { color: 0xc8ced5, metalness: 0.88, roughness: 0.3 }, al6061: { color: 0xc8ced5, metalness: 0.88, roughness: 0.3 },
  pirinc: { color: 0xd1a94f, metalness: 1, roughness: 0.28 }, bakir: { color: 0xc97a4a, metalness: 1, roughness: 0.3 }, titanyum: { color: 0x9aa0a6, metalness: 0.9, roughness: 0.38 },
};
// boya dokusu: toz boyanın ince portakal kabuğu ve döküm yüzeyin hafif dalgası. Normal, dünya konumundan (mm)
// üretilen gürültüyle oynatılır: UV gerekmez, kamera dönünce yüzeyde sabit kalır; uzaktan (piksel dokudan iriyken) söner, titremez.
const BOYA_GLSL = `
  varying vec3 vBoyaP;
  float bh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float bn(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(bh(i), bh(i + vec3(1, 0, 0)), f.x), mix(bh(i + vec3(0, 1, 0)), bh(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(bh(i + vec3(0, 0, 1)), bh(i + vec3(1, 0, 1)), f.x), mix(bh(i + vec3(0, 1, 1)), bh(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  vec3 bv(vec3 p) { return vec3(bn(p), bn(p + vec3(31.4, 7.1, 3.3)), bn(p + vec3(5.7, 47.9, 19.1))) - 0.5; }`;
function boyaDokusu(m) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vBoyaP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vBoyaP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = BOYA_GLSL + '\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        float pw = length(fwidth(vBoyaP));                       // bir pikselin yüzeyde kapladığı mm
        float inc = 1.0 - smoothstep(0.35, 1.1, pw / 1.4);       // 1,4 mm'lik portakal kabuğu
        float iri = 1.0 - smoothstep(0.6, 2.5, pw / 14.0);       // 14 mm'lik döküm dalgası
        vec3 d = bv(vBoyaP / 1.4) * 0.10 * inc + bv(vBoyaP / 14.0) * 0.05 * iri;
        normal = normalize(normal + mat3(viewMatrix) * d);
      }`);
  };
  m.customProgramCacheKey = () => 'boya1';
  return m;
}
function sunumMalzeme(color, mid) {
  if (color) return boyaDokusu(new THREE.MeshPhysicalMaterial({ color: new THREE.Color(color), metalness: 0.25, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.25 }));
  const m = matById(mid || 'celik'), k = SUNUM_MALZ[m.id];
  if (k) return new THREE.MeshStandardMaterial(k);
  if (m.kind === 'wood') return new THREE.MeshStandardMaterial({ color: 0xc8a06a, metalness: 0, roughness: 0.7 });
  return new THREE.MeshPhysicalMaterial({ color: 0xe5e7eb, metalness: 0, roughness: 0.45, clearcoat: 0.2 });   // plastik
}
const golgeZemin = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.22, depthWrite: false }));
golgeZemin.receiveShadow = true; golgeZemin.visible = false; golgeZemin.layers.set(1); golgeZemin.renderOrder = -1;
scene.add(golgeZemin);
// gölge: ışık modelin sağ-üst-önünden, gölge kamerası modelin kutusuna göre
function sunumGolge(bb) {
  if (!bb || bb.isEmpty()) return;
  const c = bb.getCenter(new THREE.Vector3()), R = Math.max(bb.getSize(new THREE.Vector3()).length() / 2, 1);
  light.position.copy(c).add(new THREE.Vector3(0.55, 1, 0.65).normalize().multiplyScalar(R * 3));
  light.target.position.copy(c);
  const sc = light.shadow.camera;
  Object.assign(sc, { left: -R * 1.6, right: R * 1.6, top: R * 1.6, bottom: -R * 1.6, near: R * 0.5, far: R * 6 });
  sc.updateProjectionMatrix();
  light.shadow.bias = -0.0004; light.shadow.normalBias = R * 0.004;
  golgeZemin.position.set(c.x, bb.min.y - R * 0.0005, c.z); golgeZemin.scale.set(R * 8, 1, R * 8);
}

/* ---- Zemin: düz zemin; modelin altında yumuşak temas gölgesi ve hafif yansıma ----
   Izgara varsayılan kapalı (Görünüm → Izgara). Gölge: model zeminden yukarı bakan bir kameradan derinlik olarak bir kez çizilip
   bulanıklaştırılır (yalnız model değişince); yansıma: model zemin düzleminde aynalanıp tabana yakın yerde belirgin, yukarı doğru
   sönen saydam çizilir (derinlik yazılır: üst üste binen yüzler çoğunlukla iki kez karışmaz). İkisi de 1. katmanda: kenar çizgisi
   ve ortam gölgesi geçişine girmez, dokunarak seçilmez. */
const zeminGrp = new THREE.Group(); zeminGrp.visible = false; scene.add(zeminGrp);
const yansimaGrp = new THREE.Group(); zeminGrp.add(yansimaGrp);
const yansimaU = { uOp: { value: 0.3 }, uFloor: { value: 0 }, uH: { value: 1 } };
const yansimaCache = new Map();
function yansimaMat(src) {
  const k = src && src.color ? src.color.getHex() : 0x9aa5b1;
  let m = yansimaCache.get(k);
  if (m) return m;
  m = new THREE.MeshBasicMaterial({ color: k, transparent: true, depthWrite: true });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, yansimaU);
    sh.vertexShader = 'varying float vRefY;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vRefY = (modelMatrix * vec4(transformed, 1.0)).y;');
    sh.fragmentShader = 'varying float vRefY; uniform float uOp; uniform float uFloor; uniform float uH;\n' + sh.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\n  diffuseColor.a *= uOp * pow(1.0 - clamp((uFloor - vRefY) / uH, 0.0, 1.0), 1.6);');
  };
  m.customProgramCacheKey = () => 'yansima1';
  yansimaCache.set(k, m);
  return m;
}
const ZEMIN_N = 512;
const golgeRT = [0, 1].map(() => new THREE.WebGLRenderTarget(ZEMIN_N, ZEMIN_N, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true }));
const golgeDerinMat = new THREE.ShaderMaterial({
  uniforms: {},
  vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'void main() { float d = 1.0 - gl_FragCoord.z; gl_FragColor = vec4(0.0, 0.0, 0.0, pow(d, 1.5)); }',
  side: THREE.DoubleSide,
});
const golgeSahne = new THREE.Scene();
const golgeCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const bulanikMat = new THREE.ShaderMaterial({
  uniforms: { tD: { value: null }, uDir: { value: new THREE.Vector2(1, 0) } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `varying vec2 vUv; uniform sampler2D tD; uniform vec2 uDir;
    void main() {
      vec4 c = texture2D(tD, vUv) * 0.2270270270;
      c += (texture2D(tD, vUv + uDir * 1.3846153846) + texture2D(tD, vUv - uDir * 1.3846153846)) * 0.3162162162;
      c += (texture2D(tD, vUv + uDir * 3.2307692308) + texture2D(tD, vUv - uDir * 3.2307692308)) * 0.0702702703;
      gl_FragColor = c;
    }`,
  depthTest: false, depthWrite: false,
});
const bulanikSahne = new THREE.Scene(), bulanikCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
bulanikSahne.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bulanikMat));
const golgeZemini = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ map: golgeRT[1].texture, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
golgeZemini.layers.set(1); golgeZemini.renderOrder = -1; golgeZemini.frustumCulled = false; golgeZemini.visible = false;
zeminGrp.add(golgeZemini);
let zemin = null;   // { y, geo, bb, tri, R, bekle, t }
const YANSIMA_ENFAZLA = 400000;   // bu kadar üçgenden ağır modelde yansıma kendiliğinden kapanır (telefon yavaşlamasın)
function zeminTemizle() {
  yansimaGrp.clear(); golgeSahne.clear(); zemin = null; golgeZemini.visible = false;
}
function zeminKur(geo, mats) {
  zeminTemizle();
  const bb = geo && geo.boundingBox;
  if (!bb || bb.isEmpty()) return;
  const size = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
  const R = Math.max(size.length() / 2, 1), y = bb.min.y;
  const tri = (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
  zemin = { y, geo, bb, tri, R };
  // yansıma: zemin düzleminde aynalanmış kopya (aynı geometri, ters ölçek: üç.js ters sarımı kendisi düzeltir)
  const arr = Array.isArray(mats) ? mats : [mats];
  const renk = new THREE.Mesh(geo, Array.isArray(mats) ? arr.map(yansimaMat) : yansimaMat(arr[0]));
  for (const [m, ro] of [[renk, -2]]) {
    m.scale.set(1, -1, 1); m.position.y = 2 * y; m.renderOrder = ro; m.layers.set(1); m.frustumCulled = false;
    m.updateMatrix(); m.matrixAutoUpdate = false; yansimaGrp.add(m);
  }
  yansimaU.uFloor.value = y; yansimaU.uH.value = Math.max(size.y, 1e-3);
  // temas gölgesi plan: modelin ayak izinden biraz geniş
  const half = Math.max(size.x, size.z, 1) / 2 * 1.5 + R * 0.05;
  golgeZemini.position.set(c.x, y - R * 0.0004, c.z); golgeZemini.scale.set(-half * 2, 1, half * 2);   // −x: aşağıdan bakan kameranın aynası
  golgeCam.left = -half; golgeCam.right = half; golgeCam.top = half; golgeCam.bottom = -half;
  golgeCam.near = 0; golgeCam.far = Math.max(size.y, 1e-3) * 1.02;
  golgeCam.up.set(0, 0, -1); golgeCam.position.set(c.x, y, c.z); golgeCam.lookAt(c.x, y + 1, c.z);
  golgeCam.updateProjectionMatrix(); golgeCam.updateMatrixWorld();
  zemin.bekle = true; zemin.t = performance.now();   // gölge, model yarım saniye değişmeyince (zeminGuncelle) bir kez çizilir
}
function golgeCiz(geo) {
  if (!zemin || zemin.geo !== geo) return;
  golgeSahne.clear(); golgeSahne.add(new THREE.Mesh(geo, golgeDerinMat));
  const keep = renderer.getClearColor(new THREE.Color()), ka = renderer.getClearAlpha(), ac = renderer.autoClear;
  renderer.autoClear = true;
  renderer.setRenderTarget(golgeRT[0]); renderer.setClearColor(0x000000, 0); renderer.clear();
  renderer.render(golgeSahne, golgeCam);
  golgeSahne.clear();
  const px = 1 / ZEMIN_N;
  for (const k of [2.4, 1.0]) {
    for (const [a, b, d] of [[0, 1, [px * k, 0]], [1, 0, [0, px * k]]]) {
      bulanikMat.uniforms.tD.value = golgeRT[a].texture; bulanikMat.uniforms.uDir.value.set(d[0], d[1]);
      renderer.setRenderTarget(golgeRT[b]); renderer.clear(); renderer.render(bulanikSahne, bulanikCam);
    }
  }
  renderer.setRenderTarget(null); renderer.setClearColor(keep, ka); renderer.autoClear = ac;
  golgeHazir = true;
}
let golgeHazir = false;
// her karede: görünürlük (model gizliyse, kesit açıksa, kamera zeminin altındaysa yansıma yok)
function zeminGuncelle() {
  const v = !!(zemin && modelMesh && modelGroup.visible && !section.on && !surukOnz);
  const sun = settings.gorunum === 'sunum';
  zeminGrp.visible = v;
  if (!v) return;
  if (zemin.bekle && !sun && performance.now() - zemin.t > 500) { zemin.bekle = false; golgeCiz(zemin.geo); }
  yansimaGrp.visible = settings.yansima !== false && zemin.tri < YANSIMA_ENFAZLA && camera.position.y > zemin.y;
  golgeZemini.visible = !sun && golgeHazir;
  golgeZemini.material.opacity = arkaAcik() ? 0.6 : 0.8;
}
// çalışma ekranının arka planı: açık (degrade, varsayılan) ya da koyu. Sunum görünümü her zaman açık.
const arkaAcik = () => settings.gorunum === 'sunum' || settings.arka !== 'koyu';
function sunumUygula() {
  const on = settings.gorunum === 'sunum', acik = arkaAcik();
  renderer.toneMapping = on ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = on; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  light.castShadow = on; light.shadow.mapSize.set(2048, 2048); if (light.shadow.map) { light.shadow.map.dispose(); light.shadow.map = null; }
  light.intensity = on ? 1.7 : 0.9; ambLight.intensity = on ? 0.12 : 0.6;
  if (!on) { light.position.set(200, 300, 200); light.target.position.set(0, 0, 0); }
  scene.environment = on ? sunumOrtam() : null;
  scene.background = acik ? sunumArka() : new THREE.Color(0x0f172a);
  lastBg.set(acik ? 0xe3e8ee : 0x0f172a);
  edgeMat.uniforms.uColor.value.set(acik ? 0x1f2933 : 0xf1f5f9); edgeMat.uniforms.uAlpha.value = on ? 0.5 : acik ? 0.8 : 0.92;
  gridMesh.visible = !on && settings.izgara === true; gridMat.uniforms.uAcik.value = acik ? 1 : 0; golgeZemin.visible = on;
  selLineMat.color.set(acik ? 0x2563eb : 0xfacc15); selLineMat.depthTest = on; selLineMat.opacity = on ? 0.7 : acik ? 0.9 : 0.95; selLineMat.needsUpdate = true;
  selAgMat.color.copy(selLineMat.color);
  selMat.color.set(acik ? 0x2563eb : 0xfacc15); selMat.opacity = on ? 0.07 : acik ? 0.14 : 0.12;
  document.body.classList.toggle('sunum', on);
  // malzemeler atılmaz: iki görünüşün anahtarları ayrı ('s|…'), geri dönüşte gölgelendiriciler yeniden derlenmez
}
// Sunum görünümüne ön hazırlık: model kurulduktan sonra boşta, sunum malzemelerinin gölgelendiricileri (telefonda en pahalı iş:
// her biri yüzlerce ms) ve ortam ışığı arka planda hazırlanır; "Sunum görünümü"ne basınca beklemeden açılır.
// Yalnız tarayıcı gölgelendiriciyi ana iş parçacığını bekletmeden derleyebiliyorsa (KHR_parallel_shader_compile) yapılır.
let sunumIsitAnahtar = '', sunumIsitZaman = 0;
function yuvadanMalzeme(m) {
  const y = malzemeYuvasi.get(m);
  if (y == null) return m;
  const [color, mid, o] = y.split('|');
  return matFor(color || '', { mat: mid || undefined, saydam: o ? Number(o.slice(1)) : undefined });
}
function sunumIsit(zorla) {
  if (settings.gorunum === 'sunum' || !modelMesh || !(zorla || renderer.extensions.has('KHR_parallel_shader_compile'))) return;
  const mats = Array.isArray(modelMesh.material) ? modelMesh.material : [modelMesh.material];
  const anahtar = mats.map((m) => malzemeYuvasi.get(m) || '').sort().join(',');
  if (anahtar === sunumIsitAnahtar) return;
  sunumIsitAnahtar = anahtar;
  const eski = { g: settings.gorunum, tm: renderer.toneMapping, sh: renderer.shadowMap.enabled, cs: light.castShadow, env: scene.environment, mat: modelMesh.material, mc: modelMesh.castShadow, mr: modelMesh.receiveShadow };
  try {
    settings.gorunum = 'sunum';
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; light.castShadow = true;
    scene.environment = sunumOrtam();
    modelMesh.material = Array.isArray(eski.mat) ? eski.mat.map(yuvadanMalzeme) : yuvadanMalzeme(eski.mat);
    modelMesh.castShadow = modelMesh.receiveShadow = true;
    // programlar şimdi kurulur, GPU arka planda derler. compileAsync KULLANILMAZ: hazır olmayı yoklarken malzeme bu arada
    // değişirse (model yeniden kurulur) üç.js içinde yakalanmayan hata verir; derlemeyi başlatmak için compile yeter
    renderer.compile(scene, camera);
  } catch (e) { sunumIsitAnahtar = ''; }
  finally {
    settings.gorunum = eski.g; renderer.toneMapping = eski.tm; renderer.shadowMap.enabled = eski.sh; light.castShadow = eski.cs;
    scene.environment = eski.env; modelMesh.material = eski.mat; modelMesh.castShadow = eski.mc; modelMesh.receiveShadow = eski.mr;
  }
}
function sunumIsitPlanla() {
  clearTimeout(sunumIsitZaman);
  sunumIsitZaman = setTimeout(() => { if (window.requestIdleCallback) requestIdleCallback(sunumIsit, { timeout: 4000 }); else sunumIsit(); }, 1500);
}
// derinlik aralığı: modelin kamera ekseni boyunca kapladığı kalınlık (16 bit tam bunu paylaşır)
function setDepthRange() {
  let lo = camera.near, hi = camera.far;
  const bb = lastClean && lastClean.boundingBox;
  if (bb && !bb.isEmpty()) {
    const c = bb.getCenter(new THREE.Vector3());
    const R = bb.getSize(new THREE.Vector3()).length() / 2 + 1 + (surukOnz ? surukOnz.d.length() : 0);
    const zc = -c.clone().applyMatrix4(camera.matrixWorldInverse).z;
    lo = Math.max(zc - R, camera.near * 0.5);
    hi = Math.max(zc + R, lo + 1);
  }
  edgeMat.uniforms.uDR.value.set(lo, hi - lo);
  normalMat.uniforms.uDR.value.set(lo, hi - lo);
}
// normal + derinlik geçişi (kenar çizgisi ve ortam gölgesi ikisi de bunu okur); kesit açıksa kapak da yazılır
function normalGecisi() {
  const t = Math.tan(camera.fov * RAD / 2);
  edgeMat.uniforms.uTan.value.set(t * camera.aspect, t);
  aoMat.uniforms.uTan.value.set(t * camera.aspect, t);
  setDepthRange();
  camera.layers.disable(1);
  const bg = scene.background;
  scene.background = null;
  camera.updateMatrixWorld();
  scene.overrideMaterial = normalMat;
  renderer.setRenderTarget(rt);
  renderer.setClearColor(0x000000, 0);
  renderer.render(scene, camera);
  scene.overrideMaterial = null;
  if (kapakAcik()) {
    kapak.duzlem.material = kapakNormalMat;
    renderer.autoClear = false; renderer.render(kapakSahne, camera); renderer.autoClear = true;
    kapak.duzlem.material = kapakMat;
  }
  scene.background = bg;
  camera.layers.enable(1);
  renderer.setRenderTarget(null);
  renderer.setClearColor(lastBg, 1);
}
function kenarCiz() {
  renderer.autoClear = false;
  renderer.render(edgeScene, edgeCam);
  renderer.autoClear = true;
}
function drawEdges() { normalGecisi(); kenarCiz(); }
// ana çizimden sonra: sunumda ortam gölgesi (köşe ve birleşim yerlerinin kararması), sonra kenar çizgileri
function sonIslem() {
  if (!modelMesh || edgesBroken || !modelGroup.visible) return;
  const kenar = settings.edges !== false, ao = settings.gorunum === 'sunum' && settings.ao !== false;
  if (!kenar && !ao) return;
  normalGecisi();
  if (ao) aoCiz();
  if (kenar) kenarCiz();
}

/* ---- malzemeler, CSG ---- */
const DEFAULT_COLOR = '#38bdf8';
const matCache = new Map();
const malzemeYuvasi = new WeakMap();   // malzeme → yuva anahtarı
function saydamlik(p) { const v = p && Number(p.saydam); return v > 0 && v < 1 ? Math.max(0.1, Math.round(v * 100) / 100) : 1; }
function matFor(color, p) {
  const sunum = settings.gorunum === 'sunum';
  const mid = p && p.mat || settings.mat || '';
  // renksiz parçada malzeme türü normal görünüşte de ayrı nesne (görünüşü aynı): malzeme ↔ yuva bire bir kalsın
  // saydamlık (polikarbonat koruma, cam vb.): p.saydam = görünürlük 0,1 … 1 (1 / yok = opak)
  const op = saydamlik(p), ok = op < 1 ? '|o' + op : '';
  const key = (sunum ? 's|' + (color || '') + '|' + (color ? '' : mid) : color || DEFAULT_COLOR + '|' + mid) + ok;
  let m = matCache.get(key);
  if (!m) {
    m = sunum ? sunumMalzeme(color, mid) : new THREE.MeshStandardMaterial({ color: new THREE.Color(color || DEFAULT_COLOR), roughness: 0.5, metalness: 0.1 });
    if (op < 1) { m.transparent = true; m.opacity = op; m.depthWrite = false; m.side = THREE.DoubleSide; }
    matCache.set(key, m);
    applySectionTo(m);
  }
  // yuva: görünüş kipinden bağımsız malzeme kimliği (renk; renksizse malzeme türü). Saklı CSG sonuçları kip değişince yuvadan yeni malzemeye bağlanır
  malzemeYuvasi.set(m, (color || '') + '|' + (color ? '' : mid) + ok);
  return m;
}
/* ---- Kesit yüzeyi (kapak): şablon (stencil) tamponuyla ----
   Kesit düzleminde bir yüzey çizilir; yalnız bir gövdenin İÇİNDE kalan noktalarda görünür (düzlemin arkasındaki arka yüz sayısı −
   ön yüz sayısı ≠ 0). Düzlem derinlik yazdığı için gövdenin içindeki yüzler (çakışan gövdeler, iç boşluk duvarları) arkada kalır.
   Rengi: o noktanın arkasındaki ilk arka yüzün parça rengi (ayrı bir hedefe çizilip okunur), üstüne 45° tarama. */
const kapakSahne = new THREE.Scene(), kapakRenkSahne = new THREE.Scene();
let kapakRT = null, kapak = null;   // kapak: { arka, on, duzlem, renk } — model kurulunca
const sablon = (side, op) => new THREE.MeshBasicMaterial({ side, depthWrite: false, depthTest: false, colorWrite: false, stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, stencilFail: op, stencilZFail: op, stencilZPass: op });
const kapakArkaMat = sablon(THREE.BackSide, THREE.IncrementWrapStencilOp), kapakOnMat = sablon(THREE.FrontSide, THREE.DecrementWrapStencilOp);
const kapakIc = { stencilWrite: true, stencilRef: 0, stencilFunc: THREE.NotEqualStencilFunc, stencilFail: THREE.ReplaceStencilOp, stencilZFail: THREE.ReplaceStencilOp, stencilZPass: THREE.ReplaceStencilOp };
const kapakMat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide, ...kapakIc,
  uniforms: { tC: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uPx: { value: 1 } },
  vertexShader: `void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tC; uniform vec2 uRes; uniform float uPx;
    void main() {
      vec4 c = texture2D(tC, gl_FragCoord.xy / uRes);
      vec3 col = c.a > 0.5 ? c.rgb : vec3(0.55, 0.6, 0.66);
      col *= 0.8;
      if (mod(gl_FragCoord.x - gl_FragCoord.y, 9.0 * uPx) < 1.3 * uPx) col *= 0.55;   // 45° kesit taraması
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
// kenar çizgisi geçişinde kapak: normal + derinlik yazar (kapağın sınırı çizgi olur, içte kalan kenarlar gizlenir)
const kapakNormalMat = normalMat.clone();
kapakNormalMat.uniforms.uDR = normalMat.uniforms.uDR;
Object.assign(kapakNormalMat, { clipping: false, side: THREE.DoubleSide, ...kapakIc });
const kapakRenkCache = new Map();
function kapakRenkMat(m) {
  const k = m && m.color ? m.color.getHex() : 0x8c99a8;
  let r = kapakRenkCache.get(k);
  if (!r) { r = new THREE.MeshBasicMaterial({ color: k, side: THREE.BackSide, toneMapped: false }); r.color.setHex(k); kapakRenkCache.set(k, r); applySectionTo(r); }
  return r;
}
function kapakKur(geo, mats) {
  kapakSahne.clear(); kapakRenkSahne.clear(); kapak = null;
  if (!geo) return;
  const arka = new THREE.Mesh(geo, kapakArkaMat), on = new THREE.Mesh(geo, kapakOnMat);
  arka.renderOrder = on.renderOrder = 1;
  const duzlem = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), kapakMat);
  duzlem.renderOrder = 2;
  duzlem.onAfterRender = (r) => r.clearStencil();
  const renk = new THREE.Mesh(geo, Array.isArray(mats) ? mats.map(kapakRenkMat) : kapakRenkMat(mats));
  for (const o of [arka, on, duzlem, renk]) o.frustumCulled = false;
  kapakSahne.add(arka, on, duzlem); kapakRenkSahne.add(renk);
  kapak = { arka, on, duzlem, renk, geo };
  kapakYerlestir();
}
// kapak düzlemi: kesit düzleminde, modelin kutusunu örtecek büyüklükte
function kapakYerlestir() {
  if (!kapak) return;
  const bb = kapak.geo.boundingBox || (kapak.geo.computeBoundingBox(), kapak.geo.boundingBox);
  const n = secPlane.normal, c = bb.getCenter(new THREE.Vector3()), R = bb.getSize(new THREE.Vector3()).length() + 10;
  const d = kapak.duzlem;
  d.position.copy(c).addScaledVector(n, -secPlane.distanceToPoint(c));
  d.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
  d.scale.set(R * 2, R * 2, 1);
  d.updateMatrixWorld();
}
const kapakAcik = () => !!(kapak && section.on && modelGroup.visible && modelMesh);
// kapağın renk kaynağı: kesilmiş modelin arka yüzleri, parça rengiyle (her karede, ana çizimden önce)
function kapakRenkCiz() {
  const v = renderer.getDrawingBufferSize(new THREE.Vector2());
  if (!kapakRT) kapakRT = new THREE.WebGLRenderTarget(v.x, v.y, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  else if (kapakRT.width !== v.x || kapakRT.height !== v.y) kapakRT.setSize(v.x, v.y);
  const keep = renderer.getClearColor(new THREE.Color()), ka = renderer.getClearAlpha();
  renderer.setRenderTarget(kapakRT); renderer.setClearColor(0x000000, 0); renderer.clear();
  renderer.render(kapakRenkSahne, camera);
  renderer.setRenderTarget(null); renderer.setClearColor(keep, ka);
  kapakMat.uniforms.tC.value = kapakRT.texture;
  kapakMat.uniforms.uRes.value.set(v.x, v.y);
  kapakMat.uniforms.uPx.value = Math.max(1, renderer.getPixelRatio());
}
// ana çizim: sahne + (kesit açıksa) kapak, aynı derinlik ve şablon tamponunda
function anaCiz() {
  const k = kapakAcik();
  if (k) kapakRenkCiz();
  renderer.render(scene, camera);
  if (k) { renderer.autoClear = false; renderer.render(kapakSahne, camera); renderer.autoClear = true; }
}
const ghostMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
const ghostSelMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
const selMat = new THREE.MeshBasicMaterial({
  color: 0xfacc15, transparent: true, opacity: 0.12, depthWrite: false,
  polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
});
const pickMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
const selLineMat = new THREE.LineBasicMaterial({ color: 0xfacc15, depthTest: false, transparent: true, opacity: 0.95 });
// ağ parçaların seçim çerçevesi: gövdenin arkasında kalan kenar çizilmez; çizgi yüzeyin kıl payı önüne alınır
const selAgMat = new THREE.LineBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.6, depthWrite: false });
selAgMat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  gl_Position.z -= 0.0006 * gl_Position.w;'); };
const evaluator = new Evaluator();
evaluator.useGroups = false;

let modelMesh = null;
const modelGroup = new THREE.Group();
scene.add(modelGroup);
let surukOnz = null, surukGizli = null;   // sürükleme önizlemesi (ağır model) — bkz. surukBasla
let ovl = new THREE.Group();
scene.add(ovl);
let lastClean = null;
let lastBrushes = [];   // [{ p, geo }]
let first = true;

function resize() {
  const w = view.clientWidth, h = view.clientHeight;
  if (!w || !h) return;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  const v = renderer.getDrawingBufferSize(new THREE.Vector2());
  rt.setSize(v.x, v.y);
  edgeMat.uniforms.uTexel.value.set(1 / v.x, 1 / v.y);
}
new ResizeObserver(resize).observe(view);
resize();

const labelSprites = [];
const msrSprites = [];
const weldSprites = [];
const wgtSprites = [];
const simSprites = [];
const simAnim = { spec: null, mesh: null, ghost: null, base: null, t0: 0 };
function updateLabelScales() {
  const k = 2 * Math.tan(camera.fov * RAD / 2) * 0.045;
  for (const s of labelSprites) s.scale.set(k * s.userData.aspect, k, 1);
  for (const s of msrSprites) s.scale.set(k * s.userData.aspect, k, 1);
  for (const s of weldSprites) s.scale.set(k * 0.8 * s.userData.aspect, k * 0.8, 1);
  for (const s of wgtSprites) s.scale.set(k * 0.8 * s.userData.aspect, k * 0.8, 1);
  for (const s of simSprites) s.scale.set(k * 0.8 * s.userData.aspect, k * 0.8, 1);
}
renderer.setAnimationLoop((now) => {
  if (anim.playing) animTick(now);
  if (asmUI) asmUI.tick(now);
  if (simAnim.spec) simTick(now);
  if (camUI && camUI.playing) camUI.tick();
  controls.update();
  updateInfinite();
  updateLabelScales();
  zeminGuncelle();
  if (threadShells) threadShells.visible = !section.on;
  anaCiz();
  sonIslem();
});

function fit(box, dirOverride) {
  if (!box || box.isEmpty()) return;
  const size = new THREE.Vector3(), center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const m = Math.max(size.x, size.y, size.z, 1);
  const t = Math.tan((camera.fov * RAD) / 2);
  let asp = isFinite(camera.aspect) && camera.aspect > 0 ? Math.min(camera.aspect, 1) : 1;
  asp = Math.max(asp, 0.2);
  const dist = (m / 2) / (t * asp) * 1.8 + 20;
  const dir = dirOverride
    ? dirOverride.clone().normalize()
    : camera.position.clone().sub(controls.target).normalize();
  controls.target.copy(center);
  camera.position.copy(center.clone().add(dir.multiplyScalar(dist)));
  controls.update();
}

function setOrtho(on) {
  settings.ortho = on;
  saveSettings();
  const to = on ? 1.5 : 45;
  if (camera.fov === to) return;
  const dist = camera.position.distanceTo(controls.target);
  const dir = camera.position.clone().sub(controls.target).normalize();
  const nd = fovDistance(dist, camera.fov, to);
  camera.fov = to;
  camera.position.copy(controls.target).addScaledVector(dir, nd);
  camera.updateProjectionMatrix();
  controls.update();
}

function setView(name) {
  const d = VIEW_DIRS[name];
  if (!d) return;
  fit(lastClean ? lastClean.boundingBox : null, new THREE.Vector3(...d));
}

/* ================= Geometri ================= */
const ensureUV = (g) => {
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  return g;
};

function cylinderGeo(p, d, h) {
  const rr = Math.max(pos(p.r), 0), c = Math.max(pos(p.c), 0);
  if (rr <= 0.05 && c <= 0.05) {
    const tp = Math.min(Math.max(pos(p.tp), 0), 60);
    if (tp > 0.01) {
      const d2 = Math.max(d - 2 * h * Math.tan(tp * RAD), 0.1);
      return new THREE.CylinderGeometry(d2 / 2, d / 2, h, 64);
    }
    return new THREE.CylinderGeometry(d / 2, d / 2, h, 64);
  }
  const round = rr > 0.05;
  const raw = cylinderProfile(d / 2, h, round ? 0 : c, round ? rr : 0);
  const pts = [];
  raw.forEach(([r, y], i) => {
    pts.push(new THREE.Vector2(r, y));
    // pahta köşeler keskin kalsın: iç noktaları ikiledik (yumuşatma olmasın)
    if (!round && i > 0 && i < raw.length - 1) pts.push(new THREE.Vector2(r, y));
  });
  const g = new THREE.LatheGeometry(pts, 64);
  g.translate(0, -h / 2, 0);
  return g;
}

// Kapalı (r, y) profilini eksen etrafında döndür; keskin köşeler ikilenir, yumuşak eğriler (yuvarlama) pürüzsüz kalır
function latheGeo(prof) {
  const lp = [];
  const n = prof.length;
  prof.forEach((q, i) => {
    lp.push(new THREE.Vector2(q[0], q[1]));
    if (i > 0 && i < n - 1) {
      const a = prof[i - 1], b = prof[i + 1];
      const t1 = Math.atan2(q[1] - a[1], q[0] - a[0]), t2 = Math.atan2(b[1] - q[1], b[0] - q[0]);
      let d = Math.abs(t2 - t1);
      if (d > Math.PI) d = Math.PI * 2 - d;
      if (d > 35 * RAD) lp.push(new THREE.Vector2(q[0], q[1]));
    }
  });
  return new THREE.LatheGeometry(lp, 64);
}

// kroki çokgenlerinin keskin köşelerini (isteğe bağlı) yuvarla / pahla
function cornerPtsOf(p, pts) {
  const rr = Math.max(pos(p.r), 0), cc = Math.max(pos(p.c), 0);
  if (!(rr > 0.05 || cc > 0.05)) return pts;
  return cornerCut(pts, cornersAbove(pts, 15), rr > 0.05 ? 0 : cc, rr > 0.05 ? rr : 0);
}
function sketchCornerPts(p) { return cornerPtsOf(p, p.pts); }

// helis / konik / sonsuz vida: disliler.js ağı (taban y = 0 → tepe y = h), ortalanır
const DISLI_AG = ['helis', 'konik', 'vida'];
function disliAgGeo(p) {
  const gb = pos(p.gb);
  let P;
  if (p.gt === 'helis') P = DTR.helisAg(p.gm, p.gz, clamp(p.h), pos(p.gbeta), gb);
  else if (p.gt === 'konik') { const o = DTR.konikOlcu(p.gm, p.gz, p.gz2, pos(p.gw)); P = DTR.konikAg(p.gm, p.gz, p.gz2, o.b, gb); }
  else P = DTR.vidaAg(p.gm, p.gz1, p.gd1, clamp(p.h), gb);
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  try { g = toCreasedNormals(g, 35 * RAD); } catch (e) { g.computeVertexNormals(); }
  g.translate(0, -Math.max(heightOf(p), 0.01) / 2, 0);
  return ensureUV(g);
}
function sketchGeo(p) {
  if (p.gear && DISLI_AG.includes(p.gt)) return disliAgGeo(p);
  const H = Math.max(heightOf(p), 0.01);
  let g;
  if (p.mode === 'revolve') {
    let prof = revolveProfile(p.pts);
    const rr = Math.max(pos(p.r), 0), cc = Math.max(pos(p.c), 0);
    if (rr > 0.05 || cc > 0.05) {
      prof.pop();
      const idx = prof.map((q, i) => (q[0] > 0.06 ? i : -1)).filter((i) => i >= 0);
      prof = cornerCut(prof, idx, rr > 0.05 ? 0 : cc, rr > 0.05 ? rr : 0);
      prof.push(prof[0].slice());
    }
    g = latheGeo(prof);
  } else {
    // birden çok döngü: iç içe olanlar delik (çift-tek kuralı)
    const top = p.plane === 'top';
    const loops = [p.pts, ...(p.more || [])];
    const v2 = (q) => new THREE.Vector2(q[0], top ? -q[1] : q[1]);
    // ExtrudeGeometry delik yönünü yalnızca dış kontur ters ise düzeltir: dış saat yönü, delikler ters olacak şekilde kendimiz ayarlıyoruz
    const orient = (pts, cw) => {
      const v = pts.map(v2);
      return THREE.ShapeUtils.isClockWise(v) === cw ? v : v.reverse();
    };
    const shapes = classifyLoops(loops).map(({ outer, holes }) => {
      const sh = new THREE.Shape(orient(cornerPtsOf(p, outer), true));
      for (const hl of holes) sh.holes.push(new THREE.Path(orient(cornerPtsOf(p, hl), false)));
      return sh;
    });
    g = new THREE.ExtrudeGeometry(shapes, { depth: clamp(p.h), bevelEnabled: false });
    if (top) g.rotateX(-Math.PI / 2);
    else g.translate(0, 0, -clamp(p.h) / 2);
    if (p.plane === 'right') g.rotateY(-Math.PI / 2);   // yan düzlem: kroki u → +Z, kalınlık X boyunca
  }
  g.clearGroups();
  g.translate(0, -H / 2, 0);
  return g;
}

// Parçanın ham geometrisi (merkezde, döndürülmemiş)
function baseGeo(p) {
  const w = clamp(p.w), l = clamp(p.l), h = clamp(p.h), d = clamp(p.d);
  switch (p.type) {
    case 'sketch': return sketchGeo(p);
    case 'frame': {
      let g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(frameCalc(p).pos), 3));
      try { g = toCreasedNormals(g, 30 * RAD); } catch (e) { g.computeVertexNormals(); }
      return ensureUV(g);
    }
    case 'sheet': {
      const c = sheetCalc(p);
      if (c.tava) {
        let g;
        if (p.flat) {
          const loop = c.flat.loops[0] || [[0, 0], [c.flatL, 0], [c.flatL, c.W], [0, c.W]];
          // açınım: XZ düzleminde, kalınlık Y yönünde (Z = döndürmeden sonra şekil Y'si)
          g = new THREE.ExtrudeGeometry(new THREE.Shape(loop.map(([x, z]) => new THREE.Vector2(x, z))), { depth: c.T, bevelEnabled: false, curveSegments: 1 });
          g.rotateX(Math.PI / 2);
        } else {
          g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(c.tris), 3));
          try { g = toCreasedNormals(g, 30 * RAD); } catch (e) { g.computeVertexNormals(); }
        }
        g.computeBoundingBox();
        const bb = g.boundingBox;
        g.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, -(bb.min.z + bb.max.z) / 2);
        g.clearGroups();
        return ensureUV(g);
      }
      if (p.flat) return new THREE.BoxGeometry(Math.max(c.flatL, 0.01), c.T, c.W);
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(c.poly.map(([u, v]) => new THREE.Vector2(u, v))), { depth: c.W, bevelEnabled: false, curveSegments: 1 });
      g.computeBoundingBox();
      const bb = g.boundingBox;
      g.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, -(bb.min.z + bb.max.z) / 2);
      g.clearGroups();
      return g;
    }
    case 'sweep':
    case 'loft': {
      const r = p.type === 'sweep' ? sweepTris(p) : loftTris(p);
      let g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(r.pos), 3));
      try { g = toCreasedNormals(g, 40 * RAD); } catch (e) { g.computeVertexNormals(); }
      return ensureUV(g);
    }
    case 'mesh': {
      const m = unpackMesh(meshStore.get(p.mk));
      if (!m) return new THREE.BoxGeometry(1, h, 1); // veri yoksa (bozuk kayıt) önemsiz bir kutu
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3));
      if (m.nor) g.setAttribute('normal', new THREE.BufferAttribute(m.nor, 3)); else g.computeVertexNormals();
      return ensureUV(g);
    }
    case 'cylinder': return cylinderGeo(p, d, h);
    case 'tube': {
      const rr = Math.max(pos(p.r), 0), cc = Math.max(pos(p.c), 0);
      if (rr > 0.05 || cc > 0.05) {
        const di = Math.min(clamp(p.di), d - 0.4);
        const rp = ringProfile(d / 2, di / 2, h, rr > 0.05 ? 0 : cc, rr > 0.05 ? rr : 0);
        const g = latheGeo([...rp, rp[0].slice()]);
        g.translate(0, -h / 2, 0);
        return g;
      }
      return new THREE.CylinderGeometry(d / 2, d / 2, h, 64);
    }
    case 'sphere': return new THREE.SphereGeometry(d / 2, 48, 32);
    case 'cone': {
      const d2 = Math.max(pos(p.d2), d * 0.004, 0.1); // ucu sivri koni de çalışsın
      const rr = Math.max(pos(p.r), 0), cc = Math.max(pos(p.c), 0);
      if (rr > 0.05 || cc > 0.05) {
        const cp0 = coneProfile(d / 2, d2 / 2, h, rr > 0.05 ? 0 : cc, rr > 0.05 ? rr : 0);
        const g = latheGeo([...cp0, cp0[0].slice()]);
        g.translate(0, -h / 2, 0);
        return g;
      }
      return new THREE.CylinderGeometry(d2 / 2, d / 2, h, 64);
    }
    default: {
      const r = Math.min(Math.max(pos(p.r), 0), Math.min(w, h, l) / 2 - 0.01);
      if (r > 0.05) return new RoundedBoxGeometry(w, h, l, 4, r);
      const rv = Math.min(Math.max(pos(p.rv), 0), Math.min(w, l) / 2 - 0.01);
      if (rv > 0.05 && !(pos(p.c) > 0.05) && !(pos(p.tp) > 0.01)) {   // yalnız dikey kenarlar yuvarlak (cep köşesi): yuvarlatılmış dikdörtgen yukarı çekilir
        const a = w / 2, b = l / 2, sh = new THREE.Shape();
        sh.moveTo(-a + rv, -b); sh.lineTo(a - rv, -b); sh.absarc(a - rv, -b + rv, rv, -Math.PI / 2, 0, false);
        sh.lineTo(a, b - rv); sh.absarc(a - rv, b - rv, rv, 0, Math.PI / 2, false);
        sh.lineTo(-a + rv, b); sh.absarc(-a + rv, b - rv, rv, Math.PI / 2, Math.PI, false);
        sh.lineTo(-a, -b + rv); sh.absarc(-a + rv, -b + rv, rv, Math.PI, Math.PI * 1.5, false);
        const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: 10 });
        g.rotateX(-Math.PI / 2); g.translate(0, -h / 2, 0);
        return g;
      }
      const tp = Math.min(Math.max(pos(p.tp), 0), 60);
      if (tp > 0.01 && !(pos(p.c) > 0.05)) {
        // eğimli (çekmeli) kutu: alt yüz tam ölçü, üst yüz her yönden h·tan(eğim) kadar küçük
        const inset = Math.min(h * Math.tan(tp * RAD), Math.max(Math.min(w, l) / 2 - 0.05, 0.01));
        const a = w / 2, b = l / 2, ta = a - inset, tb = b - inset;
        const P = [[-a, -h / 2, -b], [a, -h / 2, -b], [a, -h / 2, b], [-a, -h / 2, b],
          [-ta, h / 2, -tb], [ta, h / 2, -tb], [ta, h / 2, tb], [-ta, h / 2, tb]].map((v) => new THREE.Vector3(...v));
        return ensureUV(new ConvexGeometry(P));
      }
      const c = Math.max(pos(p.c), 0);
      if (c > 0.05) {
        const P = chamferBoxPoints(w, l, h, c).map(([x, y, z]) => new THREE.Vector3(x, y - h / 2, z));
        return ensureUV(new ConvexGeometry(P));
      }
      return new THREE.BoxGeometry(w, h, l);
    }
  }
}

// alt orta nokta = (0,0,0) olacak şekilde yerleştir, döndür, konuma taşı
function place(geo, p, hgt) {
  geo.translate(0, hgt / 2, 0);
  const rx = pos(p.rx), ry = pos(p.ry), rz = pos(p.rz);
  if (rx || ry || rz) {
    geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx * RAD, ry * RAD, rz * RAD, 'XYZ')));
  }
  geo.translate(pos(p.x), pos(p.y), pos(p.z));
  return geo;
}

function partHeight(p) {
  if (p.type === 'sketch') return Math.max(heightOf(p), 0.01);
  if (p.type === 'sweep') return clamp(sweepTris(p).h);
  if (p.type === 'sheet') { const c = sheetCalc(p); return p.flat ? c.T : c.h; }
  if (p.type === 'frame') return clamp(frameCalc(p).h);
  return p.type === 'sphere' ? clamp(p.d) : clamp(p.h);
}

function makeBrush(p, material) {
  const hgt = partHeight(p);
  if (p.type === 'tube' && !(pos(p.r) > 0.05 || pos(p.c) > 0.05)) {
    const d = clamp(p.d);
    const di = Math.min(clamp(p.di), d - 0.4);
    const outer = new Brush(place(baseGeo(p), p, hgt), material);
    outer.updateMatrixWorld();
    const inner = new Brush(place(new THREE.CylinderGeometry(di / 2, di / 2, hgt + 2, 64), p, hgt), material);
    inner.updateMatrixWorld();
    const keep = evaluator.useGroups;
    evaluator.useGroups = false;
    const res = evaluator.evaluate(outer, inner, SUBTRACTION);
    evaluator.useGroups = keep;
    res.material = material;
    res.updateMatrixWorld();
    return res;
  }
  const b = new Brush(place(baseGeo(p), p, hgt), material);
  b.updateMatrixWorld();
  return b;
}

// CSG sonucu drawRange / grup kullanır; temiz, bağımsız bir geometriye kopyala (gruplar korunur)
function compact(g, useGroups) {
  const P = g.attributes.position, N = g.attributes.normal, idx = g.index;
  const total = idx ? idx.count : P.count;
  let ranges;
  if (useGroups && g.groups && g.groups.length) {
    ranges = g.groups.map((gr) => ({ start: gr.start, count: gr.count, mi: gr.materialIndex || 0 }));
  } else {
    const start = g.drawRange.start || 0;
    let count = isFinite(g.drawRange.count) ? g.drawRange.count : total - start;
    count = Math.max(0, Math.min(count, total - start));
    ranges = [{ start, count, mi: 0 }];
  }
  ranges = ranges.map((r) => ({ ...r, count: Math.max(0, Math.min(r.count, total - r.start)) }));
  const sum = ranges.reduce((a, r) => a + r.count, 0);
  const outP = new Float32Array(sum * 3);
  const outN = N ? new Float32Array(sum * 3) : null;
  const out = new THREE.BufferGeometry();
  let o = 0;
  const grouped = !!(useGroups && g.groups && g.groups.length > 0);
  for (const r of ranges) {
    const o0 = o;
    for (let i = 0; i < r.count; i++, o++) {
      const v = idx ? idx.getX(r.start + i) : r.start + i;
      outP[o * 3] = P.getX(v); outP[o * 3 + 1] = P.getY(v); outP[o * 3 + 2] = P.getZ(v);
      if (N) { outN[o * 3] = N.getX(v); outN[o * 3 + 1] = N.getY(v); outN[o * 3 + 2] = N.getZ(v); }
    }
    if (grouped && r.count) out.addGroup(o0, r.count, r.mi);
  }
  out.setAttribute('position', new THREE.BufferAttribute(outP, 3));
  if (outN) out.setAttribute('normal', new THREE.BufferAttribute(outN, 3));
  else out.computeVertexNormals();
  return out;
}

/* ================= Kesit ================= */
let secPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
function applySectionTo(m) {
  m.clippingPlanes = section.on ? [secPlane] : [];
  m.needsUpdate = true;
}
function applySection(override = null) {
  const s = override || sectionPlane(section.axis, section.pos, section.flip);
  secPlane = new THREE.Plane(new THREE.Vector3(...s.normal), s.constant);
  for (const m of matCache.values()) applySectionTo(m);
  for (const m of [ghostMat, ghostSelMat, selMat, selAgMat, normalMat, kapakArkaMat, kapakOnMat, ...kapakRenkCache.values()]) applySectionTo(m);
  normalMat.side = section.on ? THREE.DoubleSide : THREE.FrontSide;
  kapakYerlestir();
}
function modelRange(axis) {
  if (!lastClean) return [-50, 50];
  const b = lastClean.boundingBox;
  return axis === 'x' ? [b.min.x, b.max.x] : axis === 'z' ? [b.min.z, b.max.z] : [b.min.y, b.max.y];
}

/* ================= CSG + sahne kurma ================= */
// modele katılan parçalar: gizli olmayanlar; geri sarılmışsa yalnız ilk rollTo adım
const modelParts = () => parts.filter((p, i) => !p.hidden && (rollTo == null || i < rollTo) && !(surukGizli && surukGizli.has(p.id)));
// Model: parçalar sırayla birleşir / oyulur. Hız için (sonuç aynı):
// - Birbirinin içine girmeyen parça grupları ayrı "ada" kalır; ekleme yalnız kutusu içine giren adalarla birleşir,
//   oyma yalnız kutusu içine giren adalardan yapılır (A ∪ B − C = (A − C) ∪ (B − C)). Adalar sonda yan yana konur
//   (yalnız yüz yüze değen parçaların ortak yüzü içeride kalır; görünüşü, hacmi ve ağırlığı değiştirmez).
// - Hazır bileşenler (ağ parçaları: makine elemanları, STEP / tarama, tek parça) montaj gövdesi gibi ayrı kalır, başka parçayla
//   birleştirilmez (ağır üçgen ağlarını her değişiklikte birleştirmek telefonu kilitliyordu); onları kesen oyma parçaları yine uygulanır.
// - Montaj kipi (çok parçalı modeller, ör. makine örnekleri): eklemeler hiç birleştirilmez; her parça kendi adasıdır, oyuklar yalnız
//   kutusu içine giren (önceki) parçaları keser. CAD montajındaki gibi parçalar ayrı gövdedir: görünüş aynı, birleştirmenin
//   (parça sayısıyla hızla büyüyen) maliyeti yok. Ağırlık / hacim zaten parça parça hesaplanır.
const MONTAJ_ESIK = 120;   // bu kadar ve daha çok ekleme parçası varsa montaj kipi
let sonMontajKipi = false;
const ADA_PAY = 0.01;   // kutular en az bu kadar iç içe girmeli: yalnız değen (yüz yüze oturan) parçalar ayrı ada kalır, kesişen parçalar birleşir
const kutusu = (geo) => { if (!geo.boundingBox) geo.computeBoundingBox(); return geo.boundingBox.clone(); };
const degerMi = (a, b) => a.min.x < b.max.x - ADA_PAY && b.min.x < a.max.x - ADA_PAY && a.min.y < b.max.y - ADA_PAY && b.min.y < a.max.y - ADA_PAY && a.min.z < b.max.z - ADA_PAY && b.min.z < a.max.z - ADA_PAY;
// Hız için iki şey daha (sonuç yine aynı):
// - Art arda gelen eklemeler toplanır, birbirine değen gruplar küçükten büyüğe ikişer ikişer birleştirilir
//   (A ∪ B ∪ C sırasız; zincir halinde büyüyen tek gövdeye her parçayı tek tek katmaktan çok daha az iş).
// - Her ara sonuç parça verisinden çıkan bir anahtarla saklanır; bir parça değişince yalnız onun girdiği işlemler yeniden yapılır.
let csgBellek = new Map();   // anahtar → Brush (son kurulumun ara sonuçları)
// Parça geometrisi önbelleği: anahtar (şekli ve yeri belirleyen alanlar) → yerleştirilmiş geometri. Görünüş kipi, renk, ad,
// seçim değişince ya da tek parça düzenlenince yüzlerce parçanın geometrisi baştan kurulmaz (644 parçalı makinede ~yarı süre).
// Geometri değiştirilmez (CSG fırçayı yalnız okur; BVH'si de saklanır, sonraki birleştirmeler hızlanır).
let fircaBellek = new Map(), fircaKurulan = 0;   // kurulan: önbellekte olmayıp baştan kurulan parça sayısı (e2e)
const fircaAnahtari = (p) => { try { return ozet('F' + JSON.stringify({ ...p, id: 0, name: 0, color: 0, note: 0, mat: 0, saydam: 0, op: 0, aux: 0, gizli: 0, hidden: 0 })); } catch (e) { return null; } };
function fircaAl(p, m, yeni) {
  const k = fircaAnahtari(p);
  const g = k ? yeni.get(k) || fircaBellek.get(k) : null;
  if (g) { yeni.set(k, g); const b = new Brush(g, m); b.updateMatrixWorld(); return b; }
  const b = makeBrush(p, m);
  fircaKurulan++;
  if (k) yeni.set(k, b.geometry);
  return b;
}
const ozet = (str) => {   // kısa, sabit karma (cyrb53)
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(36) + (h1 >>> 0).toString(36);
};
// kapalı yüzey ağının işaretli hacmi (dizinli ya da dizinsiz; CSG sonucunda çizim aralığı kadar)
function hacim(g) {
  const P = g.attributes.position.array, I = g.index ? g.index.array : null;
  const n = I ? g.index.count : Math.min(g.attributes.position.count, isFinite(g.drawRange.count) ? g.drawRange.start + g.drawRange.count : Infinity);
  const s0 = I ? 0 : g.drawRange.start || 0;
  let v = 0;
  for (let t = s0; t + 2 < n; t += 3) {
    const a = (I ? I[t] : t) * 3, b = (I ? I[t + 1] : t + 1) * 3, c = (I ? I[t + 2] : t + 2) * 3;
    v += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]);
  }
  return v / 6;
}
const malzemeAnahtari = (m) => (Array.isArray(m) ? m.map((x) => malzemeYuvasi.get(x) || x.uuid).join(',') : malzemeYuvasi.get(m) || m.uuid);
function buildResult(useColors) {
  const vis = modelParts();
  evaluator.useGroups = useColors;
  const baseColor = vis[0].color;
  const brushes = [];
  const adalar = [];   // { b: Brush, kutular: [Box3] (üyelerin kutuları), bilesen: bool, a: anahtar }
  const yeniBellek = new Map(), yeniFirca = new Map();
  const yuvaMalzeme = new Map();   // bu kurulumun yuva → malzeme eşlemesi (görünüş kipi değiştiyse saklı sonuçların malzemesi yenilenir)
  const yenile = (x) => { const y = malzemeYuvasi.get(x); return (y != null && yuvaMalzeme.get(y)) || x; };
  const isle = (anahtar, yap) => {   // anahtar yoksa (veri karmaya çevrilemedi) her zaman yeniden yapılır
    let r = anahtar ? csgBellek.get(anahtar) : null;
    if (r) r.material = Array.isArray(r.material) ? r.material.map(yenile) : yenile(r.material);
    if (!r) { r = yap(); r.updateMatrixWorld(); }
    if (anahtar) yeniBellek.set(anahtar, r);
    return r;
  };
  const vsay = (b) => b.geometry.attributes.position.count;
  const montaj = vis.filter((p, i) => !(i > 0 && p.op === 'sub')).length >= MONTAJ_ESIK;
  sonMontajKipi = montaj;
  let bekleyen = [];   // { b, kutular, a } — henüz adalara katılmamış eklemeler
  // birleştirme bozuk çıkarsa (çakışık / teğet yüzlerde CSG hacmi şişirebiliyor) null: iki gövde ayrı kalır, görünüş aynıdır
  const birlestir = (x, y) => {
    const a = x.a && y.a ? ozet('U' + x.a + '+' + y.a) : null;
    const r = isle(a, () => {
      const nx = evaluator.evaluate(x.b, y.b, ADDITION);
      const vx = hacim(x.b.geometry), vy = hacim(y.b.geometry), vr = hacim(nx.geometry), pay = 0.002 * (Math.abs(vx) + Math.abs(vy)) + 1;
      nx.saglam = vr <= vx + vy + pay && vr >= Math.max(vx, vy) - pay;
      return nx;
    });
    if (!r.saglam) return null;
    return { b: r, kutular: x.kutular.concat(y.kutular), kap: x.kap.clone().union(y.kap), uyeler: x.uyeler.concat(y.uyeler), a, bilesen: false };
  };
  // iki gövdenin üyelerinden en az birer kutu iç içe giriyor mu (önce tüm kutularla hızlı eleme)
  const degiyor = (x, y) => degerMi(x.kap, y.kap) && x.kutular.some((k) => degerMi(k, y.kap) && y.kutular.some((q) => degerMi(k, q)));
  const bosalt = () => {
    if (!bekleyen.length) return;
    // düğümler: bekleyen eklemeler + birleşebilen (bileşen olmayan) adalar; birbirine değenler komşu
    const L = bekleyen.concat(adalar.filter((x) => !x.bilesen));
    const kalan = adalar.filter((x) => x.bilesen);
    L.forEach((x) => { x.kom = new Set(); });
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (degiyor(L[i], L[j])) { L[i].kom.add(L[j]); L[j].kom.add(L[i]); }
    // her adımda birbirine değen çiftlerden en küçüğünü birleştir (değmeyenler hiç birleştirilmez: yan yana kalır).
    // Birleştirme bozuk çıkarsa küçük olan ayrı gövde olarak bırakılır (bir daha denenmez); böylece en çok parça sayısı kadar boşa deneme olur
    const canli = new Set(L);
    const birak = (x) => { canli.delete(x); for (const z of x.kom) z.kom.delete(x); kalan.push(x); };
    for (;;) {
      let en = null;
      for (const x of canli) for (const y of x.kom) {
        if (x.b.id > y.b.id) continue;   // her çift bir kez
        const t = vsay(x.b) + vsay(y.b);
        if (!en || t < en.t) en = { x, y, t };
      }
      if (!en) break;
      const kucuk = vsay(en.x.b) <= vsay(en.y.b) ? en.x : en.y, buyuk = kucuk === en.x ? en.y : en.x;
      const u = birlestir(kucuk, buyuk);
      if (!u) { birak(kucuk); continue; }
      u.kom = new Set([...kucuk.kom, ...buyuk.kom]); u.kom.delete(kucuk); u.kom.delete(buyuk);
      for (const z of u.kom) { z.kom.delete(kucuk); z.kom.delete(buyuk); z.kom.add(u); }
      canli.delete(kucuk); canli.delete(buyuk); canli.add(u);
    }
    for (const x of canli) kalan.push(x);
    for (const x of kalan) delete x.kom;
    adalar.splice(0, adalar.length, ...kalan.map((x) => ({ b: x.b, kutular: x.kutular, kap: x.kap, uyeler: x.uyeler, a: x.a, bilesen: !!x.bilesen })));
    bekleyen = [];
  };
  vis.forEach((p, i) => {
    const sub = i > 0 && p.op === 'sub';
    // oyuğun açtığı yüzler: oyuğa renk verilmişse o renk (ör. sarı huninin içi), verilmemişse ilk gövdenin rengi
    const m = matFor(sub ? p.color || baseColor : p.color, sub && !p.color ? vis[0] : p);
    yuvaMalzeme.set(malzemeYuvasi.get(m), m);
    const b = fircaAl(p, m, yeniFirca);
    brushes.push({ p, geo: b.geometry });
    const box = kutusu(b.geometry);
    let a = null;
    try { a = ozet((sub ? 'S' : 'P') + JSON.stringify(p) + '|' + malzemeAnahtari(m) + '|' + (useColors ? 1 : 0)); } catch (e) { a = null; }
    if (sub) {
      bosalt();
      for (const x of adalar) {
        if (!degerMi(x.kap, box) || !x.kutular.some((k) => degerMi(k, box))) continue;
        const na = x.a && a ? ozet('S' + x.a + '-' + a) : null;
        const onceki = x.b;
        x.b = isle(na, () => evaluator.evaluate(onceki, b, SUBTRACTION)); x.a = na;
      }
      return;
    }
    if (p.type === 'mesh' || montaj) { adalar.push({ b, kutular: [box], kap: box, uyeler: [i], bilesen: true, a }); return; }
    // aynı yerde aynı şekil (ör. "+ Silindir"e art arda basılınca üst üste binen kopyalar): birleştirme sonucu değişmez, ama
    // tıpatıp çakışan yüzler CSG'yi hem yavaşlatır hem bozar; sonraki kopya öncekinin yerine geçer (renk de sonrakinin)
    let gk = null;
    try { gk = ozet(JSON.stringify({ ...p, id: 0, name: '', color: 0, mat: 0, note: 0 })); } catch (e) { gk = null; }
    const ayni = gk ? bekleyen.findIndex((x) => x.gk === gk) : -1;
    const yeni = { b, kutular: [box], kap: box, uyeler: [i], a, gk };
    if (ayni >= 0) { yeni.uyeler = bekleyen[ayni].uyeler.concat([i]); bekleyen.splice(ayni, 1, yeni); } else bekleyen.push(yeni);
  });
  bosalt();
  csgBellek = yeniBellek;
  // artık kullanılmayan parça geometrileri bırakılır (bellek); kullanılanlar sonraki kurulumda yeniden kullanılır
  const kalanG = new Set(yeniFirca.values());
  for (const g of fircaBellek.values()) if (!kalanG.has(g)) g.dispose();
  fircaBellek = yeniFirca;
  if (adalar.length === 1) return { result: adalar[0].b, brushes };
  return { result: adalarıBirlestir(adalar, useColors), brushes };
}
// adaları tek geometride yan yana koy (konum + normal; renkli modelde her ada kendi malzeme gruplarıyla)
function adalarıBirlestir(adalar, useColors) {
  // aynı malzeme nesnesi tek yuva (çok adalı montajda yüzlerce kopya yerine); adalar ilk malzemelerine göre sıralanır, ardışık
  // aynı malzemeli gruplar tek grupta birleşir: çizim çağrısı malzeme sayısı kadar kalır (parça sayısı kadar değil)
  const mats = [], yuva = new Map(), parcalar = [];
  const yuvaOf = (m) => { let k = yuva.get(m); if (k == null) { k = mats.length; mats.push(m); yuva.set(m, k); } return k; };
  let toplam = 0;
  for (const { b } of adalar) {
    let g = b.geometry;
    if (g.index) g = g.toNonIndexed();
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count;
    const bm = Array.isArray(b.material) ? b.material : [b.material];
    // tek malzemeli fırçanın geometri grupları (ör. kutunun 6 yüzü) malzeme sırası değildir: tek grup sayılır
    const gr = useColors && Array.isArray(b.material) && g.groups && g.groups.length ? g.groups.map((x) => ({ start: x.start, count: Math.min(x.count, n - x.start), mi: yuvaOf(bm[x.materialIndex || 0] || bm[0]) })) : [{ start: 0, count: n, mi: yuvaOf(bm[0]) }];
    parcalar.push({ g, n, gr, own: g !== b.geometry, ilk: gr.length ? gr[0].mi : 0 });
    toplam += n;
  }
  if (useColors) parcalar.sort((x, y) => x.ilk - y.ilk);
  const P = new Float32Array(toplam * 3), N = new Float32Array(toplam * 3), out = new THREE.BufferGeometry();
  let o = 0, son = null;
  for (const x of parcalar) {
    P.set(x.g.attributes.position.array.subarray(0, x.n * 3), o * 3);
    N.set(x.g.attributes.normal.array.subarray(0, x.n * 3), o * 3);
    if (useColors) for (const r of x.gr) {
      if (r.count <= 0) continue;
      if (son && son.materialIndex === r.mi && son.start + son.count === o + r.start) son.count += r.count;
      else { out.addGroup(o + r.start, r.count, r.mi); son = out.groups[out.groups.length - 1]; }
    }
    o += x.n;
    if (x.own) x.g.dispose();
  }
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  return { geometry: out, material: useColors ? mats : mats[0] };
}

function setMsg(text, err) {
  msg.style.display = text ? 'block' : 'none';
  msg.style.color = err ? '#f87171' : '#94a3b8';
  msg.textContent = text || '';
}

let ownedGeos = [];
/* ---- ağır modelde sürükleme: her parmak hareketinde bütün modeli yeniden kurmak yerine yalnız taşınan parça kaydırılır;
   model parmak kalkınca bir kez kurulur. Hafif modelde eski canlı kurulum sürer (kesişim anında görünür). ---- */
const SURUK_MS = 30, SURUK_NOKTA = 240000;
const surukGrp = new THREE.Group(); scene.add(surukGrp);
function surukBasla(p) {
  if (sonKurulumMs < SURUK_MS && !(lastClean && lastClean.attributes.position.count > SURUK_NOKTA)) return;
  if (section.on || !modelMesh || !modelGroup.visible || rollTo != null || parts.some((q) => q.mates && q.mates.length)) return;
  const ids = new Set([p.id, ...descendantsOf(parts, p.id).map((q) => q.id)]);
  const tasinan = lastBrushes.filter((b) => ids.has(b.p.id));
  if (!tasinan.length) return;
  const onz = { hepsi: tasinan.length === lastBrushes.length, d: new THREE.Vector3() };
  if (!onz.hepsi) {
    for (const b of tasinan) {
      const m = new THREE.Mesh(b.geo.clone(), b.p.op === 'sub' ? ghostSelMat : matFor(b.p.color, b.p));
      if (b.p.op === 'sub') m.layers.set(1);
      surukGrp.add(m);
    }
    // eski yerinde ikinci kopya görünmesin: parçalar ayrı gövdeyse geri kalan model bir kez onsuz kurulur
    const kalan = modelParts().filter((q) => !ids.has(q.id)), ms = sonKurulumMs;
    if (ms < 600 && kalan.length && kalan[0].op !== 'sub' && tasinan.every((b) => b.p.op !== 'sub')) {
      surukGizli = ids; rebuild(false); sonKurulumMs = Math.max(ms, sonKurulumMs);
    }
    ovl.visible = false;
  }
  surukOnz = onz;
}
function surukKaydir(p) {
  surukOnz.d.set(pos(p.x) - drag.x0, pos(p.y) - drag.y0, pos(p.z) - drag.z0);
  if (surukOnz.hepsi) { modelGroup.position.copy(surukOnz.d); ovl.position.copy(surukOnz.d); } else surukGrp.position.copy(surukOnz.d);
  _yk.t = -1e9;
}
function surukTemizle() {
  surukOnz = null; surukGizli = null;
  modelGroup.position.set(0, 0, 0); ovl.position.set(0, 0, 0); ovl.visible = true; surukGrp.position.set(0, 0, 0);
  surukGrp.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); surukGrp.clear();
}
// yazarken canlı yeniden çizim: hafif modelde hemen; ağır modelde (son kurulum uzun sürdüyse) yazma durunca bir kez
// (her tuşta ağır kurulum telefonu kilitliyordu). Başka her yeniden çizim bekleyen işi iptal eder, sonuç hep en güncel veriyle.
let sonKurulumMs = 0, canliZaman = null;
function rebuildCanli() {
  if (sonKurulumMs < 120) { rebuild(false); return; }
  clearTimeout(canliZaman);
  canliZaman = setTimeout(() => { canliZaman = null; rebuild(false); }, 250);
}
// Art arda gelen işlemler (Geri / İleri, sil, ekle): ağır modelde her dokunuş ayrı kurulum yapıp telefonu kilitliyordu.
// Dokunuşlar biter bitmez tek kurulum yapılır; modeli okuyan her iş önce kurulumTamam() ile güncel modeli alır.
let siraliZaman = null, siraliRefit = false;
function kurulumSirala(refit) {
  if (sonKurulumMs < 120 && siraliZaman == null) { rebuild(refit); return; }
  siraliRefit = siraliRefit || !!refit;
  clearTimeout(siraliZaman);
  siraliZaman = setTimeout(kurulumTamam, 90);
}
function kurulumTamam() { if (siraliZaman != null) { rebuild(siraliRefit); renderPanel(); } }
function rebuild(refit) {
  clearTimeout(canliZaman); canliZaman = null;
  clearTimeout(siraliZaman); siraliZaman = null; siraliRefit = false;
  if (surukOnz) surukTemizle();
  const kurT0 = performance.now();
  try { return rebuild0(refit); } finally { sonKurulumMs = performance.now() - kurT0; }
}
function rebuild0(refit) {
  _yk.t = -1e9;   // model yer değiştirdi: yakın kesme düzlemi eski kutuyla kalırsa modeli keser (içi / beyaz üçgenler görünür)
  const badBefore = mateErr > 1e-2;
  const moved = solveMates();
  if (tab === 'mate' && badBefore !== (mateErr > 1e-2) && !(document.activeElement && document.activeElement.closest && document.activeElement.closest('#tabbody'))) setTimeout(renderPanel, 0);
  try {
    { const sakli = new Set(fircaBellek.values()); ownedGeos.forEach((g) => { if (!sakli.has(g)) g.dispose(); }); }   // önbellektekiler kalır
    ownedGeos = [];
    modelGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    modelGroup.clear();
    modelMesh = null; kapakKur(null); zeminTemizle(); golgeHazir = false;

    const vis = modelParts();
    if (!vis.length) { lastClean = null; lastBrushes = []; refreshOverlays(); modelChanged(); setMsg(parts.length ? 'Tüm parçalar gizli' : '', false); return; }   // boş model: boş çizim alanı

    const useColors = vis.some((p) => p.color);
    let out;
    try {
      out = buildResult(useColors);
    } catch (err) {
      if (!useColors) throw err;
      toast('Renkli birleştirme başarısız oldu; tek renk gösteriliyor');
      out = buildResult(false);
    }
    ownedGeos = out.brushes.map((b) => b.geo);
    lastBrushes = out.brushes;

    const clean = compact(out.result.geometry, useColors);
    if (!clean.attributes.position.count) {
      lastClean = null;
      refreshOverlays(); modelChanged();
      setMsg('Model boş: parçalar birbirini tamamen yok etti.', true);
      return;
    }
    clean.computeBoundingBox();
    lastClean = clean;
    modelChanged();

    let materials = matFor(vis[0].color, vis[0]);
    if (clean.groups.length) {
      const arr = Array.isArray(out.result.material) ? out.result.material : [out.result.material];
      // tek parça (CSG'den geçmemiş fırça): geometrinin kendi yüz grupları tek malzemeye düşer
      if (!Array.isArray(out.result.material)) { clean.clearGroups(); materials = arr[0]; }
      else {
        if (clean.groups.some((g) => g.materialIndex >= arr.length || !arr[g.materialIndex])) throw new Error('renk grupları tutarsız');
        materials = arr;
      }
    }
    modelMesh = new THREE.Mesh(clean, materials);
    modelMesh.castShadow = modelMesh.receiveShadow = settings.gorunum === 'sunum';
    modelGroup.add(modelMesh);
    if (settings.gorunum === 'sunum') sunumGolge(clean.boundingBox);
    kapakKur(clean, materials);
    zeminKur(clean, materials);
    sunumIsitPlanla();
    try { drawThreadLines(vis); } catch (e) { /* kozmetik diş çizilemezse model yine gösterilir */ }

    setMsg(rollTo != null && rollTo < parts.length ? '⏪ Geri sarıldı: ilk ' + rollTo + ' / ' + parts.length + ' adım gösteriliyor (ƒx Değişken → Geçmiş)' : '', false);
    refreshOverlays();
    if (tab === 'link') drawJointAxis();
    if (moved) syncInputs();
    if (first || refit) { fit(clean.boundingBox); first = false; }
  } catch (err) {
    setMsg('Hata: ' + (err && err.message ? err.message : err), true);
  }
}

// kozmetik diş: dişli bölge helis çizgisiyle (dış dişte yüzeyin hemen dışında, iç dişte hemen içinde)
let threadLines = null;
const threadMat = new THREE.LineBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.32 });
/* Kozmetik diş görünüşü: dişli yüzeyin üstüne ince bir kabuk; diş yivleri ışıkla (normal eğilerek) ve dipte gölgeyle verilir, geometri
   modellenmez (model hafif, hacim ve imalat diş yazısından). Yiv sıklığı ekranda pikselden küçülünce düz yüzeye söner (titreme olmaz).
   Kabuk iki uçta pah kadar kısalır (pahlı uç görünsün). Kesit açıkken ve teknik resimde gizlenir. */
let threadShells = null;
const disKabukCache = new Map();
function disKabukMat(base, ic) {
  const key = base.uuid + (ic ? 'i' : 'd');
  let m = disKabukCache.get(key);
  if (m) return m;
  m = base.clone();
  m.side = ic ? THREE.BackSide : THREE.FrontSide;
  m.clippingPlanes = [];
  m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uYon = { value: ic ? -1 : 1 };
    sh.vertexShader = 'attribute float aPh; varying float vPh; varying vec3 vAxV;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n  vPh = aPh; vAxV = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));');
    const ortak = `float dF = fract(vPh); float dW = fwidth(vPh); float dS = 1.0 - smoothstep(0.18, 0.45, dW);
  float dT = abs(dF - 0.5) * 2.0;`;
    sh.fragmentShader = 'uniform float uYon; varying float vPh; varying vec3 vAxV;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n  { ' + ortak + '\n  diffuseColor.rgb *= mix(1.0, 0.62 + 0.38 * smoothstep(0.0, 0.45, dT), dS); }')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  { ' + ortak + '\n  float dK = smoothstep(0.02, 0.14, dT) * smoothstep(1.0, 0.86, dT);\n  normal = normalize(normal + vAxV * (dF < 0.5 ? 1.0 : -1.0) * uYon * 0.9 * dK * dS); }');
  };
  m.customProgramCacheKey = () => 'disKabuk' + (ic ? 'i' : 'd');
  disKabukCache.set(key, m);
  return m;
}
function disKabuk(p, t) {
  const c = (t.d - DIS.dKucukDis(t.d, t.P)) / 2, L = t.y1 - t.y0, kis = L > 4 * c ? c : 0;
  const y0 = t.y0 + kis, y1 = t.y1 - kis, r = t.yan === 'dis' ? t.r * 1.002 + 0.005 : t.r * 0.998 - 0.005;
  const N = Math.max(24, Math.min(96, Math.round(t.r * 8))), pos = [], ph = [], nor = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * 2 * Math.PI, cx = Math.cos(a), sz = Math.sin(a);
    for (const y of [y0, y1]) { pos.push(r * cx, y, r * sz); nor.push(cx, 0, sz); ph.push(y / t.P - i / N); }
  }
  for (let i = 0; i < N; i++) { const a = 2 * i, b = a + 1, c2 = a + 2, d = a + 3; idx.push(a, b, c2, b, d, c2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aPh', new THREE.Float32BufferAttribute(ph, 1));
  g.setIndex(idx);
  let base = matFor(p.color, p); if (Array.isArray(base)) base = base[0];
  const m = new THREE.Mesh(g, disKabukMat(base, t.yan !== 'dis'));
  const eq = disEksQuat(t);
  m.quaternion.copy(partQuat(p)).multiply(eq);
  m.position.copy(toWorld(p, t.eks ? new THREE.Vector3(...t.eks.o) : new THREE.Vector3()));
  m.renderOrder = 1;
  return m;
}
// diş ekseni parçanın ekseni değilse (hazır eleman): +Y'den verilen yöne dönüş
const disEksQuat = (t) => t.eks ? new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...t.eks.ax).normalize()) : new THREE.Quaternion();
function drawThreadLines(vis) {
  threadLines = null; threadShells = null;
  const seg = [], kab = new THREE.Group();
  for (const p of vis) {
    for (const t of DIS.parcaDisleri(p)) {
      try { kab.add(disKabuk(p, t)); } catch (e) { /* görünüş kabuğu kurulamazsa yalnız helis çizgisi */ }
      const r = t.r + (t.yan === 'dis' ? 0.04 : -0.04);
      const eq = disEksQuat(t), eo = t.eks ? new THREE.Vector3(...t.eks.o) : new THREE.Vector3();
      const pts = DIS.helis(r, t.y0, t.y1, t.P).map(([x, y, z]) => toWorld(p, new THREE.Vector3(x, y, z).applyQuaternion(eq).add(eo)));
      for (let i = 1; i < pts.length; i++) seg.push(pts[i - 1], pts[i]);
    }
  }
  if (kab.children.length) { threadShells = kab; modelGroup.add(kab); }
  if (!seg.length) return;
  threadLines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(seg), threadMat);
  threadLines.renderOrder = 3;
  modelGroup.add(threadLines);
}

// Model geometrisi değişti: ona bağlı katmanlar (ağırlık merkezi, benzetim, CNC, montaj, OCCT) eskimesin.
// Model boşaldığında (son parça silindi, hepsi gizlendi, parçalar birbirini yok etti) de çağrılır: eski işaretler ekranda kalmaz.
function modelChanged() {
  rebuildCount++;
  if (typeof ustaRozet === 'function') ustaRozet();
  if (typeof drawWeightMarker === 'function') { if (lastClean) scheduleWeightMarker(); else { clearTimeout(wgtTimer); drawWeightMarker(); } }
  if (simUI && simUI.active) { simUI.invalidate(); if (tab === 'sim') setTimeout(renderPanel, 0); }
  if (camUI && camUI.active) { camUI.invalidate(); if (tab === 'cam') setTimeout(renderPanel, 0); }
  if (typeof cam5UI !== 'undefined' && cam5UI && cam5UI.active) { cam5UI.invalidate(); if (tab === 'cam') setTimeout(renderPanel, 0); }
  if (typeof occtUI !== 'undefined' && occtUI && occtUI.active) { occtUI.invalidate(); if (tab === 'occt') setTimeout(renderPanel, 0); }
  if (asmUI) { const etkin = asmUI.active || !!asmUI.state.py; asmUI.invalidate(); if (etkin && tab === 'asm') setTimeout(renderPanel, 0); }
  if (typeof kalipUI !== 'undefined' && kalipUI) { kalipUI.invalidate(); if (tab === 'kalip') setTimeout(renderPanel, 0); }
}

/* ---- yardımcı nesneler: hayalet (oyuk), seçim, ölçü etiketleri ---- */
let pickMeshes = [];
function disposeOverlay(g) {
  g.traverse((o) => {
    if (o.userData.own && o.geometry) o.geometry.dispose();
    if (o.isSprite) { o.material.map.dispose(); o.material.dispose(); }
  });
  g.clear();
}

function textSprite(text) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  g.font = 'bold 34px system-ui, sans-serif';
  const w = Math.ceil(g.measureText(text).width) + 28;
  c.width = w; c.height = 56;
  g.font = 'bold 34px system-ui, sans-serif';
  g.fillStyle = 'rgba(15,23,42,0.88)';
  g.beginPath(); g.roundRect(0, 0, w, 56, 12); g.fill();
  g.strokeStyle = '#fbbf24'; g.lineWidth = 3; g.beginPath(); g.roundRect(1.5, 1.5, w - 3, 53, 11); g.stroke();
  g.fillStyle = '#fef3c7'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, 29);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, transparent: true, sizeAttenuation: false }));
  s.userData.aspect = w / 56;
  s.renderOrder = 999;
  s.layers.set(1);
  return s;
}

const lenText = (mm) => fmtNum(toUnit(mm, settings.unit), 2) + ' ' + settings.unit;

function addDimLines(group, box) {
  const mn = box.min, mx = box.max;
  const size = box.getSize(new THREE.Vector3());
  const off = Math.max(size.x, size.y, size.z) * 0.12 + 2;
  const tick = off * 0.25;
  const segs = [];
  const labels = [];
  const dim = (a, b, ext, tk, text) => {
    // a-b ölçü çizgisi; ext: a ve b'den çizgiye uzantı; tk: uç çizgisi yönü
    segs.push(a.clone(), b.clone());
    segs.push(a.clone().sub(ext), a.clone());
    segs.push(b.clone().sub(ext), b.clone());
    segs.push(a.clone().addScaledVector(tk, -tick), a.clone().addScaledVector(tk, tick));
    segs.push(b.clone().addScaledVector(tk, -tick), b.clone().addScaledVector(tk, tick));
    labels.push([a.clone().add(b).multiplyScalar(0.5), text]);
  };
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  // X (genişlik): ön-alt kenarın dışında
  dim(V3(mn.x, mn.y, mx.z + off), V3(mx.x, mn.y, mx.z + off), V3(0, 0, off), V3(0, 0, 1), lenText(size.x));
  // Z (derinlik): sağ-alt kenarın dışında
  dim(V3(mx.x + off, mn.y, mn.z), V3(mx.x + off, mn.y, mx.z), V3(off, 0, 0), V3(1, 0, 0), lenText(size.z));
  // Y (yükseklik): sol-ön kenarın dışında
  dim(V3(mn.x - off, mn.y, mx.z), V3(mn.x - off, mx.y, mx.z), V3(-off, 0, 0), V3(1, 0, 0), lenText(size.y));
  const geo = new THREE.BufferGeometry().setFromPoints(segs);
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xfbbf24, depthTest: false, transparent: true }));
  lines.userData.own = true;
  lines.renderOrder = 998;
  lines.layers.set(1);
  group.add(lines);
  for (const [p3, t] of labels) {
    const s = textSprite(t);
    s.position.copy(p3);
    group.add(s);
    labelSprites.push(s);
  }
}

const _secimKenar = new WeakMap();   // geometri → kenar geometrisi (büyük ağda hesap pahalı)
function secimKenari(p, geo) {
  let eg = _secimKenar.get(geo);
  if (eg) return eg;
  const og = p.type === 'tube' ? place(baseGeo(p), p, partHeight(p)) : geo;
  eg = new THREE.EdgesGeometry(og, 30);
  if (og !== geo) og.dispose();
  _secimKenar.set(geo, eg);
  geo.addEventListener('dispose', () => eg.dispose());
  return eg;
}
function refreshOverlays() {
  disposeOverlay(ovl);
  labelSprites.length = 0;
  pickMeshes = [];
  const p0 = cur();
  for (const { p, geo } of lastBrushes) {
    const isSel = hasSel() && p.id === p0.id;
    const isSub = p.op === 'sub' && parts.indexOf(p) > 0;
    let pick;
    if (isSub && (isSel || (!p.aux && settings.gorunum !== 'sunum'))) {   // sunumda oyuk hayaleti yok: yalnız bitmiş parça
      pick = new THREE.Mesh(geo, isSel ? ghostSelMat : ghostMat);
    } else {
      pick = new THREE.Mesh(geo, pickMat);
      pick.visible = false;
    }
    pick.userData.part = p;
    pick.layers.set(1);
    ovl.add(pick);
    pickMeshes.push(pick);
    if (isSel) {
      if (!isSub) {
        const hi = new THREE.Mesh(geo, selMat);
        hi.layers.set(1);
        hi.renderOrder = 5;
        ovl.add(hi);
      }
      // sarı çerçeve: CSG sonucu olan boru için ham dış silindiri kullan (temiz kenarlar)
      // hazır eleman / ağ: yüzlerce iç kenar gövdenin içinden görünüp karmaşa yapıyordu → yalnız görünen kenarlar; kenarlar saklanır
      const outline = new THREE.LineSegments(secimKenari(p, geo), p.type === 'mesh' ? selAgMat : selLineMat);
      outline.renderOrder = 500;
      outline.layers.set(1);
      ovl.add(outline);
    }
  }
  // ölçü etiketleri
  if (settings.dim === 'model' && lastClean) addDimLines(ovl, lastClean.boundingBox);
  else if (settings.dim === 'part' && hasSel()) {
    const b = partBBox(p0.id);
    if (b) addDimLines(ovl, b);
  }
  applySection();
}

function partBBox(id) {
  const e = lastBrushes.find((b) => b.p.id === id);
  if (!e) return null;
  if (!e.geo.boundingBox) e.geo.computeBoundingBox();
  return e.geo.boundingBox;
}

/* ================= Bildirim ================= */
let toastT;
const sonMesajlar = [];   // AI Mühendis "nerede takıldı" için: son uyarı / hata mesajları
function toast(m) {
  sonMesajlar.push({ metin: String(m).slice(0, 300), saniye_once: Date.now() }); if (sonMesajlar.length > 8) sonMesajlar.shift();
  const t = $('toast');
  t.textContent = m;
  t.style.opacity = 1;
  clearTimeout(toastT);
  toastT = setTimeout(() => { t.style.opacity = 0; }, 3800);
}

/* ================= Panel ================= */
const TYPES = ['box', 'cylinder', 'sphere', 'cone', 'tube'];
const COLORS = ['#38bdf8', '#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#6366f1', '#a855f7', '#ec4899', '#f1f5f9', '#94a3b8', '#475569'];
const SNAPS = [0, 1, 5, 10, 50];
const TABS = [['dims', 'Ölçü'], ['param', 'ƒx Değişken'], ['type', 'Tür'], ['pos', 'Konum'], ['rot', 'Döndür'], ['copy', 'Çoğalt'], ['face', 'Yüz'], ['edge', 'Kenar'], ['shell', 'Kabuk'], ['mate', 'Montaj'], ['link', 'Bağ'], ['part', 'Parça'], ['view', 'Görünüm'], ['sheet', 'Resim'], ['anim', 'Hareket'], ['str', 'Dayanım'], ['calc', 'Hesap'], ['wgt', 'Ağırlık'], ['cost', 'Maliyet'], ['mfg', 'Üretim'], ['weld', 'Kaynak'], ['kalip', 'Kalıp'], ['asm', 'Montaj planı'], ['sim', '🔮 Gelecek'], ['fem', '📐 Analiz'], ['cam', '⚙ CNC'], ['occt', '🧱 B-Rep'], ['meka', '⚡ Mekatronik']];

// Geometrinin kaynağı (tarama / yapay zekâ tahmini) ve ölçüm kontrolü özeti: ölçülen ile tahmin edilen ayrı görünsün
const OLCUM_DURUM = { EVIDENCE_PASS: 'kanıt yeterli', REJECTED: 'reddedildi', INDETERMINATE: 'belirsiz', NOT_MEASURED: 'ölçülmüş sayılmaz' };
function kaynakSatiri(p) {
  const satir = (renk, html) => `<div class="lbl" data-kaynak style="flex:1 0 100%;font-size:12.5px;color:${renk}">${html}</div>`;
  if (p.kaynak === 'tahmin') return satir('#fbbf24', '🔮 <b>Tahmini geometri</b> (fotoğraftan, yapay zekâ): ölçüler doğrulanmadı, kumpasla kontrol et.');
  if (p.kaynak !== 'tarama') return '';
  if (p.serbest) {
    const z = p.serbest, sp = z.sapma || {};
    return satir(sp.maxMm <= z.tolMm ? '#86efac' : '#fbbf24', `🧩 Taramadan serbest yüzey (NURBS ${z.kontrol?.[0]}×${z.kontrol?.[1]}, ${z.kirpildi ? 'kırpılmış' : 'kırpılmamış'}, kalınlık ${fmtNum(z.kalinlikMm, 2).replace('.', ',')} mm) · tarama → yüzey en çok ${fmtNum(sp.maxMm, 3).replace('.', ',')} mm (tolerans ${fmtNum(z.tolMm, 3).replace('.', ',')}) · fiziksel doğruluk kanıtı değildir`);
  }
  const o = p.olcum;
  if (!o) return satir('#fbbf24', '📡 Taramadan uyduruldu · ölçüm kontrolü yapılmadı: ölçüler tahmini sayılır.');
  const deg = o.degerler && Object.keys(o.degerler).some((k) => Math.abs((+p[k] || 0) - o.degerler[k]) > 1e-9);
  const sap = o.sapma ? ` · sapma RMS ${fmtNum(o.sapma.rmsMm, 3).replace('.', ',')} / en çok ${fmtNum(o.sapma.maxMm, 3).replace('.', ',')} mm · kapsama %${fmtNum(o.kapsama * 100, 1).replace('.', ',')}` : '';
  const dur = o.durum ? ' · kanıt: <b>' + esc(OLCUM_DURUM[o.durum] || o.durum) + '</b>' : ' · kanıt değerlendirilmedi';
  return satir(o.durum === 'EVIDENCE_PASS' && !deg ? '#86efac' : '#cbd5e1', '📡 Taramadan uyduruldu' + sap + dur + (deg ? ' · <span style="color:#fbbf24">ölçüler sonradan değiştirildi: kontrol bu değerler için geçerli değil</span>' : ''));
}
function fieldsFor(p) {
  switch (p.type) {
    case 'box': return [['Genişlik', 'w'], ['Derinlik', 'l'], ['Yükseklik', 'h'], ['Yuvarlama', 'r'], ['Köşe yarıçapı (dik kenarlar)', 'rv'], ['Pah', 'c'], ['Eğim °', 'tp', 'deg']];
    case 'cylinder': return [['Çap', 'd'], ['Yükseklik', 'h'], ['Yuvarlama', 'r'], ['Pah', 'c'], ['Eğim °', 'tp', 'deg']];
    case 'sphere': return [['Çap', 'd']];
    case 'cone': return [['Alt çap', 'd'], ['Üst çap', 'd2'], ['Yükseklik', 'h'], ['Yuvarlama', 'r'], ['Pah', 'c']];
    case 'tube': return [['Dış çap', 'd'], ['İç çap', 'di'], ['Yükseklik', 'h'], ['Yuvarlama', 'r'], ['Pah', 'c']];
    case 'sketch': if (p.gear) return DISLI_ALAN[p.gt || 'duz'] || DISLI_ALAN.duz;
      return p.mode === 'revolve' ? [['Kenar yuvarlama', 'r'], ['Kenar pah', 'c']] : [['Kalınlık', 'h'], ['Köşe yuvarlama', 'r'], ['Köşe pah', 'c']];
    case 'sweep': {
      const prof = p.prof === 'rect' ? [['Profil genişlik', 'w'], ['Profil kalınlık', 'l']] : p.prof === 'tube' ? [['Dış çap', 'd'], ['İç çap', 'di']] : [['Profil çapı', 'd']];
      const path = p.path === 'helix' ? [['Sarım yarıçapı', 'hr'], ['Adım (1 turda yükselme)', 'pitch'], ['Sarım sayısı', 'turns', 'deg']]
        : p.path === 'poly' ? [['Köşe yarıçapı', 'br']]
        : [['Eğri yarıçapı', 'br'], ['Açı °', 'ang', 'deg'], ['Baştaki düz boy', 's0'], ['Sondaki düz boy', 's1']];
      return [...prof, ...path];
    }
    case 'frame': if (p.fr === 'serbest') return [['Derinlik (ön ile arka düzlem arası, 0 = tek düzlem)', 'fd']];
      return [['Genişlik (dış)', 'fw'], ...(p.fr === 'rect' ? [] : [['Derinlik (dış)', 'fd']]), ['Yükseklik', 'fh'],
      ...(p.fr === 'table' ? [['Alt kuşak yüksekliği (0 = yok)', 'fs']] : []), ...(p.fr === 'shelf' ? [['Raf sayısı', 'fn', 'deg']] : [])];
    case 'sheet': return p.sm === 'tava'
      ? [['Taban boyu X (dış)', 'ta'], ['Taban eni Z (dış)', 'tb'], ['Sac kalınlığı', 'st'], ['İç büküm yarıçapı', 'sr'], ['K faktörü (0–1)', 'sk', 'deg'], ['Flanş açısı ° (90 = dik)', 'tq', 'deg']]
      : [['Sac kalınlığı', 'st'], ['İç büküm yarıçapı', 'sr'], ['Derinlik (en)', 'sw'], ['K faktörü (0–1)', 'sk', 'deg'], ['Başlangıç yönü °', 'sa0', 'deg']];
    case 'loft': return [
      ...(p.ls0 === 'circle' ? [['Alt çap', 'd']] : [['Alt genişlik', 'w'], ['Alt derinlik', 'l']]),
      ...(p.ls1 === 'circle' ? [['Üst çap', 'd2']] : [['Üst genişlik', 'w2'], ['Üst derinlik', 'l2']]),
      ['Yükseklik', 'h'], ['Üst kayma X', 'ox'], ['Üst kayma Z', 'oz'], ['Burulma °', 'tw', 'deg']];
    default: return [];
  }
}

const lenVal = (mm) => fmtIn(toUnit(mm, settings.unit), 3);
const btn = (label, act, on) => `<button data-act="${act}"${on ? ' class="on"' : ''}>${label}</button>`;
const field = (label, key, p, kind = 'len') => {
  const v = typeof p[key] === 'number' && isFinite(p[key]) ? (kind === 'deg' ? fmtIn(p[key], 2) : lenVal(p[key])) : '';
  const eq = p.eq && p.eq[key];   // değişkene bağlı alan: elle değişmez, ƒx sekmesinden
  return `<label class="f"><span>${label}${kind === 'len' ? ' (' + settings.unit + ')' : ''}${eq ? ' <b title="' + esc(eq) + '">ƒ = ' + esc(eq.length > 18 ? eq.slice(0, 17) + '…' : eq) + '</b>' : ''}</span><input type="number" step="any" data-k="${key}" data-u="${kind}" value="${v}"${eq ? ' readonly class="bagli"' : ''}></label>`;
};
const cfield = (label, key, kind = 'len') => {
  const v = kind === 'len' ? lenVal(cp[key]) : fmtIn(cp[key], 2);
  return `<label class="f"><span>${label}${kind === 'len' ? ' (' + settings.unit + ')' : ''}</span><input type="number" step="any" data-c="${key}" data-u="${kind}" value="${v}"></label>`;
};

const partName = (q, i) => q.name || (i + 1) + '. ' + TYPE_LABEL[q.type];

function renderChips() {
  const p = cur();
  $('chips').innerHTML = parts.map((q, i) =>
    `<button class="chip${q.op === 'sub' && i > 0 ? ' sub' : ''}${q.id === p.id && hasSel() ? ' on' : ''}"${q.hidden ? ' style="opacity:.45"' : ''} data-sel="${esc(q.id)}">` +
    `${esc(partName(q, i))}${i > 0 && q.op === 'sub' && !/\(oyuk\)\s*$/i.test(partName(q, i)) ? ' (oyuk)' : ''}${q.hidden ? ' ⊘' : ''}${q.parent != null && !q.aux ? ' 🔗' : ''}${bendWarnings(q).length ? ' ⚠' : ''}</button>`).join('');
}

function renderPanel() {
  const p = cur();
  const idx = parts.indexOf(p);
  renderChips();
  const yetki = window.__cizimYetki;   // ücretsiz sürüm kuralları (hesap/guard.js); yoksa her şey açık
  const kilitli = (k) => !!yetki && !yetki.izin('sekme', k);
  $('tabs').innerHTML = TABS.map(([k, l]) => `<button class="tab${tab === k ? ' on' : ''}" data-act="tab-${k}">${l}${kilitli(k) ? ' 🔒' : ''}</button>`).join('');
  let body = '', hint = '';
  const opBtns = idx > 0 ? btn('Birleştir', 'op-add', p.op === 'add') + btn('Oyuk aç', 'op-sub', p.op === 'sub') : '';
  const snapBtns = SNAPS.map((v) => btn(v === 0 ? 'Yapışma yok' : 'Yapış ' + fmtNum(toUnit(v, settings.unit), 3), 'snap-' + v, settings.snap === v)).join('');

  // seçim kaldırılmışken parçaya ait sekmeler parça verisi göstermez
  if (kilitli(tab)) {
    body = yetki.sekmeKarti(tab);
    hint = 'Ücretsiz sürüm: bu sekme paketle ya da deneme süresinde açılır. Modelin ve projelerin olduğu gibi kalır.';
  } else if (!hasSel() && ['dims', 'type', 'pos', 'rot', 'copy', 'shell', 'part'].includes(tab)) {
    body = parts.length
      ? '<div class="lbl" style="flex:1 0 100%">Seçili parça yok. Modelde bir parçaya ya da yukarıdaki parça listesinden birine dokun.</div>'
      : '<div class="lbl" style="flex:1 0 100%">Model boş. Başlamak için bir şekil ekle (Kutu, Silindir, Küre…) ya da Kroki çiz.</div>';
    hint = parts.length ? 'Boş alana dokununca seçim kaldırılır; diğer sekmeler (Yüz, Kenar, Görünüm, Hesap…) tüm modelle çalışmaya devam eder.' : '';
  } else if (tab === 'type') {
    body = p.type === 'frame'
      ? '<div class="lbl h">İskelet</div>' + [['serbest', '✏ Kendin çiz (çizgi → profil)'], ['table', 'Masa iskeleti'], ['box', 'Kutu çerçeve'], ['shelf', 'Raf / sehpa'], ['rect', 'Pano çerçeve']].map(([k, l]) => btn(l, 'frt-' + k, p.fr === k)).join('') +
        (p.fr === 'serbest' ? saseHtml(p) : '') +
        `<label class="f w2" style="flex:1 0 100%"><span>Profil</span><select data-pf="1">${profilSecenekleri(p)}</select></label>` +
        (acikProfil(PROFILES[p.pf]) ? '<div class="lbl" style="flex:1 0 100%">Açık profil (köşebent, UPN, IPE, lama): kesit standart ölçüde, kök yarıçapları çizilmez; ağırlık standart tablodaki kg/m ile. Uçlar düz kesilir (gönye yok).</div>' : '') +
        '<div class="lbl h">Köşe birleşimi</div>' + btn('Alın (90°)', 'frj-butt', p.fj !== 'miter' || !miterOK(p)) + (miterOK(p) ? btn('Gönye (45°)', 'frj-miter', p.fj === 'miter') : '<div class="lbl" style="flex:1 0 100%">Gönye: kendin çizdiğin şasede, pano ve kutu çerçevede, kare ya da yuvarlak profille yapılır.</div>') +
        cutListHtml(p) + btn('📋 Kesim listesi (CSV)', 'fr-csv') + btn('✂ Kesim optimizasyonu (6 m boylara böl)', 'cut-opt') + opBtns
      : p.type === 'sheet'
      ? '<div class="lbl h">Hazır profil</div>' + [['L', 'L köşebent'], ['U', 'U kanal'], ['Z', 'Z profil'], ['hat', 'Şapka'], ['C', 'C (dudaklı)']].map(([k, l]) => btn(l, 'shp-' + k, p.sh === k && p.sm !== 'tava')).join('') +
        '<div class="lbl h">Flanşlı sac</div>' + btn('▭ Tava / kutu (kenar flanşları)', 'shp-tava', p.sm === 'tava') +
        '<div class="lbl h">Açınım</div>' + btn(p.flat ? '📐 Bükülmüş göster' : '📄 Düz (açınım) göster', 'sh-flat', p.flat) + btn('⬇ Açınım DXF', 'sh-dxf') + sacDelikHtml(p) + abkantHtml(p) + opBtns
      : p.type === 'sweep'
      ? '<div class="lbl h">Profil (kesit şekli)</div>' + btn('Daire', 'prof-circle', p.prof === 'circle') + btn('Dikdörtgen', 'prof-rect', p.prof === 'rect') + btn('Boru (içi boş)', 'prof-tube', p.prof === 'tube') +
        '<div class="lbl h">Yol</div>' + btn('Dirsek / yay', 'path-arc', p.path === 'arc') + btn('Helis (yay, vida)', 'path-helix', p.path === 'helix') + btn('Çok noktalı (boru hattı)', 'path-poly', p.path === 'poly') + opBtns
      : p.type === 'loft'
      ? '<div class="lbl h">Alt şekil</div>' + btn('Dikdörtgen', 'ls0-rect', p.ls0 !== 'circle') + btn('Daire', 'ls0-circle', p.ls0 === 'circle') +
        '<div class="lbl h">Üst şekil</div>' + btn('Dikdörtgen', 'ls1-rect', p.ls1 !== 'circle') + btn('Daire', 'ls1-circle', p.ls1 === 'circle') + opBtns
      : p.type === 'mesh'
      ? opBtns
      : p.type === 'sketch'
      ? btn('✎ Krokiyi düzenle', 'sketch-edit') + opBtns
      : TYPES.map((t) => btn(TYPE_LABEL[t], 'type-' + t, p.type === t)).join('') + opBtns;
    hint = 'Seçili parçanın türü' + (idx > 0 ? ' ve birleştirme / oyuk durumu' : '');
  } else if (tab === 'pos') {
    body = field('X (sağ-sol)', 'x', p) + field('Y (alt)', 'y', p) + field('Z (ön-arka)', 'z', p) +
      btn('✋ Parmakla taşı: ' + (settings.move ? 'AÇIK' : 'kapalı'), 'move', settings.move) +
      btn('Yer düzlemi', 'drag-floor', settings.drag === 'floor') + btn('Dikey düzlem', 'drag-wall', settings.drag === 'wall') + btn('⬍ Sadece yukarı-aşağı', 'drag-up', settings.drag === 'up') +
      snapBtns;
    hint = 'Y parçanın alt yüzüdür. Taşı açıkken seçili parçayı sürükle; kapalıyken sahne döner. Yukarı-aşağı çekmek için "Sadece yukarı-aşağı" seç.';
  } else if (tab === 'rot') {
    body = field('X°', 'rx', p, 'deg') + field('Y°', 'ry', p, 'deg') + field('Z°', 'rz', p, 'deg');
    hint = 'Derece; parçanın alt orta noktası etrafında döner.';
  } else if (tab === 'copy') {
    if (!cp.touched) { const b = partBBox(p.id); if (b) cp.dx = Math.round(b.getSize(new THREE.Vector3()).x + 10); }
    body = btn('Kopyala', 'copy-dup') + btn('Ayna X', 'copy-mx') + btn('Ayna Z', 'copy-mz') +
      '<div class="lbl" style="flex:1 0 100%">Doğrusal dizi</div>' +
      cfield('Kopya sayısı', 'n', 'num') + cfield('Aralık X', 'dx') + cfield('Aralık Y', 'dy') + cfield('Aralık Z', 'dz') +
      btn('Doğrusal dizi yap', 'copy-lin') +
      '<div class="lbl" style="flex:1 0 100%">Dairesel dizi (1. parçanın ortası etrafında)</div>' +
      cfield('Toplam adet', 'cn', 'num') + cfield('Açı°', 'ang', 'num') + btn('Dairesel dizi yap', 'copy-circ');
    hint = 'Ayna: 1. parçanın orta düzlemine göre. Seçili parçanın kopyaları eklenir.';
  } else if (tab === 'face') {
    if (!face) {
      body = '<div class="lbl" style="flex:1 0 100%">Modelde bir yüze dokun.</div>';
      hint = 'Dokunduğun yüz sarı renkte işaretlenir; delik, çıkıntı ya da kroki o yüze dik oluşur.';
    } else if (cp.fmode === 'lib') {
      body = btn('Basit delik / çıkıntı', 'fmode-basic') + btn('🔩 Delik sihirbazı', 'fmode-hw') + btn('🧰 Standart parça', 'fmode-lib', true) + btn('▭ Kanal / slot', 'fmode-kanal', cp.fmode === 'kanal') + btn('📐 Kaburga', 'fmode-kaburga', cp.fmode === 'kaburga') + stdPartHtml() +
        btn('⬇ Parçayı ekle', 'face-std');
      hint = 'Parça dokunduğun yüze oturur (vida başı yüzeyde, gövdesi içeri). Yakında delik varsa parça deliğin eksenine ortalanır. Ölçüler ISO 4762, ISO 4032, ISO 7089 ve rulman ana ölçülerinden (ISO 15); rulman sadeleştirilmiş halkadır.';
    } else if (cp.fmode === 'kaburga') {
      body = btn('Basit delik / çıkıntı', 'fmode-basic') + btn('🔩 Delik sihirbazı', 'fmode-hw') + btn('🧰 Standart parça', 'fmode-lib') + btn('▭ Kanal / slot', 'fmode-kanal') + btn('📐 Kaburga', 'fmode-kaburga', true) + kaburgaHtml();
      hint = 'Kaburga (nervür): iki dik yüzün (ör. taban ve duvar) iç köşesine üçgen takviye. Önce tabana, sonra duvara dokun; kaburga dokunduğun yerde köşe boyunca ortalanır.';
    } else if (cp.fmode === 'kanal') {
      body = btn('Basit delik / çıkıntı', 'fmode-basic') + btn('🔩 Delik sihirbazı', 'fmode-hw') + btn('🧰 Standart parça', 'fmode-lib') + btn('▭ Kanal / slot', 'fmode-kanal', true) + btn('📐 Kaburga', 'fmode-kaburga', cp.fmode === 'kaburga') + kanalHtml();
      hint = cp.knTur === 'kama-mil' ? 'Milin üstünde kanalın ortası olacak yere dokun: kanal oraya, mil eksenine paralel açılır. Ölçüler DIN 6885-1 (A biçimi, parmak freze).'
        : cp.knTur === 'kama-gobek' ? 'Deliğin iç yüzeyine, kanalın olacağı yöne dokun: kanal delik boyunca boydan boya açılır (DIN 6885-1, broş / kama kanalı tezgâhı).'
        : 'Kanal dokunduğun yüze dik açılır; ortası dokunduğun noktadır. Yön, kanalın boyunun hangi eksene paralel olacağıdır (yüze yatırılır). Uzun delik genişliği ISO 273 geçiş deliğidir.';
    } else if (cp.fmode === 'hw') {
      body = btn('Basit delik / çıkıntı', 'fmode-basic') + btn('🔩 Delik sihirbazı', 'fmode-hw', true) + btn('🧰 Standart parça', 'fmode-lib') + btn('▭ Kanal / slot', 'fmode-kanal', cp.fmode === 'kanal') + btn('📐 Kaburga', 'fmode-kaburga', cp.fmode === 'kaburga') + holeWizardHtml() +
        '<div class="lbl" style="flex:1 0 100%">Desen</div>' +
        btn('Tek', 'pat-single', cp.pat === 'single') + btn('Izgara', 'pat-grid', cp.pat === 'grid') + btn('Daire', 'pat-circ', cp.pat === 'circ') +
        (cp.pat === 'grid' ? cfield('Sütun', 'px', 'num') + cfield('Satır', 'py', 'num') + cfield('Aralık 1', 'sx') + cfield('Aralık 2', 'sy') : '') +
        (cp.pat === 'circ' ? daireDesenHtml() : '') +
        btn('⬇ Delik aç (sihirbaz)', 'face-hw');
      hint = 'Ölçüler ISO tablolarından gelir (diş adımı ISO 261, geçiş deliği ISO 273, havşa ISO 15065 / ISO 10642, kademe ASME B18.3.1M). Diş modelde helis olarak çizilmez: delik matkap çapında açılır, diş bilgisi deliğe yazılır (SolidWorks\'teki gibi işaretli delik).';
    } else {
      body = btn('Basit delik / çıkıntı', 'fmode-basic', true) + btn('🔩 Delik sihirbazı', 'fmode-hw') + btn('🧰 Standart parça', 'fmode-lib') + btn('▭ Kanal / slot', 'fmode-kanal', cp.fmode === 'kanal') + btn('📐 Kaburga', 'fmode-kaburga', cp.fmode === 'kaburga') +
        btn('○ Yuvarlak', 'fshape-round', cp.shape === 'round') + btn('□ Kare', 'fshape-square', cp.shape === 'square') +
        (cp.shape === 'round' ? cfield('Çap', 'fd') : cfield('Genişlik', 'fw') + cfield('Derinlik (yatay)', 'fl')) +
        cfield('Derinlik / yükseklik', 'depth') +
        '<div class="lbl" style="flex:1 0 100%">Desen (delik / çıkıntı için)</div>' +
        btn('Tek', 'pat-single', cp.pat === 'single') + btn('Izgara', 'pat-grid', cp.pat === 'grid') + btn('Daire', 'pat-circ', cp.pat === 'circ') +
        (cp.pat === 'grid' ? cfield('Sütun', 'px', 'num') + cfield('Satır', 'py', 'num') + cfield('Aralık 1', 'sx') + cfield('Aralık 2', 'sy') : '') +
        (cp.pat === 'circ' ? daireDesenHtml() : '') +
        btn('⬇ Delik aç', 'face-hole') + btn('⬆ Çıkıntı ekle', 'face-boss') +
        '<div class="lbl" style="flex:1 0 100%">Bu yüze kroki çiz (kalınlık = derinlik / yükseklik)</div>' +
        btn('✎ Kroki → oyuk', 'face-sk-cut') + btn('✎ Kroki → çıkıntı', 'face-sk-boss');
      hint = 'Delik / çıkıntı dokunduğun noktada oluşur. Dairesel desende merkez yuvarlak yüzün ekseni (ya da yüzün ortası) olur; flanşta deliği değil flanşın yüzüne dokunman yeter. Sonra Konum sekmesinden ince ayar yapabilirsin.';
    }
  } else if (tab === 'edge') {
    if (edgeBusy) {
      body = '<div class="lbl" style="flex:1 0 100%">⏳ Hesaplanıyor… (ilk seferde katı modelleme çekirdeği yüklenir)</div>';
    } else if (!edgeSels.length) {
      body = '<div class="lbl" style="flex:1 0 100%">' + (edgeG && edgeG.rev === rebuildCount ? edgeG.edges.length + ' kenar gösteriliyor (mavi). İşlenecek kenara dokun.' : 'Herhangi bir parçanın kenarına dokun (birden çok kenar seçebilirsin).') + '</div>';
    } else {
      body = '<div class="lbl" style="flex:1 0 100%">' + edgeSels.length + ' kenar seçili (aynı kenara tekrar dokunursan kalkar)</div>' +
        cfield('Ölçü (pah boyu / yarıçap)', 'es') + btn('◣ Pah kır', 'edge-chamfer') + btn('◜ Yuvarla', 'edge-fillet') + btn('Seçimi temizle', 'edge-clear') +
        (edgeSels.length===1 && edgeG && edgeG.rev===rebuildCount && modelParts().length===1 && edgeRefEligible(modelParts()[0]) ? btn('Kenar ölçüsünü resme ekle', 'edge-sheet-ref') : '');
    }
    hint = 'Her şekilde çalışır: kutu, silindir, koni, boru, kroki, iskelet, sac, içe aktarılan katı. Dokunduğun parça ve ona değen parçalar (oyuklar dahil) gerçek katı olarak işlenir; delik ağzı gibi oyukla oluşan kenarlar da seçilebilir. Sonuç bu parçaların yerine tek parça olur (Geri al ile döner). Eğri yüzü üçgen ağdan gelen parçada (süpürme, loft) kenar küçük parçalara bölünmüş olabilir.';
  } else if (tab === 'shell') {
    const el = shellEligible(p);
    body = (el ? cfield('Duvar kalınlığı', 'wall') + btn('Üst açık: ' + (cp.openTop ? 'evet' : 'hayır'), 'shell-top', cp.openTop) + btn('Alt açık: ' + (cp.openBot ? 'evet' : 'hayır'), 'shell-bot', cp.openBot) + btn('🥚 Kabuk yap', 'shell-do')
      : '<div class="lbl" style="flex:1 0 100%">Seçili parça kabuk yapılamaz.</div>');
    hint = el ? 'Seçili parçanın içini boşaltır (iç hacim oyuk parça olarak eklenir; Parça listesinden silersen geri gelir). Kutu, silindir ve küre için; yuvarlama / pah / eğim olmamalı.'
      : 'Kabuk: düz kutu, düz silindir ve küre için. Parçayı üstteki listeden seç.';
  } else if (tab === 'mate') {
    const nm = (m) => { const q = m && parts.find((x) => x.id === m.id); return q ? partName(q, parts.indexOf(q)) : ''; };
    const MT = [['coinc', 'Çakışık'], ['dist', 'Mesafe'], ['par', 'Paralel'], ['ang', 'Açı'], ['conc', 'Eş merkezli']];
    body = '<div class="lbl h">Kalıcı eşleşme türü</div>' + MT.map(([k, l]) => btn(l, 'mt-' + k, cp.mtype === k)).join('') +
      (cp.mtype === 'dist' ? cfield('Mesafe', 'mval') : '') + (cp.mtype === 'ang' ? cfield('Açı °', 'mang', 'deg') : '') +
      (['coinc', 'dist', 'par'].includes(cp.mtype) ? btn('Yön: ' + (cp.mflip ? 'aynı yöne bakar' : 'karşılıklı (yüz yüze)'), 'mt-flip', cp.mflip) : '') +
      '<div class="lbl" style="flex:1 0 100%">1) Hareket edecek parçanın ' + (cp.mtype === 'conc' ? 'yuvarlak yüzüne' : 'yüzüne') + ' dokun' + (mate.a ? ' ✓ ' + esc(nm(mate.a)) : '') + '</div>' +
      '<div class="lbl" style="flex:1 0 100%">2) Bağlanacağı parçanın ' + (cp.mtype === 'conc' ? 'yuvarlak yüzüne / deliğine' : 'yüzüne') + ' dokun' + (mate.b ? ' ✓ ' + esc(nm(mate.b)) : '') + '</div>' +
      btn('➕ Kalıcı eşleşme ekle', 'mate-add') + btn('Seçimi sıfırla', 'mate-reset');
    const all = [];
    parts.forEach((A) => (A.mates || []).forEach((m, i) => all.push([A, m, i])));
    body += '<div class="lbl h">Eşleşmeler (' + all.length + ')</div>';
    const TN = Object.fromEntries(MT);
    for (const [A, m, i] of all) {
      const B = parts.find((x) => x.id === m.b);
      const val = m.t === 'dist' ? `<input type="number" step="any" data-mv="${A.id},${i}" data-u="len" value="${lenVal(m.v)}" style="width:80px;flex:0 0 80px">`
        : m.t === 'ang' ? `<input type="number" step="any" data-mv="${A.id},${i}" data-u="deg" value="${fmtIn(m.v, 2)}" style="width:70px;flex:0 0 70px">` : '';
      body += `<div style="flex:1 0 100%;display:flex;gap:5px;align-items:center;font-size:13px;padding:2px 0"><span style="flex:1">${esc(partName(A, parts.indexOf(A)))} → ${B ? esc(partName(B, parts.indexOf(B))) : '?'}: <b>${TN[m.t]}</b>${m.flip ? ' (aynı yön)' : ''}</span>${val}<button data-act="mdel-${A.id}-${i}" class="danger" style="flex:0 0 auto;padding:8px 10px">Sil</button></div>`;
    }
    if (mateErr > 1e-2) body += '<div class="lbl" style="flex:1 0 100%;color:#f87171">⚠ Eşleşmeler birlikte sağlanamıyor (çelişki var). Son eklenen eşleşmeyi sil.</div>';
    body += '<div class="lbl h">Tek seferlik oturtma</div>' + cfield('Boşluk', 'mgap') + cfield('Yüz çevresinde döndür°', 'mrot', 'deg') +
      btn('Yüz merkezleri: ' + (cp.mcenter ? 'hizala' : 'dokunulan nokta'), 'mate-center', cp.mcenter) + btn('🔗 Yüzü yüze oturt (bir kez)', 'mate-do');
    hint = 'Kalıcı eşleşme: 1. parça, 2. parçaya bağlı kalır; 2. parçayı taşıyınca 1. parça da gelir, 1. parçayı sürüklersen sadece serbest kalan yönde kayar. Çakışık: yüzler yüz yüze aynı düzlemde. Eş merkezli: mil ile delik / boru aynı eksende (parçaların dikey ekseni). Geri al ile döner.';
  } else if (tab === 'link') {
    const cand = parts.filter((q) => q.id !== p.id && !q.aux && !wouldCycle(parts, p.id, q.id));
    const J = p.joint || { type: 'fixed' };
    const kids = parts.filter((q) => q.parent === p.id && !q.aux);
    body = `<label class="f w2" style="flex:1 0 100%"><span>Bağlı olduğu üst parça</span><select data-link="parent"><option value="">— bağsız —</option>` +
      cand.map((q) => `<option value="${esc(q.id)}"${p.parent === q.id ? ' selected' : ''}>${esc(partName(q, parts.indexOf(q)))}</option>`).join('') + `</select></label>`;
    if (p.parent != null) {
      body += btn('Sabit', 'jt-fixed', J.type === 'fixed') + btn('Menteşe (döner)', 'jt-hinge', J.type === 'hinge') + btn('Kayar', 'jt-slide', J.type === 'slide');
      if (J.type !== 'fixed') {
        const isH = J.type === 'hinge';
        const R = isH ? 180 : Math.max(50, lastClean && lastClean.boundingBox ? lastClean.boundingBox.getSize(new THREE.Vector3()).length() : 100);
        body += '<div class="lbl" style="flex:1 0 100%">Eksen (üst parçanın ekseni)</div>' +
          btn('X', 'jx-x', J.axis === 'x') + btn('Y', 'jx-y', J.axis === 'y') + btn('Z', 'jx-z', J.axis === 'z') +
          btn(linkPick ? '📍 Modele dokun…' : '📍 Eksen noktasını seç', 'jpick', linkPick) +
          `<label class="f w2" style="flex:1 0 100%"><span data-jl>${isH ? 'Açı' : 'Kayma'}: ${esc(isH ? fmtNum(Number(J.val) || 0, 1) + '°' : lenText(Number(J.val) || 0))}</span>` +
          `<input type="range" data-j="val" min="${-R}" max="${R}" step="${isH ? 1 : R / 200}" value="${esc(Number(J.val) || 0)}"></label>` +
          btn('Başlangıca dön', 'jreset');
      }
      body += btn('Bağı kaldır', 'j-unlink');
    }
    if (kids.length) body += `<div class="lbl" style="flex:1 0 100%">Bu parçaya bağlı: ${kids.map((q) => esc(partName(q, parts.indexOf(q)))).join(', ')}</div>`;
    hint = 'Üst parça taşınınca ya da döndürülünce bu parça da onunla birlikte gelir. Menteşe: seçilen eksen etrafında döner; Kayar: eksen boyunca kayar (sarı çizgi eksendir, "Eksen noktasını seç" ile modelde bir noktaya dokunarak menteşe yerini belirle). Delikler, bağlı oldukları parçayla birlikte gider.';
    drawJointAxis();
  } else if (tab === 'sheet') {
    const dsel = (key, label, opts, cur) => `<label class="f w2"><span>${label}</span><select data-dc="${key}">` +
      opts.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(t)}</option>`).join('') + '</select></label>';
    const book=savedBook();
    body = '<div class="lbl h">Paftalar</div>' +
      book.pages.map((_,i)=>btn(String(i+1),'sheet-page-'+i,i===book.active)).join('') +
      (book.pages.length<PAFTA_LIMIT?btn('Pafta ekle','sheet-add'):'') +
      (book.pages.length>1?btn('Seçili paftayı sil','sheet-delete'):'') +
      dsel('sheetMode','Pafta görünüşü',[['normal','Genel görünüş'],['cut','Kesit görünüşü']],drawCfg.sheetMode) +
      btn('📐 Teknik resim oluştur', 'sheet-make') +
      '<div class="lbl" style="flex:1 0 100%">Ön, yan, üst ve izometrik görünüş; ölçek ve genel ölçüler.</div>' +
      dsel('kagit', 'Kâğıt boyutu', Object.keys(KAGITLAR).reverse().map(k => [k,k]), drawCfg.kagit) +
      dsel('yon', 'Kâğıt yönü', [['yatay','Yatay'],['dikey','Dikey']], drawCfg.yon) +
      dsel('antet','Antet şablonu',[['temel','Temel antet'],['kimlik','Kimlik anteti']],drawCfg.antet) +
      (drawCfg.antet==='kimlik'? [['cizimNo','Çizim numarası'],['revizyon','Revizyon'],['cizen','Çizen']].map(([k,label])=>
        '<label class="f w2"><span>'+label+'</span><input type="text" maxlength="48" data-antet="'+k+'" value="'+esc(drawCfg[k])+'"></label>').join('') : '') +
      dsel('cutAxis', 'Kesit ekseni', [['auto','Model kesiti / X'],['x','X ekseni'],['y','Y ekseni'],['z','Z ekseni'],['oblique','Eğik düşey kesit'],['step','Kademeli kesit (2 düzlem)']], drawCfg.cutAxis) +
      (drawCfg.cutAxis !== 'auto' ? dsel('cutDir', 'Kesite bakış', [['plus','Pozitif taraftan'],['minus','Negatif taraftan']], drawCfg.cutDir) +
      '<label class="f w2"><span>Kesit konumu (%)</span><input type="number" min="1" max="99" step="1" data-cutpct="1" value="' + drawCfg.cutPct + '"></label>' : '') +
      (drawCfg.cutAxis === 'oblique' ? '<label class="f w2"><span>Kesit açısı (°)</span><input type="number" min="0" max="180" step="1" data-cutangle="1" value="' + drawCfg.cutAngle + '"></label>' : '') +
      (drawCfg.cutAxis === 'step' ? '<label class="f w2"><span>İkinci kesit konumu (%)</span><input type="number" min="1" max="99" step="1" data-cutpct2="1" value="' + drawCfg.cutPct2 + '"></label>' +
      '<label class="f w2"><span>Kademe X konumu (%)</span><input type="number" min="1" max="99" step="1" data-cutsplit="1" value="' + drawCfg.cutSplit + '"></label>' : '') +
      dsel('detailView', 'Detay görünüşü', [['off','Kapalı'],['front','Önden'],['side','Sağdan'],['top','Üstten']], drawCfg.detailView) +
      (drawCfg.detailView !== 'off' ?
      '<label class="f w2"><span>Detay yatay merkez (%)</span><input type="number" min="0" max="100" step="1" data-detailnum="detailX" value="' + drawCfg.detailX + '"></label>' +
      '<label class="f w2"><span>Detay dikey merkez (%)</span><input type="number" min="0" max="100" step="1" data-detailnum="detailY" value="' + drawCfg.detailY + '"></label>' +
      '<label class="f w2"><span>Detay yarıçapı (%)</span><input type="number" min="5" max="40" step="1" data-detailnum="detailR" value="' + drawCfg.detailR + '"></label>' +
      dsel('detailFactor','Detay büyütme', [2,3,4,5].map(n=>[n,n+'×']),drawCfg.detailFactor) +
      '<div class="lbl" style="flex:1 0 100%">Detay merkezi görünüşün sol üstünden yüzdeyle, yarıçapı kısa kenarın yüzdesiyle belirlenir. Detay, izometrik görünüş yerine çizilir.</div>' : '') +
      dsel('auxOn','Yardımcı görünüş', [['off','Kapalı'],['on','Açık']],drawCfg.auxOn?'on':'off') +
      (drawCfg.auxOn ? '<label class="f w2"><span>Yardımcı yatay açı (°)</span><input type="number" min="0" max="360" step="1" data-auxnum="auxAz" value="' + drawCfg.auxAz + '"></label>' +
      '<label class="f w2"><span>Yardımcı düşey açı (°)</span><input type="number" min="-90" max="90" step="1" data-auxnum="auxEl" value="' + drawCfg.auxEl + '"></label>' +
      '<div class="lbl" style="flex:1 0 100%">Yardımcı görünüş +Z yönünden +X yönüne yatay açı ve +Y yönüne yükselme açısıyla dik izdüşüm oluşturur. Kesit veya detay önceliklidir.</div>' : '') +
      dsel('tol', 'Genel tolerans (ISO 2768-1)', [['', 'yazma'], ...Object.entries(TK.GENEL_TOL_SINIF).map(([k, v]) => [k, 'ISO 2768-' + k + ' · ' + v])], drawCfg.tol) +
      dsel('ra', 'Genel yüzey pürüzlülüğü', [[0, 'yazma'], ...TK.RA.map((r) => [r, 'Ra ' + String(r).replace('.', ',') + ' µm (' + TK.nSinifi(r) + ')'])], drawCfg.ra) +
      btn('Parça listesi: ' + (drawCfg.bom ? 'açık' : 'kapalı'), 'dc-bom', drawCfg.bom) + btn('Delik tablosu: ' + (drawCfg.delik ? 'açık' : 'kapalı'), 'dc-delik', drawCfg.delik) +
      '<div class="lbl h">Referans ölçüleri</div>' +
      '<div class="lbl" style="flex:1 0 100%">Temel parça için nominal referans seç. Kenar sekmesinden tek düz kutu, silindir veya boruda gerçek kenar ölçüsünü ekleyebilirsin. Parantez içindeki ölçüler referanstır.</div>' +
      (hasSel() ? refKeys(p).map(k => btn(refLabel(k), 'dc-ref-add-' + k, drawCfg.refs.some(r => r.id === p.id && r.type === p.type && r.kind === k))).join('') : '') +
      drawCfg.refs.map((r,i) => '<div style="flex:1 0 100%;display:flex;align-items:center;gap:6px"><span style="flex:1">#' + r.id + ' · ' + refEntryLabel(r) + '</span>' + (edgeRadiusOption(r) ? btn(r.rad ? 'R → Ø' : 'Ø → R', 'dc-ref-rad-' + i) : '') + btn('Sil', 'dc-ref-del-' + i) + '</div>').join('') +
      '<div class="lbl" style="flex:1 0 100%">Deliğe geçme toleransı (ör. H7) vermek için deliği seç → Ölçü sekmesi. Delik sihirbazıyla açılan deliklerde diş, kademe ve havşa resme yazılır.</div>' +
      (weldPlan && (weldPlan.welds || []).some((w) => w.status === 'approved') ? btn('Kaynak sembolleri: ' + (weldPlan.symbols !== false ? 'açık' : 'kapalı'), 'wd-sym', weldPlan.symbols !== false) + '<div class="lbl" style="flex:1 0 100%">Onaylı kaynaklar (Kaynak sekmesi) resimde ISO 2553 sembolüyle gösterilir: a = boğaz kalınlığı (girilmediyse a?), uzunluk, ○ çepeçevre, kuyrukta yöntem no ve kaynak harfi.</div>' : '');
    hint = 'Resim PNG ya da PDF olarak indirilir. Birim: ' + settings.unit + ' (Görünüm sekmesinden değiştirilir).';
  } else if (tab === 'anim') {
    const ds = animDrivers();
    if (!ds.length) {
      body = '<div class="lbl" style="flex:1 0 100%">Hareket ettirilecek bir şey yok. Önce <b>Bağ</b> sekmesinde menteşe / kayar eklem ya da <b>Montaj</b> sekmesinde mesafe / açı eşleşmesi ekle.</div>';
    } else {
      body = '<div class="lbl h">Hareket edecekler (dokun = aç / kapat)</div>';
      for (const d of ds) {
        const st = anim.cfg[d.key] || (anim.cfg[d.key] = { on: true, from: d.cur, to: d.def });
        body += `<div style="flex:1 0 100%;display:flex;gap:5px;align-items:flex-end">` +
          `<button data-act="an-tog-${d.key}"${st.on ? ' class="on"' : ''} style="flex:2;text-align:left;padding-left:8px">${st.on ? '✓ ' : ''}${esc(d.label)}</button>` +
          `<label class="f"><span>Baş (${d.unit})</span><input type="number" step="any" data-an="${d.key},from" value="${fmtIn(d.unit === '°' ? st.from : toUnit(st.from, settings.unit), 2)}"></label>` +
          `<label class="f"><span>Son (${d.unit})</span><input type="number" step="any" data-an="${d.key},to" value="${fmtIn(d.unit === '°' ? st.to : toUnit(st.to, settings.unit), 2)}"></label></div>`;
      }
      body += '<div class="lbl h">Oynatma</div>' + cfield('Süre (sn)', 'adur', 'deg') +
        btn('Git-gel', 'an-m-pp', anim.mode === 'pp') + btn('Tek yön', 'an-m-once', anim.mode === 'once') + btn('Sürekli döngü', 'an-m-loop', anim.mode === 'loop') +
        (anim.playing ? btn('⏹ Durdur', 'an-stop', true) : btn('▶ Oynat', 'an-play')) +
        btn(anim.rec ? '⏺ Kaydediliyor…' : '🎬 Video kaydet (1 tur)', 'an-rec', !!anim.rec) + btn('↺ Başa al', 'an-reset');
    }
    body += mechPanel();
    hint = 'Hareket etüdü: eklemler ve mesafe / açı eşleşmeleri baştan sona yumuşakça oynar; bağlı parçalar eşleşmelerle birlikte gelir. Video, ekrandaki görünümden WebM olarak kaydedilir (kamerayı önce istediğin açıya getir).';
  } else if (tab === 'str') {
    body = strengthPanel(p);
    hint = 'Hesaplar temel kiriş ve büküm formülleridir (el hesabı): ön kontrol içindir, gerçek sonlu eleman analizi (FEA) değildir. Malzeme değerleri tipik değerlerdir; insan güvenliği ya da yük taşıyan önemli parçalarda bir mühendise onaylat.';
  } else if (tab === 'calc') {
    const mat = MATERIALS.find((m) => m.id === settings.mat) || MATERIALS[0];
    body = '<div class="lbl h">Malzeme</div>' + MATERIALS.map((m) => btn(m.name, 'mat-' + m.id, m.id === mat.id)).join('') +
      '<div class="lbl h">Sonuçlar</div>';
    if (!lastClean || !lastClean.attributes.position.count) {
      body += '<div class="lbl" style="flex:1 0 100%">Önce bir model olmalı.</div>';
    } else {
      const mp = meshProps(lastClean.attributes.position.array);
      const g = massGrams(mp.volume, mat.rho);
      const sz = lastClean.boundingBox.getSize(new THREE.Vector3());
      const row = (k, v) => `<div style="flex:1 0 100%;display:flex;justify-content:space-between;padding:5px 12px;border-top:1px solid #1e293b;font-size:14px"><span style="color:#94a3b8">${k}</span><b>${v}</b></div>`;
      body += row('Hacim', fmtNum(mp.volume / 1000, 2) + ' cm³') +
        row('Yüzey alanı', fmtNum(mp.area / 100, 2) + ' cm²') +
        row('Ağırlık (' + mat.name + ')', g >= 1000 ? fmtNum(g / 1000, 3) + ' kg' : fmtNum(g, 1) + ' g') +
        row('Ağırlık merkezi', mp.centroid ? 'X ' + fmtNum(toUnit(mp.centroid[0], settings.unit), 1) + '  Y ' + fmtNum(toUnit(mp.centroid[1], settings.unit), 1) + '  Z ' + fmtNum(toUnit(mp.centroid[2], settings.unit), 1) : '-') +
        row('Genel ölçü', lenText(sz.x) + ' × ' + lenText(sz.z) + ' × ' + lenText(sz.y));
    }
    body += '<div class="lbl h">Ağırlık ve maliyet</div>' + btn('⚖ Parça parça ağırlık, ağırlık merkezi, denge, kaldırma', 'wg-go') + btn('₺ Üretim maliyeti (hammadde, işçilik, makine, adet)', 'cs-go') + btn('📋 İş emri PDF (parça listesi, işlem sırası, kesim listesi, kontrol)', 'is-emri') + btn('🧩 Montaj sırası ve patlatılmış görünüm', 'as-go-tab') + btn('🔮 Geleceğimi göster (sanal dayanım, titreşim, sıcaklık, ömür testi)', 'sm-go-tab') + btn('⚙ CNC freze: takım yolu ve G-kodu', 'cn-go-tab') + btn('🧱 B-Rep (OCCT): hassas boolean, yuvarlama, STEP / IGES', 'oc-go-tab') + btn('📐 Mühendislik analizi: statik, modal, ısı, burkulma', 'fm-go-tab') +
      '<div class="lbl h">Üretim</div>' + btn('🏭 Üretimi analiz et (çakışma, montaj, kaynak, 🧐 usta gözü)', 'mfg-go') + btn('✂ Akıllı kesim optimizasyonu (profil boy / fire / maliyet)', 'cut-opt') +
      '<div class="lbl h">Dışa aktar</div>' + btn('📋 Parça listesi (CSV)', 'bom-csv') + btn('📐 DXF (ön / yan / üst)', 'dxf-out') +
      btn('🧊 STEP (SolidWorks, Fusion, FreeCAD)', 'step-out') + btn('🖨 3MF (3B yazıcı)', 'mf-out');
    hint = 'STEP yüzeyli (üçgen yüzlü) katı olarak yazılır: CAD programında açılır, ölçülür, montaja eklenir; ama yüzleri düzgün eğri değil, parametrik özellik ağacı yoktur. Kapalı olmayan modeller yüzey olarak gider. 3MF, Cura / PrusaSlicer / Bambu Studio içindir. Ağırlık tam dolu (içi dolu) katı için hesaplanır; 3B yazıcıda dolgu oranı ve duvar kalınlığı gerçek ağırlığı düşürür. DXF: AutoCAD, FreeCAD gibi programlarda açılır; gizli çizgiler ayrı katmandadır.';
  } else if (tab === 'cost') {
    body = costUI.html();
    hint = 'Maliyet: miktarlar ve süreler modelden hesaplanır, FİYATLARI SEN GİRERSİN (uygulama piyasa fiyatı kullanmaz). Fiyatlar ve saat ücretleri bu cihazda saklanır, her projede kullanılır. Malzemeyi parça başına Ağırlık ya da Dayanım sekmesinden seç; kaynak süresi Kaynak sekmesindeki onaylı plandan gelir.';
  } else if (tab === 'meka') {
    body = mekaUI.html();
    hint = 'Mekatronik Mühendisliği (1. aşama): eksen tahriki (motor + bilyalı vida), rulman ömrü (ISO 281) ve pnömatik silindir (ISO 15552 / 6432) hesapları. Her sonuç formülü ve kaynağıyla PDF hesap raporunda. Değerleri üretici kataloğundan gir.';
  } else if (tab === 'wgt') {
    body = weightUI.html();
    hint = 'Ağırlık her parçanın kendi malzemesi (Dayanım sekmesinde ya da burada seçilir) ve gerçek 3B hacmiyle hesaplanır. Kırmızı-beyaz küre ağırlık merkezidir; kesik çizgi zemine izdüşümü, yeşil / turuncu / kırmızı çizgi destek alanıdır. Model döndürülünce işaret de modelle birlikte döner; parça değişince yeniden hesaplanır.';
  } else if (tab === 'cam') {
    // CNC torna ayrı bir çalışma modu (lathe-ui.js): açıkken 3 / 4 / 5 eksen panelleri gösterilmez
    body = (latheUI.on ? cam5UI.modeBar().replace(/ class="on"/g, '') : cam5UI.modeBar()) + latheUI.modeBtn() + (latheUI.on ? latheUI.html() : cam5UI.mode === '3' ? camUI.html() : cam5UI.html());
    if (latheUI.on) hint = 'CNC torna (2 eksen): takım yolu, simülasyon ve G-kodu aynı hareket listesinden üretilir. İlk çalıştırmada kumandada simülasyon, tek blok ve düşük ilerlemeyle kontrol et.'; else
    if (cam5UI.mode !== '3') hint = '4 / 5 eksen: takım yolu, makine kinematiği, çarpışma kontrolü ve talaş simülasyonu aynı takım yolu verisinden hesaplanır. Simülasyon fiziksel makine doğrulaması değildir; G-kodu makinede doğrulanmamıştır.'; else
    hint = 'CNC: takım yolları modelin üstten görünen yüzeyinden hesaplanır (3 eksen). Kesme değerleri başlangıç değeridir; ilk parçada makinede düşük ilerlemeyle dene. Program çalıştırmadan önce kumandada simülasyonla kontrol et.';
  } else if (tab === 'fem') {
    body = femUI.html();
    hint = 'Analiz: sonlu elemanlar (küp ağ). Her analizin fiziksel modeli ve yöntemi panelde yazılıdır; çözücü referans problemlerle doğrulanmıştır (rapor). Doğrusal analizdir: temas ve doğrusal olmayan davranış yok. Sonuçlar mühendislik onayı yerine geçmez.';
  } else if (tab === 'occt') {
    body = occtUI.html();
    hint = 'B-Rep: model Open CASCADE (OCCT) çekirdeğiyle tam yüzeyli katı olarak kurulur. Boolean, yuvarlama ve pah sonucu yeni bir parça olur (Geri al ile döner). STEP dışa aktarma tam geometriyi yazar (SolidWorks, Fusion, FreeCAD, CAM programları açar).';
  } else if (tab === 'sim') {
    body = simUI.html();
    hint = 'Geleceğimi Göster: tasarım küp elemanlara bölünüp gerçek sonlu eleman analiziyle (doğrusal-elastik) test edilir; renkler ve şekil değişimi hesaplanan sonuçtan çizilir. Yorulma, aşınma ve yüksek sıcaklık değerleri yaklaşık tahmindir. Sonuçlar profesyonel mühendislik onayının yerine geçmez.';
  } else if (tab === 'asm') {
    body = asmUI.html();
    hint = 'Montaj planı gerçek parça konumlarıyla çalışır. Parça türü adından, standart ölçüden ya da şeklinden tanınır; bilinmeyen bağlantılar sorulur, tahmin edilmez. Patlatılmış görünümde parçalar takılma yönünde uzaklaşır, yönleri korunur.';
  } else if (tab === 'weld') {
    body = weldUI.html();
    hint = 'Kaynak planı: bulunan birleşimler öneridir, sen onaylarsın. Renkler: turuncu köşe, kırmızı alın, mor T kaynağı; soluk = onaylanmamış öneri, sarı = seçili. Sarf ve süre değerleri tahminidir; kaynak ölçüsü ve dayanımı mühendis onayı gerektirir.';
  } else if (tab === 'kalip') {
    body = kalipUI ? kalipUI.html() : '';
    hint = 'Kalıp: plastik enjeksiyon için çıkma açısı ve ters açı analizi, kapama kuvveti tahmini ve erkek / dişi kalıp yarıları. Renkler: yeşil dişi taraf, mavi erkek taraf, sarı çıkma açısı yetersiz, kırmızı ters açı. Sayılar ön tasarım içindir; kalıpçı ve malzeme veri sayfasıyla doğrula.';
  } else if (tab === 'mfg') {
    body = mfg.html();
    hint = 'Üretilebilirlik kontrolü gerçek geometriyle yapılır ama bir ön kontroldür: kesin hata demek değildir, yapısal dayanımı göstermez. Sonuca dokununca kamera o bölgeye gider; kırmızı kutu problem bölgesi, turuncu parçalar ilgili parçalardır.';
  } else if (tab === 'param') {
    body = paramPanel(p, idx);
    hint = 'Varyant: aynı modelin farklı ölçülü / farklı parçalı sürümü (SolidWorks konfigürasyonu). Bir varyant etkinken Parça sekmesinde gizlediğin parçalar yalnız o varyantta gizlidir. Değişkenler mm (açılar derece) cinsindendir. Bir alana ifade yazınca o alan değişkene bağlanır ve Ölçü / Konum sekmesinde ƒ işaretiyle kilitli görünür; değişkeni değiştirince bağlı bütün parçalar güncellenir. Fonksiyonlar: sin cos tan (derece), sqrt, abs, min(a; b), max, round, pi.';
  } else if (tab === 'part') {
    body = `<label class="f w2"><span>Parça adı</span><input type="text" data-k="name" data-t="text" value="${esc(p.name || '')}" placeholder="${esc(partName(p, idx))}"></label>` +
      `<div class="row" style="flex:1 0 100%;padding:0;flex-wrap:wrap">` +
      COLORS.map((c) => `<button class="sw${(p.color || DEFAULT_COLOR) === c ? ' on' : ''}" data-color="${c}" style="background:${c}"></button>`).join('') +
      `<button class="sw${!p.color ? ' on' : ''}" data-color="" style="flex:1 0 60px">Varsayılan</button></div>` +
      `<div class="lbl" style="flex:1 0 100%">Saydamlık (polikarbonat koruma, cam, kapak): arkası görünür</div><div class="row" style="flex:1 0 100%;padding:0;flex-wrap:wrap">` +
      [[1, 'Opak'], [0.7, '%30 saydam'], [0.4, '%60 saydam'], [0.2, '%80 saydam']].map(([v, ad]) => `<button class="chip${saydamlik(p) === v ? ' on' : ''}" data-saydam="${v}">${ad}</button>`).join('') + '</div>' +
      btn(p.hidden ? '👁 Göster' : '⊘ Gizle', 'hide') + btn('↑ Yukarı', 'up') + btn('↓ Aşağı', 'down') +
      btn('🧩 Tek parça yap', 'bake') + '<div class="lbl" style="flex:1 0 100%">Tüm görünür parçaları (birleştirme ve oyuklar uygulanmış halde) tek parçaya çevirir. Gizli parçalar atılır, tek renk kalır. Geri al ile döner.</div>' +
      tirasHtml(p);
    hint = 'Gizli parça modele katılmaz. Sıra: 1. parça tabandır; oyuklar kendinden öncekileri keser.';
  } else if (tab === 'view') {
    const sec = section.on ? modelRange(section.axis) : [0, 1];
    const rg = Math.max(sec[1] - sec[0], 0.1);
    body = '<div class="lbl h">Bakış yönü</div>' +
      btn('Üstten', 'view-top') + btn('Önden', 'view-front') + btn('Yandan', 'view-side') + btn('İzometrik', 'view-iso') + btn('Modele sığdır', 'fit') +
      '<div class="lbl h">Ekran</div>' +
      btn('Perspektif: ' + (settings.ortho ? 'yok (ortografik)' : 'var'), 'ortho', settings.ortho) +
      btn('📏 Ölçüm aracı: ' + (measure.on ? 'açık' : 'kapalı'), 'measure', measure.on) +
      btn('▦ Izgara çizgileri: ' + (settings.izgara === true ? 'açık' : 'kapalı'), 'izgara', settings.izgara === true) +
      btn('🪞 Zemin yansıması: ' + (settings.yansima === false ? 'kapalı' : 'açık'), 'yansima', settings.yansima !== false) +
      btn('🎨 Arka plan: ' + (settings.arka === 'koyu' ? 'koyu' : 'açık'), 'arka', settings.arka !== 'koyu') +
      btn('✨ Sunum görünümü: ' + (settings.gorunum === 'sunum' ? 'açık' : 'kapalı'), 'sunum', settings.gorunum === 'sunum') +
      (settings.gorunum === 'sunum' ? btn('🌓 Köşe gölgesi: ' + (settings.ao === false || edgesBroken ? 'kapalı' : 'açık'), 'ao', settings.ao !== false && !edgesBroken) + btn('📸 Yüksek kaliteli resim (PNG)', 'hq-resim') : '') +
      btn('Kenar çizgileri: ' + (settings.edges === false || edgesBroken ? 'kapalı' : 'açık'), 'edges', settings.edges !== false && !edgesBroken) +
      '<div class="lbl h">Modelin üstündeki ölçü yazıları</div>' +
      btn('Yok', 'dim-off', settings.dim === 'off') + btn('Tüm model', 'dim-model', settings.dim === 'model') + btn('Her parça', 'dim-part', settings.dim === 'part') +
      '<div class="lbl h">Ölçü birimi</div>' +
      btn('mm', 'unit-mm', settings.unit === 'mm') + btn('cm', 'unit-cm', settings.unit === 'cm') + btn('inç', 'unit-in', settings.unit === 'in') +
      '<div class="lbl h">Kesit (modeli ortadan kesip içini göster)</div>' +
      btn('Kesit: ' + (section.on ? 'açık' : 'kapalı'), 'sec-toggle', section.on) +
      (section.on
        ? btn('X ekseni', 'sec-x', section.axis === 'x') + btn('Y ekseni', 'sec-y', section.axis === 'y') + btn('Z ekseni', 'sec-z', section.axis === 'z') + btn('Ters çevir', 'sec-flip', section.flip) +
          `<label class="f w2" style="flex:1 0 100%"><span data-sl>Kesit konumu: ${lenText(section.pos)}</span>` +
          `<input type="range" data-s="pos" min="${sec[0]}" max="${sec[1]}" step="${rg / 200}" value="${section.pos}"></label>`
        : '');
    hint = 'Ölçüm aracı açıkken modelde iki noktaya dokun, aradaki mesafe yazılır (köşelere yapışır). Perspektif: kapalıyken (ortografik) uzaktaki şeyler küçülmez, ölçü almak için iyidir. Sürüm: ' + APP_VER;
  } else {
    const fl = fieldsFor(p);
    body = kaynakSatiri(p) + fl.map(([l, k, kd]) => field(l, k, p, kd)).join('') + (p.type === 'sketch' && !p.gear ? btn('✎ Krokiyi düzenle', 'sketch-edit') : '') + (p.gear ? gearInfo(p) : '');
    if (p.hole && p.hole.label) body = '<div class="lbl" style="flex:1 0 100%">🔩 <b>' + esc(p.hole.label) + '</b>' + (p.hole.thread ? ' · diş ' + esc(DLK.disYazisi(p.hole.thread)) : '') + '</div>' + body;
    if (idx > 0 && p.op === 'sub' && p.type === 'cylinder' && !(p.hole && p.hole.tur === 'klavuz')) {
      const sp = p.fit ? TK.hSapma(p.fit, +p.d) : null;
      body += '<label class="f w2"><span>Delik toleransı (ISO 286, resme yazılır)</span><select data-pfit="1"><option value="">yok (genel tolerans)</option>' +
        TK.GECME.map((g) => '<option value="' + g + '"' + (p.fit === g ? ' selected' : '') + '>' + g + '</option>').join('') + '</select></label>' +
        (p.fit ? '<div class="lbl" style="flex:1 0 100%">' + (sp ? 'Ø' + fmtNum(+p.d, 3).replace('.', ',') + ' ' + p.fit + ': +' + fmtNum(sp.es, 3).replace('.', ',') + ' / 0 mm' : '⚠ ' + p.fit + ' bu çapta tanımlı değil (0 – 500 mm)') + '</div>' : '');
    }
    if (p.type === 'cylinder' || p.type === 'tube') body += threadPanel(p, idx);
    if (p.type === 'sheet' && p.sm === 'tava') body += tavaPanel(p);
    else if (p.type === 'sheet') {
      const c = sheetCalc(p);
      body += (p.seg || []).map((sg, i) => '<div class="lbl h">' + (i + 1) + '. kenar</div>' +
        (i > 0 ? `<label class="f"><span>Büküm açısı ° (+ yukarı, − aşağı)</span><input type="number" step="any" data-seg="${i},a" value="${fmtIn(sg.a, 2)}"></label>` : '') +
        `<label class="f"><span>Dış ölçü (${settings.unit})</span><input type="number" step="any" data-seg="${i},L" value="${lenVal(sg.L)}"></label>`).join('') +
        btn('+ Kenar ekle', 'seg-add') + btn('− Son kenarı sil', 'seg-del') +
        `<div class="lbl" style="flex:1 0 100%;font-size:13px;color:${c.ok ? '#cbd5e1' : '#f87171'}">${c.ok ? 'Açınım boyu: <b>' + lenText(c.flatL) + '</b> × ' + lenText(c.W) + ' · ' + c.bends.length + ' büküm' : '⚠ ' + c.err}</div>` +
        bendWarnings(p).map((w) => `<div class="lbl" style="flex:1 0 100%;font-size:13px;color:#f87171">⚠ ${w}</div>`).join('');
    }
    if (p.type === 'sweep' && p.path === 'poly') {
      body += (p.pts || []).map((q, i) => '<div class="lbl h">Yol noktası ' + (i + 1) + '</div>' +
        ['X', 'Y', 'Z'].map((a, k) => `<label class="f"><span>${a} (${settings.unit})</span><input type="number" step="any" data-pt="${i},${k}" value="${lenVal(q[k])}"></label>`).join('')).join('') +
        btn('+ Nokta ekle', 'pt-add') + btn('− Son noktayı sil', 'pt-del') + boruHattiHtml(p);
    }
    if (p.type === 'mesh') body = '<div class="lbl" style="flex:1 0 100%">Tek parça: ölçüleri artık değişmez. Konum ve Döndür sekmeleri çalışır; yeni parça ekleyip birleştirebilir ya da oyabilirsin.</div>';
    hint = (p.type === 'frame' && p.fr === 'serbest' ? 'Kendin çizdiğin şase: çizgiler profilin orta ekseni. Bir düğümde tam boy giden çubuk önce içinden geçen, yoksa dikme, sonra yatay; diğerleri onun yüzüne alınla (çapraz açılı) kesilir, köşede dikme diğerlerini örtecek kadar uzar. Ağırlık çelik (7,85) içindir. ' : p.type === 'frame' ? 'Konstrüksiyon: ölçüler dış ölçüdür. Dikmeler tam boy, kuşaklar dikmelerin arasına alın (düz) kesimle oturur. Ağırlık çelik (7,85) içindir. ' : p.type === 'sheet' ? 'Sac: ölçüler dış ölçüdür (sanal keskin köşeye kadar). Açınım boyu = düz kısımlar + büküm payları, büküm payı = açı × (R + K × kalınlık). K faktörü malzemeye ve kalıba göre değişir (çelik için 0,3–0,5). ' : p.type === 'sweep' ? 'Süpürme: profil, yol boyunca sürülür (boru, dirsek, yay, vida). Yol Tür sekmesinden seçilir; çok noktalı yolda köşeler Köşe yarıçapı ile yuvarlanır. Eğri yarıçapı profilden küçük olamaz. ' : p.type === 'loft' ? 'Loft: alttaki şekilden üstteki şekle geçiş (kare tabandan yuvarlak ağza gibi). Burulma üst şekli döndürür. ' : '') + 'Ölçüler (' + settings.unit + ')' + (p.type === 'box' || p.type === 'cylinder' ? '. Yuvarlama ve pah birlikte kullanılırsa yuvarlama geçerli olur. Eğim: üst yüz, her yönden yükseklik × tan(eğim) kadar daralır (döküm eğimi).' : '');
  }
  if (tab === 'face' && face && face.kon && face.kon.duz && cp.fmode !== 'kaburga') body = yuzKonumHtml(face.kon, 'yk') + btn('Yüzün ortasına al', 'yk-orta') + body;
  $('tabbody').innerHTML = body;
  $('tabbody').classList.add('grid'); // tüm sekmelerde düğmeler okunur boyutta, satıra en fazla 2 tane
  if (typeof weldGroup !== 'undefined') { weldGroup.visible = tab === 'weld'; if (tab === 'weld') drawWelds(); }
  if (typeof wgtGroup !== 'undefined') drawWeightMarker();
  if (typeof kalipGroup !== 'undefined' && tab !== 'kalip') kalipGroup.visible = false;
  $('tabhint').textContent = hint;
  $('b-move').classList.toggle('on', settings.move);
}

function syncInputs() {
  const p = cur();
  document.querySelectorAll('#tabbody input[data-k]').forEach((el) => {
    if (document.activeElement === el || el.dataset.t === 'text') return;
    const v = p[el.dataset.k];
    el.value = el.dataset.u === 'deg' ? fmtIn(v, 2) : lenVal(v);
  });
}

function updateToolbar() {
  $('b-undo').disabled = !hist.canUndo;
  $('b-redo').disabled = !hist.canRedo;
}

let saveT = 0;
function otoKaydet() {
  saveT = 0;
  if (muhOnizleme) { scheduleSave(); return; }   // AI önizlemesi açıkken önizlenen model kaydedilmez
  if (window.__cizimYedekYukleme) return;   // buluttan geri yükleme sürüyor: geri gelen son çalışmanın üstüne yazılmaz
  if (otoYukleniyor) return;   // büyük son çalışma depodan okunuyor: üstüne boş model yazılmaz
  KAYIT.otoYaz(JSON.stringify({ snap: snapshotSave(), projName }), projName).then((ok) => {
    if (!ok && !otoUyari) { otoUyari = true; toast('⚠ Otomatik kayıt yapılamadı: telefonda yer yok. Eski projeleri silip Projeler menüsünden kaydet.'); }
    if (ok) otoUyari = false;
  });
}
let otoYukleniyor = false, otoUyari = false;
function scheduleSave() {
  clearTimeout(saveT);
  saveT = setTimeout(otoKaydet, 500);
}
// Uygulama arka plana atılınca / kapanırken bekleyen kayıt hemen yazılır: son yarım saniyedeki değişiklik kaybolmasın
// (telefonda uygulama arka plandayken sistem onu haber vermeden kapatabilir).
const bekleyenKayit = () => { if (saveT) { clearTimeout(saveT); otoKaydet(); } };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') bekleyenKayit(); });
window.addEventListener('pagehide', bekleyenKayit);

/* ================= Parametrik model: değişkenler, denklemler, geri sarma ================= */
// bağlanabilir alanlar: [etiket, anahtar, tür] — Ölçü sekmesindekiler + konum + dönüş
function paramFields(p) {
  return [...fieldsFor(p).map(([l, k, kd]) => [l, k, kd || 'len']), ['X', 'x', 'len'], ['Y', 'y', 'len'], ['Z', 'z', 'len'], ['Dönüş X°', 'rx', 'deg'], ['Dönüş Y°', 'ry', 'deg'], ['Dönüş Z°', 'rz', 'deg']];
}
// değişkenleri çöz ve bağlı alanları parçalara yaz. Hatalı ifade parçayı değiştirmez (son geçerli değer kalır).
const aktifVaryant = () => (paramCfg.aktif >= 0 ? paramCfg.list[paramCfg.aktif] : null);
const etkinVars = () => PRM.varyantDegiskenleri(paramVars, aktifVaryant());
function applyParams() {
  paramState = PRM.degiskenleriCoz(etkinVars());
  paramErr = {};
  for (const r of PRM.bagliAlanlar(parts, paramState.deger)) {
    const q = parts.find((x) => x.id === r.id);
    if (!q) continue;
    if (r.hata) { paramErr[q.id + '.' + r.alan] = r.hata; continue; }
    if (q[r.alan] === r.deger) continue;
    const setv = () => { q[r.alan] = r.deger; };
    if (POSE_KEYS.includes(r.alan)) carry(q, setv); else setv();
    if (q.gear && DISLI_ANAHTAR.includes(r.alan)) regenGear(q);
  }
}
const pnum = (v) => (Number.isFinite(v) ? fmtNum(v, 4) : '');
function paramPanel(p, idx) {
  let h = '<div class="lbl h">Değişkenler (bütün model için' + (paramCfg.aktif >= 0 ? '; değerler Ana, sonuç etkin varyanta göre' : '') + ')</div>';
  if (!paramVars.length) h += '<div class="lbl" style="flex:1 0 100%">Henüz değişken yok. Örnek: L = 120, D = L/4; sonra parçanın genişliğine "L/2" yaz.</div>';
  paramVars.forEach((d, i) => {
    const err = paramState.satir[i], v = paramState.deger[d.ad];
    h += `<div class="row" style="flex:1 0 100%;padding:0;gap:6px;align-items:flex-end;flex-wrap:nowrap"><label class="f" style="flex:1 1 25%;min-width:0"><span>Ad</span><input type="text" data-pv="${i},ad" value="${esc(d.ad)}" autocapitalize="off" spellcheck="false"></label>` +
      `<label class="f" style="flex:2 1 55%;min-width:0"><span>Değer ya da ifade <i id="pv-info-${i}" style="font-style:normal;color:${err ? '#f87171' : '#a5b4fc'}">${err ? '⚠ ' + esc(err) : '= ' + pnum(v)}</i></span><input type="text" data-pv="${i},ifade" value="${esc(d.ifade)}" autocapitalize="off" spellcheck="false" inputmode="text"></label>` +
      `<button data-act="pv-del-${i}" title="Sil" style="flex:0 0 auto">✕</button></div>`;
  });
  h += btn('+ Değişken ekle', 'pv-add');
  h += '<div class="lbl h">Bu parçanın bağlı ölçüleri: ' + esc(partName(p, idx)) + '</div>';
  for (const [l, k, kd] of paramFields(p)) {
    const ex = (p.eq && p.eq[k]) || '', err = paramErr[p.id + '.' + k];
    const now = typeof p[k] === 'number' ? (kd === 'deg' ? fmtNum(p[k], 2) : fmtNum(p[k], 3)) : '';
    h += `<label class="f"><span>${esc(l)}${kd === 'len' ? ' (mm)' : ''} <i id="pe-info-${k}" style="font-style:normal;color:${err ? '#f87171' : '#a5b4fc'}">${err ? '⚠ ' + esc(err) : ex ? '= ' + now : ''}</i></span><input type="text" data-pe="${k}" value="${esc(ex)}" placeholder="${now === '' ? 'ifade yaz' : 'sabit: ' + now}" autocapitalize="off" spellcheck="false"></label>`;
  }
  h += varyantPanel(p, idx);
  h += '<div class="lbl h">Geçmiş (adım adım)</div>';
  const n = parts.length, k = rollTo == null ? n : rollTo;
  h += `<label class="f w2"><span>Model şu adıma kadar: <b id="roll-v">${k} / ${n}</b>${k > 0 && k <= n ? ' — ' + esc(partName(parts[k - 1], k - 1)) : ''}</span><input type="range" min="1" max="${n}" step="1" value="${k}" data-roll="1"></label>` +
    btn('⏩ Tüm adımlar', 'roll-end');
  return h;
}
// varyant değiştir: şimdiki gizli parçalar şimdiki varyantta saklanır, hedefinkiler uygulanır; değişkenler yeniden çözülür
function varyantSec(k) {
  const simdi = paramCfg.aktif < 0 ? paramCfg.ana : paramCfg.list[paramCfg.aktif];
  if (simdi) simdi.gizli = parts.filter((q) => q.hidden).map((q) => q.id);
  paramCfg.aktif = k >= 0 && k < paramCfg.list.length ? k : -1;
  const hedef = paramCfg.aktif < 0 ? paramCfg.ana : paramCfg.list[paramCfg.aktif];
  const g = new Set(hedef.gizli || []);
  for (const q of parts) { if (g.has(q.id)) q.hidden = true; else delete q.hidden; }
  applyParams();
}
function varyantPanel(p, idx) {
  const L = paramCfg.list, A = paramCfg.aktif;
  let h = '<div class="lbl h">Varyantlar (tasarım tablosu)</div>';
  h += `<div class="lbl" style="flex:1 0 100%">Etkin: <b id="vr-aktif">${esc(A < 0 ? PRM.ANA : L[A].ad)}</b>. Varyant, değişkenlere kendi değerini verir (boş hücre Ana değeri kullanır) ve kendi gizli parça listesini tutar.</div>`;
  const th = 'style="padding:3px 4px;text-align:left;font-weight:600;color:#94a3b8;white-space:nowrap"', td = 'style="padding:2px"';
  const inp = 'style="width:100%;min-width:56px;box-sizing:border-box"';
  h += '<div style="flex:1 0 100%;overflow-x:auto;padding:0"><table id="vr-tablo" style="border-collapse:collapse;font-size:13px;width:100%"><thead><tr>' +
    `<th ${th}></th><th ${th}>Varyant</th>` + paramVars.map((d) => `<th ${th}>${esc(d.ad)}</th>`).join('') + `<th ${th}></th></tr></thead><tbody>`;
  h += `<tr><td ${td}><button data-act="vr-on--1"${A < 0 ? ' class="on"' : ''} title="Etkin yap" style="width:auto;min-width:0;flex:none;padding:6px 10px;margin:0">${A < 0 ? '●' : '○'}</button></td><td ${td}><b>${PRM.ANA}</b></td>` +
    paramVars.map((d) => `<td style="padding:2px 6px;color:#cbd5e1">${esc(d.ifade)}</td>`).join('') + `<td ${td}></td></tr>`;
  L.forEach((v, i) => {
    h += `<tr><td ${td}><button data-act="vr-on-${i}"${A === i ? ' class="on"' : ''} title="Etkin yap" style="width:auto;min-width:0;flex:none;padding:6px 10px;margin:0">${A === i ? '●' : '○'}</button></td>` +
      `<td ${td}><input type="text" data-vr="${i}" value="${esc(v.ad)}" ${inp} autocapitalize="off" spellcheck="false"></td>` +
      paramVars.map((d) => `<td ${td}><input type="text" data-vc="${i},${esc(d.ad)}" value="${esc((v.deg && v.deg[d.ad]) || '')}" placeholder="${esc(d.ifade)}" ${inp} autocapitalize="off" spellcheck="false"></td>`).join('') +
      `<td ${td}><button data-act="vr-del-${i}" title="Varyantı sil" style="width:auto;min-width:0;flex:none;padding:6px 10px;margin:0">✕</button></td></tr>`;
  });
  h += '</tbody></table></div>';
  h += btn('+ Varyant ekle', 'vr-add') + btn('⬇ Tabloyu indir (CSV)', 'vr-csv') + btn('⬆ Tablo yükle (CSV)', 'vr-csv-in');
  h += btn(p.hidden ? '👁 Seçili parçayı bu varyantta göster' : '⊘ Seçili parçayı bu varyantta gizle', 'hide');
  return h;
}
function paramInfoUpdate(p) {
  paramVars.forEach((d, i) => {
    const el = document.getElementById('pv-info-' + i);
    if (!el) return;
    const err = paramState.satir[i];
    el.textContent = err ? '⚠ ' + err : '= ' + pnum(paramState.deger[d.ad]);
    el.style.color = err ? '#f87171' : '#a5b4fc';
  });
  for (const [, k, kd] of paramFields(p)) {
    const el = document.getElementById('pe-info-' + k);
    if (!el) continue;
    const err = paramErr[p.id + '.' + k], ex = p.eq && p.eq[k];
    el.textContent = err ? '⚠ ' + err : ex ? '= ' + (kd === 'deg' ? fmtNum(p[k], 2) : fmtNum(p[k], 3)) : '';
    el.style.color = err ? '#f87171' : '#a5b4fc';
  }
}

function refreshAll(refit, sirali) {
  renderPanel();
  if (sirali) kurulumSirala(!!refit); else rebuild(!!refit);
  updateToolbar();
  scheduleSave();
}

/* ================= İşlemler ================= */
function addPart(type, op, dims) {
  commit(true);
  rollTo = null;
  const p = newPart(nextId++, type, op, parts[0]);
  if (dims) Object.assign(p, dims);
  if (type === 'frame') p.y = 0;   // iskelet yere otursun
  parts.push(p);
  selOff = null; sel = p.id;
  refreshAll(type === 'frame', true);
  return p;
}

// Tarama / ağ içe aktarma (scan/): tanınan parçalar uygulamanın kendi parametrik parçaları olarak eklenir
// içe alınan parça mevcut modelin yanına konur (üst üste binen ağlarda Boolean işlemi çok yavaşlayabilir)
function besideModel(minX) {
  const vis = parts.filter((q) => !q.hidden);
  if (!vis.length || !lastClean) return 0;
  if (!lastClean.boundingBox) lastClean.computeBoundingBox();
  const bb = lastClean.boundingBox;
  return bb && Number.isFinite(bb.max.x) ? Math.round(bb.max.x + 20 - minX) : 0;
}
function scanAddParts(list, name, ext = {}) {
  if (!list.length) return;
  commit();
  const dx = besideModel(ext.minX ?? 0);
  let first = null, nh = 0;
  for (const q of list) {
    const p = { id: nextId++, ...DEFAULTS, ...q, x: (q.x || 0) + dx, name: q.op === 'sub' ? name + ' · delik ' + (++nh) : (first ? name + ' · ' + (parts.length + 1) : name) };
    parts.push(p);
    if (!first) first = p;
  }
  selOff = null; sel = first.id;
  refreshAll(true);
}
// OCCT katısı (serbest yüzeyden kalınlık): ağ parçası + B-Rep metni (STEP / OCCT işlemleri gerçek katıyı kullanır)
function scanAddSolid(r, name, ek = {}) {
  commit();
  const key = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  meshStore.set(key, packMesh(r.tris.pos, r.tris.nor));
  let mnx = Infinity; for (let i = 0; i < r.tris.pos.length; i += 3) if (r.tris.pos[i] < mnx) mnx = r.tris.pos[i];
  const dx = besideModel(r.x + (Number.isFinite(mnx) ? mnx : 0));
  const m = { id: nextId++, type: 'mesh', op: 'add', ...DEFAULTS, x: r.x + dx, y: r.y, z: r.z, h: r.h, mk: key, name, ...ek };
  if (r.brep) { const bk = 'b' + key.slice(1); meshStore.set(bk, r.brep); m.bk = bk; }
  parts.push(m); selOff = null; sel = m.id;
  refreshAll(true);
}
function scanAddMesh(r, name) {
  commit();
  const key = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  meshStore.set(key, packMesh(r.pos, null));
  const dx = besideModel(r.minX ?? r.x);
  const m = { id: nextId++, type: 'mesh', op: 'add', ...DEFAULTS, x: r.x + dx, y: r.y, z: r.z, h: r.h, mk: key, name };
  parts.push(m); selOff = null; sel = m.id;
  refreshAll(true);
}

// Yazıyla düzenle: yapay zekâ değişiklik listesini uygular (scan/ai-duzenle.js); tek "geri al" adımı
function aiKutular() {
  const m = new Map();
  for (const b of lastBrushes) {
    if (!b.geo || !b.p) continue;
    if (!b.geo.boundingBox) b.geo.computeBoundingBox();
    const k = b.geo.boundingBox, old = m.get(b.p.id);
    const min = [k.min.x, k.min.y, k.min.z], max = [k.max.x, k.max.y, k.max.z];
    m.set(b.p.id, old ? { min: min.map((v, i) => Math.min(v, old.min[i])), max: max.map((v, i) => Math.max(v, old.max[i])) } : { min, max });
  }
  return m;
}
// yapay zekânın değişiklik listesini modele uygular (tek "geri al" adımı); Yazıyla düzenle ve AI Mühendis ortak kullanır
function aiBoydan() {
  const kt = [...aiKutular().values()], mn = [0, 1, 2].map((i) => Math.min(...kt.map((b) => b.min[i]))), mx = [0, 1, 2].map((i) => Math.max(...kt.map((b) => b.max[i])));
  return kt.length ? 2 * Math.hypot(...mx.map((v, i) => Math.max(Math.abs(v), Math.abs(mn[i])))) + 4 : 0;   // dünya merkezinden her yöne yetecek boy
}
function aiOneriUygula(sonuc) {
  if (muhOnizleme) muhOnizlemeKapat();
  const r = duzenUygula(parts, sonuc, () => nextId++, DEFAULTS, aiBoydan());
  if (!r.eklenen.length && !r.degisen && !r.silinen) return { ok: false, yazi: 'Yapay zekânın önerisi uygulanamadı' };
  commit();
  parts = r.parts;
  cleanLinks(parts);
  selOff = null; sel = r.eklenen[0] || (parts.some((q) => q.id === sel) ? sel : parts.length ? parts[0].id : 0);
  refreshAll();
  return { ok: true, yazi: duzenOzeti(r) };
}
function aiDuzenleAc() {
  if (!needPart()) return;
  openAiDuzenle({
    ozet: () => modelOzeti(parts, aiKutular()),
    uygula: aiOneriUygula,
    geriAl: doUndo,
    toast,
  });
}

// AI Mühendis önizlemesi: öneri parçaların KOPYASINA uygulanır ve çizilir; geri alma geçmişine girmez, kaydedilmez.
// Yeşil = eklenen, turuncu = değişen parça; değişen / silinen parçanın eski hâli kırmızı yarı saydam gösterilir.
var muhOnizleme = null;
const ONZ_RENK = { ekle: '#22c55e', degis: '#f59e0b' };
const onzEskiMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
function muhOnizle(sonuc) {
  if (muhOnizleme) muhOnizlemeKapat();
  let tid = nextId;
  const r = duzenUygula(parts, sonuc, () => tid++, DEFAULTS, aiBoydan());
  if (!r.eklenen.length && !r.degisen && !r.silinen) return { ok: false, yazi: 'Önerinin uygulanabilir bir işlemi yok' };
  const eski = new Map(parts.map((p) => [p.id, p])), yeniId = new Set(r.parts.map((p) => p.id)), ekl = new Set(r.eklenen);
  const anahtar = (p) => JSON.stringify(p, (k, v) => (k === 'color' || k === 'name' ? undefined : v));
  const degisen = new Set(r.parts.filter((p) => !ekl.has(p.id) && eski.has(p.id) && anahtar(eski.get(p.id)) !== anahtar(p)).map((p) => p.id));
  const grup = new THREE.Group();
  for (const { p, geo } of lastBrushes) {
    if (p.op === 'sub' && parts.indexOf(p) > 0) continue;
    if (!yeniId.has(p.id) || degisen.has(p.id)) { const m = new THREE.Mesh(geo.clone(), onzEskiMat); m.layers.set(1); m.renderOrder = 3; grup.add(m); }
  }
  muhOnizleme = { parts, sel, selOff, move: settings.move, grup };
  settings.move = false;
  parts = r.parts.map((p) => (p.op === 'sub' ? p : ekl.has(p.id) ? { ...p, color: ONZ_RENK.ekle } : degisen.has(p.id) ? { ...p, color: ONZ_RENK.degis } : p));
  cleanLinks(parts);
  selOff = null; sel = r.eklenen.find((id) => parts.some((q) => q.id === id && q.op !== 'sub')) ?? (degisen.size ? [...degisen][0] : sel);
  scene.add(grup);
  try { rebuild(false); } catch (e) { muhOnizlemeKapat(); return { ok: false, yazi: 'Önizleme çizilemedi: ' + e.message }; }
  return { ok: true, yazi: duzenOzeti(r) };
}
function muhOnizlemeKapat() {
  const o = muhOnizleme;
  if (!o) return;
  muhOnizleme = null;
  parts = o.parts; selOff = null; sel = o.sel;
  if (o.selOff != null) selOff = o.selOff;   // seçim kapalıysa kapalı kalsın
  settings.move = o.move;
  scene.remove(o.grup); o.grup.traverse((x) => { if (x.geometry) x.geometry.dispose(); });
  rebuild(false);
}

// model boşken parça isteyen işlem: kullanıcıya söyle, hiçbir şey yapma
function needPart() { if (parts.length) return true; toast('Önce bir parça ekle'); return false; }

function removeCur() {
  const i = parts.indexOf(cur());
  if (i < 0) return false;
  commit(true);
  const gone = parts[i];
  parts.splice(i, 1);
  // parçaya bağlı yardımcı parçalar (delik sihirbazının kademe / havşa / uç kesicileri, kabuk boşluğu) onunla gider
  const aux = descendantsOf(parts, gone.id).filter((q) => q.aux);
  for (const q of aux) parts.splice(parts.indexOf(q), 1);
  cleanLinks(parts);
  selOff = null; sel = parts.length ? parts[0].id : 0;
  refreshAll(false, true);
  return true;
}

function doUndo() {
  const s = hist.undo(snapshot());
  if (!s) { toast('Geri alınacak bir şey yok'); return false; }
  restore(s); refreshAll(false, true); return true;
}
function doRedo() {
  const s = hist.redo(snapshot());
  if (!s) { toast('İleri alınacak bir şey yok'); return false; }
  restore(s); refreshAll(false, true); return true;
}

function exportSTL() {
  if (!lastClean) { toast('Dışa aktarılacak model yok'); return; }
  const bytes = toSTLBinary(lastClean.attributes.position.array, true);
  const blob = new Blob([bytes], { type: 'model/stl' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = (projName || 'model').replace(/[^\w\-çğıöşüÇĞİÖŞÜ ]+/g, '_') + '.stl';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('STL indirildi (' + Math.floor(bytes.length / 50) + ' üçgen)');
}

/* ---- kroki ---- */
function sketchEditor(initial, onDone) {
  openSketch({ initial, uf: UNITS[settings.unit], unit: settings.unit, snaps: [1, 5, 10, 25], onDone, onCancel() {} });
}
function newSketch() {
  sketchEditor(null, (draw) => {
    commit();
    const p = Object.assign(newPart(nextId++, 'box', 'add', null), sketchFromDraw(draw));
    parts.push(p);
    selOff = null; sel = p.id;
    refreshAll(true);
    toast('Kroki parça olarak eklendi');
  });
}
function open2D() {
  openCad2D({
    onExtrude(draw) {
      commit();
      const p = Object.assign(newPart(nextId++, 'box', 'add', null), sketchFromDraw(draw));
      p.name = '2B çizimden';
      parts.push(p);
      selOff = null; sel = p.id;
      refreshAll(true);
      toast('2B çizim 3B parçaya çevrildi');
    },
  });
}
function editSketch() {
  const p = cur();
  if (p.type !== 'sketch') return;
  sketchEditor(sketchToDraw(p), (draw) => {
    commit();
    const f = sketchFromDraw(draw);
    const keep = { x: p.x, y: p.y, z: p.z };
    if (draw.mode === 'revolve') { delete f.x; delete f.z; }
    else if (draw.plane === 'top') { delete f.y; }
    else if (draw.plane === 'right') { delete f.x; }
    else { delete f.z; }
    // düzenlemede silinen delik / kısıt / eğri bilgisi parçada kalmasın
    delete p.more; delete p.cons; delete p.egri;
    Object.assign(p, f);
    if (draw.mode === 'revolve') { p.x = keep.x; p.z = keep.z; }
    refreshAll();
    toast('Kroki güncellendi');
  });
}

/* ---- çoğaltma ---- */
function sizeOf(p) {
  const b = partBBox(p.id);
  return b ? b.getSize(new THREE.Vector3()) : new THREE.Vector3(40, 40, 40);
}
function addCopies(list, msgText) {
  if (!list.length) { toast('Kopya oluşturulamadı'); return; }
  commit();
  for (const q of list) parts.push(q);
  nextId = Math.max(...list.map((q) => q.id)) + 1;
  selOff = null; sel = list[0].id;
  refreshAll();
  toast(msgText || list.length + ' parça eklendi');
}
function doDup(count = 1) {
  if (!needPart()) return;
  const p = cur();
  const gap = sizeOf(p).x + 10;
  if (count <= 1) addCopies([duplicatePart(p, nextId, gap, 0)], 'Kopyalandı');
  else addCopies(linearArray(p, nextId, Math.min(count, 40), gap, 0, 0));
}
function doMirror(axis) {
  if (!needPart()) return;
  const p = cur(), b = parts[0];
  const q = mirrorPart(p, nextId, axis, pos(b.x), pos(b.z));
  const same = axis === 'x' ? Math.abs(q.x - p.x) < 1e-6 : Math.abs(q.z - p.z) < 1e-6;
  if (same) { toast('Parça zaten ayna düzleminin üstünde; önce yana taşı'); return; }
  addCopies([q], 'Ayna kopyası eklendi');
}
function doLinear() {
  if (!needPart()) return;
  const n = Math.round(cp.n);
  if (!(n >= 1 && n <= 40)) { toast('Kopya sayısı 1 ile 40 arasında olmalı'); return; }
  addCopies(linearArray(cur(), nextId, n, cp.dx, cp.dy, cp.dz));
}
function doCircular() {
  if (!needPart()) return;
  const n = Math.round(cp.cn);
  if (!(n >= 2 && n <= 41)) { toast('Toplam adet 2 ile 41 arasında olmalı'); return; }
  const b = parts[0];
  addCopies(circularArray(cur(), nextId, n, pos(b.x), pos(b.z), cp.ang || 360));
}

/* ---- dışa aktarma: parça listesi (CSV), DXF ---- */
function saveBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
// liste dosyaları (CSV) uygulamanın diliyle yazılır: başlıklar çevrilir, İngilizcede ondalık nokta olur
const csvDili = (rows) => (window.__dil && window.__dil.dil !== 'tr' ? rows.map((r) => r.map((v) => window.__dil.cevir(String(v)))) : rows);
const fileBase = () => (projName || 'model').replace(/[^\w\-çğıöşüÇĞİÖŞÜ ]+/g, '_');
function exportBom() {
  const fmt = (v) => fmtNum(toUnit(v, settings.unit), 2).replace('.', ',');
  const rows = bomRows(parts, fmt);
  rows[0][4] = 'Ölçü (' + settings.unit + ')';
  saveBlob(new Blob([csvKoru(csvFromRows(csvDili(rows)))], { type: 'text/csv;charset=utf-8' }), fileBase() + '-parca-listesi.csv');
  toast('Parça listesi indirildi');
}
// serbest şase: çizimi aç, derinlik bağlantıları, uyarılar
function saseHtml(p) {
  const c = frameCalc(p), fd = Number(p.fd) || 0;
  let h = btn('✏ Çizimi aç / düzenle', 'fr-sase', true);
  h += `<div class="lbl" style="flex:1 0 100%;font-size:13px">Dış ölçü: <b>${lenText(c.W || 0)} × ${lenText(c.D || 0)} × ${lenText(c.h)}</b> (en × derinlik × yükseklik). Çizgiler profilin ortasından geçer. Derinliği Ölçü sekmesinden ver (0 = tek düzlem).</div>`;
  if (fd >= 1) h += '<div class="lbl h">Arka düzleme bağlantı</div>' + [['kose', 'Köşelerde'], ['hepsi', 'Her noktada (ayak uçları dahil)'], ['yok', 'Bağlantı yok']].map(([k, l]) => btn(l, 'frb-' + k, (p.fb || 'kose') === k)).join('');
  for (const u of c.uyarilar || []) h += `<div class="lbl" style="flex:1 0 100%;color:#fde68a">⚠ ${esc(u)}</div>`;
  return h;
}
function saseAc(p) {
  openSase({ dg: p.dg, ck: p.ck, profiller: Object.fromEntries(Object.entries(PROFILES).map(([k, v]) => [k, v.name])), anaProfil: (PROFILES[p.pf] || PROFILES.k40).name, onDone: ({ dg, ck, fd }) => { commit(); p.dg = dg; p.ck = ck; if (fd != null) p.fd = fd; p.fr = 'serbest'; refreshAll(true); toast('Çizim profile çevrildi: ' + frameCalc(p).members.length + ' çubuk'); } });
}
function cutListHtml(p) {
  const c = frameCalc(p);
  const row = (a, b, c2, k, d) => `<div style="flex:1 0 100%;display:flex;gap:6px;font-size:13px;padding:3px 4px;border-top:1px solid #1e293b"><span style="flex:2">${a}</span><span style="flex:.7;text-align:right">${b}</span><span style="flex:1.2;text-align:right">${c2}</span><span style="flex:1.1;text-align:right">${k}</span><span style="flex:1.2;text-align:right">${d}</span></div>`;
  return '<div class="lbl h">Kesim listesi · ' + esc(c.pr.name) + '</div>' + row('<b>Eleman</b>', '<b>Adet</b>', '<b>Boy</b>', '<b>Kesim</b>', '<b>Toplam</b>') +
    c.cut.map((g) => row(esc(g.role) + (g.pr && g.pr !== c.pr ? '<br><i style="color:#7dd3fc">' + esc(g.pr.name) + '</i>' : ''), g.qty, lenText(g.len), g.cut, lenText(g.len * g.qty))).join('') +
    row('<b>Toplam</b>', c.members.length, '', '', '<b>' + lenText(c.totalLen) + '</b>') +
    (c.cut.some((g) => g.cut !== '90°' && /°/.test(g.cut)) ? '<div class="lbl" style="flex:1 0 100%">Gönyeli boylar uzun kenardan (dış) ölçüdür; testere payını ayrıca ekle.</div>' : '') +
    `<div class="lbl" style="flex:1 0 100%;font-size:13px">Ağırlık (çelik): <b>${fmtNum(c.kg, 2)} kg</b> · 6 m'lik boydan yaklaşık ${Math.ceil(c.totalLen / 6000 * 1.05)} boy</div>`;
}
/* ---- Akıllı Üretilebilirlik Kontrolü: model hazırlama, 3B işaretleme ---- */
function geoTris(geo) {
  const P = geo.attributes.position, idx = geo.index, total = idx ? idx.count : P.count;
  const start = geo.drawRange.start || 0, count = Math.max(0, Math.min(isFinite(geo.drawRange.count) ? geo.drawRange.count : total - start, total - start));
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { const v = idx ? idx.getX(start + i) : start + i; out[i * 3] = P.getX(v); out[i * 3 + 1] = P.getY(v); out[i * 3 + 2] = P.getZ(v); }
  return out;
}
let rebuildCount = 0;
function mfgModel() {
  const mates = [];
  for (const A of parts) for (const m of A.mates || []) mates.push([A.id, m.b, m.t]);
  let stock = 6000;
  try { stock = Number((JSON.parse(localStorage.getItem('cizim:cutopt') || '{}').set || {}).stock) || 6000; } catch (e) { /* */ }
  return {
    parts: lastBrushes.map(({ p, geo }) => {
      const m = partMat(p);
      return { id: p.id, name: partName(p, parts.indexOf(p)), type: p.type, op: parts.indexOf(p) > 0 && p.op === 'sub' ? 'sub' : 'add', tris: geoTris(geo), p, material: { id: m.id, name: m.name, kind: m.kind }, warnings: bendWarnings(p) };
    }),
    mates, mateErr, stock, hiddenCount: parts.filter((q) => q.hidden).length,
  };
}
const mfgGroup = new THREE.Group();
scene.add(mfgGroup);
const mfgRegionMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.28, depthTest: false, depthWrite: false });
const mfgPartMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
function mfgMark(x) {
  mfgGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  mfgGroup.clear();
  if (!x) return;
  const box = new THREE.Box3();
  for (const id of x.parts || []) {
    const b = lastBrushes.find((q) => q.p.id === id);
    if (!b) continue;
    const g = b.geo.clone();
    mfgGroup.add(new THREE.Mesh(g, mfgPartMat));
    g.computeBoundingBox(); if (!x.box) box.union(g.boundingBox);
  }
  if (x.box) {
    const mn = new THREE.Vector3(...x.box.min), mx = new THREE.Vector3(...x.box.max), c = mn.clone().add(mx).multiplyScalar(0.5);
    const sz = mx.clone().sub(mn).max(new THREE.Vector3(8, 8, 8));
    const m = new THREE.Mesh(new THREE.BoxGeometry(sz.x, sz.y, sz.z), mfgRegionMat);
    m.position.copy(c); m.renderOrder = 999;
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(sz.x, sz.y, sz.z)), new THREE.LineBasicMaterial({ color: 0xef4444, depthTest: false }));
    e.position.copy(c); e.renderOrder = 1000;
    mfgGroup.add(m, e);
    box.setFromCenterAndSize(c, sz.clone().multiplyScalar(2.5).max(new THREE.Vector3(40, 40, 40)));
  }
  if (!box.isEmpty()) fit(box);
}
// Usta gözü: parçaların dünya eksenine hizalı kutuları (oyuklar ve gövdeler) + genel tolerans
function ustaModel() {
  const out = { govdeler: [], kesiciler: [], tol: drawCfg.tol || '' };
  const dik = (p) => [p.rx, p.ry, p.rz].every((a) => { const v = ((pos(a) % 90) + 90) % 90; return v < 1e-6 || 90 - v < 1e-6; });
  const yEks = (p) => { const v = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(pos(p.rx) * RAD, pos(p.ry) * RAD, pos(p.rz) * RAD, 'XYZ')); const a = [v.x, v.y, v.z].map(Math.abs), i = a.indexOf(Math.max(...a)); return a[i] > 0.999 ? i : -1; };
  // Ürün Kataloğu parçası (silindir, rakor, rulman…) satın alınır: gövdesi de iç oyukları (rakor ağız yuvası) da talaşlı imalat kontrolüne girmez
  const katalogUye = (p) => { const a = p.std ? p : p.parent != null ? parts.find((x) => x.id === p.parent) : null; return !!(a && a.std && a.std.tur === 'katalog'); };
  for (const { p, geo } of lastBrushes) {
    if (katalogUye(p)) continue;
    if (!geo.boundingBox) geo.computeBoundingBox();
    const b = geo.boundingBox, aabb = { min: [b.min.x, b.min.y, b.min.z], max: [b.max.x, b.max.y, b.max.z] }, i = parts.indexOf(p), ad = partName(p, i);
    if (i > 0 && p.op === 'sub') out.kesiciler.push({ id: p.id, sira: i, ad, tip: p.type, aabb, dik: dik(p), r: pos(p.r), rv: pos(p.rv), d: pos(p.d), yEksen: yEks(p), fit: p.fit || '', klavuz: !!(p.hole && p.hole.tur === 'klavuz'), kanal: p.kanal ? p.kanal.tur : '' });
    // hazır makine elemanları ve dışarıdan gelen ağlar (cıvata takımı, redüktör, motor…) satın alınan parçadır: talaşlı imalat
    // kontrolünde gövde sayılmaz (yoksa sacdaki delik, kutusu deliği saran cıvata takımının "içinde kapalı" sanılıyordu)
    else if (p.eleman || p.type === 'mesh') continue;
    else if (!['sheet', 'frame', 'tube', 'sweep'].includes(p.type)) out.govdeler.push({ id: p.id, sira: i, ad, tip: p.type, aabb, malzeme: partMat(p).kind, dik: dik(p) });
  }
  return out;
}
function ustaDuzelt(d) {
  const q = d && parts.find((x) => x.id === d.id);
  if (!q || d.tur !== 'rv' || !(d.deger > 0)) return false;
  commit(); q.rv = d.deger; rebuild(false); scheduleSave(); return true;
}
// arka planda: model değişince sessizce say, varsa köşede küçük bir rozet göster (dokununca Üretim sekmesi açılır)
var ustaTimer = 0, ustaChip = null;   // var: ilk çizimde (bu satırdan önce) çağrılabilir
// rozet parça düğmelerinin (çiplerin) üstüne binmesin: çipler çizim alanının üstündeyse hemen altlarına iner
function ustaYer() {
  if (!ustaChip || !view) return;
  let top = 8;
  const ch = document.getElementById('chips'), vr = view.getBoundingClientRect();
  if (ch && ch.children.length) {
    const r = ch.getBoundingClientRect();
    if (r.height > 0 && r.bottom > vr.top && r.top < vr.top + 46 && r.left < vr.left + 140) top = Math.round(r.bottom - vr.top + 6);
  }
  ustaChip.style.top = top + 'px';
}
window.addEventListener('resize', () => setTimeout(ustaYer, 50));
function ustaRozet() {
  clearTimeout(ustaTimer);
  ustaTimer = setTimeout(() => {
    let say = { crit: 0, warn: 0 };
    try { if (lastBrushes.length) say = ustaGozu(ustaModel()).say; } catch (e) { /* */ }
    const n = say.crit + say.warn;
    if (!view) return;
    if (!ustaChip) {
      ustaChip = document.createElement('button'); ustaChip.id = 'usta-chip'; ustaChip.type = 'button';
      Object.assign(ustaChip.style, { position: 'absolute', left: '8px', top: '8px', zIndex: '6', padding: '6px 10px', borderRadius: '999px', border: '1px solid #b45309', background: 'rgba(58,37,6,.92)', color: '#fde68a', font: '600 13px system-ui,sans-serif', display: 'none' });
      ustaChip.addEventListener('click', () => { tab = 'mfg'; renderPanel(); mfg.run(); });
      view.appendChild(ustaChip);
    }
    ustaChip.style.display = n ? 'block' : 'none';
    ustaYer();
    ustaChip.style.borderColor = say.crit ? '#ef4444' : '#b45309';
    ustaChip.textContent = '🧐 Usta: ' + (say.crit ? say.crit + ' kritik' : '') + (say.crit && say.warn ? ', ' : '') + (say.warn ? say.warn + ' uyarı' : '');
  }, 900);
}
const mfg = createMfg({
  getModel: mfgModel,
  ustaModel,
  duzelt: ustaDuzelt,
  mark: mfgMark,
  selectPart(id) { if (parts.some((q) => q.id === id)) { selOff = null; sel = id; refreshOverlays(); renderPanel(); toast('Parça seçildi: düzenlemek için Ölçü / Konum sekmesine geç'); } },
  render: () => { if (tab === 'mfg') renderPanel(); },
  toast,
  name: () => projName || 'model',
  version: () => rebuildCount,
  openCutOpt: () => openCutOpt({ name: fileBase(), fromCad: cadCutPieces }),
  snapshot() {
    anaCiz(); sonIslem();
    const src = renderer.domElement, c = document.createElement('canvas');
    c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0);
    return c;
  },
});

/* ---- Akıllı Kaynak Planlama: 3B dikiş gösterimi ---- */
const weldGroup = new THREE.Group();
weldGroup.visible = false;
scene.add(weldGroup);
const WELD_COL = { kose: 0xf97316, alin: 0xef4444, t: 0xa855f7 };
const weldMats = new Map();
const weldMat = (col, op) => { const k = col + ':' + op; if (!weldMats.has(k)) weldMats.set(k, new THREE.MeshBasicMaterial({ color: col, transparent: op < 1, opacity: op, depthWrite: op >= 1 })); return weldMats.get(k); };
function drawWelds() {
  weldGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.isSprite) { o.material.map.dispose(); o.material.dispose(); } });
  weldGroup.clear();
  weldSprites.length = 0;
  if (!weldPlan || !weldPlan.welds) return;
  const bb = lastClean && lastClean.boundingBox, size = bb ? bb.getSize(new THREE.Vector3()).length() : 500;
  const R = Math.max(1.2, size * 0.0025), selId = weldUI.state.sel;
  for (const w of weldPlan.welds) {
    if (w.status === 'rejected' || !w.pos) continue;
    const on = w.id === selId, col = on ? 0xfacc15 : WELD_COL[w.type] || 0x94a3b8, op = w.status === 'approved' || on ? 1 : 0.45, r = on ? R * 1.7 : R;
    const pts = (w.path || [w.pos]).map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    if (pts.length >= 2) {
      const cp = new THREE.CurvePath();
      const n = w.closed ? pts.length : pts.length - 1;
      for (let i = 0; i < n; i++) cp.add(new THREE.LineCurve3(pts[i], pts[(i + 1) % pts.length]));
      weldGroup.add(new THREE.Mesh(new THREE.TubeGeometry(cp, Math.max(8, n * 6), r, 6, false), weldMat(col, op)));
    } else weldGroup.add(Object.assign(new THREE.Mesh(new THREE.SphereGeometry(r * 3, 12, 8), weldMat(col, op)), { position: pts[0] }));
    const sp = textSprite(w.label + (w.status === 'approved' ? ' ✓' : ''));
    sp.position.set(w.pos[0], w.pos[1], w.pos[2]);
    weldGroup.add(sp); weldSprites.push(sp);
  }
  updateLabelScales();
}
// Yüksek kaliteli resim: sunum görünümünde, ekranın birkaç katı çözünürlükte çizilip yarıya küçültülür (kenarlar yumuşar),
// gölge haritası büyütülür; seçim/ölçü işaretleri resme girmez. Telefon belleği için çizim tamponu ~8 milyon piksele sınırlı.
function hqResimCanvas() {
  const gl = renderer.getContext();
  const w0 = view.clientWidth, h0 = view.clientHeight, pr0 = renderer.getPixelRatio();
  const sinir = Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), gl.getParameter(gl.MAX_TEXTURE_SIZE), 4096);
  const pr = Math.max(pr0, Math.min(4800 / Math.max(w0, h0), sinir / Math.max(w0, h0), Math.sqrt(8e6 / (w0 * h0))));
  const ovlVis = ovl.visible, golge = light.shadow.mapSize.x;
  try {
    ovl.visible = false;
    renderer.setPixelRatio(pr); renderer.setSize(w0, h0, false);
    const v = renderer.getDrawingBufferSize(new THREE.Vector2());
    rt.setSize(v.x, v.y); edgeMat.uniforms.uTexel.value.set(1 / v.x, 1 / v.y);
    if (light.castShadow) { light.shadow.mapSize.set(4096, 4096); if (light.shadow.map) { light.shadow.map.dispose(); light.shadow.map = null; } }
    anaCiz(); sonIslem();
    const c = document.createElement('canvas');
    c.width = Math.round(v.x / 2); c.height = Math.round(v.y / 2);
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(renderer.domElement, 0, 0, v.x, v.y, 0, 0, c.width, c.height);
    return c;
  } finally {
    ovl.visible = ovlVis;
    if (light.shadow.mapSize.x !== golge) { light.shadow.mapSize.set(golge, golge); if (light.shadow.map) { light.shadow.map.dispose(); light.shadow.map = null; } }
    renderer.setPixelRatio(pr0); resize();
  }
}
function hqResim() {
  if (!modelMesh) { toast('Önce bir model çiz'); return; }
  if (settings.gorunum !== 'sunum') { settings.gorunum = 'sunum'; sunumUygula(); rebuild(); afterSettings(); }
  let c;
  try { c = hqResimCanvas(); } catch (e) { toast('Resim alınamadı: ' + (e && e.message ? e.message : e)); return; }
  c.toBlob((bl) => { if (!bl) { toast('Resim alınamadı'); return; } saveBlob(bl, fileBase() + '-sunum.png'); toast('Resim indirildi: ' + c.width + '×' + c.height + ' piksel'); }, 'image/png');
}
function shot3D() {
  anaCiz(); sonIslem();
  const src = renderer.domElement, c = document.createElement('canvas');
  c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0);
  return c;
}
const weldUI = createWeldUI({
  getModel: mfgModel,
  getPlan: () => weldPlan,
  setPlan: (p) => { weldPlan = p; },
  commit,
  changed: () => { scheduleSave(); renderPanel(); if (tab !== 'weld') drawWelds(); },
  render: () => { if (tab === 'weld') renderPanel(); else drawWelds(); },
  focus(w) {
    drawWelds();
    if (!w || !w.pos) return;
    const box = new THREE.Box3();
    for (const p of w.path && w.path.length ? w.path : [w.pos]) box.expandByPoint(new THREE.Vector3(p[0], p[1], p[2]));
    const c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3()).multiplyScalar(3).max(new THREE.Vector3(120, 120, 120));
    fit(new THREE.Box3().setFromCenterAndSize(c, sz));
  },
  toast,
  name: () => projName || 'model',
  parts: () => parts.filter((q) => !q.hidden && !(parts.indexOf(q) > 0 && q.op === 'sub')).map((q) => ({ id: q.id, name: partName(q, parts.indexOf(q)) })),
  bbox: () => (lastClean && lastClean.boundingBox ? { min: lastClean.boundingBox.min.toArray(), max: lastClean.boundingBox.max.toArray() } : null),
  version: () => rebuildCount,
  openSheet: () => makeSheet(false),
  snapshot: shot3D,
});

/* ---- Akıllı Ağırlık ve Ağırlık Merkezi ---- */
// her parçanın kendine ait katısı: parça − (sıralamada kendinden sonra gelen bütün parçalar). Birleştirme sırayla yapıldığı için
// bir noktadaki malzeme, o noktayı kapsayan son parçaya aittir; böylece oyuklar düşülür, iç içe hacim iki kez sayılmaz.
// Hız: kutuları yalnız değen (yüz yüze oturan) parçalar çıkarılmaz; hazır bileşenler (ağ parçaları) modeldeki gibi ayrı gövdedir,
// başka eklemeyle kesişmez (yalnız oyma parçalar onlardan düşülür); her parçanın sonucu anahtarıyla saklanır (bir parça değişince
// yalnız onu etkileyenler yeniden hesaplanır). Sonuç hacmi tutarsızsa (CSG bozulursa) parçanın kendi hacmi kullanılır (yaklaşık).
let agirlikBellek = new Map();
function weightItems() {
  const B = lastBrushes.map(({ p, geo }) => {
    if (!geo.boundingBox) geo.computeBoundingBox();
    let k = null; try { k = ozet(JSON.stringify(p)); } catch (e) { k = null; }
    return { p, geo, sub: parts.indexOf(p) > 0 && p.op === 'sub', box: geo.boundingBox, k };
  });
  const keep = evaluator.useGroups;
  evaluator.useGroups = false;
  const items = [], yeni = new Map();
  try {
    B.forEach((b, i) => {
      if (b.sub) return;
      let tris, exact = true, ortak = [];   // ortak: düşülmeden bırakılan küçük çakışmalar (montajda birleşik gövde sayılır)
      const later = B.slice(i + 1).filter((o) => degerMi(o.box, b.box) && (o.sub || (b.p.type !== 'mesh' && o.p.type !== 'mesh')));
      const anahtar = b.k && later.every((o) => o.k) ? ozet(b.k + '>' + later.map((o) => (o.sub ? 'S' : 'A') + o.k).join(',')) : null;
      const eski = anahtar && agirlikBellek.get(anahtar);
      if (eski) { tris = eski.tris; exact = eski.exact; ortak = eski.ortak; }
      else {
        try {
          if (!later.length) tris = geoTris(b.geo);
          else {
            const v0 = hacim(b.geo);
            // başka bir eklemeyle çakışma hacmi (kutuların kesişimi, üst sınır) parçanın %0,5'inden azsa CSG'ye girilmez:
            // ör. 3 mm sacdan geçen Ø12 mil 432 mm³ (1 dm³ sacın %0,04'ü) ama çakışık yüzlerde saniyeler sürebiliyor.
            // Atlanan toplam %0,1'i aşarsa parça "tahmini" görünür.
            let atlanan = 0;
            const kutuHacmi = (o) => { const k = o.box.clone().intersect(b.box); return Math.max(0, k.max.x - k.min.x) * Math.max(0, k.max.y - k.min.y) * Math.max(0, k.max.z - k.min.z); };
            const kes = later.filter((o) => {
              if (o.sub) return true;
              const kv = kutuHacmi(o);
              if (kv < 0.005 * Math.abs(v0)) { atlanan += kv; ortak.push(o.p.id); return false; }
              return true;
            });
            const dus = (liste) => {   // b − liste; hacim tutarsızsa null (çakışık yüzlerde CSG bozulabiliyor)
              let res = new Brush(b.geo.clone()); res.updateMatrixWorld();
              for (const o of liste) {
                const ob = new Brush(o.geo.clone()); ob.updateMatrixWorld();
                const nx = evaluator.evaluate(res, ob, SUBTRACTION);
                res.geometry.dispose(); ob.geometry.dispose();
                res = nx; res.updateMatrixWorld();
              }
              // sağlamlık: hacim artmamalı ve sonuç parçanın kendi kutusundan taşmamalı (bozuk CSG başıboş köşe üretebiliyor)
              res.geometry.computeBoundingBox();
              const kb = res.geometry.boundingBox, pay = 0.01;
              const icinde = kb.isEmpty() || (kb.min.x >= b.box.min.x - pay && kb.min.y >= b.box.min.y - pay && kb.min.z >= b.box.min.z - pay && kb.max.x <= b.box.max.x + pay && kb.max.y <= b.box.max.y + pay && kb.max.z <= b.box.max.z + pay);
              const v1 = hacim(res.geometry), ok = icinde && v1 >= -1 && v1 <= v0 + 0.002 * Math.abs(v0) + 1;
              const t = ok ? geoTris(res.geometry) : null;
              res.geometry.dispose();
              return t;
            };
            tris = kes.length ? dus(kes) : geoTris(b.geo);
            if (!tris) {
              // hepsi birden olmadı: yalnız oyuklar (delikler doğru düşülsün); eklemelerle çakışma birleşik gövde sayılır
              const oyuk = kes.filter((o) => o.sub), ek = kes.filter((o) => !o.sub);
              tris = oyuk.length ? dus(oyuk) : geoTris(b.geo);
              if (!tris) { tris = geoTris(b.geo); exact = false; }   // delikler de düşülemedi
              for (const o of ek) { ortak.push(o.p.id); atlanan += kutuHacmi(o); }
            }
            if (atlanan > 0.001 * Math.abs(v0)) exact = false;
          }
        } catch (err) { tris = geoTris(b.geo); exact = false; }
      }
      if (anahtar) yeni.set(anahtar, { tris, exact, ortak });
      const m = partMat(b.p), custom = Number(b.p.rho) > 0 ? Number(b.p.rho) : null;
      items.push({ id: b.p.id, name: partName(b.p, parts.indexOf(b.p)), type: b.p.type, p: b.p, tris, exact, ortak, material: { id: m.id, name: m.name, rho: m.rho, kind: m.kind }, rho: custom ?? m.rho, rhoSrc: custom != null ? 'özel' : b.p.mat ? 'malzeme' : 'varsayılan' });
    });
  } finally { evaluator.useGroups = keep; }
  agirlikBellek = yeni;
  return items;
}
let wgtCache = { key: null, res: null };
function weightCompute() {
  const key = rebuildCount + '|' + (settings.mat || '') + '|' + parts.map((q) => q.id + ':' + (q.mat || '') + ':' + (q.rho || '')).join(',');
  if (wgtCache.key !== key) wgtCache = { key, res: lastBrushes.length ? analyzeWeight(weightItems()) : null };
  return wgtCache.res;
}
const wgtGroup = new THREE.Group();
scene.add(wgtGroup);
const wgtShowLift = { on: false };
let wgtTimer = 0;
function scheduleWeightMarker() { clearTimeout(wgtTimer); wgtTimer = setTimeout(drawWeightMarker, 250); }
function drawWeightMarker() {
  wgtGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map) o.material.map.dispose(); });
  wgtGroup.clear();
  wgtSprites.length = 0;
  // Ağırlık merkezi katmanı sekmeden bağımsızdır: kullanıcı görünürlüğü açtıysa tüm çalışma alanlarında kalır.
  if (!settings.cogShow || !lastClean) return;
  let R;
  try { R = weightCompute(); } catch (err) { return; }
  if (!R || !R.total.com) return;
  const c = new THREE.Vector3(...R.total.com), size = lastClean.boundingBox.getSize(new THREE.Vector3()).length();
  const r = Math.max(4, size * 0.022);
  // ağırlık merkezi sembolü: dörtte bir boyalı küre (kırmızı / beyaz), her zaman önde
  const red = new THREE.MeshBasicMaterial({ color: 0xdc2626, depthTest: false, depthWrite: false });
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, depthWrite: false });
  for (let k = 0; k < 4; k++) for (let tq = 0; tq < 2; tq++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 6, k * Math.PI / 2, Math.PI / 2, tq * Math.PI / 2, Math.PI / 2), (k + tq) % 2 ? red : white);
    m.position.copy(c); m.renderOrder = 1001; wgtGroup.add(m);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 1.05, r * 0.08, 6, 32), new THREE.MeshBasicMaterial({ color: 0x111827, depthTest: false }));
  ring.position.copy(c); ring.renderOrder = 1002; wgtGroup.add(ring);
  const lbl = textSprite('AM · ' + fkg(R.total.kg));
  lbl.position.copy(c).add(new THREE.Vector3(0, r * 2.2, 0)); wgtGroup.add(lbl); wgtSprites.push(lbl);
  const Bl = R.balance;
  if (Bl) {
    const floorY = Bl.ymin + 0.5;
    const dl = new THREE.Line(new THREE.BufferGeometry().setFromPoints([c, new THREE.Vector3(c.x, floorY, c.z)]), new THREE.LineDashedMaterial({ color: 0xdc2626, dashSize: r * 0.8, gapSize: r * 0.5, depthTest: false }));
    dl.computeLineDistances(); dl.renderOrder = 1000; wgtGroup.add(dl);
    const cr = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(c.x - r, floorY, c.z), new THREE.Vector3(c.x + r, floorY, c.z), new THREE.Vector3(c.x, floorY, c.z - r), new THREE.Vector3(c.x, floorY, c.z + r)]), new THREE.LineBasicMaterial({ color: 0xdc2626, depthTest: false }));
    cr.renderOrder = 1000; wgtGroup.add(cr);
    if (Bl.hull.length >= 2) {
      const col = { ok: 0x22c55e, care: 0xeab308, high: 0xf97316, tips: 0xef4444, line: 0xef4444 }[Bl.status] || 0x22c55e;
      const hp = Bl.hull.map((q) => new THREE.Vector3(q[0], floorY, q[1]));
      const hl = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(hp), new THREE.LineBasicMaterial({ color: col, depthTest: false }));
      hl.renderOrder = 1000; wgtGroup.add(hl);
    }
    if (Bl.feet.length > 1 && Bl.feet.length <= 12) for (const f of Bl.feet) { const sp = textSprite(fkg(f.kg)); sp.position.set(f.c[0], floorY, f.c[1]); wgtGroup.add(sp); wgtSprites.push(sp); }
  }
  const L = R.lift;
  if (wgtShowLift.on && L) {
    const hook = new THREE.Vector3(c.x, L.points[0].y + L.legs[0].hookHeight, c.z);
    const ym = new THREE.MeshBasicMaterial({ color: 0xfacc15, depthTest: false });
    const segs = [];
    for (const q of L.points) {
      const pnt = new THREE.Vector3(q.x, q.y, q.z);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r * 0.6, r * 1.4, 12), ym);
      cone.rotation.x = Math.PI; cone.position.copy(pnt).add(new THREE.Vector3(0, r * 0.7, 0)); cone.renderOrder = 1001; wgtGroup.add(cone);
      segs.push(pnt, hook);
      const sp = textSprite(fkg(q.kg)); sp.position.copy(pnt).add(new THREE.Vector3(0, r * 2, 0)); wgtGroup.add(sp); wgtSprites.push(sp);
    }
    const sl = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(segs), new THREE.LineBasicMaterial({ color: 0xfacc15, depthTest: false }));
    sl.renderOrder = 1000; wgtGroup.add(sl);
  }
  updateLabelScales();
}
const mekaUI = createMekaUI({
  render: () => { if (tab === 'meka') renderPanel(); },
  toast: (m) => toast(m),
  name: () => (projName || 'model').replace(/[^\w\-çğıöşüÇĞİÖŞÜ ]+/g, '_'),
  saveBlob: (b, n) => saveBlob(b, n),
  ekle: (t) => { tarifEkle(t); toast(t.ad + ' çizime eklendi'); },   // "Hareketi anlat" 3B taslağı
  parts: () => parts.map((q, i) => ({ id: q.id, name: partName(q, i) })),
  descs: () => parts.filter((q) => !q.hidden).map(occtDesc),   // STEP AP242 için B-Rep parça tanımları
  occt: (op, args) => occtUI.call(op, args),
  changed: () => scheduleSave(),
  modelVar: () => !!(lastClean && lastClean.boundingBox),
  resim: () => {   // teknik resim JPEG (proje raporu / teknik dosya için)
    const cv = sheetCanvas(); if (!cv) return null;
    const b64 = cv.toDataURL('image/jpeg', 0.9).split(',')[1], bin = atob(b64), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return { jpeg: u, w: cv.width, h: cv.height };
  },
  montaj: () => { const r = analyzeAssembly(asmModel(), { answers: asmAnswers }); return { steps: r.steps.map((x) => ({ ids: x.ids, names: x.names, base: x.base, ai: x.ai })), parts: r.parts.map((q) => ({ id: q.id, kind: q.kind })) }; },
  hammadde: (Q) => {   // satın alma listesi için: parçaların hammadde biçimi + Q makine için profil kesim planı
    const C = costUI.config, m = costModel(), c = computeCost(m, C, Math.max(1, Math.round(Q) || 1));
    return { parcalar: m.parts.map((p) => ({ ad: p.name, malzeme: p.material ? p.material.name : '', rho: p.rho, kg: p.kg, stock: p.stock })), profiller: c.mat.profiles.map((p) => ({ ad: p.name, boy: p.bars, stok: p.stock, kg: p.raw })), pay: c.P.allowance, sacFire: c.P.sheetScrap };
  },
  maliyet: () => { const C = costUI.config, c = computeCost(costModel(), C, C.qty); return { unit: c.unit, total: c.total, adet: C.qty, complete: c.complete }; },
  focusPart: (id) => {
    const b = lastBrushes.find((x) => x.p.id === id);
    if (!b) { toast('Bağlı parça modelde yok (silinmiş ya da gizli)'); return; }
    selOff = null; sel = id; refreshOverlays();
    if (!b.geo.boundingBox) b.geo.computeBoundingBox();
    fit(b.geo.boundingBox.clone().expandByScalar(b.geo.boundingBox.getSize(new THREE.Vector3()).length() * 0.3));
    renderPanel();
  },
});
mekaUI.setProject(mekaPending); mekaReady = true;
const weightUI = createWeightUI({
  compute: weightCompute,
  materials: MATERIALS,
  partMat(id) { const q = parts.find((x) => x.id === id) || {}; const m = partMat(q); return { id: m.id, custom: Number(q.rho) > 0 ? Number(q.rho) : null, src: Number(q.rho) > 0 ? 'özel' : q.mat ? 'malzeme' : 'varsayılan' }; },
  setMat(id, mid) { const q = parts.find((x) => x.id === id); if (!q) return; commit(); q.mat = mid; scheduleSave(); renderPanel(); },
  setRho(id, v) { const q = parts.find((x) => x.id === id); if (!q) return; commit(); if (v == null) delete q.rho; else q.rho = v; scheduleSave(); renderPanel(); },
  focusPart(id) {
    const b = lastBrushes.find((x) => x.p.id === id);
    if (!b) return;
    selOff = null; sel = id; refreshOverlays();
    if (!b.geo.boundingBox) b.geo.computeBoundingBox();
    fit(b.geo.boundingBox.clone().expandByScalar(b.geo.boundingBox.getSize(new THREE.Vector3()).length() * 0.3));
    renderPanel();
  },
  get show3D() { return !!settings.cogShow; },
  set show3D(v) { settings.cogShow = !!v; saveSettings(); },
  get showLift() { return wgtShowLift.on; },
  set showLift(v) { wgtShowLift.on = !!v; },
  render: () => { if (tab === 'wgt') renderPanel(); else drawWeightMarker(); },
  toast,
  name: () => projName || 'model',
  snapshot: shot3D,
});

/* ---- Kalıp tasarımı (plastik enjeksiyon): analiz renkleri, ayırma düzlemi, erkek / dişi kalıp önizlemesi ---- */
var kalipGroup = new THREE.Group();   // var: yeniden çizim modül yüklenirken çağrılırsa henüz tanımsız olabilir
kalipGroup.visible = false;
scene.add(kalipGroup);
var kalipCizim = { tris: null, A: null, renk: null, yarilar: null, yariMesh: [] };
function kalipTemizle(obj) { kalipGroup.remove(obj); obj.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose()); }); }
function kalipCiz(d) {
  if (!d || tab !== 'kalip') { kalipGroup.visible = false; return; }
  kalipGroup.visible = true;
  // yüz renkleri (analiz değişince yeniden kurulur)
  if (kalipCizim.renk && (kalipCizim.A !== d.A || kalipCizim.tris !== d.tris)) { kalipTemizle(kalipCizim.renk); kalipCizim.renk = null; }
  if (!kalipCizim.renk && d.A && d.tris) {
    const n = d.A.n, col = new Float32Array(n * 9), c = new THREE.Color();
    for (let i = 0; i < n; i++) { c.setHex(KALIP_RENK[d.A.sinif[i]] || 0x64748b); for (let v = 0; v < 3; v++) { col[i * 9 + v * 3] = c.r; col[i * 9 + v * 3 + 1] = c.g; col[i * 9 + v * 3 + 2] = c.b; } }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(d.tris.slice(0, n * 9), 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.78, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide }));
    m.renderOrder = 3; m.name = 'kalip-renk'; m.layers.set(1);
    kalipGroup.add(m); kalipCizim.renk = m; kalipCizim.A = d.A; kalipCizim.tris = d.tris;
  }
  if (kalipCizim.renk) kalipCizim.renk.visible = !!d.renkli;
  // ayırma düzlemi
  const eski = kalipGroup.getObjectByName('kalip-duzlem');
  if (eski) kalipTemizle(eski);
  if (d.blok && d.A) {
    const k = 'xyz'.indexOf(d.eksen[1]), B = d.blok.erkek, i0 = (k + 1) % 3, j0 = (k + 2) % 3;
    const pos = [], cor = (u, v) => { const p = [0, 0, 0]; p[k] = d.A.seviye; p[i0] = u; p[j0] = v; return p; };
    const a = cor(B.min[i0], B.min[j0]), b = cor(B.max[i0], B.min[j0]), cc = cor(B.max[i0], B.max[j0]), dd = cor(B.min[i0], B.max[j0]);
    pos.push(...a, ...b, ...cc, ...a, ...cc, ...dd);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: d.yarilar ? 0.08 : 0.18, depthWrite: false, side: THREE.DoubleSide }));
    m.name = 'kalip-duzlem'; m.renderOrder = 2; m.layers.set(1);
    kalipGroup.add(m);
  }
  // kalıp yarıları
  if (kalipCizim.yarilar !== d.yarilar) {
    for (const m of kalipCizim.yariMesh) kalipTemizle(m);
    kalipCizim.yariMesh = []; kalipCizim.yarilar = d.yarilar;
    if (d.yarilar) {
      for (const [t, renk, ad] of [[d.yarilar.erkek, 0x60a5fa, 'kalip-erkek'], [d.yarilar.disi, 0xf59e0b, 'kalip-disi']]) {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(t, 3)); g.computeVertexNormals();
        const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: renk, metalness: 0.2, roughness: 0.55 }));
        // katman 1: modelin kenar geçişine (derinlik aralığı modele göre) girmez. Kenar çizgisi çizilmez: CSG çıktısındaki
        // T kavşakları düz yüzlerde sahte çizgi bırakır; düz gölgelendirme yüzleri zaten ayırır
        m.name = ad; m.layers.set(1);
        g.computeBoundingBox();
        const cerceve = new THREE.Box3Helper(g.boundingBox.clone(), 0x0f172a); cerceve.layers.set(1); m.add(cerceve);   // blok dış kenarları
        kalipGroup.add(m); kalipCizim.yariMesh.push(m);
      }
    }
  }
  const yeniYari = kalipCizim.yariMesh.length && kalipCizim.sigdi !== d.yarilar;
  if (kalipCizim.yariMesh.length && d.blok) {
    const k = 'xyz'.indexOf(d.eksen[1]), sg = d.eksen[0] === '-' ? -1 : 1;
    const H = (d.blok.disi.max[k] - d.blok.disi.min[k]) + (d.blok.erkek.max[k] - d.blok.erkek.min[k]);
    const ac = d.acik ? H * 0.6 : 0;
    const [er, di] = kalipCizim.yariMesh;
    er.position.set(0, 0, 0); di.position.set(0, 0, 0);
    er.position.setComponent(k, -sg * ac); di.position.setComponent(k, sg * ac);
  }
  if (yeniYari) {   // yeni oluşan kalıp bütünüyle görünsün (açık hâliyle)
    kalipCizim.sigdi = d.yarilar;
    const kb = new THREE.Box3();
    for (const m of kalipCizim.yariMesh) { m.geometry.computeBoundingBox(); kb.union(m.geometry.boundingBox.clone().translate(m.position)); }
    if (!kb.isEmpty()) fit(kb);
  }
}
// parçalar sırasıyla (ekle / oy) dünya üçgenleri: kalıp boşluğu bunlardan, temas yüzü kalmadan yeniden kurulur
function kalipParcalar() {
  return lastBrushes.map(({ p, geo }, i) => ({ op: i > 0 && p.op === 'sub' ? 'sub' : 'add', tris: geoTris(geo) })).filter((x) => x.tris.length >= 36);
}
var kalipUI = createKalipUI({   // var: modelChanged modül yüklenirken çağrılabilir
  parcalar: kalipParcalar,
  tris() {   // aynı model için aynı dizi (analiz önbelleği kimliğe bakar)
    if (!lastClean || !lastClean.attributes.position.count) return null;
    if (kalipCizim.kaynak !== lastClean) { kalipCizim.kaynak = lastClean; kalipCizim.ucgen = geoTris(lastClean); }
    return kalipCizim.ucgen;
  },
  ciz: kalipCiz,
  stl(t, ad) { saveBlob(new Blob([toSTLBinary(t, true)], { type: 'model/stl' }), ad.replace(/[^\w\-çğıöşüÇĞİÖŞÜ ]+/g, '_') + '.stl'); toast('STL indirildi (' + Math.floor(t.length / 9) + ' üçgen)'); },
  render: () => { if (tab === 'kalip') renderPanel(); },
  toast,
  name: () => projName || 'model',
});

/* ---- AI Mühendis: araçların uygulamadaki karşılıkları (salt okunur; değişiklik yalnız kullanıcı onayıyla aiOneriUygula) ---- */
const r1 = (v) => (Number.isFinite(v) ? Math.round(v * 10) / 10 : v);
let yardimDizini = null;
const PENCERE_ADI = { cad: '2B çizim', elm: 'Makine elemanları', aid: 'Yazıyla düzenle', yardim: 'Nasıl yaparım?', sk: 'Kroki çizimi', cutopt: 'Kesim optimizasyonu', sase: 'Şase çizimi', dlg: 'Proje penceresi', guide: 'Rehber ve örnekler', pal: 'Komut paleti' };
// Düğmelerin gerçek yeri ve simgesi: model "➕ menüsü" ya da "❓ Rehber" gibi ekranda olmayan şeyler uydurmasın.
function muhDuzen(yeni) {
  if (!yeni) return 'Klasik arayüz. Üst sıra soldan sağa: ↶ Geri, ↷ İleri, 🎤 Sesli komut, 💾 Projeler, ⬇ STL, ✋Taşı, 🔎 Nasıl yaparım?, 🤖 AI (AI Mühendis), ❓ Rehber ve örnekler, ▲ paneli aç/kapat. Panelin içinde ekleme düğmeleri (+ Kutu, + Silindir, + Küre, + Koni, + Boru, Süpürme, Loft…) ve altında sekmeler (Ölçü, Konum vb.). Komut ara düğmesi bu arayüzde yok.';
  const masaustu = matchMedia('(min-width: 1000px)').matches;
  const ust = masaustu
    ? 'Üst çubuk: ☰ menü, proje adı, bölüm düğmeleri (Tasarım / Analiz / Üretim / Mekatronik), Komut ara (büyüteç), Geri al, İleri al, Projeler (klasör), Sesli komut (mikrofon), mor AI yazısı (AI Mühendis), kitap simgesi (Nasıl yaparım?), Rehber ve örnekler (soru işareti daire), STL indir.'
    : 'Telefon ekranı. Üst çubuk soldan sağa: ☰ menü, proje adı, büyüteç (Komut ara), Geri al, İleri al, mor AI yazısı (AI Mühendis), kitap simgesi (Nasıl yaparım?). Bölüm düğmeleri (Tasarım / Analiz / Üretim / Mekatronik) EN ALTTA. Onların hemen üstünde hızlı araç çubuğu: Kutu, Silindir, Kroki, Delik, Tümü (Tümü bölümün bütün araçlarını açar). Sol kenarda dikey düzenleme çubuğu: Taşı, Özellikler paneli (ayar simgesi). Sağ kenarda görünüm çubuğu: Ekrana sığdır, el simgesi (Parmakla kontrol). Parça seçilince özellikler paneli alttan açılır; panelin üstünde gruplar (Şekil, İşlem, Yerleşim, Montaj, Görünüm, Çıktı), grubun altında sekmeler (ör. Şekil → Ölçü, Tür, Değişken; Yerleşim → Konum, Döndür, Çoğalt). Tümü listesinin başlıkları: Şekil ekle, Çiz ve modelle, Delik, Kütüphane (Ürün kataloğu, Makine elemanları), Tara ve ölç (Parça tarama, Tarama / STL içe aktar, Telefon cetveli, Malzeme analizi), Deneysel tarama (dokununca açılır: Canlı 3B tarama, LUMEN SCAN), Yapay zekâ (Yazıyla düzenle, Tek fotoğraftan model).';
  return ust + ' ☰ menü içinde: Bölüm değiştir (Makine / Tekstil / Ayakkabı); Dosya: Projeler, Bulut yedeği, STL indir; Kontrol: Sesli komut, Parmakla kontrol; Yardım: Yardım ve örnekler (Rehber: Nasıl yaparım?, Komut kılavuzu, hazır örnekler), Hakkında. Komut arama üstteki büyüteçtedir. Ekranda "➕ menüsü" ya da "❓" düğmesi YOK; bunları söyleme.';
}
function muhEkran() {
  const yeni = !!window.__shell;
  const pencereler = [...document.body.children].filter((e) => e.id && e.id !== 'muh' && e.id !== 'app' && e.offsetParent !== null && /fixed|absolute/.test(getComputedStyle(e).position) && +getComputedStyle(e).zIndex >= 40).map((e) => PENCERE_ADI[e.id] || e.id).slice(0, 8);
  const govde = ($('tabbody') && $('tabbody').innerText || '').replace(/\n{2,}/g, '\n').slice(0, 1800);
  return {
    arayuz: yeni ? 'yeni arayüz (Tasarım / Analiz / Üretim / Mekatronik bölümleri, sekmeler bölümün içinde)' : 'klasik arayüz (üst sıra düğmeler, altta sekmeler)',
    ekran_duzeni: muhDuzen(yeni),
    acik_sekme: tab, acik_sekme_adi: (TABS.find(([k]) => k === tab) || [tab, tab])[1], sekme_aciklamasi: ($('tabhint') && $('tabhint').textContent || '').slice(0, 600),
    sekmede_gorunen_metin: govde, secili_parca: hasSel() ? partName(cur(), parts.indexOf(cur())) : null, parca_sayisi: parts.length,
    son_mesajlar: sonMesajlar.map((x) => ({ metin: x.metin, saniye_once: Math.round((Date.now() - x.saniye_once) / 1000) })).reverse(),
    acik_pencereler: pencereler, sekmeler: TABS.map(([k, l]) => ({ anahtar: k, ad: l.replace(/^[^\p{L}]+/u, '') })),
  };
}
function muhMontaj() {
  const r = analyzeAssembly(asmModel(), { answers: asmAnswers });
  return {
    sorunlar: r.problems.map((x) => ({ onem: x.sev === 'crit' ? 'kritik' : x.sev === 'warn' ? 'uyarı' : 'bilgi', baslik: x.title, aciklama: x.text })).slice(0, 30),
    adim_sayisi: r.steps.length, adimlar: r.steps.slice(0, 25).map((x) => x.text), cevap_bekleyen_soru: r.questions.length, ornek_sorular: r.questions.slice(0, 5).map((q) => q.text),
    baglanti_elemanlari: r.bom.slice(0, 20), delik: r.holes, mil_gecis_deligi: r.milDelik, takilamayan: r.stuck.length,
    kaynak: 'Uygulamanın montaj motoru (gerçek geometri, ışın / çakışma testi). Bağlantı türü bilinmeyen değen parçalar soru olarak kalır; Montaj planı sekmesinde cevaplanır.',
  };
}
function muhAgirlik() {
  const R = weightCompute();
  if (!R || !R.parts.length) return { hata: 'Görünür katı parça yok' };
  const T = R.total;
  return {
    toplam_kg: r1(T.kg), hacim_cm3: r1(T.volume / 1000), agirlik_merkezi_mm: T.com ? T.com.map(Math.round) : null, tahmini: !!R.estimate,
    malzemeye_gore: R.byMat.map(([k, v]) => ({ malzeme: k, kg: r1(v) })), denge: R.balance ? { durum: R.balance.status, aciklama: R.balance.text, devrilme_acisi: r1(R.balance.tipDeg) } : null,
    notlar: R.notes.map((n) => n.text), parcalar: R.parts.slice().sort((a, b) => (b.kg || 0) - (a.kg || 0)).slice(0, 25).map((p) => ({ ad: p.name, kg: r1(p.kg), kesin: !!p.exact })),
    kaynak: 'Gerçek 3B hacim × parçaların malzeme yoğunluğu. Malzemesi seçilmeyen parça varsayılan malzemeyle hesaplanır.',
  };
}
async function muhUretim() {
  const model = mfgModel();
  if (!model.parts.length) return { hata: 'Görünür parça yok' };
  const R = await mfgAnalyze(model, { mode: 'auto', tick: () => new Promise((r) => setTimeout(r, 0)) });
  let U = { issues: [] };
  try { U = ustaGozu(ustaModel()); } catch (e) { /* usta gözü çalışmazsa yalnız üretilebilirlik */ }
  const oz = (x) => ({ onem: x.sev === 'crit' ? 'kritik' : x.sev === 'warn' ? 'uyarı' : 'öneri', tur: x.cat, baslik: x.title, aciklama: String(x.text || x.desc || '').slice(0, 400), cozum: x.fix ? String(x.fix).slice(0, 300) : undefined });
  return { bulgular: [...R.issues, ...U.issues].slice(0, 40).map(oz), toplam: R.issues.length + U.issues.length, kaynak: 'Uygulamanın üretilebilirlik kontrolü ve Usta gözü (gerçek geometri). Ön kontroldür; Üretim sekmesinde bulguya dokununca bölge gösterilir.' };
}
function muhKalip({ eksen, minAci, plastik }) {
  if (!lastClean) return { hata: 'Model yok' };
  const T = geoTris(lastClean), A = KLP.analiz(T, { eksen, minAci });
  const top = A.alan.toplam || 1, yuz = (v) => r1(v / top * 100);
  const iz = KLP.izdusumAlani(T, eksen), K = KLP.kapamaKuvveti(iz, plastik), P = KLP.PLASTIKLER[plastik] || KLP.PLASTIKLER.abs, V = Math.abs(KLP.hacim(T));
  return {
    eksen, en_az_cikma_acisi: minAci, yuzde: { disi_taraf: yuz(A.alan.disi), erkek_taraf: yuz(A.alan.erkek), cikma_acisi_yetersiz: yuz(A.alan.yetersiz), ters_aci: yuz(A.alan.ters) },
    ters_aci_ucgen: A.tersSay, en_kucuk_cikma_acisi: A.enKucukAci == null ? null : r1(A.enKucukAci), izdusum_cm2: r1(iz / 100),
    kapama_kuvveti_ton: [r1(K.min), r1(K.max)], plastik: P.ad, parca_hacmi_cm3: r1(V / 1000), parca_agirligi_g: r1(V / 1000 * P.yog), cekme_payi_tipik: P.cekme,
    kaynak: 'Uygulamanın kalıp analizi (yüz normalleri + ışın testi). Kapama kuvveti kaba kuraldır. Kalıp sekmesinde renkli gösterilir.',
  };
}
function muhDayanim(p) {
  const m = partMat(p), out = { parca: partName(p, parts.indexOf(p)), malzeme: { ad: m.name, E_GPa: m.E, akma_MPa: m.sy, uzama_yuzde: m.A }, uyarilar: bendWarnings(p) };
  if (p.type === 'sheet') { const c = sheetCalc(p), r = minBendRadius(m, c.T); out.sac = { kalinlik: c.T, ic_bukum_yaricapi: c.R, en_kucuk_guvenli_yaricap: r1(r.R) }; }
  out.not = 'Yük testi (gerilme, sehim, burkulma) için yük, mesnet ve açıklık gerekir: Dayanım sekmesinde yük girilir; sonlu elemanlar analizi Analiz sekmesindedir.';
  return out;
}
function muhKomutlar(q) {
  const t = tabFold(q).split(/\s+/).filter((w) => w.length > 1);
  const puan = (c) => { const metin = tabFold([c.names.tr, ...c.aliases.tr, c.description.tr, c.id].join(' ')); return t.reduce((n, w) => n + (metin.includes(w) ? 1 : 0), 0); };
  return commandRegistry.list().map((c) => [c, puan(c)]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 12)
    .map(([c]) => ({ id: c.id, ad: c.names.tr, aciklama: c.description.tr || undefined, kisayol: c.shortcuts.length ? c.shortcuts : undefined }));
}
var muhAraclar = aracKatmani({
  baglamIzni: muhBaglamIzni,
  proje: () => ({ ad: projName || 'model', birim: settings.unit || 'mm', surum: rebuildCount }),
  parcalar: () => parts, parcaAdi: (p) => partName(p, parts.indexOf(p)), malzeme: (p) => partMat(p), kutular: aiKutular,
  secili: () => (hasSel() ? cur().id : null), ozet: () => modelOzeti(parts, aiKutular()),
  modelKutusu: () => (lastClean && lastClean.boundingBox ? { min: lastClean.boundingBox.min.toArray().map(r1), max: lastClean.boundingBox.max.toArray().map(r1) } : null),
  ekran: muhEkran,
  rehber: (q) => { if (!yardimDizini) yardimDizini = YARDIM_KONULAR.map(yardimDizinle); return yardimAra(q, yardimDizini, { en: 5 }).map((r) => { const k = r.k || r; return { baslik: k.baslik, ozet: k.ozet, adimlar: k.adimlar, ipucu: k.ipucu, gider: k.git }; }); },
  komutlar: muhKomutlar, sekmeVar: (k) => TABS.some(([t]) => t === k), komutVar: (id) => !!commandRegistry.get(id),
  montaj: muhMontaj, agirlik: muhAgirlik, uretim: muhUretim, kalip: muhKalip, dayanim: muhDayanim,
  yukTesti: (g) => yukTesti(ownItems().map((it) => { const q = parts.find((x) => x.id === it.id); return { id: it.id, name: it.name, tris: it.tris, matId: partMat(q || it.p).id }; }), MATERIALS, g, cozWorker),
  saseBilgisi: (g = {}) => {
    // şase: verilen kimlik → seçili parça → projedeki tek konstrüksiyon. Hazır tipler (masa, kutu, raf…) de okunur;
    // serbest (Kendin çiz) şasede ayrıca kaynak çizimin düğüm / çubukları gelir.
    const sase = (q) => q && q.type === 'frame';
    const serbest = (q) => sase(q) && q.fr === 'serbest';
    const hepsi = parts.filter((q) => sase(q) && !q.hidden);
    const p = Number.isInteger(g.id) ? parts.find((q) => q.id === g.id) : hasSel() && sase(cur()) ? cur() : hepsi.length === 1 ? hepsi[0] : null;
    if (sase(p) && !serbest(p)) return { parca_id: p.id, parca_no: parts.indexOf(p) + 1, parca_adi: partName(p, parts.indexOf(p)), tip: p.fr || 'table', ...saseAIozeti(frameCalc(p), g, {}), ...saseAyakBilgisi(p) };
    if (!serbest(p)) return { hata: hepsi.length > 1 ? 'Projede birden çok konstrüksiyon var: id ver ya da kullanıcıdan birini seçmesini iste. Şaseler: ' + hepsi.map((q) => q.id + ' (' + (parts.indexOf(q) + 1) + '. ' + partName(q, parts.indexOf(q)) + ')').join(', ') : 'Projede Kendin çiz ile oluşturulmuş serbest bir şase yok.' };
    if (!Array.isArray(p.dg) || !p.dg.length || !Array.isArray(p.ck) || !p.ck.length) return { hata: 'Şasenin çiziminde bağlı profil yok.' };
    return { parca_id: p.id, parca_no: parts.indexOf(p) + 1, parca_adi: p.name || 'Şase', ...saseAIozeti(frameCalc(p), g, p), ...saseAyakBilgisi(p) };
  },
  dugme: (tur, veri, kimlik) => { if (muhAraclar.dugmeHedef) muhAraclar.dugmeHedef(tur, veri, kimlik); },
});
// Şasenin dikme alt uçları (dünya koordinatında) ve ayarlı ayak / teker yerleşimi için hazır değerler: AI ayağı tahminle değil
// bu noktalara koyar. Ayak: üst kontra somunu profilin altına dayanır (mil profile girer); y = alt uç − somun üstü yüksekliği.
function saseAyakBilgisi(p) {
  const calc = frameCalc(p), uclar = new Map();
  for (const m of calc.members || []) {
    if (!m.a || !m.b) continue;
    const dx = Math.abs(m.b[0] - m.a[0]), dy = Math.abs(m.b[1] - m.a[1]), dz = Math.abs(m.b[2] - m.a[2]);
    if (dy < 1 || dx > 1 || dz > 1) continue;   // yalnız düşey üyeler (dikme)
    const alt = m.a[1] < m.b[1] ? m.a : m.b, w = toWorld(p, new THREE.Vector3(alt[0], alt[1], alt[2]));
    const k = Math.round(w.x) + ',' + Math.round(w.z);
    if (!uclar.has(k) || uclar.get(k).y > w.y) uclar.set(k, { x: Math.round(w.x * 10) / 10, y: Math.round(w.y * 10) / 10, z: Math.round(w.z * 10) / 10 });
  }
  const liste = [...uclar.values()];
  if (!liste.length) return { dikme_alt_uclari: [] };
  const enAlt = Math.min(...liste.map((u) => u.y)), zemindekiler = liste.filter((u) => u.y < enAlt + 1);
  const ayak = {};
  for (const [olcu, [mm, , hb, Lm]] of Object.entries(ELM.AYAK)) ayak[olcu] = Math.round((hb + Lm * 0.55 + mm * 0.8) * 10) / 10;
  return {
    dikme_alt_uclari: zemindekiler,
    ayak_yerlesimi: {
      not: 'Ayarlı ayak (hazir_eleman_oner tur "ayak"): her dikme alt ucunun x, z\'sine; y = alt uç y − profil_alti_yukseklik[ölçü]. Sonuç y < 0 ise ayak zemine girer: önce şaseyi bu kadar yükseltmeyi model_duzenleme_oner ile öner (set y) ya da kullanıcıya sor. Hepsini tek kartta konumlar listesiyle öner.',
      profil_alti_yukseklik: ayak,
      sase_zemin_yuksekligi_mm: Math.round(enAlt * 10) / 10,
    },
  };
}
function muhendisAc() {
  openMuhendis({
    araclar: muhAraclar, parcalar: () => parts, parcaAdi: (p) => partName(p, parts.indexOf(p)), modelIzi: () => muhModelIzi(parts), hazirElemanEkle: (o, yer, yerler) => (o && o.tur === 'makine' ? ornekEkle(o.olcu) : hazirCokluEkle(o, yer, yerler)),
    bolum: 'makine', tuval: renderer.domElement,
    oneriUygula: aiOneriUygula, oneriOnizle: muhOnizle, onizlemeKapat: muhOnizlemeKapat, geriAl: doUndo, toast,
    sekmeAc: (k) => { gotoTab(k); renderPanel(); },
    komutCalistir: (id) => { commandDispatcher.dispatch(id, {}, { source: 'muhendis' }).catch((e) => toast(e.message || 'Komut çalıştırılamadı')); },
    parcaGoster: (id) => {
      const b = lastBrushes.find((x) => x.p.id === id), p = parts.find((q) => q.id === id);
      if (!p) { toast('Parça artık yok'); return; }
      selOff = null; sel = id; refreshOverlays(); renderPanel();
      if (b) { if (!b.geo.boundingBox) b.geo.computeBoundingBox(); fit(b.geo.boundingBox.clone().expandByScalar(b.geo.boundingBox.getSize(new THREE.Vector3()).length() * 0.3)); }
    },
  });
}

/* ---- Akıllı Üretim Maliyeti: modelden miktarlar ---- */
function costModel() {
  const R = weightCompute();
  if (!R) return { parts: [] };
  const num = (v) => Math.max(Number(v) || 0, 0);
  const out = { parts: [], sheets: [], profiles: [], holes: [], weld: null, cutCfg: {} };
  for (const r of R.parts) {
    const q = parts.find((x) => x.id === r.id);
    if (!q) continue;
    const m = matById(r.material.id);
    let stock;
    if (q.type === 'box') stock = { kind: 'block', dims: [num(q.w), num(q.l), num(q.h)] };
    else if (q.type === 'cylinder' || q.type === 'cone') stock = { kind: 'bar', D: Math.max(num(q.d), q.type === 'cone' ? num(q.d2) : 0), H: num(q.h) };
    else if (q.type === 'sphere') stock = { kind: 'bar', D: num(q.d), H: num(q.d) };
    else if (q.type === 'tube') stock = { kind: 'pipe', D: num(q.d), Di: num(q.di), H: num(q.h) };
    else if (q.type === 'frame') stock = { kind: 'profile' };
    else if (q.type === 'sheet') { const c = sheetCalc(q); stock = { kind: 'sheet', flatL: c.flatL, W: c.W, T: c.T }; out.sheets.push({ id: q.id, name: r.name, T: c.T, flatL: c.flatL, W: c.W, bends: c.bends.length }); }
    else { const b = lastBrushes.find((x) => x.p.id === q.id); if (b) { if (!b.geo.boundingBox) b.geo.computeBoundingBox(); const sz = b.geo.boundingBox.getSize(new THREE.Vector3()); stock = { kind: 'bbox', dims: [sz.x, sz.z, sz.y] }; } }
    out.parts.push({ id: r.id, name: r.name, type: r.type, cat: r.cat, kg: r.kg || 0, rho: r.rho, material: { id: m.id, name: m.name, rho: r.rho, kind: m.kind, sy: m.sy }, stock });
    if (q.type === 'frame') {
      const c = frameCalc(q), mm = partMat(q), matName = MAT_SHORT[mm.id] || mm.name, rho = Number(q.rho) > 0 ? Number(q.rho) : mm.rho;
      for (const g of c.cut) { const gp = g.pr || c.pr; out.profiles.push({ key: groupKey(gp.name, matName), profile: gp.name, matName, matId: mm.id, label: r.name + ' · ' + g.role, len: g.len, qty: g.qty, kgPerM: profileArea(gp) * rho / 1000 }); }
    }
  }
  // delikler: oyuk silindirler
  const hm = new Map();
  parts.forEach((q, i) => { if (i > 0 && q.op === 'sub' && q.type === 'cylinder' && !q.hidden) { const k = Math.round(num(q.d) * 10) / 10; const o = hm.get(k) || { d: k, depth: 0, count: 0 }; o.count++; o.depth = Math.max(o.depth, num(q.h)); hm.set(k, o); } });
  out.holes = [...hm.values()];
  // kaynak: onaylı plan
  if (weldPlan && (weldPlan.welds || []).some((w) => w.status === 'approved')) {
    const rep = weldReport(weldPlan.welds, weldPlan.set), c0 = rep.cons;
    const alt = weldAltCons(weldPlan);
    out.weld = { approvedN: rep.approved, connLen: rep.connLen, workMin: rep.workMin, wireKg: c0.reduce((s, c) => s + (c.wireM != null || c.rodM != null ? c.needG / 1000 : 0), 0), electrodes: c0.reduce((s, c) => s + (c.electrodes || 0), 0), gasL: c0.reduce((s, c) => s + (c.gasL || 0), 0), alt: alt ? { name: alt.name, workMin: alt.workMin } : null, unsized: rep.unknown.length };
  }
  try { const co = JSON.parse(localStorage.getItem('cizim:cutopt') || '{}'); out.cutCfg = { ...(co.set || {}), prices: co.prices || {} }; } catch (e) { /* */ }
  return out;
}
const costUI = createCostUI({
  model: costModel,
  materials: MATERIALS.map((m) => ({ id: m.id, name: m.name, rho: m.rho, kind: m.kind, sy: m.sy })),
  render: () => { if (tab === 'cost') renderPanel(); },
  toast,
  name: () => projName || 'model',
});

/* ---- Akıllı Montaj Sırası ve 3B Patlatılmış Görünüm ---- */
// parçalar: kendi katısı (sonraki parçalar ve delikler düşülmüş, Ağırlık ile aynı) + oyuk silindirler (delik ekseni için)
let asmItemsCache = { key: null, items: null };
function ownItems() {
  if (asmItemsCache.key !== rebuildCount) asmItemsCache = { key: rebuildCount, items: lastBrushes.length ? weightItems() : [] };
  return asmItemsCache.items;
}
function asmModel() {
  ownItems();
  const solids = asmItemsCache.items.map((it) => ({ id: it.id, name: it.name, type: it.type, op: 'add', tris: it.tris, p: it.p, material: it.material, ortak: it.ortak }));
  const holes = lastBrushes.filter(({ p }) => parts.indexOf(p) > 0 && p.op === 'sub').map(({ p, geo }) => ({ id: p.id, name: partName(p, parts.indexOf(p)), type: p.type, op: 'sub', tris: geoTris(geo), p }));
  const mates = [];
  for (const A of parts) for (const m of A.mates || []) mates.push([A.id, m.b, m.t]);
  return { parts: [...solids, ...holes], welds: weldPlan ? weldPlan.welds || [] : [], mates, mateErr };
}
const asmGroup = new THREE.Group();
asmGroup.visible = false;
scene.add(asmGroup);
const ASM_MAT = {
  placed: new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.25, roughness: 0.55 }),
  active: new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.2, roughness: 0.5, emissive: 0x7c2d12, emissiveIntensity: 0.35 }),
  ghost: new THREE.MeshStandardMaterial({ color: 0x64748b, transparent: true, opacity: 0.14, depthWrite: false }),
  sel: new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.2, roughness: 0.45, emissive: 0x713f12, emissiveIntensity: 0.4 }),
};
function asmClear() { asmGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); asmGroup.clear(); }
function asmEnter(res) {
  asmClear();
  const items = asmItemsCache.items || [];
  const edgeM = new THREE.LineBasicMaterial({ color: 0x0b1220 });
  for (const it of items) {
    if (!it.tris || it.tris.length < 9) continue;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(it.tris, 3)); g.computeVertexNormals();
    const node = new THREE.Group(); node.userData.id = it.id;
    const mesh = new THREE.Mesh(g, ASM_MAT.placed); mesh.userData.id = it.id; node.add(mesh);
    try { const eg = new THREE.EdgesGeometry(g, 30); const ln = new THREE.LineSegments(eg, edgeM); ln.userData.edge = true; node.add(ln); } catch (e) { /* kenar çizgisi olmadan */ }
    asmGroup.add(node);
  }
  asmGroup.visible = true; modelGroup.visible = false; ovl.visible = false; wgtGroup.visible = false;
}
function asmLeave() { asmClear(); asmGroup.visible = false; modelGroup.visible = true; ovl.visible = true; wgtGroup.visible = true; }
function asmApply(st, selId) {
  for (const node of asmGroup.children) {
    const s = st.get(node.userData.id) || { off: [0, 0, 0], mode: 'placed' };
    node.position.set(s.off[0], s.off[1], s.off[2]);
    node.visible = s.mode !== 'hidden';   // montaj kitapçığı resmi: sonraki adımların parçaları görünmez
    const mesh = node.children[0], ln = node.children[1];
    mesh.material = node.userData.id === selId ? ASM_MAT.sel : ASM_MAT[s.mode] || ASM_MAT.placed;
    mesh.renderOrder = s.mode === 'ghost' ? 2 : 0;
    if (ln) ln.visible = s.mode !== 'ghost';
  }
}
function asmTap(cx, cy) {
  setRay(cx, cy);
  const meshes = asmGroup.children.filter((n) => n.children[0].material !== ASM_MAT.ghost).map((n) => n.children[0]);
  const hit = raycaster.intersectObjects(meshes, false)[0];
  asmUI.select(hit ? hit.object.userData.id : null);
}
var asmUI = createAssemblyUI({   // var: yeniden çizim modül yüklenirken çağrılırsa henüz tanımsız olabilir
  model: asmModel,
  size: () => (lastClean ? lastClean.boundingBox.getSize(new THREE.Vector3()).length() : 500),
  getAnswers: () => asmAnswers,
  setAnswers: (o) => { asmAnswers = o; scheduleSave(); },
  enter: asmEnter,
  leave: asmLeave,
  apply: asmApply,
  focus(ids) {
    const box = new THREE.Box3();
    for (const n of asmGroup.children) if (ids.includes(n.userData.id)) box.expandByObject(n);
    if (!box.isEmpty()) fit(box.clone().expandByScalar(box.getSize(new THREE.Vector3()).length() * 0.4));
  },
  render: () => { if (tab === 'asm') renderPanel(); },
  toast,
  name: () => projName || 'model',
  snapshot: shot3D,
  // montaj kitapçığı resimleri: kamera görünen montaj parçalarına sığdırılır, iş bitince eski açı geri gelir
  // resim(): ekran görüntüsü bu kutunun ekrandaki izdüşümüne (pay bırakılarak) kırpılır; bütün adımlar aynı çerçevede
  kadraj() {
    const pos = camera.position.clone(), tgt = controls.target.clone(), box = new THREE.Box3();
    for (const n of asmGroup.children) if (n.visible) box.expandByObject(n);
    if (!box.isEmpty()) fit(box);
    const resim = () => {
      const c = shot3D();
      if (box.isEmpty()) return c;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < 8; i++) {
        const v = new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera);
        const px = (v.x + 1) / 2 * c.width, py = (1 - v.y) / 2 * c.height;
        x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
      }
      const pay = 0.08 * Math.max(x1 - x0, y1 - y0) + 8;
      x0 = Math.max(0, Math.floor(x0 - pay)); y0 = Math.max(0, Math.floor(y0 - pay)); x1 = Math.min(c.width, Math.ceil(x1 + pay)); y1 = Math.min(c.height, Math.ceil(y1 + pay));
      if (!(x1 - x0 > 40 && y1 - y0 > 40)) return c;
      const o = document.createElement('canvas'); o.width = x1 - x0; o.height = y1 - y0;
      o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
      return o;
    };
    return { resim, geri: () => { camera.position.copy(pos); controls.target.copy(tgt); controls.update(); } };
  },
  videoBaslat: () => videoKaydiBaslat('montaj'),
  pokayoke: pokaYokeModel,
  odakla(id) {
    if (asmUI && asmUI.active) { const box = new THREE.Box3(); for (const n of asmGroup.children) if (n.userData.id === id) box.expandByObject(n); if (!box.isEmpty()) fit(box.clone().expandByScalar(box.getSize(new THREE.Vector3()).length() * 0.6)); return; }
    const b = lastBrushes.find((x) => x.p.id === id); if (!b) return;
    selOff = null; sel = id; refreshOverlays();
    if (!b.geo.boundingBox) b.geo.computeBoundingBox();
    fit(b.geo.boundingBox.clone().expandByScalar(b.geo.boundingBox.getSize(new THREE.Vector3()).length() * 0.6));
  },
});
// Ters takılamaz kontrolü: sabit bağlı alt parçalar (aux) ana parçayla tek gövde; standart / hazır parçalar denetlenmez
function pokaYokeModel() {
  const items = ownItems();
  if (!items.length) throw new Error('Önce bir model olmalı');
  // tek gövde sayılanlar: sabit bağlı alt parça (aux → ana), onaylı kaynak, CSG'ye girmeyen küçük çakışma (ortak)
  const ana = new Map(items.map((it) => [it.id, it.id]));
  const bul = (x) => { while (ana.get(x) !== x) { ana.set(x, ana.get(ana.get(x))); x = ana.get(x); } return x; };
  const bagla = (a, b) => { if (!ana.has(a) || !ana.has(b)) return; const ra = bul(a), rb = bul(b); if (ra !== rb) ana.set(rb, ra); };
  for (const it of items) {
    if (it.p.aux && it.p.parent != null) bagla(it.p.parent, it.id);
    for (const o of it.ortak || []) bagla(it.id, o);
  }
  for (const w of (weldPlan && weldPlan.welds) || []) if (w.status === 'approved' && w.parts && w.parts.length === 2) bagla(w.parts[0], w.parts[1]);
  const gruplar = new Map();
  for (const it of items) {
    const kokId = bul(it.id), r = parts.find((x) => x.id === kokId) || it.p;
    let g = gruplar.get(kokId);
    if (!g) gruplar.set(kokId, (g = { id: kokId, ad: partName(r, parts.indexOf(r)), tris: [], std: false }));
    g.tris.push(it.tris);
    if (it.p.std || it.p.eleman || it.p.type === 'mesh') g.std = true;
  }
  const holes = lastBrushes.filter(({ p }) => parts.indexOf(p) > 0 && p.op === 'sub').map(({ p, geo }) => ({ id: p.id, ad: partName(p, parts.indexOf(p)), tris: geoTris(geo) }));
  return pokaYoke([...gruplar.values()], holes);
}

/* ---- 🔮 Geleceğimi Göster: sanal test ortamı (3B sonuç çizimi) ---- */
const simGroup = new THREE.Group();
simGroup.visible = false;
scene.add(simGroup);
// mavi → camgöbeği → yeşil → sarı → kırmızı
const SIM_STOPS = [[0.114, 0.306, 0.847], [0.024, 0.714, 0.831], [0.133, 0.773, 0.369], [0.918, 0.702, 0.031], [0.937, 0.267, 0.267]];
function simColor(t, out, i) {
  t = Math.min(1, Math.max(0, t)) * (SIM_STOPS.length - 1);
  const k = Math.min(SIM_STOPS.length - 2, Math.floor(t)), f = t - k, a = SIM_STOPS[k], b = SIM_STOPS[k + 1];
  out[i] = a[0] + (b[0] - a[0]) * f; out[i + 1] = a[1] + (b[1] - a[1]) * f; out[i + 2] = a[2] + (b[2] - a[2]) * f;
}
function simClear() {
  simGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
  simGroup.clear(); simSprites.length = 0; simAnim.spec = null; simAnim.mesh = null; simAnim.ghost = null;
}
function simMesh(fe, quads, colors, opts) {
  const g = new THREE.BufferGeometry(), idx = new Uint32Array(quads.length / 4 * 6);
  for (let i = 0, k = 0; i < quads.length; i += 4) { idx[k++] = quads[i]; idx[k++] = quads[i + 1]; idx[k++] = quads[i + 2]; idx[k++] = quads[i]; idx[k++] = quads[i + 2]; idx[k++] = quads[i + 3]; }
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(fe.xyz), 3));
  if (colors) g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: colors ? 0xffffff : 0x94a3b8, vertexColors: !!colors, side: THREE.DoubleSide, flatShading: true, metalness: 0.1, roughness: 0.65, ...opts }));
}
function simDraw(spec) {
  simClear();
  const { fe } = spec;
  let colors = null;
  if (spec.val && !spec.before) { colors = new Float32Array(fe.nn * 3); const d = (spec.vmax - spec.vmin) || 1; for (let n = 0; n < fe.nn; n++) simColor((spec.val[n] - spec.vmin) / d, colors, n * 3); }
  const mesh = simMesh(fe, spec.quads, colors);
  simGroup.add(mesh);
  if (spec.ghost && spec.disp) { const gm = simMesh(fe, spec.quads, null, { transparent: true, opacity: 0.18, depthWrite: false, color: 0xe2e8f0 }); gm.renderOrder = 2; simGroup.add(gm); simAnim.ghost = gm; }
  const sz = lastClean ? lastClean.boundingBox.getSize(new THREE.Vector3()).length() : 500;
  if (spec.sup.length) {
    const pts = new Float32Array(spec.sup.length * 3); spec.sup.forEach((n, i) => { pts[i * 3] = fe.xyz[n * 3]; pts[i * 3 + 1] = fe.xyz[n * 3 + 1]; pts[i * 3 + 2] = fe.xyz[n * 3 + 2]; });
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    const pm = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0x22c55e, size: 7, sizeAttenuation: false, depthTest: false })); pm.renderOrder = 1000; simGroup.add(pm);
  }
  for (const L of spec.loads) {
    const len = sz * 0.16, dir = new THREE.Vector3(...L.dir).normalize(), tip = new THREE.Vector3(...L.p);
    const ar = new THREE.ArrowHelper(dir, tip.clone().addScaledVector(dir, -len), len, 0xef4444, len * 0.3, len * 0.16);
    ar.traverse((o) => { if (o.material) { o.material.depthTest = false; o.renderOrder = 1001; } }); simGroup.add(ar);
    const sp = textSprite(L.label); sp.position.copy(tip).addScaledVector(dir, -len * 1.15); simGroup.add(sp); simSprites.push(sp);
  }
  for (const m of spec.marks) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(Math.max(fe.h * 0.9, sz * 0.008), 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, opacity: 0.85 }));
    s.position.set(...m.p); s.renderOrder = 1002; simGroup.add(s);
    const sp = textSprite('⚠ ' + m.label); sp.position.set(m.p[0], m.p[1] + sz * 0.04, m.p[2]); simGroup.add(sp); simSprites.push(sp);
  }
  simAnim.spec = spec; simAnim.mesh = mesh; simAnim.base = Float32Array.from(fe.xyz); simAnim.t0 = performance.now(); simAnim.last = -1;
  simTick(simAnim.t0, true);
  updateLabelScales();
}
function simTick(now, force) {
  const sp = simAnim.spec, mesh = simAnim.mesh;
  if (!sp || !mesh || !sp.disp || sp.before || !sp.scale) return;
  if (sp.anim === 'none' && !force) return;
  const t = (now - simAnim.t0) / 1000;
  const k = sp.anim === 'grow' ? 0.5 - 0.5 * Math.cos(t * 2 * Math.PI / 2.6) : sp.anim === 'osc' ? Math.sin(t * 2 * Math.PI / 1.6) : 1;
  const pos = mesh.geometry.attributes.position, a = pos.array, b = simAnim.base, d = sp.disp, s = k * sp.scale;
  for (let i = 0; i < a.length; i++) a[i] = b[i] + s * d[i];
  pos.needsUpdate = true;
}
function simTap(cx, cy) {
  if (!simAnim.mesh || !simUI.picking) return;
  setRay(cx, cy);
  simAnim.mesh.geometry.computeBoundingSphere(); simAnim.mesh.geometry.computeBoundingBox();
  const hit = raycaster.intersectObject(simAnim.mesh, false)[0];
  if (!hit) { toast('Modelin üstüne dokun'); return; }
  // animasyonla kaymış yüzeyden gerçek (yüklenmemiş) konuma: dokunulan yüzün düğümünün o anki kaymasını çıkar
  const p = hit.point.clone();
  if (hit.face) p.sub(new THREE.Vector3(mesh0(hit.face.a, 0), mesh0(hit.face.a, 1), mesh0(hit.face.a, 2)));
  simUI.tap([p.x, p.y, p.z]);
}
const mesh0 = (n, k) => simAnim.mesh.geometry.attributes.position.array[n * 3 + k] - simAnim.base[n * 3 + k];
function simEnter() { asmGroup.visible = false; simGroup.visible = true; modelGroup.visible = false; ovl.visible = false; wgtGroup.visible = false; }
function simLeave() { simClear(); simGroup.visible = false; modelGroup.visible = true; ovl.visible = true; wgtGroup.visible = true; }
const SIM_HASH_SKIP = new Set(['name', 'hidden']);
var simUI = createSimUI({   // var: yeniden çizim modül yüklenirken çağrılırsa henüz tanımsız olabilir
  info() {
    const vis = parts.filter((q, i) => !q.hidden && (i === 0 || q.op !== 'sub'));
    let kg = null; try { const R = weightCompute(); kg = R ? R.total.kg : null; } catch (e) { kg = null; }
    const sz = lastClean ? lastClean.boundingBox.getSize(new THREE.Vector3()) : new THREE.Vector3();
    return { parts: lastClean ? vis.map((q) => { const m = partMat(q); return { id: q.id, name: partName(q, parts.indexOf(q)), matId: m.id, matName: m.name, chosen: !!q.mat }; }) : [], size: [sz.x, sz.y, sz.z], kg };
  },
  hash() {
    const str = JSON.stringify(parts, (k, v) => (SIM_HASH_SKIP.has(k) ? undefined : v));
    let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36) + ':' + str.length;
  },
  items: () => ownItems().map((it) => { const q = parts.find((x) => x.id === it.id); return { id: it.id, name: it.name, tris: it.tris, matId: partMat(q || it.p).id }; }),
  materials: MATERIALS,
  setMat(id, mid) { const q = parts.find((x) => x.id === id); if (!q) return; commit(); q.mat = mid; scheduleSave(); renderPanel(); },
  getSim: () => simData,
  setSim(o) { simData = o; scheduleSave(); },
  draw: simDraw,
  enter: simEnter,
  leave: simLeave,
  focus(p, r) { fit(new THREE.Box3(new THREE.Vector3(p[0] - r, p[1] - r, p[2] - r), new THREE.Vector3(p[0] + r, p[1] + r, p[2] + r))); },
  render: () => { if (tab === 'sim') renderPanel(); },
  toast,
  name: () => projName || 'model',
  snapshot: shot3D,
  prices() { try { return (JSON.parse(localStorage.getItem('cizim:cost') || '{}').prices) || {}; } catch (e) { return {}; } },
});

/* ---- 📐 Analiz (fea2.js): Gelecek sekmesinin 3B çizimini paylaşır ---- */
function femTap(cx, cy) {
  if (!simAnim.mesh) { toast('Önce "Ağı oluştur"'); return; }
  setRay(cx, cy);
  simAnim.mesh.geometry.computeBoundingSphere(); simAnim.mesh.geometry.computeBoundingBox();
  const hit = raycaster.intersectObject(simAnim.mesh, false)[0];
  if (!hit) { toast('Modelin üstüne dokun'); return; }
  const p = hit.point.clone();
  if (hit.face) p.sub(new THREE.Vector3(mesh0(hit.face.a, 0), mesh0(hit.face.a, 1), mesh0(hit.face.a, 2)));
  femUI.tap([p.x, p.y, p.z]);
}
var femUI = createFemUI({   // var: yeniden çizim modül yüklenirken çağrılırsa henüz tanımsız olabilir
  parts: () => (lastClean ? parts.filter((q, i) => !q.hidden && (i === 0 || q.op !== 'sub')).map((q) => ({ id: q.id, name: partName(q, parts.indexOf(q)), matId: partMat(q).id })) : []),
  items: () => ownItems().map((it) => ({ id: it.id, name: it.name, tris: it.tris })),
  geoHash: () => simUI && typeof simUI === 'object' ? (() => { const str = JSON.stringify(parts, (k, v) => (SIM_HASH_SKIP.has(k) ? undefined : v)); let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + ':' + str.length; })() : '',
  getFem: () => femData,
  setFem(o) { femData = o; scheduleSave(); },
  draw: simDraw, enter: simEnter, leave: simLeave,
  render: () => { if (tab === 'fem') renderPanel(); },
  toast,
  name: () => (projName || 'model').replace(/[^\w\-çğıöşüÇĞİÖŞÜ ]+/g, '_'),
  saveText: (text, name) => saveBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), name),
});

/* ---- ⚙ CNC: takım yolu çizimi ve malzeme kaldırma simülasyonu ---- */
const camGroup = new THREE.Group(); scene.add(camGroup);
const camState = { stock: null, tool: null, key: null };
const M2W = (x, y, z) => new THREE.Vector3(x, z, -y);   // makine → dünya
function camClear() { camGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); camGroup.clear(); camState.stock = null; camState.tool = null; camState.key = null; if (camState.hid) { modelGroup.visible = true; camState.hid = false; } }
const OPCOL = { face: 0x60a5fa, rough: 0x22c55e, walls: 0xf59e0b, finish: 0x38bdf8, drill: 0xa855f7 };
function camDraw(spec) {
  if (spec.mode === 'paths' || camState.key !== spec.mode) camClear();
  camState.key = spec.mode;
  const R = spec.R;
  if (spec.mode === 'paths') {
    if (camState.hid) { modelGroup.visible = true; camState.hid = false; }
    const rap = [];
    for (const op of R.ops) {
      const cut = []; let last = null;
      for (const m of op.moves) {
        if (m.k === 'd') { cut.push(M2W(m.x, m.y, m.r), M2W(m.x, m.y, m.z)); last = [m.x, m.y, m.r]; continue; }
        if (last) (m.k === 'r' ? rap : cut).push(M2W(...last), M2W(m.x, m.y, m.z));
        last = [m.x, m.y, m.z];
      }
      if (cut.length) camGroup.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(cut), new THREE.LineBasicMaterial({ color: OPCOL[op.type] || 0x22c55e, depthTest: false, transparent: true, opacity: 0.9 })));
    }
    if (rap.length) { const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(rap), new THREE.LineDashedMaterial({ color: 0xef4444, dashSize: 2, gapSize: 2, depthTest: false, transparent: true, opacity: 0.6 })); l.computeLineDistances(); camGroup.add(l); }
    const s = R.P.stock, bx = new THREE.Box3().setFromPoints([M2W(s.x0, s.y0, s.zBot), M2W(s.x1, s.y1, s.zTop)]);
    camGroup.add(new THREE.Box3Helper(bx, 0x94a3b8));
    // sıfır noktası
    const z0 = R.P.zero, ax = new THREE.AxesHelper(Math.max(10, (s.x1 - s.x0) * 0.15)); ax.position.copy(M2W(z0[0], z0[1], z0[2])); ax.material.depthTest = false; ax.renderOrder = 999; camGroup.add(ax);
    camGroup.children.forEach((o) => { o.renderOrder = o.renderOrder || 990; });
    return;
  }
  // simülasyon: stok yüzeyi (yükseklik ağı)
  modelGroup.visible = false; camState.hid = true;
  const SG = spec.SG, s = R.P.stock;
  if (!camState.stock || camState.stock.userData.SG !== SG) {
    if (camState.stock) { camGroup.remove(camState.stock); camState.stock.geometry.dispose(); }
    const n = SG.nx * SG.ny, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), idx = [];
    for (let j = 0; j < SG.ny; j++) for (let i = 0; i < SG.nx; i++) { const c = i + SG.nx * j; pos[c * 3] = SG.ox + (i + 0.5) * SG.res; pos[c * 3 + 2] = -(SG.oy + (j + 0.5) * SG.res); }
    for (let j = 0; j + 1 < SG.ny; j++) for (let i = 0; i + 1 < SG.nx; i++) { const a = i + SG.nx * j, b = a + 1, c2 = a + SG.nx, d = c2 + 1; if (SG.S[a] === -Infinity || SG.S[b] === -Infinity || SG.S[c2] === -Infinity || SG.S[d] === -Infinity) continue; idx.push(a, c2, b, b, c2, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, metalness: 0.35, roughness: 0.45 }));
    mesh.userData.SG = SG; camState.stock = mesh; camGroup.add(mesh);
  }
  const g = camState.stock.geometry, P = g.attributes.position.array, Cc = g.attributes.color.array, mk = spec.mark;
  for (let c = 0; c < SG.nx * SG.ny; c++) {
    const z = SG.S[c]; P[c * 3 + 1] = z === -Infinity ? s.zBot : z;
    const t = Math.max(0, Math.min(1, (z - s.zBot) / ((s.zTop - s.zBot) || 1)));
    let r = 0.55 + 0.25 * t, gg = 0.6 + 0.25 * t, b = 0.68 + 0.25 * t;
    if (mk && mk[c] === 1) { r = 0.94; gg = 0.27; b = 0.27; } else if (mk && mk[c] === -1) { r = 0.66; gg = 0.33; b = 0.97; }
    Cc[c * 3] = r; Cc[c * 3 + 1] = gg; Cc[c * 3 + 2] = b;
  }
  g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.computeVertexNormals();
  // takım
  if (spec.tool && spec.pos) {
    const t = spec.tool, key = t.type + t.d;
    if (!camState.tool || camState.tool.userData.key !== key) {
      if (camState.tool) { camGroup.remove(camState.tool); camState.tool.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
      const grp = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.6, roughness: 0.3 }), r = t.d / 2, L = Math.max(t.flute || 20, t.d * 3);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 24), mat); body.position.y = (t.type === 'ball' ? r : 0) + L / 2; grp.add(body);
      if (t.type === 'ball') { const sp = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 12), mat); sp.position.y = r; grp.add(sp); }
      if (t.type === 'drill') { const cone = new THREE.Mesh(new THREE.ConeGeometry(r, r * 0.6, 24), mat); cone.rotation.x = Math.PI; cone.position.y = r * 0.3; grp.add(cone); body.position.y = r * 0.6 + L / 2; }
      grp.userData.key = key; camState.tool = grp; camGroup.add(grp);
    }
    camState.tool.position.copy(M2W(spec.pos[0], spec.pos[1], spec.pos[2]));
    camState.tool.visible = true;
  } else if (camState.tool) camState.tool.visible = false;
}
var camUI = createCamUI({   // var: yeniden çizim modül yüklenirken çağrılırsa henüz tanımsız olabilir
  model() {
    if (!lastClean) throw new Error('Model yok');
    const tris = geoTris(lastClean);
    const holes = [];
    for (const { p } of lastBrushes) {
      if (!(parts.indexOf(p) > 0 && p.op === 'sub' && p.type === 'cylinder')) continue;
      const H = cHoleAxis(p); if (Math.abs(H.axis[1]) < 0.999) continue;
      holes.push({ x: (H.base[0] + H.top[0]) / 2, z: (H.base[2] + H.top[2]) / 2, d: +p.d, top: Math.max(H.base[1], H.top[1]), bottom: Math.min(H.base[1], H.top[1]) });
    }
    const vis = parts.filter((q) => !q.hidden && q.op !== 'sub');
    const m = vis.length ? partMat(vis[0]) : { id: 'celik' };
    return { tris, holes, matId: m.id };
  },
  draw: camDraw,
  clear: camClear,
  render: () => { if (tab === 'cam') renderPanel(); },
  toast,
  name: () => projName || 'parca',
  saveBlob,
  snapshot: shot3D,
  date: () => new Date().toLocaleDateString('tr-TR'),
});

/* ---- ⚙ 4 / 5 eksen CNC: görüntü ---- */
const c5Group = new THREE.Group(); scene.add(c5Group);
const c5State = { hid: false, R: null, root: null, w: null, path: null, stock: null, tool: null, toolKey: null };
function c5Clear() {
  c5Group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  c5Group.clear();
  Object.assign(c5State, { R: null, root: null, w: null, path: null, stock: null, tool: null, toolKey: null });
  if (c5State.hid) { modelGroup.visible = true; ovl.visible = true; c5State.hid = false; }
}
// W (Z yukarı, iş sıfırı) → sahne (Y yukarı, modelin yeri): cam5.toWorld ile aynı
function c5Build(R) {
  c5Clear();
  const T = R.S.T, root = new THREE.Group();
  root.matrixAutoUpdate = false;
  root.matrix.set(1, 0, 0, -T[0], 0, 0, 1, -T[2], 0, -1, 0, T[1], 0, 0, 0, 1);
  const w = new THREE.Group(); w.matrixAutoUpdate = false; root.add(w);
  // parça
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(R.S.t, 3)); pg.computeVertexNormals();
  w.add(new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.2, roughness: 0.6, transparent: true, opacity: 0.55, side: THREE.DoubleSide })));
  // bağlama
  const fm = new THREE.MeshStandardMaterial({ color: 0x7c3aed, transparent: true, opacity: 0.35 });
  for (const f of R.S.fix) {
    if (f.kind === 'box') { const g = new THREE.BoxGeometry(f.max[0] - f.min[0], f.max[1] - f.min[1], f.max[2] - f.min[2]); const m = new THREE.Mesh(g, fm); m.position.set((f.min[0] + f.max[0]) / 2, (f.min[1] + f.max[1]) / 2, (f.min[2] + f.max[2]) / 2); w.add(m); }
    else if (f.kind === 'cylX') { const g = new THREE.CylinderGeometry(f.r, f.r, f.x1 - f.x0, 40); g.rotateZ(Math.PI / 2); const m = new THREE.Mesh(g, fm); m.position.set((f.x0 + f.x1) / 2, 0, 0); w.add(m); }
    else if (f.kind === 'plane') { const sb = R.S.bounds, s = Math.max(sb.max[0] - sb.min[0], sb.max[1] - sb.min[1]) * 2 + 60; const g = new THREE.PlaneGeometry(s, s); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x334155, transparent: true, opacity: 0.4, side: THREE.DoubleSide })); m.position.set(0, 0, f.z); w.add(m); }
  }
  // takım yolu: kesme yeşil, dalma mavi, hızlı kırmızı kesik, çarpışma / limit kırmızı kalın
  const cut = [], rap = [], bad = [], P = R.pts, n = R.kinds.length;
  for (let i = 1; i < n; i++) {
    const a = [P[i * 3 - 3], P[i * 3 - 2], P[i * 3 - 1]], b = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
    (R.flags[i] ? bad : R.kinds[i] === 0 ? rap : cut).push(...a, ...b);
  }
  const lines = (arr, mat) => { if (!arr.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(arr), 3)); const l = new THREE.LineSegments(g, mat); if (mat.isLineDashedMaterial) l.computeLineDistances(); return l; };
  const path = new THREE.Group();
  for (const l of [lines(cut, new THREE.LineBasicMaterial({ color: 0x22c55e })), lines(rap, new THREE.LineDashedMaterial({ color: 0xef4444, dashSize: 2, gapSize: 2, transparent: true, opacity: 0.6 })), lines(bad, new THREE.LineBasicMaterial({ color: 0xff0000 }))]) if (l) path.add(l);
  w.add(path);
  // talaş sonucu: yüzey vokselleri
  const sp = R.sim.points, sk = R.sim.kinds, col = new Float32Array(sk.length * 3);
  const C3 = [[0.62, 0.65, 0.7], [0.98, 0.55, 0.15], [1, 0.1, 0.1]];
  for (let i = 0; i < sk.length; i++) col.set(C3[sk[i]], i * 3);
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const stock = new THREE.Points(sg, new THREE.PointsMaterial({ size: Math.max(R.sim.h * 1.4, 0.3), vertexColors: true }));
  w.add(stock);
  c5Group.add(root);
  Object.assign(c5State, { R, root, w, path, stock });
  modelGroup.visible = false; ovl.visible = false; c5State.hid = true;
}
function c5Tool(tl, spindle) {
  const g = new THREE.Group(), r = tl.d / 2, fl = tl.flute || tl.d * 3, so = Math.max(tl.stickout || fl + 10, fl), h = tl.holder || { d: 30, len: 60 }, sp = spindle || { d: 60, len: 100 };
  const seg = (a, b, rad, color, op = 1) => { const geo = new THREE.CylinderGeometry(rad, rad, b - a, 24); geo.translate(0, (a + b) / 2, 0); g.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, transparent: op < 1, opacity: op }))); };
  seg(tl.type === 'ball' ? r : 0, fl, r, 0xf59e0b);
  if (tl.type === 'ball') { const s = new THREE.SphereGeometry(r, 20, 12); s.translate(0, r, 0); g.add(new THREE.Mesh(s, new THREE.MeshStandardMaterial({ color: 0xf59e0b }))); }
  seg(fl, so, r * 0.95, 0xcbd5e1); seg(so, so + h.len, h.d / 2, 0x64748b, 0.8); seg(so + h.len, so + h.len + sp.len, sp.d / 2, 0x1e293b, 0.5);
  return g;
}
// spec: { view: 'path' | 'stock' | 'machine', R, i, pose?, toolDef, spindle }
function c5Draw(spec) {
  if (c5State.R !== spec.R) c5Build(spec.R);
  const { w, path, stock, root } = c5State, R = spec.R;
  path.visible = spec.view !== 'stock'; stock.visible = spec.view === 'stock';
  // takım
  const key = spec.toolDef ? JSON.stringify(spec.toolDef) : null;
  if (c5State.toolKey !== key) { if (c5State.tool) { root.remove(c5State.tool); c5State.tool.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); } c5State.tool = spec.toolDef ? c5Tool(spec.toolDef, spec.spindle) : null; if (c5State.tool) root.add(c5State.tool); c5State.toolKey = key; }
  const i = Math.min(spec.i || 0, R.kinds.length - 1);
  let tip, axis;
  if (spec.view === 'machine' && spec.pose) {
    const p = spec.pose, m = new THREE.Matrix4();
    m.set(p.R[0][0], p.R[0][1], p.R[0][2], p.t[0], p.R[1][0], p.R[1][1], p.R[1][2], p.t[1], p.R[2][0], p.R[2][1], p.R[2][2], p.t[2], 0, 0, 0, 1);
    w.matrix.copy(m); tip = p.tip; axis = p.axis;
  } else { w.matrix.identity(); tip = [R.pts[i * 3], R.pts[i * 3 + 1], R.pts[i * 3 + 2]]; axis = [R.dirs[i * 3], R.dirs[i * 3 + 1], R.dirs[i * 3 + 2]]; }
  w.matrixWorldNeedsUpdate = true;
  if (c5State.tool) {
    c5State.tool.visible = spec.view !== 'stock';
    c5State.tool.position.set(...tip);
    c5State.tool.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...axis).normalize());
    c5State.tool.traverse((o) => { if (o.material && o.material.color && o.geometry && o.geometry.type !== 'SphereGeometry' && R.flags[i]) o.material.emissive = new THREE.Color(0x660000); else if (o.material && o.material.emissive) o.material.emissive.setHex(0); });
  }
}
var cam5UI = createCam5UI({   // var: yeniden çizim modül yüklenirken çağrılırsa henüz tanımsız olabilir
  model() { if (!lastClean) throw new Error('Model yok'); return { tris: geoTris(lastClean) }; },
  draw: c5Draw, clear: c5Clear, pose: machinePose,
  render: () => { if (tab === 'cam') renderPanel(); },
  toast, saveBlob,
  name: () => (projName || 'parca').replace(/[^\w\-]+/g, '_'),
  changed: () => scheduleSave(),
});

/* ---- 🔩 CNC torna (lathe.js + lathe-ui.js): CNC sekmesinde ayrı mod ---- */
const lzGroup = new THREE.Group(); scene.add(lzGroup);
const lzState = { hid: false };
var latheUI = createLatheUI({   // var: yeniden çizim modül yüklenirken çağrılırsa henüz tanımsız olabilir
  THREE, group: lzGroup,
  hideModel(on) { if (on) { modelGroup.visible = false; ovl.visible = false; lzState.hid = true; } else if (lzState.hid) { modelGroup.visible = true; ovl.visible = true; lzState.hid = false; } },
  fit: (box) => fit(box),
  render: () => { if (tab === 'cam') renderPanel(); },
  toast, saveBlob,
  name: () => (projName || 'torna'),
  parts: () => parts,
  occt: (op, args) => occtUI.call(op, args),
});

/* ---- 🧱 B-Rep (OCCT) ---- */
const occtGroup = new THREE.Group(); scene.add(occtGroup);
const occtState = { hid: false };
function occtClear() {
  occtGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  occtGroup.clear();
  if (occtState.hid) { modelGroup.visible = true; ovl.visible = true; occtState.hid = false; }
}
// OCCT ağını Three.js'te göster (model gizlenir; yüzler OCCT yüzlerine göre gruplu, kenarlar gerçek B-Rep kenarları)
function occtDraw(v) {
  occtClear();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(v.positions, 3));
  if (v.normals && v.normals.length === v.positions.length) g.setAttribute('normal', new THREE.BufferAttribute(v.normals, 3)); else g.computeVertexNormals();
  g.setIndex(new THREE.BufferAttribute(v.index, 1));
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x5eead4, metalness: 0.15, roughness: 0.55, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
  occtGroup.add(mesh);
  if (v.lines && v.lines.length) {
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(v.lines, 3));
    occtGroup.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x0f172a })));
  }
  modelGroup.visible = false; ovl.visible = false; occtState.hid = true;
}
const OCCT_PRIM = { box: ['w', 'h', 'l', 'r', 'rv', 'c', 'tp'], cylinder: ['d', 'h', 'r', 'c', 'tp'], sphere: ['d'], cone: ['d', 'd2', 'h', 'r', 'c'], tube: ['d', 'di', 'h', 'r', 'c'] };
// parça -> OCCT tanımı: temel katılar tam, OCCT'den gelenler B-Rep metniyle, diğerleri dünya koordinatında üçgen listesi
// ix / ad: projede olmayan (geçici) parçalar için sıra ve ad (tarama ölçüm kontrolü: uydurulan model OCCT'ye verilir)
function occtDesc(p, ix = parts.indexOf(p), ad = null) {
  const place0 = { x: pos(p.x), y: pos(p.y), z: pos(p.z), rx: pos(p.rx), ry: pos(p.ry), rz: pos(p.rz) };
  const base = { name: ad ?? partName(p, ix), op: ix > 0 && p.op === 'sub' ? 'sub' : 'add' };
  if (p.bk && meshStore.has(p.bk)) return { ...base, ...place0, type: 'brep', brep: meshStore.get(p.bk) };
  const f = OCCT_PRIM[p.type];
  if (f) { const d = { ...base, ...place0, type: p.type }; for (const k of f) d[k] = ['r', 'rv', 'c', 'tp', 'di', 'd2'].includes(k) ? pos(p[k]) : clamp(p[k]); return d; }
  const g = place(baseGeo(p), p, partHeight(p));
  const t = geoTris(g); g.dispose();
  return { ...base, type: 'tris', pos: t };
}
var occtUI = createOcctUI({   // var: yeniden çizim sırasında çağrılırsa henüz tanımsız olabilir
  descs: () => parts.filter((q) => !q.hidden).map(occtDesc),
  parts: () => parts.filter((q) => !q.hidden).map((q) => ({ id: q.id, name: partName(q, parts.indexOf(q)), get desc() { return occtDesc(q); } })),
  selected: () => (hasSel() ? { id: cur().id, name: partName(cur(), parts.indexOf(cur())), get desc() { return occtDesc(cur()); } } : null),
  meshVolume: () => (lastClean ? Math.abs(signedVolume(geoTris(lastClean))) : null),
  draw: occtDraw,
  clear: occtClear,
  // yanina: üretici STEP'i (makine elemanları penceresinden) — modelin yanına, tabanı zemine; sonra Montaj sekmesi açılır (yüzü yüze oturt)
  addPart(r, name, hideIds, yanina = false) {
    commit();
    const key = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    meshStore.set(key, packMesh(r.tris.pos, r.tris.nor));
    let x = r.x, y = r.y, z = r.z;
    if (yanina) {
      const P = r.tris.pos; let mnx = Infinity, mxx = -Infinity;
      for (let i = 0; i < P.length; i += 3) { if (P[i] < mnx) mnx = P[i]; if (P[i] > mxx) mxx = P[i]; }
      const hw = Number.isFinite(mnx) ? (mxx - mnx) / 2 : 0;
      const others = parts.filter((q) => !q.hidden);
      x = others.length ? besideModel(-hw) : 0; y = 0; z = 0;
    }
    const m = { id: nextId++, type: 'mesh', op: 'add', ...DEFAULTS, x, y, z, h: r.h, mk: key, name };
    if (r.brep) { const bk = 'b' + key.slice(1); meshStore.set(bk, r.brep); m.bk = bk; }
    for (const q of parts) if (hideIds.includes(q.id)) q.hidden = true;
    parts.push(m); selOff = null; sel = m.id;
    if (yanina) { tab = 'mate'; showTip('📥 ' + name, 'Üretici modeli modelin yanına kondu. Montaj sekmesinde "Yüzü yüze oturt" ya da "Eş merkezli" ile şaseye / mile bağla; Döndür sekmesiyle yönünü çevir.'); }
    refreshAll(true);
  },
  toast,
  render: () => { if (tab === 'occt') renderPanel(); },
  saveText: (text, name) => saveBlob(new Blob([text], { type: 'application/step' }), name),
  pickFile: (accept) => new Promise((res) => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = accept;
    // güvenlik / kararlılık: çok büyük dosya sekmeyi kilitlemesin (STEP / IGES en çok 80 MB)
    inp.onchange = () => { const f = inp.files && inp.files[0]; if (f && f.size > 80 * 1024 * 1024) { toast('Dosya çok büyük (en çok 80 MB)'); res(null); return; } res(f || null); };
    inp.click();
  }),
  name: () => (projName || 'model').replace(/[^\w\-çğıöşüÇĞİÖŞÜ ]+/g, '_'),
});

// projedeki bütün profil iskeletlerinin kesim listesi → kesim optimizasyonu girdisi
const MAT_SHORT = { celik: 'Çelik', paslanmaz: 'Paslanmaz', aluminyum: 'Alüminyum', al6061: 'Alüminyum', pirinc: 'Pirinç', bakir: 'Bakır', titanyum: 'Titanyum' };
function cadCutPieces() {
  const frames = parts.filter((q) => q.type === 'frame');
  const out = [];
  frames.forEach((q) => {
    const c = frameCalc(q), m = partMat(q);
    const material = MAT_SHORT[m.id] || m.name;
    const who = frames.length > 1 ? partName(q, parts.indexOf(q)) + ' · ' : '';
    for (const g of c.cut) out.push({ profile: (g.pr || c.pr).name, material, t: (g.pr || c.pr).t, label: who + g.role + (g.cut !== '90°' ? ' (' + g.cut + ')' : ''), len: g.len, qty: g.qty });
  });
  return out;
}
function exportCutList(p) {
  const c = frameCalc(p);
  const f = (v) => fmtNum(v, 1).replace('.', ',');
  const rows = [['Profil', 'Eleman', 'Adet', 'Boy (mm, uzun kenar)', 'Kesim', 'Toplam (mm)'], ...c.cut.map((g) => [(g.pr || c.pr).name, g.role, g.qty, f(g.len), g.cut, f(g.len * g.qty)]),
    ['', 'Toplam', c.members.length, '', '', f(c.totalLen)], ['', 'Ağırlık (kg, çelik)', '', '', '', f(c.kg)]];
  saveBlob(new Blob([csvKoru(csvFromRows(csvDili(rows)))], { type: 'text/csv;charset=utf-8' }), fileBase() + '-kesim-listesi.csv');
  toast('Kesim listesi indirildi');
}
function abkantHtml(p) {
  const c = sheetCalc(p);
  if (!c.ok || !c.bends.length) return '';
  const P = ABK.abkantPlani(ABK.sacBukumleri(c), { T: c.T, R: c.R, mat: p.mat || settings.mat || 'celik', Rm: p.abRm, V: p.abV });
  const f = (v, n = 1) => fmtNum(v, n).replace('.', ',');   // Türkçe ondalık virgül
  const tablo = '<table style="width:100%;font-size:13px;border-collapse:collapse;margin-top:4px"><tr style="color:#94a3b8;text-align:left"><th>Büküm</th><th>Boy</th><th>Kısa kanat</th><th>Kuvvet</th></tr>' +
    P.satir.map((r) => `<tr><td>${esc(r.ad)}</td><td>${f(r.L, 0)} mm</td><td style="color:${r.flansOk ? '#22c55e' : '#f87171'}">${f(r.kisa)} mm${r.flansOk ? '' : ' ✗'}</td><td>${r.ton != null ? f(r.ton, 2) + ' ton (' + f(r.kN, 1) + ' kN)' : '—'}</td></tr>`).join('') + '</table>';
  return '<div class="lbl h">🔧 Abkant (havada büküm)</div>' +
    `<label class="f"><span>V kalıp ağzı (mm)</span><select data-abv="1"><option value="0"${p.abV ? '' : ' selected'}>Otomatik (V${ABK.vSec(c.T)} ≈ ${c.T < 12.7 ? 8 : 10} × T)</option>${ABK.V_STANDART.map((v) => `<option value="${v}"${p.abV === v ? ' selected' : ''}>V${v}</option>`).join('')}</select></label>` +
    `<label class="f"><span>Rm çekme dayanımı (MPa)</span><input type="number" step="any" data-abrm="1" value="${Number(p.abRm) > 0 ? Number(p.abRm) : ''}" placeholder="${P.rmAralik ? Number(P.rmAralik[0]) + '–' + Number(P.rmAralik[1]) + ' (üst sınır alındı)' : 'gir'}"></label>` +
    `<div style="flex:1 0 100%;font-size:13.5px">V${Number(P.V)} · oluşan iç yarıçap ≈ <b>${f(P.ri, 2)} mm</b> · en kısa kanat ≈ <b>${f(P.b)} mm</b>` + (P.rm ? ` · en büyük kuvvet <b>${f(P.enBuyukTon, 2)} ton</b> (Rm ${Number(P.rm)} MPa)` : '') + '</div>' +
    `<div style="flex:1 0 100%">${tablo}</div>` +
    P.uyarilar.map((u) => `<div style="flex:1 0 100%;font-size:13px;color:${u.sev === 'warn' ? '#fbbf24' : '#94a3b8'};margin:2px 0">${u.sev === 'warn' ? '⚠ ' : 'ℹ '}${esc(u.metin)}</div>`).join('') +
    '<div class="lbl" style="flex:1 0 100%">Yaklaşık değerler (Amada tablosu, F = 1,42 × Rm × T² × L / V). Makinenin ve kalıbın ton sınırını aşma; kesin değer için kalıp üreticisinin tablosuna bak.</div>';
}
// profil seçimi gruplu; açık profiller (L, U, I, lama) yalnız çizerek kurulan şasede (hazır iskeletler kutu / boru için tasarlandı)
function profilSecenekleri(p) {
  const G = [['Kutu ve dikdörtgen', (v) => v.kind === 'rect'], ['Boru', (v) => v.kind === 'round'], ['Köşebent (EN 10056-1)', (v) => v.kind === 'L'], ['U profil (UPN)', (v) => v.kind === 'U'], ['I profil (IPE)', (v) => v.kind === 'I'], ['Lama', (v) => v.kind === 'flat']];
  return G.map(([ad, f]) => {
    const L = Object.entries(PROFILES).filter(([, v]) => f(v));
    if (!L.length) return '';
    return `<optgroup label="${esc(ad)}">` + L.map(([k, v]) => { const kapali = acikProfil(v) && p.fr !== 'serbest'; return `<option value="${k}"${p.pf === k ? ' selected' : ''}${kapali ? ' disabled' : ''}>${esc(v.name)}${kapali ? ' (yalnız ✏ Kendin çiz)' : ''}</option>`; }).join('') + '</optgroup>';
  }).join('');
}
function sacDelikHtml(p) {
  let D = null;
  try { D = sacAcinimDelikleri(p); } catch (e) { return ''; }
  if (p.sm === 'tava') return '<div class="lbl" style="flex:1 0 100%">Tava açınımına delik aktarımı henüz yok: delikleri açınım DXF\'inde kendin işaretle.</div>';
  if (!D || !(D.ok.length + D.disarida.length)) return '<div class="lbl" style="flex:1 0 100%">Delik yok. Sacı kesen silindir / kutu oyuklar (Yüz sekmesi → delik) açınım DXF\'ine kendiliğinden geçer.</div>';
  const satir = (renk, t) => `<div style="flex:1 0 100%;font-size:13px;color:${renk};margin:2px 0">${t}</div>`;
  return satir('#22c55e', '✓ ' + D.ok.length + ' delik / kesik açınıma aktarılır (DELIK katmanı)') +
    D.uyarilar.map((u) => satir(u.sev === 'warn' ? '#fbbf24' : '#94a3b8', (u.sev === 'warn' ? '⚠ ' : 'ℹ ') + esc(u.metin))).join('') +
    D.disarida.map((x) => satir('#f87171', '✗ ' + esc(x.ad) + ': ' + esc(x.neden))).join('');
}
// sac parçayı kesen oyuklar (kendisinden sonra gelen, kutusu sacın kutusuna giren silindir / kutu oyuklar) sacın kendi
// koordinatında: kesit (x, y) + derinlik z (0..W). Dönüş: { kesikler, desteksiz: [ad] } ya da tava / bilinmeyen için null
function sacKesikleri(p) {
  const c = sheetCalc(p);
  if (!c.ok || c.tava) return null;
  const i0 = parts.indexOf(p), sb = lastBrushes.find((b) => b.p === p);
  if (!sb) return { kesikler: [], desteksiz: [] };
  if (!sb.geo.boundingBox) sb.geo.computeBoundingBox();
  const kutuS = sb.geo.boundingBox;
  const R = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pos(p.rx) * RAD, pos(p.ry) * RAD, pos(p.rz) * RAD, 'XYZ'));
  const Rt = R.clone().transpose();
  const hgt = partHeight(p);
  // düz gösterimde (açınım) yerel x = s − L/2, z = y − W/2; bükülmüşte kesit kutusunun ortası
  const xs = c.poly.map((q) => q[0]), ys = c.poly.map((q) => q[1]);
  const orta = p.flat ? [c.flatL / 2, 0, c.W / 2] : [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2, c.W / 2];
  const yerel = (v) => { const q = new THREE.Vector3(v[0] - pos(p.x), v[1] - pos(p.y), v[2] - pos(p.z)).applyMatrix4(Rt); return [q.x + orta[0], q.y - hgt / 2 + orta[1], q.z + orta[2]]; };
  const yon = (v) => { const q = new THREE.Vector3(...v).applyMatrix4(Rt).normalize(); return [q.x, q.y, q.z]; };
  const kesikler = [], desteksiz = [];
  for (const b of lastBrushes) {
    const q = b.p, j = parts.indexOf(q);
    if (j <= i0 || q.op !== 'sub') continue;
    if (!b.geo.boundingBox) b.geo.computeBoundingBox();
    if (!degerMi(b.geo.boundingBox, kutuS)) continue;
    const ad = partName(q, j);
    const Rq = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pos(q.rx) * RAD, pos(q.ry) * RAD, pos(q.rz) * RAD, 'XYZ'));
    const ek = (x, y, z) => { const v = new THREE.Vector3(x, y, z).applyMatrix4(Rq); return [v.x, v.y, v.z]; };
    const h = partHeight(q), merkez = (() => { const v = ek(0, h / 2, 0); return [pos(q.x) + v[0], pos(q.y) + v[1], pos(q.z) + v[2]]; })();
    if (q.type === 'cylinder' && !(pos(q.r) > 0.05 || pos(q.c) > 0.05)) kesikler.push({ ad, tur: 'daire', c: yerel(merkez), n: yon(ek(0, 1, 0)), r: clamp(q.d) / 2 });
    else if (q.type === 'box' && !(pos(q.tp) > 0.01)) kesikler.push({ ad, tur: 'kutu', c: yerel(merkez), eksenler: [[yon(ek(1, 0, 0)), clamp(q.w) / 2], [yon(ek(0, 1, 0)), h / 2], [yon(ek(0, 0, 1)), clamp(q.l) / 2]] });
    else desteksiz.push(ad);
  }
  return { kesikler, desteksiz };
}
// açınım düz gösterimdeyse sacın kendi "düz" düzlemi: tek düz kısım (s, z) — delikler doğrudan
function sacAcinimDelikleri(p) {
  const c = sheetCalc(p), K = sacKesikleri(p);
  if (!K) return null;
  const cc = p.flat ? { ...c, segs: [{ tur: 'duz', x: 0, y: 0, h: 0, L: c.flatL, s0: 0 }] } : c;
  const r = SACD.sacDelikleri(cc, K.kesikler);
  for (const ad of K.desteksiz) r.disarida.push({ ad, neden: 'şekilli oyuk (yalnız silindir ve kutu oyuklar aktarılıyor)' });
  return r;
}
function exportFlatDXF(p) {
  const c = sheetCalc(p);
  if (!c.ok) { toast('Açınım hesaplanamadı: ' + c.err); return; }
  const fl = sheetFlatLines(c);
  const D = sacAcinimDelikleri(p), dc = D ? SACD.delikCizgileri(D) : { daireler: [], cizgiler: [] };
  const dxf = dxfFromLayers([
    { name: 'KONTUR', color: 7, linetype: 'CONTINUOUS', lines: fl.outline },
    { name: 'BUKUM', color: 1, linetype: 'CENTER', lines: fl.bendLines },
    ...(dc.daireler.length || dc.cizgiler.length ? [{ name: 'DELIK', color: 7, linetype: 'CONTINUOUS', lines: dc.cizgiler, circles: dc.daireler }] : []),
  ]);
  saveBlob(new Blob([dxf], { type: 'application/dxf' }), fileBase() + '-' + (p.name || 'sac').replace(/[^\w\-çğıöşüÇĞİÖŞÜ ]+/g, '_') + '-acinim.dxf');
  toast('Açınım DXF indirildi: ' + fmtNum(c.flatL, 2) + ' × ' + fmtNum(c.W, 2) + ' mm, ' + c.bends.length + ' büküm (kırmızı eksen çizgileri)' + (D && D.ok.length ? ', ' + D.ok.length + ' delik / kesik' : '') + (D && D.disarida.length ? '; ' + D.disarida.length + ' oyuk aktarılamadı (Tür sekmesinde nedeni)' : ''));
}
function exportDXF() {
  if (!lastClean || !lastClean.boundingBox) { toast('Önce bir model olmalı'); return; }
  try {
    const bb = lastClean.boundingBox, size = bb.getSize(new THREE.Vector3()), bbo = bboxObj(bb);
    const gap = Math.max(20, Math.max(size.x, size.y, size.z) * 0.25);
    const boxes = { front: { x: 0, y: 0 }, side: { x: size.x + gap, y: 0 }, top: { x: 0, y: size.y + gap } };
    const bvh = makeBvh();
    const eps = Math.max(0.02, size.length() * 2e-4);
    const vis = [], hid = [], axis = [];
    let skipped = false;
    for (const name of ['front', 'side', 'top']) {
      const r = viewLines(bvh, name, bbo, boxes[name], 1, eps, 2);
      if (!r) { skipped = true; continue; }
      vis.push(...r.vis); hid.push(...r.hid);
      const want = name === 'front' ? 'z' : name === 'side' ? 'x' : 'y';
      for (const h of holeList(parts)) {
        if (h.axis !== want) continue;
        const [cx, cy] = sheetProject(name, h.c, bbo, boxes[name], 1);
        const hw = h.kind === 'round' ? h.d : h.ext[name === 'side' ? 2 : 0], hh = h.kind === 'round' ? h.d : h.ext[name === 'top' ? 2 : 1];
        axis.push([cx - hw / 2 - 3, cy, cx + hw / 2 + 3, cy], [cx, cy - hh / 2 - 3, cx, cy + hh / 2 + 3]);
      }
    }
    const flip = (ls) => ls.filter((l) => Math.hypot(l[2] - l[0], l[3] - l[1]) > 1e-3).map((l) => [l[0], -l[1], l[2], -l[3]]); // DXF'te Y yukarı
    const dxf = dxfFromLayers([
      { name: 'GORUNEN', color: 7, linetype: 'CONTINUOUS', lines: flip(vis) },
      { name: 'GIZLI', color: 1, linetype: 'HIDDEN', lines: flip(hid) },
      { name: 'EKSEN', color: 3, linetype: 'CENTER', lines: flip(axis) },
    ]);
    saveBlob(new Blob([dxf], { type: 'application/dxf' }), fileBase() + '.dxf');
    toast('DXF indirildi (mm)' + (skipped ? ' · bazı görünüşler çok ayrıntılı, atlandı' : ''));
  } catch (err) {
    toast('DXF oluşturulamadı');
  }
}

/* ---- tüm parçaları tek parçaya çevir ---- */
function bakeAll() {
  if (!lastClean || !lastClean.attributes.position.count) { toast('Önce bir model olmalı'); return; }
  if (parts.length === 1 && parts[0].type === 'mesh') { toast('Zaten tek parça'); return; }
  const g = lastClean, bb = g.boundingBox;
  const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2, my = (bb.min.y + bb.max.y) / 2;
  const P = g.attributes.position, N = g.attributes.normal, n = P.count;
  const pos3 = new Float32Array(n * 3), nor3 = N ? new Float32Array(n * 3) : null;
  for (let i = 0; i < n; i++) {
    pos3[i * 3] = P.getX(i) - cx; pos3[i * 3 + 1] = P.getY(i) - my; pos3[i * 3 + 2] = P.getZ(i) - cz;
    if (nor3) { nor3[i * 3] = N.getX(i); nor3[i * 3 + 1] = N.getY(i); nor3[i * 3 + 2] = N.getZ(i); }
  }
  const packed = packMesh(pos3, nor3);
  const vis = parts.filter((q) => !q.hidden);
  const colors = new Set(vis.map((q) => q.color || DEFAULT_COLOR));
  const dropped = parts.length - vis.length;
  commit();
  const key = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  meshStore.set(key, packed);
  const m = { id: nextId++, type: 'mesh', op: 'add', ...DEFAULTS, x: cx, y: bb.min.y, z: cz, h: Math.max(bb.max.y - bb.min.y, 0.001), mk: key, name: projName && projName !== 'model' ? projName : 'Tek parça' };
  if (vis[0] && vis[0].color) m.color = vis[0].color;
  parts = [m]; selOff = null; sel = m.id;
  tab = 'part';
  refreshAll();
  toast('Tek parça oldu' + (colors.size > 1 ? ' (tek renk)' : '') + (dropped ? ' · ' + dropped + ' gizli parça atıldı' : ''));
}

/* ---- parça yönetimi ---- */
function moveCur(dir) {
  const i = parts.indexOf(cur()), j = i + dir;
  if (i < 0 || j < 0 || j >= parts.length) return;
  commit();
  [parts[i], parts[j]] = [parts[j], parts[i]];
  if (parts[0].op === 'sub') { parts[0].op = 'add'; toast('Tabana gelen parça artık oyuk değil, katı oldu'); }
  refreshAll();
}

/* ---- taşıma (sürükleme) + dokunma ---- */
const raycaster = new THREE.Raycaster();
raycaster.layers.enableAll();
const ndc = new THREE.Vector2();
function setRay(cx, cy) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
}
// Ekrandaki noktada görünen parça: modelin görünür yüzeyiyle çakışan ya da önündeki (hayalet) yüzey
function pickAt(cx, cy) {
  if (!pickMeshes.length) return null;
  setRay(cx, cy);
  let dm = Infinity;
  if (modelMesh) {
    const mh = raycaster.intersectObject(modelMesh, false);
    if (mh.length) dm = mh[0].distance;
  }
  const hits = raycaster.intersectObjects(pickMeshes, false);
  const eps = 0.05 + (isFinite(dm) ? dm * 1e-4 : 0);
  for (const h of hits) if (h.distance <= dm + eps) return { part: h.object.userData.part, point: h.point };
  return null;
}

let tap = null, drag = null, dragRaf = 0;
function startDrag(e, hit) {
  controls.enabled = false;
  const plane = new THREE.Plane();
  if (settings.drag === 'wall' || settings.drag === 'up') {
    const n = camera.position.clone().sub(hit.point);
    n.y = 0;
    if (n.lengthSq() < 1e-6) n.set(0, 0, 1);
    plane.setFromNormalAndCoplanarPoint(n.normalize(), hit.point);
  } else {
    plane.set(new THREE.Vector3(0, 1, 0), -hit.point.y);
  }
  const p = hit.part;
  kurulumTamam();
  drag = { id: p.id, plane, start: hit.point.clone(), x0: pos(p.x), y0: pos(p.y), z0: pos(p.z), started: false, pid: e.pointerId };
}
function endDrag() {
  controls.enabled = true;
  drag = null;
  if (surukOnz) { cancelAnimationFrame(dragRaf); dragRaf = 0; rebuild(false); syncInputs(); scheduleSave(); }   // önizleme bitti: model bir kez kurulur
}

view.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary) { if (drag) endDrag(); tap = null; return; }
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  tap = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
  if (settings.move && !measure.on) {
    const hit = pickAt(e.clientX, e.clientY);
    if (!hasSel()) { /* seçim yokken parça sürüklenmez, sahne döner */ }
    else if (hit && hit.part.id === sel) startDrag(e, hit);
    else {
      // seçili parça başka bir parçanın içinde kalıp görünmeyebilir (kutu içinde kutu, oyuk); yine de üzerinden tutup sürüklenebilsin
      setRay(e.clientX, e.clientY);
      const own = raycaster.intersectObjects(pickMeshes.filter((m) => m.userData.part && m.userData.part.id === sel), false);
      if (own.length) startDrag(e, { part: own[0].object.userData.part, point: own[0].point });
    }
  }
}, true);

window.addEventListener('pointermove', (e) => {
  if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 8) tap.moved = true;
  if (!drag || e.pointerId !== drag.pid) return;
  setRay(e.clientX, e.clientY);
  const pt = new THREE.Vector3();
  if (!raycaster.ray.intersectPlane(drag.plane, pt)) return;
  if (!drag.started) {
    if (!tap || !tap.moved) return;
    commit();
    drag.started = true;
    updateToolbar();
    { const q = parts.find((x) => x.id === drag.id); if (q) surukBasla(q); }
  }
  const p = parts.find((q) => q.id === drag.id);
  if (!p) return;
  const d = pt.sub(drag.start);
  carry(p, () => {
    if (settings.drag !== 'up') {
      p.x = snap(drag.x0 + d.x, settings.snap);
      p.z = snap(drag.z0 + d.z, settings.snap);
    }
    if (settings.drag === 'wall' || settings.drag === 'up') p.y = snap(drag.y0 + d.y, settings.snap);
  });
  if (!dragRaf) {
    dragRaf = requestAnimationFrame(() => {
      dragRaf = 0;
      if (surukOnz && drag) { const q = parts.find((x) => x.id === drag.id); if (q) surukKaydir(q); syncInputs(); return; }
      rebuild(false); syncInputs(); scheduleSave();
    });
  }
});

function onPointerEnd(e) {
  if (drag && e.pointerId === drag.pid) endDrag();
  if (!tap || !e.isPrimary) return;
  const t = tap;
  tap = null;
  if (e.type === 'pointerup' && !t.moved && performance.now() - t.t < 600) onTap(e.clientX, e.clientY);
}
window.addEventListener('pointerup', onPointerEnd);
window.addEventListener('pointercancel', onPointerEnd);

function onTap(cx, cy) {
  kurulumTamam();
  if (delikYer) { delikYerTap(cx, cy); return; }
  if (measure.on) { measureTap(cx, cy); return; }
  if (tab === 'face') { faceTap(cx, cy); return; }
  if (tab === 'edge') { edgeTap(cx, cy); return; }
  if (tab === 'mate') { mateTap(cx, cy); return; }
  if (tab === 'link' && linkPick) { linkTap(cx, cy); return; }
  if (simUI.active) { simTap(cx, cy); return; }
  if (femUI.active && femUI.picking) { femTap(cx, cy); return; }
  if (asmUI.active) { asmTap(cx, cy); return; }
  const hit = pickAt(cx, cy);
  if (hit && (hit.part.id !== sel || !hasSel())) {
    selOff = null; sel = hit.part.id;
    renderPanel();
    refreshOverlays();
  } else if (!hit && hasSel() && document.elementFromPoint(cx, cy) === renderer.domElement) {
    // 3B görüntüde hiçbir parçaya denk gelmeyen boş noktaya dokunuldu: seçimi kaldır
    selOff = sel;
    renderPanel();
    refreshOverlays();
  }
}

/* ---- ölçüm aracı ---- */
const measure = { on: false, pts: [] };
const msrGroup = new THREE.Group();
scene.add(msrGroup);

function renderMeasure() {
  disposeOverlay(msrGroup);
  msrSprites.length = 0;
  const el = $('measure');
  if (!measure.on) { el.style.display = 'none'; return; }
  el.style.display = 'block';
  const pts = measure.pts;
  if (pts.length === 0) { el.textContent = '📏 Birinci noktaya dokun'; return; }
  const pg = new THREE.BufferGeometry().setFromPoints(pts);
  const dots = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xf43f5e, size: 11, sizeAttenuation: false, depthTest: false, transparent: true }));
  dots.userData.own = true; dots.renderOrder = 997; dots.layers.set(1);
  msrGroup.add(dots);
  if (pts.length === 1) { el.textContent = '📏 İkinci noktaya dokun'; return; }
  const [a, b] = pts;
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineBasicMaterial({ color: 0xf43f5e, depthTest: false, transparent: true }));
  line.userData.own = true; line.renderOrder = 996; line.layers.set(1);
  msrGroup.add(line);
  const d = dist3([a.x, a.y, a.z], [b.x, b.y, b.z]);
  const s = textSprite(lenText(d));
  s.position.copy(a.clone().add(b).multiplyScalar(0.5));
  msrGroup.add(s);
  msrSprites.push(s);
  const dd = (v) => fmtNum(toUnit(Math.abs(v), settings.unit), 2);
  el.textContent = '📏 ' + lenText(d) + '  ·  Δx ' + dd(b.x - a.x) + '  Δy ' + dd(b.y - a.y) + '  Δz ' + dd(b.z - a.z);
}

function measureTap(cx, cy) {
  if (!modelMesh) return;
  setRay(cx, cy);
  const hits = raycaster.intersectObject(modelMesh, false);
  if (!hits.length) return;
  const h = hits[0];
  let pt = h.point.clone();
  // en yakın köşeye yapış (22 px)
  const P = modelMesh.geometry.attributes.position;
  const rect = renderer.domElement.getBoundingClientRect();
  let best = 22;
  for (const i of [h.face.a, h.face.b, h.face.c]) {
    const v = new THREE.Vector3().fromBufferAttribute(P, i);
    const s = v.clone().project(camera);
    const sx = (s.x * 0.5 + 0.5) * rect.width + rect.left, sy = (-s.y * 0.5 + 0.5) * rect.height + rect.top;
    const dpx = Math.hypot(sx - cx, sy - cy);
    if (dpx < best) { best = dpx; pt = v; }
  }
  if (measure.pts.length >= 2) measure.pts = [];
  measure.pts.push(pt);
  renderMeasure();
}

function setMeasure(on) {
  measure.on = on;
  measure.pts = [];
  renderMeasure();
  if (on) toast('Ölçüm: iki noktaya dokun. Köşelere otomatik yapışır.');
}

/* ---- deliğin yeri: "Delik" düğmesinden sonra modele dokunulan yüzeye, o yüzeye dik ve boydan boya yerleşir;
   kenarlardan uzaklık yazılarak tam koordinata alınır ---- */
let delikYer = null;   // { id, kon: yuzKonumu | null }
function delikYerAc(p) { delikYer = { id: p.id, kon: null }; delikYerCiz(); }
function delikYerBitir() { delikYer = null; const el = $('delikyer'); if (el) el.remove(); }
function delikYerAct(act) { if (act === 'dy-bitti') { delikYerBitir(); renderPanel(); } else if (act === 'dy-orta' && delikYer && delikYer.kon) delikKoy(yuzOrtasi(delikYer.kon), delikYer.kon); }
function delikYerCiz() {
  if (!delikYer) return;
  let el = $('delikyer');
  if (!el) {
    el = document.createElement('div'); el.id = 'delikyer';
    el.style.cssText = 'position:absolute;left:68px;right:68px;top:8px;z-index:6;background:rgba(15,23,42,.95);border:1px solid #f0a43a;border-radius:12px;padding:9px 11px;font-size:13.5px;line-height:1.35;color:#e6ecf5';
    view.appendChild(el);
    el.addEventListener('input', (e) => { const i = e.target.dataset.dy; if (i !== undefined && delikYer && delikYer.kon) { const v = e.target.valueAsNumber; if (Number.isFinite(v)) delikKoy(yuzdeNokta(delikYer.kon, +i, fromUnit(v, settings.unit)), delikYer.kon, true); } });
  }
  const k = delikYer.kon, bs = 'flex:1;min-height:40px;border:0;border-radius:9px;font:600 13.5px system-ui,sans-serif;';
  el.innerHTML = k ? '<b style="color:#f0a43a">◎ Delik yerleşti</b> · başka yere dokunursan oraya gider' + yuzKonumHtml(k, 'dy') +
      '<div style="display:flex;gap:8px;margin-top:8px"><button data-act="dy-orta" style="' + bs + 'background:#273449;color:#e6ecf5">Yüzün ortası</button><button data-act="dy-bitti" style="' + bs + 'background:#f0a43a;color:#1b1304">✓ Tamam</button></div>'
    : '<b style="color:#f0a43a">◎ Delik nerede olsun?</b><br>Modelde yüzeye dokun. <button data-act="dy-bitti" style="margin-top:6px;width:100%;' + bs + 'background:#273449;color:#e6ecf5">Böyle kalsın</button>';
}
function delikYerTap(cx, cy) {
  if (!parts.some((q) => q.id === delikYer.id)) { delikYerBitir(); return; }
  setRay(cx, cy);
  // yerleştirilen delik kendi yerini kapatmasın: dokunuş dolu parçaların kendi yüzeyinde aranır
  const dolu = pickMeshes.filter((m) => { const q = m.userData.part; return q && (q.op !== 'sub' || parts.indexOf(q) === 0); });
  const h = raycaster.intersectObjects(dolu, false)[0];
  if (!h) { toast('Modelin yüzeyine dokun'); return; }
  const n = h.face.normal.clone().normalize();
  if (n.dot(raycaster.ray.direction) > 0) n.negate();
  delikKoy(h.point.clone(), yuzKonumu(h.point, n, h.object.geometry));
}
function delikKoy(nokta, kon, yaziyor) {
  const p = parts.find((q) => q.id === delikYer.id);
  if (!p) { delikYerBitir(); return; }
  if (!yaziyor || !delikYer.yazildi) commit();
  delikYer.yazildi = !!yaziyor;
  const n = kon.n, eski = face;
  face = { point: nokta, normal: n };
  try {
    const r = p.type === 'box' ? Math.max(clamp(p.w), clamp(p.l)) / 2 : clamp(p.d) / 2;
    // derinlik: yerleşen deliğin kendisi değil, dolu gövde ölçülür (eski deliğin içinden geçen ışın boşa gitmesin)
    const govde = lastBrushes.filter((b) => b.p.op !== 'sub' || parts.indexOf(b.p) === 0), rc = new THREE.Raycaster(), ic = n.clone().negate();
    let en = 0;
    for (const P of halka(0, 0, r)) { rc.set(P.clone().addScaledVector(ic, -0.5), ic); for (const b of govde) for (const h of rc.intersectObject(new THREE.Mesh(b.geo, _boydanMat), false)) en = Math.max(en, h.distance - 0.5); }
    const der = en > 0.01 ? en + 1 : hwThrough();
    Object.assign(p, { h: Math.round((der + 1) * 1e3) / 1e3, r: 0, c: 0, tp: 0 }, faceTransform(0, 0, der));
  } finally { face = eski; }
  kon.p = nokta; delikYer.kon = kon;
  selOff = null; sel = p.id;
  refreshAll();
  if (!yaziyor) delikYerCiz();
}
// Yüz üstünde konum: yüzün düz bölgesinin sınırları ve dünya eksenine yatan iki yönü. geo: yüzün ait olduğu gövde
function yuzKonumu(pt, n, geo) {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
  const eks = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1)].map((v) => {
    v.applyQuaternion(q);
    const a = [v.x, v.y, v.z], i = a.reduce((m, x, j) => (Math.abs(x) > Math.abs(a[m]) ? j : m), 0);
    if (a[i] < 0) v.negate();
    return { v, ad: Math.abs(a[i]) > 0.999 ? 'XYZ'[i] : '', en: Infinity, son: -Infinity };
  });
  const P = geo.attributes.position, I = geo.index, N = I ? I.count : P.count, v = [0, 1, 2].map(() => new THREE.Vector3()), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), tn = new THREE.Vector3();
  for (let i = 0; i + 2 < N; i += 3) {
    for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(P, I ? I.getX(i + k) : i + k);
    tn.crossVectors(e1.subVectors(v[1], v[0]), e2.subVectors(v[2], v[0]));
    if (tn.lengthSq() < 1e-12 || Math.abs(tn.normalize().dot(n)) < 0.999 || Math.abs(e1.subVectors(v[0], pt).dot(n)) > 0.02) continue;
    for (const x of v) for (const e of eks) { const t = x.dot(e.v); e.en = Math.min(e.en, t); e.son = Math.max(e.son, t); }
  }
  // eğri yüzeyde (silindir yanı) düz bölge ince bir şerittir: ölçülü konum yalnız gerçek düz yüzde
  return { p: pt.clone(), n: n.clone(), eks, duz: eks.every((e) => e.son - e.en > 3) };
}
const yuzdeNokta = (k, i, mm) => k.p.clone().addScaledVector(k.eks[i].v, k.eks[i].en + mm - k.p.dot(k.eks[i].v));
const yuzOrtasi = (k) => (k.duz ? k.eks.reduce((p, e) => p.addScaledVector(e.v, (e.en + e.son) / 2 - p.dot(e.v)), k.p.clone()) : k.p.clone());
function yuzKonumHtml(k, anahtar) {
  if (!k || !k.duz) return '';
  return '<div style="flex:1 0 100%;display:flex;gap:8px;margin-top:7px">' + k.eks.map((e, i) => `<label style="flex:1;min-width:0;font-size:12px;color:#9fb3cf">${e.ad ? e.ad + ' yönünde kenardan' : (i ? '2. ' : '1. ') + 'kenardan'} (${settings.unit})<input type="number" step="any" inputmode="decimal" data-${anahtar}="${i}" value="${lenVal(k.p.dot(e.v) - e.en)}" style="width:100%;box-sizing:border-box;margin-top:3px;min-height:38px;padding:6px 8px;border-radius:8px;border:1px solid #33415d;background:#0b1220;color:#fff;font-size:15px"></label>`).join('') + '</div>';
}

/* ---- yüz seçimi: yüze delik / çıkıntı / kroki ---- */
let face = null; // { point, normal }
const faceGroup = new THREE.Group();
scene.add(faceGroup);
function clearFace() {
  face = null;
  disposeOverlay(faceGroup);
}
// modelde, verilen düzlemdeki (nokta + normal) üçgenler; bb verilirse yalnız o kutunun içindekiler
function faceRegion(n, point, bb) {
  const P = modelMesh.geometry.attributes.position;
  const out = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), tn = new THREE.Vector3();
  const cen = new THREE.Vector3();
  let area = 0;
  const lim = bb ? bb.clone().expandByScalar(0.06) : null;
  for (let i = 0; i + 2 < P.count; i += 3) {
    a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); c.fromBufferAttribute(P, i + 2);
    tn.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a));
    const ar = tn.length() / 2;
    if (ar < 1e-6) continue;
    tn.normalize();
    if (tn.dot(n) > 0.999 && Math.abs(a.clone().sub(point).dot(n)) < 0.02) {
      if (lim && !(lim.containsPoint(a) && lim.containsPoint(b) && lim.containsPoint(c))) continue;
      out.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      cen.add(a.clone().add(b).add(c).multiplyScalar(ar / 3));
      area += ar;
    }
  }
  return { out, center: area > 0 ? cen.multiplyScalar(1 / area) : null };
}
function regionMesh(out, color, opacity) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  }));
  m.userData.own = true; m.layers.set(1); m.renderOrder = 6;
  return m;
}
function faceTap(cx, cy) {
  if (!modelMesh) return;
  setRay(cx, cy);
  const hits = raycaster.intersectObject(modelMesh, false);
  if (cp.fmode === 'kaburga' && kb.y1 && !kb.y2 && hits.length) {   // kaburga: ikinci yüz (duvar)
    const n2 = hits[0].face.normal.clone().normalize();
    if (Math.abs(n2.dot(kb.y1.normal)) > 0.05) { toast('İkinci yüz birinciye dik olmalı (taban ve duvar gibi)'); return; }
    kb.y2 = { point: hits[0].point.clone(), normal: n2 };
    faceGroup.add(regionMesh(faceRegion(n2, hits[0].point, null).out, 0x38bdf8, 0.5));
    kaburgaOnizle(); renderPanel(); return;
  }
  disposeOverlay(faceGroup);
  if (!hits.length) { face = null; renderPanel(); return; }
  const h = hits[0];
  const n = h.face.normal.clone().normalize();
  face = { point: h.point.clone(), normal: n };
  // aynı düzlemdeki üçgenleri sarı göster
  const reg = faceRegion(n, h.point, null);
  faceGroup.add(regionMesh(reg.out, 0xfacc15, 0.55));
  face.merkez = yuzMerkezi(n, h.point, reg.center);
  if (cp.fmode === 'kaburga' && !kb.y1) { kb.y1 = { point: h.point.clone(), normal: n.clone() }; kb.y2 = null; }
  face.kon = yuzKonumu(h.point, n, modelMesh.geometry);
  yuzIsaret();
  renderPanel();
}
const fmtNumG = (v, n) => fmtNum(v, n);
// ---- 🛠 Boru hattı: standart boru seçimi ve bükme tablosu (LRA) ----
function boruHattiHtml(p) {
  const fmtNum = (v, n) => String(fmtNumG(v, n)).replace('.', ',');   // Türkçe ondalık
  const secili = p.prof === 'tube' ? Object.values(BORU.BORULAR).flat().find(([, d, s]) => Math.abs(d - pos(p.d)) < 1e-6 && Math.abs(d - 2 * s - pos(p.di)) < 1e-6) : null;
  let h = '<div class="lbl h" style="flex:1 0 100%">Standart boru</div><label class="f w2" style="flex:1 0 100%"><span>Boru (dış çap × et)</span><select data-boru="1"><option value="">' + (secili ? '' : '— elle —') + '</option>' +
    Object.entries(BORU.BORULAR).map(([g, L]) => `<optgroup label="${esc(g)}">` + L.map(([a, d, s]) => `<option value="${d},${s}"${secili && secili[1] === d && secili[2] === s ? ' selected' : ''}>${esc(a)} · Ø${fmtNum(d, 1)} × ${fmtNum(s, 1)}</option>`).join('') + '</optgroup>').join('') + '</select></label>';
  const R = pos(p.br), t = BORU.bukmeTablosu(p.pts || [], R);
  h += '<div class="lbl h" style="flex:1 0 100%">Bükme tablosu (büküm makinesi için)</div>';
  if (t.hata) h += `<div class="lbl" style="flex:1 0 100%;color:#f87171">⚠ ${esc(t.hata)}</div>`;
  if (t.satir.length) {
    h += '<div class="lbl" style="flex:1 0 100%;font-variant-numeric:tabular-nums;line-height:1.6">' +
      t.satir.map((r, i) => `${i + 1}. düz <b>${fmtNum(r.L, 1)}</b> · dönüş <b>${fmtNum(r.rot, 1)}°</b> · büküm <b>${fmtNum(r.aci, 1)}°</b> (yay ${fmtNum(r.yay, 1)})`).join('<br>') +
      `<br>Son düz <b>${fmtNum(t.son, 1)}</b><br>Açınım (kesim) boyu: <b>${fmtNum(t.toplam, 1)} mm</b> · büküm yarıçapı R ${fmtNum(R, 1)} (orta eksen)</div>` + btn('⬇ Bükme tablosu (CSV)', 'boru-csv');
  }
  return h + '<div class="lbl" style="flex:1 0 100%;color:#94a3b8">L: bükümden önceki düz boy, R: büküm düzleminin bir öncekine göre ilerleme ekseni etrafında dönüşü (sağ el kuralı), A: büküm açısı. Açınım boyuna bükümdeki uzama / kısalma payı dahil değildir: ilk parçada makinede doğrula.</div>';
}
// ---- 📐 Kaburga (nervür): iki dik yüzün iç köşesine üçgen takviye (kroki: u → zemin boyunca, v → duvar boyunca, kalınlık köşe boyunca) ----
const kb = { y1: null, y2: null, a: 40, b: 40, t: 5, n: 1, s: 60 };
function kaburgaHtml() {
  if (!kb.y1) return '<div class="lbl" style="flex:1 0 100%">Önce tabana (birinci yüz) dokun.</div>';
  if (!kb.y2) return '<div class="lbl" style="flex:1 0 100%;color:#fbbf24">✓ Taban seçildi. Şimdi buna dik duvara (ikinci yüz) dokun.</div>' + btn('↺ Yeniden seç', 'kb-sifir');
  const g = (l, k, num) => `<label class="f"><span>${l}</span><input type="number" step="${num ? 1 : 0.5}" min="${num ? 1 : 0.5}" data-kb="${k}" value="${kb[k]}"></label>`;
  return '<div class="lbl" style="flex:1 0 100%;color:#4ade80">✓ Taban ve duvar seçildi.</div>' + g('Zemin boyu', 'a') + g('Duvar boyu', 'b') + g('Kalınlık', 't') + g('Adet', 'n', true) + g('Aralık (köşe boyunca)', 's') +
    btn('⬇ Kaburgayı ekle', 'kb-ekle') + btn('↺ Yeniden seç', 'kb-sifir');
}
// köşe çizgisi: d = n₁ × n₂; köşe noktası: zemin noktasını duvar düzlemine (n₂ boyunca) taşı
function kaburgaGeo() {
  const n1 = kb.y1.normal, n2 = kb.y2.normal, d = n1.clone().cross(n2).normalize();
  const C = kb.y1.point.clone().addScaledVector(n2, -kb.y1.point.clone().sub(kb.y2.point).dot(n2));
  const m = new THREE.Matrix4().makeBasis(n2.clone(), d, n1.clone());
  const [rx, ry, rz] = quatToEulerXYZ((() => { const q = new THREE.Quaternion().setFromRotationMatrix(m); return [q.x, q.y, q.z, q.w]; })());
  return { C, d, rx, ry, rz };
}
function kaburgaParcalari() {
  const { C, d, rx, ry, rz } = kaburgaGeo(), a = Math.max(0.5, +kb.a), b = Math.max(0.5, +kb.b), t = Math.max(0.3, +kb.t), n = Math.max(1, Math.min(50, Math.round(+kb.n))), s = Math.max(t, +kb.s);
  const r4 = (v) => Math.round(v * 1e4) / 1e4 + 0;
  return Array.from({ length: n }, (_, i) => {
    const o = C.clone().addScaledVector(d, (i - (n - 1) / 2) * s - t / 2);
    return { type: 'sketch', op: 'add', mode: 'extrude', plane: 'top', h: r4(t), x: r4(o.x), y: r4(o.y), z: r4(o.z), rx, ry, rz, pts: [[-0.3, -0.3], [r4(a), -0.3], [-0.3, r4(b)]], name: 'Kaburga ' + fmtNum(a, 1) + '×' + fmtNum(b, 1) + '×' + fmtNum(t, 1) };
  });
}
function kaburgaOnizle() {
  for (const q of kaburgaParcalari()) {
    const g = sketchGeo(q); g.translate(0, clamp(q.h) / 2, 0);
    const mm = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.55, depthTest: false }));
    mm.rotation.set(q.rx * RAD, q.ry * RAD, q.rz * RAD, 'XYZ'); mm.position.set(q.x, q.y, q.z); mm.renderOrder = 996; mm.userData.own = true;
    faceGroup.add(mm);
  }
}
function kaburgaEkle() {
  if (!kb.y1 || !kb.y2) return;
  commit();
  let son = null;
  for (const q of kaburgaParcalari()) { son = Object.assign(newPart(nextId++, 'box', 'add', null), q); parts.push(son); }
  selOff = null; sel = son.id; kb.y2 = null;
  refreshAll(true); scheduleSave(); toast(fmtNum(Math.round(+kb.n), 0) + ' kaburga eklendi');
}
// seçilen noktanın kırmızı işareti (konum yazılınca yer değiştirir)
function yuzIsaret() {
  if (face.isaret) { faceGroup.remove(face.isaret); face.isaret.geometry.dispose(); }
  const dot = new THREE.Points(new THREE.BufferGeometry().setFromPoints([face.point]),
    new THREE.PointsMaterial({ color: 0xf43f5e, size: 11, sizeAttenuation: false, depthTest: false, transparent: true }));
  dot.userData.own = true; dot.layers.set(1); dot.renderOrder = 997;
  faceGroup.add(dot); face.isaret = dot;
}
function yuzNoktaKoy(p) { face.point.copy(p); face.kon.p.copy(p); yuzIsaret(); }
// yüze oturan parça: yerel Y ekseni yüzün dışa bakan normali; inward = yüzeyin içine doğru kayma (mm)
function faceTransform(localX, localZ, inward) {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), face.normal);
  const p = face.point.clone().add(new THREE.Vector3(localX, 0, localZ).applyQuaternion(q)).addScaledVector(face.normal, -inward);
  const [rx, ry, rz] = quatToEulerXYZ([q.x, q.y, q.z, q.w]);
  const r4 = (v) => Math.round(v * 1e4) / 1e4 + 0;
  return { x: r4(p.x), y: r4(p.y), z: r4(p.z), rx, ry, rz };
}
function daireDesenHtml() {
  return cfield('Adet', 'pn', 'num') + cfield('Delik dairesi Ø (PCD)', 'pd') + cfield('Başlangıç açısı°', 'pa', 'num') + cfield('Yay açısı° (360 = tam daire)', 'pspan', 'num') +
    '<div class="lbl" style="flex:1 0 100%">Merkez</div>' + btn('Yüzün ortası' + (face && face.merkez ? ' (' + esc(face.merkez.kaynak) + (face.merkez.d ? ' Ø' + fmtNum(face.merkez.d, 1) : '') + ')' : ''), 'pmerk-yuz', cp.pmerk === 'yuz') + btn('Dokunduğum nokta', 'pmerk-nokta', cp.pmerk !== 'yuz');
}
// dairesel desen merkezi: dokunulan yüze dik eksenli yuvarlak parça (silindir / boru / koni / dişli) noktayı içeriyorsa onun ekseni,
// yoksa aynı düzlemdeki yüz bölgesinin ağırlık merkezi. Dönüş: { p (dünya), kaynak, d? }
const YUVARLAK = ['cylinder', 'tube', 'cone'];
function yuzMerkezi(n, pt, bolgeMerkezi) {
  let en = null;
  for (const q of parts) {
    if (q.hidden || q.op === 'sub' && parts.indexOf(q) > 0) continue;
    const gear = q.type === 'sketch' && q.gear;
    if (!YUVARLAK.includes(q.type) && !gear) continue;
    const d = gear ? pos(q.gm) * (pos(q.gz) + 2) : Math.max(clamp(q.d), q.type === 'cone' ? clamp(q.d2) : 0);
    const ax = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(pos(q.rx) * RAD, pos(q.ry) * RAD, pos(q.rz) * RAD, 'XYZ'));
    if (Math.abs(ax.dot(n)) < 0.999) continue;
    const o = new THREE.Vector3(pos(q.x), pos(q.y), pos(q.z));
    const c = o.clone().addScaledVector(ax, pt.clone().sub(o).dot(ax));
    const r = pt.distanceTo(c);
    if (r <= d / 2 + 0.5 && (!en || d < en.d)) en = { p: c, kaynak: partName(q, parts.indexOf(q)), d };
  }
  if (en) return en;
  return bolgeMerkezi ? { p: bolgeMerkezi.clone().addScaledVector(n, pt.clone().sub(bolgeMerkezi).dot(n)), kaynak: 'yüz' } : null;
}
// dünya noktasını yüzün yerel (X, Z) düzlemine çevir (faceTransform'un tersi)
function yuzYerel(w) {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), face.normal).invert();
  const v = w.clone().sub(face.point).applyQuaternion(q);
  return [v.x, v.z];
}
// desen: dokunulan noktaya göre yüz düzlemindeki (yerel X, Z) kaymalar
function faceOffsets() {
  if (cp.pat === 'grid') {
    const nx = Math.max(1, Math.min(20, Math.round(cp.px))), ny = Math.max(1, Math.min(20, Math.round(cp.py)));
    const out = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) out.push([(i - (nx - 1) / 2) * cp.sx, (j - (ny - 1) / 2) * cp.sy]);
    return out;
  }
  if (cp.pat === 'circ') {
    // delik dairesi Ø (PCD), başlangıç açısı, yay açısı (360 = eşit aralık tam daire; daha azsa iki uç dahil)
    const n = Math.max(2, Math.min(60, Math.round(cp.pn))), R = Math.max(0.1, pos(cp.pd)) / 2;
    const span = Math.max(1, Math.min(360, pos(cp.pspan) || 360)), a0 = pos(cp.pa) * RAD;
    const adim = (span >= 359.999 ? span / n : span / (n - 1)) * RAD;
    const [cx, cz] = cp.pmerk === 'yuz' && face && face.merkez ? yuzYerel(face.merkez.p) : [0, 0];
    return Array.from({ length: n }, (_, i) => [cx + R * Math.cos(a0 + i * adim), cz + R * Math.sin(a0 + i * adim)]);
  }
  return [[0, 0]];
}
function faceFeature(op) {
  if (!face) return;
  const depth = Math.max(cp.depth, 0.1);
  const round = cp.shape === 'round';
  const dims = round ? { d: Math.max(cp.fd, 0.1) } : { w: Math.max(cp.fw, 0.1), l: Math.max(cp.fl, 0.1) };
  // delik: yüzeyin dışına 1 mm taşar; çıkıntı: yüzeyin 0,5 mm içinden başlar (birleşsin)
  const inward = op === 'sub' ? depth : 0.5;
  const h = op === 'sub' ? depth + 1 : depth + 0.5;
  const offs = faceOffsets();
  if (offs.length > 64) { toast('Desen en fazla 64 parça olabilir'); return; }
  commit();
  let last = null;
  for (const [ox, oz] of offs) {
    const p = newPart(nextId++, round ? 'cylinder' : 'box', op, null);
    Object.assign(p, dims, { h, r: 0, c: 0 }, faceTransform(ox, oz, inward));
    if (offs.length > 1) p.name = (op === 'sub' ? 'Desen deliği ' : 'Desen çıkıntısı ') + (parts.length + 1);
    parts.push(p);
    last = p;
  }
  selOff = null; sel = last.id;
  clearFace();
  refreshAll();
  toast((op === 'sub' ? 'Delik açıldı' : 'Çıkıntı eklendi') + (offs.length > 1 ? ' (' + offs.length + ' adet)' : ''));
}
/* ---- kanal / slot: uzun delik, kör kanal, mile ve göbeğe kama kanalı ---- */
function kanalOpts(d) { return { tur: cp.knTur, vida: cp.knVida, seri: cp.knSeri, ayar: cp.knAyar, gen: cp.knGen, boy: cp.knTur === 'kama-mil' ? cp.knKamaBoy : cp.knBoy, der: cp.knDer, uc: cp.knUc, freze: cp.knFreze, d }; }
// silindir parçaların dünya ekseni
function silindirEksen(q) {
  const a = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(pos(q.rx) * RAD, pos(q.ry) * RAD, pos(q.rz) * RAD, 'XYZ')).normalize();
  return { q, o: [pos(q.x), pos(q.y), pos(q.z)], a: [a.x, a.y, a.z], d: clamp(q.d), h: clamp(q.h) };
}
// dokunulan noktanın üstünde olduğu silindir (mil: eklenen, göbek: oyuk)
function kanalSilindir(oyuk) {
  if (!face) return null;
  const P = [face.point.x, face.point.y, face.point.z];
  let best = null;
  for (const q of modelParts()) {
    if (q.type !== 'cylinder' || (parts.indexOf(q) > 0 && q.op === 'sub') !== oyuk) continue;
    const c = silindirEksen(q), iz = KNL.silindirIzdusum(c, P);
    if (iz.yuzeyde && iz.yon && (!best || Math.abs(iz.uzak - c.d / 2) < Math.abs(best.iz.uzak - best.c.d / 2))) best = { c, iz };
  }
  return best;
}
function kanalHtml() {
  const pick = (key, label, opts, cur, wide) => `<label class="f${wide ? ' w2' : ''}"><span>${label}</span><select data-kn="${key}">` + opts.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(t)}</option>`).join('') + '</select></label>';
  let h = pick('tur', 'Kanal türü', Object.entries(KNL.TURLER), cp.knTur, true), d = 0;
  if (cp.knTur === 'uzun') h += pick('vida', 'Cıvata', DLK.OLCULER.map((m) => [m, m.replace('.', ',')]), cp.knVida) + pick('seri', 'Geçiş (ISO 273)', Object.entries(DLK.SERI_AD), cp.knSeri) + cfield('Ayar boyu (kayma)', 'knAyar');
  else if (cp.knTur === 'kanal') {
    h += cfield('Genişlik', 'knGen') + cfield('Boy (uçlar dahil)', 'knBoy') + cfield('Derinlik', 'knDer') + btn('Uçlar yuvarlak', 'kn-uc-yuvarlak', cp.knUc !== 'koseli') + btn('Uçlar köşeli', 'kn-uc-koseli', cp.knUc === 'koseli');
    if (cp.knUc === 'koseli') h += cfield('Freze çapı (köşe yarıçapı = yarısı)', 'knFreze');
  } else if (cp.knTur === 'kama-mil') {
    const s = kanalSilindir(false); d = s ? s.c.d : 0;
    h += cfield('Kanal boyu (0 = 1,5 × çap)', 'knKamaBoy');
    if (face && !s) h += '<div class="lbl" style="flex:1 0 100%;color:#fde68a">⚠ Dokunduğun yer bir milin (silindir parçanın) yan yüzeyi değil.</div>';
  } else {
    const s = kanalSilindir(true); d = s ? s.c.d : 0;
    if (face && !s) h += '<div class="lbl" style="flex:1 0 100%;color:#fde68a">⚠ Dokunduğun yer bir deliğin (oyuk silindirin) iç yüzeyi değil.</div>';
  }
  if (cp.knTur === 'uzun' || cp.knTur === 'kanal') {
    h += '<div class="lbl" style="flex:1 0 100%">Kanalın boyu hangi yöne</div>' + [['x', 'X yönü'], ['y', 'Y (yukarı)'], ['z', 'Z yönü']].map(([k, l]) => btn(l, 'kn-yon-' + k, cp.knYon === k)).join('') + cfield('Ek açı °', 'knAci', 'deg') +
      '<div class="lbl" style="flex:1 0 100%">Desen</div>' + btn('Tek', 'pat-single', cp.pat === 'single') + btn('Izgara', 'pat-grid', cp.pat === 'grid') + btn('Daire', 'pat-circ', cp.pat === 'circ') +
      (cp.pat === 'grid' ? cfield('Sütun', 'px', 'num') + cfield('Satır', 'py', 'num') + cfield('Aralık 1', 'sx') + cfield('Aralık 2', 'sy') : '') + (cp.pat === 'circ' ? cfield('Adet', 'pn', 'num') + cfield('Daire yarıçapı', 'pr') : '');
  }
  const k = (cp.knTur === 'kama-mil' || cp.knTur === 'kama-gobek') && !d ? null : KNL.kanalOlcu(kanalOpts(d));
  h += '<div class="lbl" style="flex:1 0 100%">' + (!k ? 'Mile / deliğe dokununca ölçüler DIN 6885-1 tablosundan gelir.' : k.hata ? '⚠ ' + esc(k.hata) : '<b>' + esc(k.label) + '</b>' + (k.warn.length ? '<br>⚠ ' + esc(k.warn.join(' · ')) : '')) + '</div>';
  return h + btn('⬇ Kanalı aç', 'face-kanal');
}
// kutu oyuk: yerel X = boy, yerel Z = genişlik, yerel Y = derinlik yönü (dışa); taban merkezi P
function kanalParca(L, B, H, rv, X, Y, P, name) {
  const Xv = new THREE.Vector3(...X).normalize(), Yv = new THREE.Vector3(...Y).normalize(), Zv = new THREE.Vector3().crossVectors(Xv, Yv).normalize();
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(Xv, Yv, Zv));
  const [rx, ry, rz] = quatToEulerXYZ([q.x, q.y, q.z, q.w]), r4 = (v) => Math.round(v * 1e4) / 1e4 + 0;
  const p = newPart(nextId++, 'box', 'sub', null);
  Object.assign(p, { w: L, l: B, h: H, r: 0, c: 0, tp: 0, rv: rv > 0.05 ? rv : 0, x: r4(P[0]), y: r4(P[1]), z: r4(P[2]), rx, ry, rz, name });
  return p;
}
function faceKanal() {
  if (!face) { toast('Önce bir yüze dokun'); return; }
  const tur = cp.knTur;
  if (tur === 'kama-mil' || tur === 'kama-gobek') {
    const s = kanalSilindir(tur === 'kama-gobek');
    if (!s) { toast(tur === 'kama-mil' ? 'Milin yan yüzeyine dokun' : 'Deliğin iç yüzeyine dokun'); return; }
    const k = KNL.kanalOlcu(kanalOpts(s.c.d)); if (k.hata) { toast(k.hata); return; }
    const A = s.c.a, R = s.c.d / 2, u = s.iz.yon;
    let p;
    if (tur === 'kama-mil') {
      const L = Math.min(k.L, s.c.h), t = Math.min(Math.max(s.iz.t, L / 2), s.c.h - L / 2);
      const P = [0, 1, 2].map((i) => s.c.o[i] + A[i] * t + u[i] * (R - k.H));
      p = kanalParca(L, k.B, k.H + 1, k.rv, A, u, P, 'Kama kanalı ' + k.B + ' × ' + fmtNum(k.H, 2).replace('.', ','));
    } else {
      const P = [0, 1, 2].map((i) => s.c.o[i] + A[i] * s.c.h / 2);
      p = kanalParca(s.c.h + 2, k.B, k.H, 0, A, u, P, 'Göbek kama kanalı b ' + k.B);
    }
    p.kanal = { tur, label: k.label };
    commit(); parts.push(p); selOff = null; sel = p.id; clearFace(); refreshAll();
    toast('Kanal açıldı: ' + k.label); return;
  }
  const k = KNL.kanalOlcu(kanalOpts(0)); if (k.hata) { toast(k.hata); return; }
  const N = face.normal.clone().normalize(), W = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }[cp.knYon] || [1, 0, 0];
  let X = new THREE.Vector3(...W); X.addScaledVector(N, -X.dot(N));
  if (X.length() < 1e-3) { toast('Seçtiğin yön yüze dik: kanalın boyu için başka yön seç'); return; }
  X.normalize().applyAxisAngle(N, (Number(cp.knAci) || 0) * RAD);
  const Z = new THREE.Vector3().crossVectors(X, N).normalize();
  const offs = faceOffsets(); if (offs.length > 64) { toast('Desen en fazla 64 kanal olabilir'); return; }
  const H = k.boydan ? boydanDerinlik(offs.flatMap(([ox, oz]) => [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => face.point.clone().addScaledVector(X, ox + a * (k.L - k.B) / 2).addScaledVector(Z, oz + b * k.B / 2)))), N) : k.H;
  commit();
  let last = null;
  offs.forEach(([ox, oz], i) => {
    const P0 = face.point.clone().addScaledVector(X, ox).addScaledVector(Z, oz).addScaledVector(N, -H);
    const p = kanalParca(k.L, k.B, H + 1, k.rv, [X.x, X.y, X.z], [N.x, N.y, N.z], [P0.x, P0.y, P0.z], k.label + (offs.length > 1 ? ' (' + (i + 1) + '/' + offs.length + ')' : ''));
    p.kanal = { tur, label: k.label };
    parts.push(p); last = p;
  });
  selOff = null; sel = last.id; clearFace(); refreshAll();
  toast('Kanal açıldı: ' + k.label + (offs.length > 1 ? ' · ' + offs.length + ' adet' : ''));
}
/* ---- delik sihirbazı: ISO tablolarından düz / kılavuz / kademeli / havşa delik ---- */
const hwOpts = () => ({ tur: cp.hwTur, olcu: cp.hwOlcu, adim: cp.hwAdim, seri: cp.hwSeri, havsaStd: cp.hwStd, boydan: cp.hwBoydan,
  derinlik: cp.hwDer, uc: cp.hwUc, disBoyu: cp.hwDis, kademeDer: cp.hwKad });
// tür / ölçü değişince geçersiz kalan seçimleri düzelt (ör. ölçü değişince kaba adıma dön)
function hwSync() {
  const o = DLK.normalize(hwOpts());
  cp.hwTur = o.tur; cp.hwOlcu = o.olcu; cp.hwAdim = o.adim; cp.hwSeri = o.seri; cp.hwStd = o.havsaStd;
}
const hwThrough = () => (lastClean && lastClean.boundingBox ? lastClean.boundingBox.getSize(new THREE.Vector3()).length() : 1000) + 2;
// Boydan boya: oyuk modelin bu doğrultudaki en uzak çıkış yüzeyinden 1 mm öteye kadar uzar (eskiden modelin köşegeni kadar
// uzayıp karşı taraftan çok dışarı taşıyordu). Yüzdeki her noktadan (kesitin kenarları dahil) içeri ışın; en uzak kesişim.
const _boydanMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
function boydanDerinlik(noktalar, N) {
  if (!modelMesh || !modelMesh.geometry) return hwThrough();
  const m = new THREE.Mesh(modelMesh.geometry, _boydanMat);
  modelMesh.updateMatrixWorld(); m.matrixAutoUpdate = false; m.matrixWorld.copy(modelMesh.matrixWorld);
  const ic = N.clone().normalize().negate(), rc = new THREE.Raycaster();
  let en = 0;
  for (const P of noktalar) {
    rc.set(P.clone().addScaledVector(ic, -0.5), ic);
    for (const h of rc.intersectObject(m, false)) en = Math.max(en, h.distance - 0.5);
  }
  return en > 0.01 ? en + 1 : hwThrough();
}
// yüz üstünde (ox, oz) yerel kaydırmalı nokta (faceTransform ile aynı eksenler)
function yuzNoktasi(ox, oz) {
  const qUp = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), face.normal);
  return face.point.clone().add(new THREE.Vector3(ox, 0, oz).applyQuaternion(qUp));
}
const halka = (ox, oz, r) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].map(([a, b]) => yuzNoktasi(ox + a, oz + b));
const nfmm = (v) => String(Math.round(v * 1000) / 1000).replace('.', ',');
function holeWizardHtml() {
  hwSync();
  const o = DLK.normalize(hwOpts()), pick = (key, label, opts, cur, wide) => `<label class="f${wide ? ' w2' : ''}"><span>${label}</span><select data-hw="${key}">` +
    opts.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(t)}</option>`).join('') + '</select></label>';
  let h = pick('tur', 'Delik türü', Object.entries(DLK.TURLER), o.tur, true);
  if (o.tur === 'havsa') h += pick('std', 'Vida başı', Object.entries(DLK.HAVSA_STD), o.havsaStd, true);
  h += pick('olcu', 'Vida', DLK.olculer(o.tur, o.havsaStd).map((m) => [m, m.replace('.', ',')]), o.olcu);
  if (o.tur === 'klavuz') h += pick('adim', 'Adım', DLK.adimlar(o.olcu).map((p, i) => [p, nfmm(p) + ' mm' + (i ? ' (ince)' : ' (kaba)')]), o.adim);
  else h += pick('seri', 'Geçiş (ISO 273)', Object.entries(DLK.SERI_AD), o.seri);
  h += btn('Kör', 'hw-blind', !o.boydan) + btn('Boydan boya', 'hw-thru', o.boydan);
  if (!o.boydan) {
    h += cfield('Derinlik', 'hwDer') + btn('118° matkap ucu: ' + (o.uc ? 'evet' : 'hayır'), 'hw-uc', o.uc);
    if (o.tur === 'klavuz') h += cfield('Diş boyu (0: derinlik − 3 adım)', 'hwDis');
  }
  if (o.tur === 'kademe') h += cfield('Kademe derinliği (0: baş yüksekliği)', 'hwKad');
  const k = DLK.delikKesiti(o, hwThrough());
  h += '<div class="lbl" data-hwsum="1" style="flex:1 0 100%">' + (k.hata ? '⚠ ' + esc(k.hata)
    : '<b>' + esc(k.label) + '</b><br>Matkap Ø' + nfmm(k.d) + (k.thread ? ' · diş ' + esc(DLK.disYazisi(k.thread)) : '') +
      (k.warn && k.warn.length ? '<br>⚠ ' + esc(k.warn.join(' · ')) : '')) + '</div>';
  return h;
}
// yüze oturan ama malzemenin içine bakan parça (matkap ucu konisi): yerel Y = −normal
function faceTransformIn(localX, localZ, inward) {
  const qUp = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), face.normal);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), face.normal.clone().negate());
  const p = face.point.clone().add(new THREE.Vector3(localX, 0, localZ).applyQuaternion(qUp)).addScaledVector(face.normal, -inward);
  const [rx, ry, rz] = quatToEulerXYZ([q.x, q.y, q.z, q.w]);
  const r4 = (v) => Math.round(v * 1e4) / 1e4 + 0;
  return { x: r4(p.x), y: r4(p.y), z: r4(p.z), rx, ry, rz };
}
const HW_ROL = { kademe: 'kademe', havsa: 'havşa', uc: 'matkap ucu' };
function faceHoleWizard() {
  if (!face) return;
  hwSync();
  const offs = faceOffsets();
  if (offs.length > 64) { toast('Desen en fazla 64 delik olabilir'); return; }
  const k0 = DLK.delikKesiti(hwOpts(), hwThrough());
  if (k0.hata) { toast(k0.hata); return; }
  const rMax = Math.max(k0.d || 0, ...k0.segs.map((sg) => Math.max(sg.d || 0, sg.dTop || 0, sg.dBottom || 0))) / 2;
  const k = hwOpts().boydan ? DLK.delikKesiti(hwOpts(), boydanDerinlik(offs.flatMap(([ox, oz]) => halka(ox, oz, rMax)), face.normal)) : k0;
  if (k.hata) { toast(k.hata); return; }
  commit();
  let last = null;
  offs.forEach(([ox, oz], i) => {
    let main = null;
    for (const sg of k.segs) {
      const h = sg.top - sg.bottom, uc = sg.rol === 'uc';
      const p = newPart(nextId++, sg.kind === 'cyl' ? 'cylinder' : 'cone', 'sub', null);
      if (sg.kind === 'cyl') Object.assign(p, { d: sg.d, h });
      else if (uc) Object.assign(p, { d: sg.dTop, d2: 0, h });                 // taban delik dibinde, sivri uç içeri bakar
      else Object.assign(p, { d: sg.dBottom, d2: sg.dTop, h });
      Object.assign(p, { r: 0, c: 0, tp: 0 }, uc ? faceTransformIn(ox, oz, -sg.top) : faceTransform(ox, oz, -sg.bottom));
      if (!main) {
        main = p;
        p.name = k.label + (offs.length > 1 ? ' (' + (i + 1) + '/' + offs.length + ')' : '');
        p.hole = { ...k.o, d: k.d, thread: k.thread, kademe: k.kademe, havsa: k.havsa, label: k.label };
      } else {
        Object.assign(p, { name: k.label + ' · ' + HW_ROL[sg.rol], aux: true, parent: main.id, joint: { type: 'fixed', axis: 'y', pv: [0, 0, 0], val: 0 } });
      }
      parts.push(p);
    }
    last = main;
  });
  selOff = null; sel = last.id;
  clearFace();
  refreshAll();
  toast('Delik açıldı: ' + k.label + (offs.length > 1 ? ' · ' + offs.length + ' adet' : ''));
}
/* ---- kozmetik diş: silindire / boruya dış diş, deliğe / borunun içine iç diş (başlangıç ve boy seçilir) ---- */
function threadPanel(p, idx) {
  const sub = idx > 0 && p.op === 'sub';
  const yanlar = sub ? [['ic', 'İç diş (delik)']] : p.type === 'tube' ? [['dis', 'Dış diş'], ['ic', 'İç diş']] : [['dis', 'Dış diş']];
  if (!yanlar.some(([k]) => k === cp.thYan)) cp.thYan = yanlar[0][0];
  const L = sub ? Math.max(0, clamp(p.h) - 1) : clamp(p.h);
  let h = '<div class="lbl h" style="flex:1 0 100%">Diş (kozmetik: modelde helis çizgisi, resimde ISO 6410)</div>';
  (p.threads || []).forEach((raw, i) => {
    const t = DIS.disSan(raw); if (!t) return;
    h += '<div style="flex:1 0 100%;display:flex;gap:6px;align-items:center"><div class="lbl" style="flex:1">' + (t.yan === 'dis' ? 'Dış' : 'İç') + ' ' + esc(DIS.disAdi(t)) + ' · ' + fmtNum(t.bas, 2).replace('.', ',') + ' – ' + fmtNum(t.bas + t.boy, 2).replace('.', ',') + ' mm</div>' +
      '<button data-act="th-del-' + i + '" style="flex:0 0 auto;padding:6px 12px">✕ Sil</button></div>';
  });
  const pick = (key, label, opts, curv) => `<label class="f"><span>${label}</span><select data-thk="${key}">` +
    opts.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(curv) ? ' selected' : ''}>${esc(t)}</option>`).join('') + '</select></label>';
  h += pick('yan', 'Yan', yanlar, cp.thYan);
  h += pick('olcu', 'Ölçü', [...DIS.MOLCU.map((m) => [m, m.replace('.', ',')]), ['ozel', 'Özel (boru dişi vb.)']], cp.thOlcu);
  if (cp.thOlcu === 'ozel') {
    h += cfield('Diş dış çapı', 'thD') + cfield('Adım', 'thP') +
      `<label class="f"><span>Ad (ör. G 1/2)</span><input type="text" data-tht="ad" maxlength="40" value="${esc(cp.thAd)}"></label>`;
  } else h += pick('adim', 'Adım', DIS.madimlar(cp.thOlcu).map((q, i) => [q, fmtNum(q, 2).replace('.', ',') + (i ? ' (ince)' : ' (kaba)')]), cp.thP);
  h += cfield('Başlangıç (' + (sub ? 'delik dibinden' : 'parçanın tabanından') + ')', 'thBas') + cfield('Diş boyu', 'thBoy') + btn('+ Diş ekle', 'th-add');
  h += '<div class="lbl" style="flex:1 0 100%;font-size:12px">Parça boyu ' + fmtNum(L, 2).replace('.', ',') + ' mm. Diş modelde çizilmez (model hafif kalır); imalat diş yazısından yapılır.</div>';
  return h;
}
function threadAdd() {
  const p = cur();
  if (!p || (p.type !== 'cylinder' && p.type !== 'tube')) return;
  const idx = parts.indexOf(p), sub = idx > 0 && p.op === 'sub';
  const L = sub ? Math.max(0, clamp(p.h) - 1) : clamp(p.h);
  const yan = sub ? 'ic' : cp.thYan;
  const t = DIS.disSan({ yan, olcu: cp.thOlcu, d: cp.thD, P: cp.thP, bas: cp.thBas, boy: cp.thBoy, ad: cp.thAd });
  if (!t) { toast('Diş ölçüsü geçersiz (çap, adım ve boy 0\'dan büyük olmalı; adım çapın yarısından küçük)'); return; }
  if (t.bas + t.boy > L + 1e-6) { toast('Diş parçanın dışına taşıyor: başlangıç + boy en çok ' + fmtNum(L, 2).replace('.', ',') + ' mm'); return; }
  // yüzey ile diş çapı uyuşmalı: dış dişte yüzey = diş dış çapı, iç dişte yüzey diş çapından küçük ama küçük çaptan büyük değil
  const surf = p.type === 'tube' && yan === 'ic' ? pos(p.di) : clamp(p.d);
  if (yan === 'dis' && Math.abs(surf - t.d) > Math.max(0.5, 0.05 * t.d)) toast('Uyarı: parça çapı Ø' + fmtNum(surf, 2) + ', diş Ø' + fmtNum(t.d, 2) + ' — çapı dişe göre ayarlamayı düşün');
  if (yan === 'ic' && (surf > t.d + 0.01 || surf < DIS.dKucukIc(t.d, t.P) - Math.max(0.5, 0.1 * t.d))) toast('Uyarı: delik Ø' + fmtNum(surf, 2) + ', ' + DIS.disAdi(t) + ' için matkap çapı yaklaşık Ø' + fmtNum(t.d - t.P, 2));
  commit();
  p.threads = [...(p.threads || []), t];
  refreshAll(); renderPanel();
}
/* ---- standart parça kütüphanesi: vida, somun, pul, rulman — dokunulan yüze, yakındaki deliğe ortalanarak ---- */
function stdPartHtml() {
  const o = STD.normalize({ tur: cp.spTur, olcu: cp.spOlcu, boy: cp.spBoy });
  const pick = (key, label, opts, curv) => `<label class="f w2"><span>${label}</span><select data-spk="${key}">` +
    opts.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(curv) ? ' selected' : ''}>${esc(t)}</option>`).join('') + '</select></label>';
  let h = pick('tur', 'Parça', Object.entries(STD.TURLER), o.tur);
  h += pick('olcu', o.tur === 'rulman' ? 'Rulman no' : 'Ölçü', STD.olculer(o.tur).map((m) => [m, o.tur === 'rulman' ? m + ' (' + STD.RULMAN[m].join(' × ') + ')' : m]), o.olcu);
  if (o.tur === 'vida') h += pick('boy', 'Boy (baş altından)', STD.BOYLAR.map((b) => [b, b + ' mm']), o.boy);
  const t = STD.tarif(o);
  h += '<div class="lbl" data-spsum="1" style="flex:1 0 100%"><b>' + esc(t.ad) + '</b> · ' + esc(t.yazi) + '</div>';
  return h;
}
// dokunulan noktaya yakın, ekseni yüze dik deliğin ağız merkezi (yoksa null)
function holeMouthNear(pt, n) {
  let best = null, bd = Infinity;
  parts.forEach((q, i) => {
    if (i === 0 || q.hidden || q.aux || q.op !== 'sub' || q.type !== 'cylinder') return;
    const a = new THREE.Vector3(0, 1, 0).applyQuaternion(partQuat(q));
    const dn = a.dot(n);
    if (Math.abs(dn) < 0.999) return;
    const base = new THREE.Vector3(pos(q.x), pos(q.y), pos(q.z));
    const tt = pt.clone().sub(base).dot(n) / dn;
    const mouth = base.clone().addScaledVector(a, tt);
    const dd = mouth.distanceTo(pt);
    // ağız yarıçapı: delik ya da ona bağlı kademe / havşa (hangisi büyükse) + 3 mm
    const rr = Math.max(clamp(q.d), ...parts.filter((c) => c.aux && c.parent === q.id).map((c) => (c.type === 'cone' ? Math.max(clamp(c.d), pos(c.d2)) : clamp(c.d)))) / 2 + 3;
    if (dd <= rr && dd < bd) { bd = dd; best = { mouth, id: q.id, kademe: q.hole && q.hole.kademe ? q.hole.kademe.der : 0, out: Math.sign(dn) }; }
  });
  return best;
}
function faceStdPart() {
  if (!face) return;
  faceTarifEkle(STD.tarif({ tur: cp.spTur, olcu: cp.spOlcu, boy: cp.spBoy }), cp.spTur === 'vida');
}
// Standart parça tarifini (stdparca / Ürün Kataloğu) seçili yüzeye koyar; delik ağzı yakınsa deliğin eksenine ortalar.
// basliVida: kademeli delikte başı kademenin tabanına oturt
// Tarifte yana yatık parça (rz: yerel z ekseni çevresinde derece; x: tabanın yerel yatay kaydırması) yüzeye yerleşirken:
// yüzün çerçevesi × parçanın yerel dönüşü; taban noktası yüz çerçevesinde (x, taban, 0)
function tarifYuzYeri(sp) {
  const qF = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), face.normal);
  const q = qF.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, (sp.rz || 0) * RAD, 'XYZ')));
  const p = face.point.clone().add(new THREE.Vector3(sp.x || 0, sp.taban, 0).applyQuaternion(qF));
  const [rx, ry, rz] = quatToEulerXYZ([q.x, q.y, q.z, q.w]);
  const r4 = (v) => Math.round(v * 1e4) / 1e4 + 0;
  return { x: r4(p.x), y: r4(p.y), z: r4(p.z), rx, ry, rz };
}
// tarif parçasının en alt noktası (yerel y): yana yatık (rz ±90) silindirde eksen yüksekliği − yarıçap
const tarifAlt = (sp) => (sp.rz && sp.tip !== 'sketch' ? sp.taban - sp.d / 2 : sp.taban);
function faceTarifEkle(t, basliVida) {
  if (!face) return;
  const snap = holeMouthNear(face.point, face.normal);
  const saved = face.point.clone();
  if (snap) {
    face.point.copy(snap.mouth);
    // kademeli delikte vida başı kademenin tabanına oturur
    if (snap.kademe && basliVida) face.point.addScaledVector(face.normal, -snap.kademe);
  }
  commit();
  let main = null;
  try {
    for (const sp of t.parcalar) {
      const p = newPart(nextId++, sp.tip, sp.op, null);
      if (sp.tip === 'sketch') {
        Object.assign(p, { mode: sp.mode, pts: sp.pts.map((q) => q.slice()) });
        if (sp.mode === 'revolve') { p.plane = 'front'; p.h = 0; } else { p.plane = 'top'; p.h = sp.h; if (sp.more) p.more = sp.more.map((l) => l.map((q) => q.slice())); }
      } else Object.assign(p, { d: sp.d, di: sp.di, h: sp.h });
      Object.assign(p, { r: 0, c: 0, tp: 0, name: sp.ad }, sp.x || sp.rz ? tarifYuzYeri(sp) : faceTransform(0, 0, -sp.taban));
      if (!main) { main = p; if (t.std) p.std = { ...t.std, yazi: t.yazi }; if (t.disler.length) p.threads = t.disler.map((x) => ({ ...x })); }
      else Object.assign(p, { aux: true, parent: main.id, joint: { type: 'fixed', axis: 'y', pv: [0, 0, 0], val: 0 } });
      parts.push(p);
    }
  } finally { face.point.copy(saved); }
  selOff = null; sel = main.id;
  clearFace();
  refreshAll();
  toast(t.ad + ' eklendi' + (snap ? ' (deliğin eksenine ortalandı)' : ''));
}
// Standart parçayı (vida, somun, pul, rulman) yüzey seçmeden modelin yanına ekler (fotoğraftan tanıma "kütüphaneden ekle")
// Makine elemanı (IEC motor, UCP / UCF, NMRV, ayak, tekerlek, sigma): her alt parça (gövde, mil, rulman…) ayrı ağ parçası,
// ilki ana, diğerleri ona sabit bağlı. Konumlar elemanın kendi çerçevesinde; bütün grup modelin yanına, tabanı zemine konur.
ELM.ucgenleyiciVer((d, h) => THREE.ShapeUtils.triangulateShape(d.map(([x, y]) => new THREE.Vector2(x, y)), h.map((L) => L.map(([x, y]) => new THREE.Vector2(x, y)))));
DTR.ucgenleyiciVer((d, h) => THREE.ShapeUtils.triangulateShape(d.map(([x, y]) => new THREE.Vector2(x, y)), h.map((L) => L.map(([x, y]) => new THREE.Vector2(x, y)))));
// yer: { x, y, z, rx, ry, rz } verilirse eleman kendi çerçevesinde X → Y → Z sırasıyla döndürülüp (derece) o noktaya taşınır
// (örnek projeler, montaj); verilmezse modelin yanına, tabanı zemine konur. sessiz: geri al / yeniden çizim / bildirim yok.
function elemanEkle(o, yer = null, sessiz = false) {
  let e;
  try { e = ELM.eleman(o); } catch (err) { console.error(err); if (!sessiz) toast('Eleman üretilemedi'); return null; }
  let yerM = null;
  if (yer) {
    const M = yerM = new THREE.Matrix4().makeRotationZ((+yer.rz || 0) * RAD).multiply(new THREE.Matrix4().makeRotationY((+yer.ry || 0) * RAD)).multiply(new THREE.Matrix4().makeRotationX((+yer.rx || 0) * RAD));
    M.premultiply(new THREE.Matrix4().makeTranslation(+yer.x || 0, +yer.y || 0, +yer.z || 0));
    const v = new THREE.Vector3();
    for (const q of e.parcalar) { const P = q.pos; for (let j = 0; j < P.length; j += 3) { v.set(P[j], P[j + 1], P[j + 2]).applyMatrix4(M); P[j] = v.x; P[j + 1] = v.y; P[j + 2] = v.z; } }
  }
  const kutular = e.parcalar.map((q) => ELM.kutuOf(q.pos));
  const minY = yer ? 0 : Math.min(...kutular.map((k) => k.min[1])), minX = Math.min(...kutular.map((k) => k.min[0]));
  const dx = yer ? 0 : besideModel(minX);
  if (!sessiz) commit();
  let main = null;
  e.parcalar.forEach((q, i) => {
    const k = kutular[i], c = [(k.min[0] + k.max[0]) / 2, (k.min[1] + k.max[1]) / 2, (k.min[2] + k.max[2]) / 2];
    const pos = new Float32Array(q.pos.length);
    for (let j = 0; j < pos.length; j += 3) { pos[j] = q.pos[j] - c[0]; pos[j + 1] = q.pos[j + 1] - c[1]; pos[j + 2] = q.pos[j + 2] - c[2]; }
    let g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    try { g = toCreasedNormals(g, 35 * RAD); } catch (err) { g.computeVertexNormals(); }
    const key = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    meshStore.set(key, packMesh(g.attributes.position.array, g.attributes.normal.array));
    const p = { id: nextId++, type: 'mesh', op: 'add', ...DEFAULTS, x: c[0] + dx, y: k.min[1] - minY, z: c[2], h: Math.max(k.max[1] - k.min[1], 0.01), mk: key, name: q.ad };
    if (q.renk) p.color = q.renk;
    if (q.mat) p.mat = q.mat;
    if (Array.isArray(q.disler) && q.disler.length) p.threads = q.disler.map((t) => {
      // diş ekseni de elemanla aynı yer değiştirmeden geçer; parçanın yerel çerçevesi: kutu merkezi, tabanı y = 0 (place: +h/2)
      const o = new THREE.Vector3(...t.eks.o), ax = new THREE.Vector3(...t.eks.ax);
      if (yerM) { o.applyMatrix4(yerM); ax.transformDirection(yerM); }
      const r6 = (v) => Math.round(v * 1e6) / 1e6;
      return { ...t, eks: { o: [r6(o.x - c[0]), r6(o.y - c[1] + p.h / 2), r6(o.z - c[2])], ax: [r6(ax.x), r6(ax.y), r6(ax.z)] } };
    });
    if (!main) { main = p; p.eleman = { tur: o.tur, olcu: String(o.olcu), varyant: o.varyant || '', boy: o.boy || 0, ...(o.sac > 0 ? { sac: +o.sac } : {}), ...(o.dis > 0 ? { dis: +o.dis } : {}), ...(o.delik > 0 ? { delik: +o.delik } : {}), ...(o.d1 > 0 ? { d1: +o.d1 } : {}), ...(o.d2 > 0 ? { d2: +o.d2 } : {}), ...(o.motor > 0 ? { motor: +o.motor } : {}), ad: e.bilgi.ad }; }
    else if (!q.ayri) Object.assign(p, { aux: true, parent: main.id, joint: { type: 'fixed', axis: 'y', pv: [0, 0, 0], val: 0 } });
    // bağlantı takımı (cıvata, somun) elemanın parçası değildir: montajda ayrı adımda takılır, ayrı satın alınır
    parts.push(p);
  });
  if (sessiz) return main;
  selOff = null; sel = main.id;
  refreshAll(true);
  scheduleSave();
  toast(e.bilgi.ad + ' eklendi');
  return main;
}
// AI kartından: aynı hazır eleman birkaç noktaya (ör. şasenin dört ayağı) tek geri alma adımıyla
function hazirCokluEkle(o, yer, yerler) {
  if (!Array.isArray(yerler) || yerler.length < 2) return elemanEkle(o, (Array.isArray(yerler) && yerler[0]) || yer || null);
  commit();
  let ilk = null, n = 0;
  for (const y of yerler) { const m = elemanEkle(o, y, true); if (m) { n++; if (!ilk) ilk = m; } }
  if (!ilk) return null;
  selOff = null; sel = ilk.id;
  refreshAll(true);
  scheduleSave();
  toast(n + ' adet eklendi');
  return ilk;
}
function stdSerbestEkle(o) { tarifEkle(STD.tarif(o)); }
function tarifEkle(t) {
  const kay = -Math.min(...t.parcalar.map(tarifAlt));   // en alt nokta zemine
  // modelin yanına: tarifin en sol noktası (ortalanmış kroki, yarıçap, yatık kolun başı) modelin 20 mm sağında kalsın
  const solX = Math.min(...t.parcalar.map((sp) => (sp.tip === 'sketch' ? Math.min(...sp.pts.map((q) => q[0])) : sp.rz ? sp.x || 0 : (sp.x || 0) - sp.d / 2)));
  const dx = besideModel(Number.isFinite(solX) ? solX : 0);
  commit();
  let main = null;
  for (const sp of t.parcalar) {
    const p = newPart(nextId++, sp.tip, sp.op, null);
    if (sp.tip === 'sketch') {
      Object.assign(p, { mode: sp.mode, pts: sp.pts.map((q) => q.slice()) });
      if (sp.mode === 'revolve') { p.plane = 'front'; p.h = 0; } else { p.plane = 'top'; p.h = sp.h; if (sp.more) p.more = sp.more.map((l) => l.map((q) => q.slice())); }
    } else Object.assign(p, { d: sp.d, di: sp.di, h: sp.h });
    Object.assign(p, { r: 0, c: 0, tp: 0, name: sp.ad, x: dx + (sp.x || 0), y: sp.taban + kay, z: 0, rx: 0, ry: 0, rz: sp.rz || 0 });
    if (!main) { main = p; if (t.std) p.std = { ...t.std, yazi: t.yazi }; if (t.disler.length) p.threads = t.disler.map((x) => ({ ...x })); }
    else Object.assign(p, { aux: true, parent: main.id, joint: { type: 'fixed', axis: 'y', pv: [0, 0, 0], val: 0 } });
    parts.push(p);
  }
  selOff = null; sel = main.id;
  refreshAll(true);
  scheduleSave();
}
function faceSketch(op) {
  if (!face) return;
  const f = { point: face.point.clone(), normal: face.normal.clone() };
  openSketch({
    initial: null, uf: UNITS[settings.unit], unit: settings.unit, snaps: [1, 5, 10, 25], lockPlane: true,
    onDone(draw) {
      const sk = sketchFromDraw(draw);
      const h = sk.h;
      const saved = face;
      face = f;
      const inward = op === 'sub' ? h : 0.5;
      const t = faceTransform(sk.x, sk.z, inward);
      face = saved;
      commit();
      const p = Object.assign(newPart(nextId++, 'box', op, null), sk, { h: op === 'sub' ? h + 1 : h + 0.5 }, t);
      parts.push(p);
      selOff = null; sel = p.id;
      clearFace();
      refreshAll();
      toast(op === 'sub' ? 'Kroki oyuk olarak açıldı' : 'Kroki çıkıntı olarak eklendi');
    },
    onCancel() {},
  });
}

/* ---- kenar seçimi: her şekilde tek tek kenara gerçek (B-Rep) yuvarlama / pah ---- */
// Dokunulan parça ve ona değen parçalar (birleşen ya da oyan) bir grup olarak OCCT'de katıya çevrilir; grubun
// gerçek kenarları gösterilir, seçilen kenarlar yuvarlanır / pahlanır, sonuç grubun yerine tek parça olur (Geri al ile döner).
let edgeSels = [];          // [{ mid:[x,y,z], type, pts:[[x,y,z]...] }]
let edgeG = null;           // { ids, rev, edges } — son okunan grup
let edgeBusy = false;
const partQuat = (p) => new THREE.Quaternion().setFromEuler(new THREE.Euler(pos(p.rx) * RAD, pos(p.ry) * RAD, pos(p.rz) * RAD, 'XYZ'));
const toWorld = (p, v) => v.clone().applyQuaternion(partQuat(p)).add(new THREE.Vector3(pos(p.x), pos(p.y), pos(p.z)));
// dokunulan noktayı içeren parçalar + onların kutusuna değen parçalar (modeldeki sırayla)
function edgeGroupAt(pt) {
  const vis = parts.filter((q) => !q.hidden);
  const box = (q) => { const b = partBBox(q.id); return b ? b.clone().expandByScalar(0.5) : null; };
  const seeds = vis.filter((q) => { const b = box(q); return b && b.containsPoint(pt); });
  if (!seeds.length) return [];
  const sb = seeds.map(box);
  return vis.filter((q) => seeds.includes(q) || (() => { const b = box(q); return b && sb.some((x) => x.intersectsBox(b)); })());
}
const edgeDescs = (ids) => ids.map((id) => parts.find((q) => q.id === id)).filter((q) => q && !q.hidden).map(occtDesc);
function drawEdgeSelection() {
  disposeOverlay(faceGroup);
  const seg = (list) => { const v = []; for (const e of list) for (let i = 1; i < e.pts.length; i++) v.push(new THREE.Vector3(...e.pts[i - 1]), new THREE.Vector3(...e.pts[i])); return v; };
  if (edgeG && edgeG.rev === rebuildCount) {   // grubun bütün kenarları ince (seçilebilecekler)
    const all = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(seg(edgeG.edges)), new THREE.LineBasicMaterial({ color: 0x38bdf8, depthTest: false, transparent: true, opacity: 0.55 }));
    all.userData.own = true; all.layers.set(1); all.renderOrder = 996;
    faceGroup.add(all);
  }
  if (!edgeSels.length) return;
  const line = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(seg(edgeSels)), new THREE.LineBasicMaterial({ color: 0xfacc15, depthTest: false, transparent: true }));
  line.userData.own = true; line.layers.set(1); line.renderOrder = 998;
  faceGroup.add(line);
  const dots = new THREE.Points(new THREE.BufferGeometry().setFromPoints(edgeSels.map((e) => new THREE.Vector3(...e.mid))), new THREE.PointsMaterial({ color: 0xf43f5e, size: 10, sizeAttenuation: false, depthTest: false, transparent: true }));
  dots.userData.own = true; dots.layers.set(1); dots.renderOrder = 999;
  faceGroup.add(dots);
}
// dokunulan kenar seçilir; aynı kenara tekrar dokunmak seçimi kaldırır (birden çok kenar seçilebilir)
async function edgeTap(cx, cy) {
  if (!modelMesh || edgeBusy) { renderPanel(); return; }
  setRay(cx, cy);
  const hits = raycaster.intersectObject(modelMesh, false);
  if (!hits.length) { renderPanel(); return; }
  const hp = hits[0].point.clone();
  const grp = edgeGroupAt(hp);
  if (!grp.length) { toast('Dokunulan yerde parça bulunamadı'); return; }
  const ids = grp.map((q) => q.id);
  // başka grup ya da model değişti: seçim yeni grupta başlar
  if (!edgeG || edgeG.rev !== rebuildCount || edgeG.ids.join(',') !== ids.join(',')) {
    if (edgeSels.length && edgeG && edgeG.rev === rebuildCount && !ids.some((id) => edgeG.ids.includes(id))) { toast('Seçili kenarlar başka parçada. Önce "Seçimi temizle" ya da işlemi bitir.'); return; }
    edgeBusy = true; renderPanel();
    try {
      const r = await occtUI.call('edges', { descs: edgeDescs(ids) });
      if (r.skipped && r.skipped.length) throw new Error(r.skipped.map((x) => x.name + ': ' + x.why).join(', '));
      const keep = edgeG && edgeG.rev === rebuildCount ? edgeSels : [];
      edgeG = { ids, rev: rebuildCount, edges: r.edges };
      // grup büyüdüyse önceki seçim yeni kenar listesinde aranır
      edgeSels = keep.map((e) => r.edges.find((x) => x.type === e.type && Math.hypot(x.mid[0] - e.mid[0], x.mid[1] - e.mid[1], x.mid[2] - e.mid[2]) < 0.01)).filter(Boolean);
    } catch (e) { edgeG = null; toast('Kenarlar okunamadı: ' + (e.message || e)); return; }
    finally { edgeBusy = false; renderPanel(); }
  }
  const rect = renderer.domElement.getBoundingClientRect();
  const scr = (v) => { const q = new THREE.Vector3(...v).project(camera); return [(q.x * 0.5 + 0.5) * rect.width + rect.left, (-q.y * 0.5 + 0.5) * rect.height + rect.top]; };
  const size = lastClean && lastClean.boundingBox ? lastClean.boundingBox.getSize(new THREE.Vector3()).length() : 100;
  const near3 = Math.max(2, 0.04 * size);   // arkadaki kenarlar seçilmesin: dokunulan yüzeye yakın olmalı
  let best = null, bd = 28;
  for (const e of edgeG.edges) {
    let d3 = Infinity, d2 = Infinity;
    for (let i = 1; i < e.pts.length; i++) {
      const a = new THREE.Vector3(...e.pts[i - 1]), b = new THREE.Vector3(...e.pts[i]);
      d3 = Math.min(d3, new THREE.Line3(a, b).closestPointToPoint(hp, true, new THREE.Vector3()).distanceTo(hp));
      const [x0, y0] = scr(e.pts[i - 1]), [x1, y1] = scr(e.pts[i]);
      const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((cx - x0) * dx + (cy - y0) * dy) / L2));
      d2 = Math.min(d2, Math.hypot(cx - (x0 + t * dx), cy - (y0 + t * dy)));
    }
    if (d3 <= near3 && d2 < bd) { bd = d2; best = e; }
  }
  if (best) {
    const i = edgeSels.findIndex((e) => e.type === best.type && Math.hypot(e.mid[0] - best.mid[0], e.mid[1] - best.mid[1], e.mid[2] - best.mid[2]) < 0.01);
    if (i >= 0) edgeSels.splice(i, 1); else edgeSels.push(best);
  } else toast('Yakında kenar yok. Mavi çizgilerden birine daha yakın dokun.');
  drawEdgeSelection();
  renderPanel();
}
async function edgeFeature(kind) {
  if (!edgeSels.length || !edgeG || edgeBusy) return;
  if (edgeG.rev !== rebuildCount) { edgeSels = []; edgeG = null; disposeOverlay(faceGroup); renderPanel(); toast('Model değişti; kenarları yeniden seç'); return; }
  const r0 = +cp.es;
  if (!(r0 > 0)) { toast('Ölçü 0\'dan büyük olmalı'); return; }
  const ids = edgeG.ids.slice(), n = edgeSels.length;
  const base = parts.find((q) => q.id === ids[0]);
  const name = (base ? partName(base, parts.indexOf(base)) : 'Parça') + (kind === 'chamfer' ? ' pah ' : ' R') + lenText(r0);
  edgeBusy = true; renderPanel();
  try {
    const r = await occtUI.call('edge-sel', { descs: edgeDescs(ids), picks: edgeSels.map(({ mid, type }) => ({ mid, type })), kind, r: r0 });
    edgeSels = []; edgeG = null; disposeOverlay(faceGroup);
    occtUI.addResult(r, name, ids);
    toast((kind === 'chamfer' ? 'Pah kırıldı' : 'Yuvarlandı') + ': ' + n + ' kenar' + (ids.length > 1 ? ' · ' + ids.length + ' parça tek parça oldu' : ''));
  } catch (e) { toast(String(e.message || e)); }
  finally { edgeBusy = false; renderPanel(); }
}

// yerel (kutu çerçevesi) merkezli bir kesici parça kur: size = [w,h,l] (kendi eksenleri), extra = ek dönme (kuaterniyon)
function cutterPart(p, op, type, dims, localCenter, extraQ, name) {
  const qc = partQuat(p).multiply(extraQ);
  const worldCenter = toWorld(p, localCenter);
  const hc = dims.h;
  const piv = worldCenter.clone().addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(qc), -hc / 2);
  const [rx, ry, rz] = quatToEulerXYZ([qc.x, qc.y, qc.z, qc.w]);
  const r4 = (v) => Math.round(v * 1e4) / 1e4 + 0;
  const q = newPart(nextId++, type, op, null);
  return Object.assign(q, dims, { r: 0, c: 0, x: r4(piv.x), y: r4(piv.y), z: r4(piv.z), rx, ry, rz, name, aux: true, parent: p.id, joint: { type: 'fixed', axis: 'y', pv: [0, 0, 0], val: 0 } });
}

/* ---- kabuk: parçanın içini boşalt ---- */
const shellEligible = (p) => !p.hidden && p.op !== 'sub' &&
  ((p.type === 'box' && !(p.r > 0.05) && !(p.c > 0.05) && !(p.tp > 0.01)) ||
   (p.type === 'cylinder' && !(p.r > 0.05) && !(p.c > 0.05) && !(p.tp > 0.01)) ||
   p.type === 'sphere');
function shellFeature() {
  if (!needPart()) return;
  const p = cur();
  if (!shellEligible(p)) { toast('Bu parça kabuk yapılamaz'); return; }
  const t = Math.max(cp.wall, 0.1);
  const id = new THREE.Quaternion();
  let cut;
  if (p.type === 'sphere') {
    const d = clamp(p.d) - 2 * t;
    if (!(d > 0.2)) { toast('Duvar kalınlığı küre için çok büyük'); return; }
    cut = cutterPart(p, 'sub', 'sphere', { d, h: d }, new THREE.Vector3(0, clamp(p.d) / 2, 0), id, 'Kabuk (iç boşluk)');
  } else {
    const h = clamp(p.h);
    const yb = cp.openBot ? -1 : t, yt = cp.openTop ? h + 1 : h - t;
    if (!(yt - yb > 0.2)) { toast('Duvar kalınlığı yüksekliğe göre çok büyük'); return; }
    const c = new THREE.Vector3(0, (yb + yt) / 2, 0);
    if (p.type === 'box') {
      const w = clamp(p.w) - 2 * t, l = clamp(p.l) - 2 * t;
      if (!(w > 0.2 && l > 0.2)) { toast('Duvar kalınlığı kutu için çok büyük'); return; }
      cut = cutterPart(p, 'sub', 'box', { w, l, h: yt - yb }, c, id, 'Kabuk (iç boşluk)');
    } else {
      const d = clamp(p.d) - 2 * t;
      if (!(d > 0.2)) { toast('Duvar kalınlığı silindir için çok büyük'); return; }
      cut = cutterPart(p, 'sub', 'cylinder', { d, h: yt - yb, w: 10, l: 10 }, c, id, 'Kabuk (iç boşluk)');
    }
  }
  commit();
  parts.push(cut);
  selOff = null; sel = cut.id;
  refreshAll();
  toast('Kabuk yapıldı. Not: iç boşluk, sonraki parçalarla çakışmaz; ondan önceki parçaları da keser.');
}

/* ---- bağlantılar ve hareket: üst parça taşınınca alt parçalar gelir; menteşe / kayar eklem ---- */
const POSE_KEYS = ['x', 'y', 'z', 'rx', 'ry', 'rz'];
let linkPick = false;
const r4m = (v) => Math.round(v * 1e4) / 1e4 + 0;
const poseM = (p) => new THREE.Matrix4().compose(new THREE.Vector3(pos(p.x), pos(p.y), pos(p.z)), partQuat(p), new THREE.Vector3(1, 1, 1));
function setPoseM(p, M) {
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  M.decompose(v, q, sc);
  p.x = r4m(v.x); p.y = r4m(v.y); p.z = r4m(v.z);
  [p.rx, p.ry, p.rz] = quatToEulerXYZ([q.x, q.y, q.z, q.w]);
}
const applyWorldDelta = (list, D) => { for (const c of list) setPoseM(c, D.clone().multiply(poseM(c))); };
// p'nin duruşunu mutate() ile değiştir; bütün alt parçalar aynı katı hareketle onunla gelsin
function carry(p, mutate) {
  const kids = descendantsOf(parts, p.id);
  if (!kids.length) { mutate(); return; }
  const before = poseM(p);
  mutate();
  applyWorldDelta(kids, poseM(p).multiply(before.invert()));
}
const AXV = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
// eklemin dünyadaki ekseni ve eksen noktası (üst parçanın çerçevesinde saklanır, üstle birlikte hareket eder)
function jointInfo(c) {
  const par = c.joint && parts.find((q) => q.id === c.parent);
  if (!par) return null;
  const axis = new THREE.Vector3(...AXV[c.joint.axis || 'y']).applyQuaternion(partQuat(par)).normalize();
  const pivot = new THREE.Vector3(...(c.joint.pv || [0, 0, 0])).applyMatrix4(poseM(par));
  return { par, axis, pivot };
}
// eklem değeri + bağıntılarla bağlı eklemler (dişli, kayış, kremayer, vida)
function setJointVal(c, nv) {
  if (!c.joint) return;
  const d = nv - (c.joint.val || 0);
  if (!d) return;
  const cs = mechData.cs.filter((x) => couplingValid(x));
  if (!cs.length) { setJointValRaw(c, nv); return; }
  const { deltas } = mechPropagate(cs, c.id, d);
  for (const [id, dd] of deltas) { const q = id === c.id ? c : parts.find((x) => x.id === id); if (q && q.joint) setJointValRaw(q, (q.joint.val || 0) + dd); }
}
function setJointValRaw(c, nv) {
  const ji = jointInfo(c);
  if (!ji || !c.joint) return;
  const d = nv - (c.joint.val || 0);
  if (!d) return;
  let D;
  if (c.joint.type === 'hinge') {
    D = new THREE.Matrix4().makeTranslation(ji.pivot.x, ji.pivot.y, ji.pivot.z)
      .multiply(new THREE.Matrix4().makeRotationAxis(ji.axis, d * RAD))
      .multiply(new THREE.Matrix4().makeTranslation(-ji.pivot.x, -ji.pivot.y, -ji.pivot.z));
  } else if (c.joint.type === 'slide') {
    D = new THREE.Matrix4().makeTranslation(ji.axis.x * d, ji.axis.y * d, ji.axis.z * d);
  } else return;
  applyWorldDelta([c, ...descendantsOf(parts, c.id)], D);
  c.joint.val = nv;
}
function drawJointAxis() {
  disposeOverlay(faceGroup);
  const c = cur();
  if (!c.joint || c.joint.type === 'fixed') return;
  const ji = jointInfo(c);
  if (!ji) return;
  const L = Math.max(40, lastClean && lastClean.boundingBox ? lastClean.boundingBox.getSize(new THREE.Vector3()).length() * 0.6 : 80);
  const a = ji.pivot.clone().addScaledVector(ji.axis, -L / 2), b = ji.pivot.clone().addScaledVector(ji.axis, L / 2);
  const line = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineBasicMaterial({ color: 0xfacc15, depthTest: false, transparent: true }));
  line.userData.own = true; line.layers.set(1); line.renderOrder = 998;
  faceGroup.add(line);
  const dot = new THREE.Points(new THREE.BufferGeometry().setFromPoints([ji.pivot]), new THREE.PointsMaterial({ color: 0xf43f5e, size: 12, sizeAttenuation: false, depthTest: false, transparent: true }));
  dot.userData.own = true; dot.layers.set(1); dot.renderOrder = 999;
  faceGroup.add(dot);
}
function setParent(c, pid) {
  if (pid == null) { if (c.parent == null) return; commit(); delete c.parent; delete c.joint; refreshAll(); return; }
  const par = parts.find((q) => q.id === pid);
  if (!par) return;
  if (wouldCycle(parts, c.id, pid)) { toast('Bir parça kendi altındaki parçaya bağlanamaz.'); renderPanel(); return; }
  commit();
  const inv = poseM(par).invert();
  const pv = new THREE.Vector3(pos(c.x), pos(c.y), pos(c.z)).applyMatrix4(inv);
  c.parent = pid;
  c.joint = { type: 'fixed', axis: 'y', pv: [r4m(pv.x), r4m(pv.y), r4m(pv.z)], val: 0 };
  refreshAll();
  toast('Bağlandı: üst parça hareket edince bu parça da gelir.');
}
function linkAct(act) {
  const c = cur();
  if (act === 'j-unlink') { setParent(c, null); return; }
  if (!c.joint) return;
  if (act === 'jreset') { commit(); setJointVal(c, 0); refreshAll(); return; }
  if (act === 'jpick') { linkPick = !linkPick; renderPanel(); if (linkPick) toast('Menteşe / eksen noktası olacak yere modelde dokun.'); return; }
  commit();
  if (act.startsWith('jt-')) c.joint.type = act.slice(3);
  else c.joint.axis = act.slice(3);
  c.joint.val = 0; // yeni eklem: şu anki duruş başlangıç sayılır
  renderPanel();
  scheduleSave();
}
function linkTap(cx, cy) {
  const c = cur();
  const ji = jointInfo(c);
  setRay(cx, cy);
  const hits = modelMesh ? raycaster.intersectObject(modelMesh, false) : [];
  if (!ji || !hits.length) { toast('Modelin üzerine dokun.'); return; }
  commit();
  const pv = hits[0].point.clone().applyMatrix4(poseM(ji.par).invert());
  c.joint.pv = [r4m(pv.x), r4m(pv.y), r4m(pv.z)];
  c.joint.val = 0;
  linkPick = false;
  renderPanel();
  scheduleSave();
  toast('Eksen noktası belirlendi.');
}
document.addEventListener('change', (e) => {
  if (['cizimNo','revizyon','cizen'].includes(e.target.dataset?.antet)) {
    const key=e.target.dataset.antet;commit();drawCfg=drawSan({...drawCfg,[key]:e.target.value});e.target.value=drawCfg[key];scheduleSave();return;
  }
  if (['auxAz','auxEl'].includes(e.target.dataset?.auxnum)) {
    const key=e.target.dataset.auxnum,n=e.target.valueAsNumber;
    if(Number.isFinite(n)){commit();drawCfg=drawSan({...drawCfg,[key]:n});scheduleSave();}
    e.target.value=drawCfg[key];return;
  }
  if (['detailX','detailY','detailR'].includes(e.target.dataset?.detailnum)) {
    const key=e.target.dataset.detailnum,n=e.target.valueAsNumber;
    if(Number.isFinite(n)){commit();drawCfg=drawSan({...drawCfg,[key]:n});scheduleSave();}
    e.target.value=drawCfg[key];return;
  }
  if (e.target.dataset?.cutpct || e.target.dataset?.cutangle || e.target.dataset?.cutpct2 || e.target.dataset?.cutsplit) {
    const d=e.target.dataset,n=e.target.valueAsNumber,key=d.cutangle?'cutAngle':d.cutpct2?'cutPct2':d.cutsplit?'cutSplit':'cutPct';
    if (Number.isFinite(n)) { commit(); drawCfg=drawSan({...drawCfg,[key]:n}); scheduleSave(); }
    e.target.value=drawCfg[key]; return;
  }
  if (canliZaman) rebuild(false);   // yazma bitti (Enter / alan değişti): bekleyen canlı çizimi hemen yap
  const el = e.target;
  if (el.dataset && el.dataset.abrm !== undefined) { const c = cur(); commit(); const v = el.valueAsNumber; if (v > 0) c.abRm = v; else delete c.abRm; renderPanel(); scheduleSave(); return; }
  if (el.dataset && el.dataset.wf) { weldUI.input(el, 'change'); return; }
  if (el.dataset && el.dataset.wg) { weightUI.input(el, 'change'); return; }
  if (el.dataset && el.dataset.kl) { kalipUI.input(el); return; }
  if (el.dataset && (el.dataset.mk || el.dataset.mkb || el.dataset.mkl || el.dataset.mki || el.dataset.mke || el.dataset.mkp || el.dataset.mky || el.dataset.mks || el.dataset.mkz || el.dataset.mkq || el.dataset.mkt || el.dataset.mkm || el.dataset.mkf || el.dataset.mkd || el.dataset.mkh || el.dataset.mkc || el.dataset.mkg || el.dataset.mkw)) { mekaUI.input(el); return; }
  if (el.dataset && el.dataset.cf) { costUI.input(el, 'change'); return; }
  if (el.dataset && el.dataset.as) { asmUI.input(el, 'change'); return; }
  if (el.dataset && (el.dataset.cs || el.dataset.cn || el.dataset.cq || el.dataset.ct || el.dataset.co || el.dataset.ckn || el.dataset.ckt)) { camUI.input(el, 'change'); return; }
  if (el.dataset && el.dataset.oc) { occtUI.input(el); return; }
  if (el.dataset && el.dataset.c && (el.dataset.c.startsWith('hw') || el.dataset.c.startsWith('kn')) && tab === 'face') { renderPanel(); return; }
  if (el.dataset && el.dataset.kn) { cp[{ tur: 'knTur', vida: 'knVida', seri: 'knSeri' }[el.dataset.kn]] = el.value; renderPanel(); return; }   // delik sihirbazı özeti güncellensin
  if (el.dataset && el.dataset.c5) { cam5UI.input(el, 'change'); return; }
  if (el.dataset && el.dataset.lz) { latheUI.input(el, 'change'); return; }
  if (el.dataset && el.dataset.fm && el.dataset.fm !== 'frame' && !el.dataset.fm.startsWith('me.')) { femUI.input(el); return; }
  if (el.dataset && (el.dataset.sm || el.dataset.sf || el.dataset.sp || el.dataset.sv || el.dataset.st || el.dataset.sl2)) { simUI.input(el, 'change'); return; }
  if (el.dataset && el.dataset.link === 'parent') setParent(cur(), el.value === '' ? null : Number(el.value));
});

/* ---- montaj: iki yüzü yüze oturt ---- */
const mate = { a: null, b: null };
function mateTap(cx, cy) {
  if (!modelMesh) return;
  const hit = pickAt(cx, cy);
  setRay(cx, cy);
  const hits = raycaster.intersectObject(modelMesh, false);
  if (!hit || !hits.length) { toast('Bir parçanın yüzüne dokun.'); return; }
  const h = hits[0];
  const n = h.face.normal.clone().normalize();
  const reg = faceRegion(n, h.point, partBBox(hit.part.id));
  const entry = { id: hit.part.id, normal: n, point: h.point.clone(), center: reg.center || h.point.clone(), tris: reg.out };
  if (mate.a && mate.b) { mate.a = mate.b = null; disposeOverlay(faceGroup); }
  if (!mate.a) {
    mate.a = entry;
    faceGroup.add(regionMesh(entry.tris, 0xfacc15, 0.6));
  } else {
    if (entry.id === mate.a.id) { toast('İkinci yüz başka bir parçada olmalı.'); return; }
    mate.b = entry;
    faceGroup.add(regionMesh(entry.tris, 0x22c55e, 0.6));
  }
  renderPanel();
}
/* ---- dayanım: malzeme, büküm sınırı, yük testi ---- */
cp.lkg = 100; cp.bsup = 'simple'; cp.bload = 'point'; cp.bax = 'x';
const partMat = (p) => matById(p.mat || settings.mat || 'celik');
// flanşlı tava: kenar flanşları, köşe kapatma, açınım bilgisi
function tavaInfoHtml(p) {
  const c = sheetCalc(p), f2 = (v) => fmtNum(v, 2);
  let h = c.ok ? 'Açınım boyu: <b>' + lenText(c.flatL) + '</b> × ' + lenText(c.W) + ' · ' + c.bends.length + ' büküm' +
    '<br>Büküm payı BA ' + f2(c.ba) + ' mm · geri çekilme ' + f2(c.ossb) + ' mm · büküm düşümü BD ' + f2(c.bd) + ' mm' + (c.kapali ? ' · köşeler kapalı (aralık ' + f2(c.g) + ' mm)' : '')
    : '⚠ ' + c.err;
  for (const u of c.uyari || []) h += '<br>⚠ ' + u;
  for (const w of bendWarnings(p)) h += '<br>⚠ ' + w;
  return h;
}
function tavaInfoUpdate(p) {
  const el = document.getElementById('tava-info');
  if (!el) return;
  const c = sheetCalc(p);
  el.innerHTML = tavaInfoHtml(p); el.style.color = c.ok && !(c.uyari || []).length && !bendWarnings(p).length ? '#cbd5e1' : '#f87171';
}
function tavaPanel(p) {
  const fl = p.fl || {}, c = sheetCalc(p);
  let h = '<div class="lbl h">Kenar flanşları (dış boy, 0 = flanş yok)</div>' +
    KENARLAR.map((k) => `<label class="f"><span>${KENAR_ADI[k]} (${settings.unit})</span><input type="number" step="any" min="0" data-fl="${k}" value="${lenVal(+fl[k] || 0)}"></label>`).join('') +
    '<div class="lbl h">Köşe</div>' + btn('Açık (köşe boşaltmalı)', 'kk-acik', p.kk !== 'kapali') + btn('Kapalı (flanşlar birleşir)', 'kk-kapali', p.kk === 'kapali');
  if (p.kk === 'kapali') {
    h += btn('Ön / arka flanşı uzar', 'ko-x', p.ko !== 'z') + btn('Sol / sağ flanşı uzar', 'ko-z', p.ko === 'z') +
      `<label class="f"><span>Köşe aralığı (${settings.unit})</span><input type="number" step="any" min="0" data-tkg="1" value="${lenVal(+p.kg >= 0 ? +p.kg : 0.4)}"></label>`;
  }
  const bad = !c.ok || (c.uyari || []).length || bendWarnings(p).length;
  h += `<div class="lbl" id="tava-info" style="flex:1 0 100%;font-size:13px;color:${bad ? '#f87171' : '#cbd5e1'}">${tavaInfoHtml(p)}</div>`;
  return h;
}
// büküm sınırı uyarıları (metin listesi)
function bendWarnings(p) {
  const m = partMat(p), out = [], f = (v) => fmtNum(v, 1);
  if (p.type === 'sheet' && !p.flat) {
    const c = sheetCalc(p), r = minBendRadius(m, c.T);
    if (c.bends.length && c.R < r.R - 1e-6) {
      out.push(m.name + ' ' + f(c.T) + ' mm sac en az ' + f(r.R) + ' mm iç yarıçapla bükülür (şu an ' + f(c.R) + ' mm): dış yüzde çatlar' + (m.kind === 'wood' ? '. Buharla ve bantla bükmede en az ~' + f(r.steam) + ' mm' : '') + '.');
    }
    if (m.kind === 'wood' && c.bends.length) out.push('Ahşap sac gibi keskin bükülmez; bu parça ancak buharla / laminasyonla (ince katmanlar yapıştırılarak) yapılabilir.');
    const minFl = 2.5 * c.T + c.R;
    if (p.sm === 'tava') {
      for (const k of KENARLAR) { const L = Number((p.fl || {})[k]) || 0; if (L > 0 && L < minFl - 1e-6) out.push(KENAR_ADI[k] + ' flanşı ' + f(L) + ' mm: abkantta tutmaz, en az ~' + f(minFl) + ' mm olmalı.'); }
    } else (p.seg || []).forEach((sg, i) => { if (p.seg.length > 1 && (Number(sg.L) || 0) < minFl - 1e-6) out.push((i + 1) + '. kenar ' + f(sg.L) + ' mm: abkantta tutmaz, en az ~' + f(minFl) + ' mm olmalı.'); });
  }
  if (p.type === 'sweep' && p.path !== 'poly') {
    const D = p.prof === 'rect' ? Math.max(Number(p.w) || 0, Number(p.l) || 0) : Number(p.d) || 0;
    const R = p.path === 'helix' ? Number(p.hr) || 0 : Number(p.br) || 0;
    const r = minTubeCLR(m, D);
    if (D > 0 && R < r.R - 1e-6) out.push(m.name + ' Ø' + f(D) + ' ' + (p.prof === 'tube' ? 'boru' : 'çubuk') + ' en az ' + f(r.R) + ' mm eğri yarıçapıyla bükülür (şu an ' + f(R) + ')' + (r.mandrel ? '; mandrelli büküm makinesiyle ~' + f(r.mandrel) + ' mm' : '') + (r.steam ? '; buharla ~' + f(r.steam) + ' mm' : '') + '. Daha dar bükersen ' + (m.kind === 'wood' ? 'kırılır' : 'ezilir / çatlar') + '.');
  }
  if (p.type === 'sweep' && p.path === 'poly') {
    const D = Number(p.d) || Number(p.w) || 0, r = minTubeCLR(m, D);
    if (D > 0 && (Number(p.br) || 0) < r.R - 1e-6) out.push('Köşe yarıçapı ' + f(p.br) + ' mm, ' + m.name + ' için en az ' + f(r.R) + ' mm olmalı.');
  }
  return out;
}
function strengthPanel(p) {
  const m = partMat(p), f = (v, d = 1) => fmtNum(v, d);
  let h = `<label class="f w2" style="flex:1 0 100%"><span>Bu parçanın malzemesi</span><select data-pmat="1">${MATERIALS.map((x) => `<option value="${x.id}"${x.id === m.id ? ' selected' : ''}>${x.name}</option>`).join('')}</select></label>` +
    `<div class="lbl" style="flex:1 0 100%">E = ${f(m.E)} GPa · ${m.kind === 'wood' ? 'eğilme dayanımı' : 'akma dayanımı'} ${f(m.sy, 0)} MPa${m.A ? ' · uzama %' + m.A : ''}</div>`;
  // büküm
  const bw = bendWarnings(p);
  if (p.type === 'sheet' || p.type === 'sweep') {
    h += '<div class="lbl h">Bükme sınırı</div>';
    if (p.type === 'sheet') { const c = sheetCalc(p), r = minBendRadius(m, c.T); h += `<div class="lbl" style="flex:1 0 100%">En küçük güvenli iç büküm yarıçapı: <b>${f(r.R)} mm</b> (${f(r.ratio)} × kalınlık)${r.steam ? ' · buharla ~' + f(r.steam) + ' mm' : ''}</div>`; }
    h += bw.length ? bw.map((w) => `<div class="lbl" style="flex:1 0 100%;color:#f87171;font-size:13px">⛔ ${w}</div>`).join('') : '<div class="lbl" style="flex:1 0 100%;color:#4ade80;font-size:13px">✅ Bükümler bu malzeme için güvenli.</div>';
  }
  // yük testi
  const res = (title, r, extra = '') => {
    const j = judge(r.sf, r.ratio), col = j.level === 'ok' ? '#4ade80' : j.level === 'warn' ? '#facc15' : '#f87171';
    return `<div style="flex:1 0 100%;border:1px solid ${col};border-radius:8px;padding:6px 8px;margin-top:4px;font-size:13px">` +
      `<b>${title}</b> — <span style="color:${col}">${j.level === 'ok' ? '✅' : j.level === 'warn' ? '⚠' : '⛔'} ${j.text}</span><br>` +
      `Gerilme ${f(r.sigma)} MPa · güvenlik katsayısı <b>${isFinite(r.sf) ? f(r.sf, 2) : '∞'}</b> · esneme (sehim) <b>${f(r.delta, 2)} mm</b><br>` +
      `Taşıyabileceği en fazla yük (2 kat güvenlikle): <b>${f(r.Fmax / 9.81, 0)} kg</b>${extra}</div>`;
  };
  const F = Math.max(Number(cp.lkg) || 0, 0) * 9.81;
  if (p.type === 'frame') {
    const c = frameCalc(p), Fm = frameMembers(p), pr = c.pr;
    const yatay = Fm.members.filter((x) => x.role !== 'Dikme'), uzun = yatay.reduce((b0, x) => (!b0 || Math.hypot(x.b[0] - x.a[0], x.b[1] - x.a[1], x.b[2] - x.a[2]) > Math.hypot(b0.b[0] - b0.a[0], b0.b[1] - b0.a[1], b0.b[2] - b0.a[2]) ? x : b0), null);
    // açık profil: kesit konturundan, yük (düşey) kesitte hangi yöndeyse o yönde eğilme (u, v: çubuğun kesit eksenleri)
    const sec = acikProfil(pr) ? { kind: 'poly', P: kesitKontur(pr), g: uzun && uzun.u && uzun.v && (Math.abs(uzun.u[1]) + Math.abs(uzun.v[1]) > 1e-6) ? [uzun.u[1], uzun.v[1]] : [0, 1] }
      : pr.kind === 'round' ? { kind: 'round', d: pr.w, t: pr.t } : { kind: 'rect', b: pr.h, h: pr.w, t: pr.t };
    const span = Math.max(...yatay.map((x) => Math.hypot(x.b[0] - x.a[0], x.b[1] - x.a[1], x.b[2] - x.a[2])), 1);
    h += '<div class="lbl h">Yük testi</div>' + cfield('Üstteki toplam yük (kg)', 'lkg', 'deg');
    const rr = beamCheck(span, sec, m, F / 2, 'simple', 'udl');
    h += res('En uzun kuşak (' + lenText(span) + ', yükün yarısı yayılı)', rr);
    const legs = Fm.members.filter((x) => x.role === 'Dikme'), legL = legs.length ? Math.hypot(legs[0].b[1] - legs[0].a[1], 0) : 0;
    if (legs.length) {
      const Pcr = eulerBuckling(legL, sec, m, 1), per = F / legs.length, A = sec.kind === 'poly' ? sectionProps(sec).A : (sec.kind === 'round' ? Math.PI * (sec.d ** 2 - Math.max(sec.d - 2 * sec.t, 0) ** 2) / 4 : sec.b * sec.h - Math.max(sec.b - 2 * sec.t, 0) * Math.max(sec.h - 2 * sec.t, 0));
      const sfB = per > 0 ? Pcr / per : Infinity, sfC = per > 0 ? m.sy * A / per : Infinity, sfL = Math.min(sfB, sfC);
      const col = sfL >= 3 ? '#4ade80' : sfL >= 1.5 ? '#facc15' : '#f87171';
      h += `<div style="flex:1 0 100%;border:1px solid ${col};border-radius:8px;padding:6px 8px;margin-top:4px;font-size:13px"><b>Dikmeler (${legs.length} adet, ${lenText(legL)})</b> — burkulma güvenliği <b style="color:${col}">${isFinite(sfL) ? f(sfL, 1) : '∞'}</b> · en fazla yaklaşık <b>${f(Math.min(Pcr, m.sy * A) * legs.length / 3 / 9.81, 0)} kg</b> (3 kat güvenlikle)</div>`;
    }
    return h;
  }
  let sec = null, L = 0, label = '';
  const ax = cp.bax;
  if (p.type === 'box') {
    const w = Number(p.w) || 0, l = Number(p.l) || 0, hh = Number(p.h) || 0;
    if (ax === 'x') { L = w; sec = { kind: 'rect', b: l, h: hh }; } else if (ax === 'z') { L = l; sec = { kind: 'rect', b: w, h: hh }; } else { L = hh; sec = { kind: 'rect', b: w, h: l }; }
    label = 'Kutu / plaka / kiriş';
  } else if (p.type === 'cylinder' || p.type === 'tube') {
    L = Number(p.h) || 0; const d = Number(p.d) || 0;
    sec = { kind: 'round', d, t: p.type === 'tube' ? Math.max((d - (Number(p.di) || 0)) / 2, 0.01) : 0 };
    label = p.type === 'tube' ? 'Boru (boyu boyunca kiriş)' : 'Mil / çubuk (boyu boyunca kiriş)';
  } else if (p.type === 'sheet' && p.flat && p.sm !== 'tava') {
    const c = sheetCalc(p); L = c.flatL; sec = { kind: 'rect', b: c.W, h: c.T }; label = 'Düz sac';
  }
  if (!sec) {
    if (p.type !== 'sheet' && p.type !== 'sweep') h += '<div class="lbl" style="flex:1 0 100%">Yük testi kutu, silindir, boru, konstrüksiyon ve düz sac parçalarında yapılır.</div>';
    return h;
  }
  h += '<div class="lbl h">Yük testi — ' + label + '</div>';
  if (p.type === 'box') h += btn('Uzunluk X yönünde', 'sp-bax-x', ax === 'x') + btn('Z yönünde', 'sp-bax-z', ax === 'z') + btn('Y yönünde', 'sp-bax-y', ax === 'y');
  h += btn('İki ucundan dayalı', 'sp-bsup-simple', cp.bsup === 'simple') + btn('Tek ucundan sabit (konsol)', 'sp-bsup-cant', cp.bsup === 'cant') +
    btn(cp.bsup === 'cant' ? 'Yük uçta' : 'Yük ortada', 'sp-bload-point', cp.bload === 'point') + btn('Yük yayılı', 'sp-bload-udl', cp.bload === 'udl') + cfield('Yük (kg)', 'lkg', 'deg');
  if (L > 0 && sec) h += res('Açıklık ' + lenText(L), beamCheck(L, sec, m, F, cp.bsup, cp.bload));
  return h;
}

/* ---- hareket etüdü (animasyon) ---- */
const anim = { playing: false, t0: 0, mode: 'pp', cfg: {}, rec: null, startVals: null };
cp.adur = 3;
// sürülebilen değerler: eklem açısı / kayması, mesafe ve açı eşleşmeleri
function animDrivers() {
  const out = [];
  parts.forEach((c, i) => {
    if (c.joint && (c.joint.type === 'hinge' || c.joint.type === 'slide') && !mechData.cs.some((x) => x.b === c.id && couplingValid(x))) {
      const h = c.joint.type === 'hinge';
      out.push({ key: 'j' + c.id, label: partName(c, i) + (h ? ' · menteşe' : ' · kayar'), unit: h ? '°' : settings.unit, cur: c.joint.val || 0, def: h ? 90 : 50,
        get: () => c.joint.val || 0, set: (v) => setJointVal(c, v) });
    }
    (c.mates || []).forEach((m, k) => {
      if (m.t !== 'dist' && m.t !== 'ang') return;
      const B = parts.find((x) => x.id === m.b);
      out.push({ key: 'm' + c.id + '_' + k, label: partName(c, i) + ' → ' + (B ? partName(B, parts.indexOf(B)) : '?') + (m.t === 'ang' ? ' · açı' : ' · mesafe'), unit: m.t === 'ang' ? '°' : settings.unit,
        cur: pos(m.v), def: m.t === 'ang' ? Math.min(pos(m.v) + 90, 180) : pos(m.v) + 50, get: () => pos(m.v), set: (v) => { m.v = v; } });
    });
  });
  return out;
}
const ease = (x) => x * x * (3 - 2 * x);
function animApply(f) {
  for (const d of animDrivers()) {
    const st = anim.cfg[d.key];
    if (!st || !st.on) continue;
    d.set(st.from + (st.to - st.from) * ease(Math.min(Math.max(f, 0), 1)));
  }
  rebuild(false);
}
function animTick(now) {
  if (anim.motor) {
    if (!anim.t0) anim.t0 = now;
    const t = (now - anim.t0) / 1000, M = anim.motor, c = parts.find((x) => x.id === M.id);
    if (!c || !c.joint) { animStop(false); return; }
    setJointVal(c, M.start + M.rate * t); rebuild(false); drawMechOverlay();
    if (anim.rec && t >= M.recT) animStop(true);
    return;
  }
  const dur = Math.max(pos(cp.adur), 0.2) * 1000;
  if (!anim.t0) anim.t0 = now;
  let u = (now - anim.t0) / dur, f, done = false;
  if (anim.mode === 'once') { f = Math.min(u, 1); done = u >= 1; }
  else if (anim.mode === 'pp') { const k = u % 2; f = k <= 1 ? k : 2 - k; if (anim.rec && u >= 2) { f = 0; done = true; } }
  else { f = u % 1; if (anim.rec && u >= 1) { f = 1; done = true; } }
  animApply(f);
  if (done) animStop(true);
}
// İş emri PDF: adet ve iş emri numarası sorulur; parça listesi, işlem sırası (öneri), kesim listesi, satın alma, montaj
// sırası (Montaj planı çalıştırıldıysa), kontrol listesi ve imza alanları (isemri.js)
function isEmriAc() {
  if (!parts.some((q) => !q.hidden && !q.aux)) { toast('Önce bir model olmalı'); return; }
  document.getElementById('ie')?.remove();
  const simdi = new Date(), iki = (n) => String(n).padStart(2, '0');
  const no = 'İE-' + simdi.getFullYear() + iki(simdi.getMonth() + 1) + iki(simdi.getDate()) + '-' + iki(simdi.getHours()) + iki(simdi.getMinutes());
  const asm = asmUI && asmUI.state && asmUI.state.res;
  const d = document.createElement('div');
  d.id = 'ie'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'İş emri');
  d.style.cssText = 'position:fixed;inset:0;z-index:60;background:#0008;display:flex;align-items:flex-end;justify-content:center';
  d.innerHTML = `<div style="background:#0f172a;color:#e5e7eb;width:100%;max-width:520px;border-radius:16px 16px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom));font:15px/1.45 system-ui,sans-serif">
<b style="font-size:17px">📋 İş emri (PDF)</b>
<div style="color:#94a3b8;font-size:13px;margin:4px 0 10px">Parça listesi, önerilen işlem sırası, profil kesim listesi, satın alınacaklar, ${asm ? 'montaj sırası, ' : ''}kontrol listesi ve imza alanları.${asm ? '' : ' Montaj sırasının da girmesi için önce Montaj planı sekmesini çalıştır.'}</div>
<label style="display:block;margin:6px 0">Adet <input id="ie-adet" type="number" min="1" step="1" value="1" style="font:inherit;font-size:16px;width:110px;margin-left:8px;background:#0b1220;color:#fff;border:1px solid #334155;border-radius:8px;padding:7px"></label>
<label style="display:block;margin:6px 0">İş emri no <input id="ie-no" type="text" value="${esc(no)}" maxlength="40" style="font:inherit;font-size:16px;width:200px;margin-left:8px;background:#0b1220;color:#fff;border:1px solid #334155;border-radius:8px;padding:7px"></label>
<div style="display:flex;gap:8px;margin-top:12px"><button data-ie="olustur" style="flex:1;background:#16a34a;color:#fff;border:0;border-radius:10px;padding:12px;font:inherit;font-weight:700">PDF oluştur</button><button data-ie="kapat" style="background:#1e293b;color:#fff;border:0;border-radius:10px;padding:12px 16px;font:inherit;font-weight:600">Vazgeç</button></div></div>`;
  document.body.appendChild(d);
  d.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-ie]');
    if (e.target === d || (b && b.dataset.ie === 'kapat')) { d.remove(); return; }
    if (!b || b.dataset.ie !== 'olustur') return;
    b.disabled = true; b.textContent = 'Hazırlanıyor…';
    try {
      const V = isEmriVerisi({
        proje: projName || 'model', adet: +d.querySelector('#ie-adet').value || 1, no: d.querySelector('#ie-no').value.trim(),
        parcalar: parts, malzeme: (q) => partMat(q).name + (q.mat ? '' : ' *'),
        kaynakDikis: weldPlan && Array.isArray(weldPlan.welds) ? weldPlan.welds.filter((w) => w.status === 'approved').length : 0,
        montaj: asm ? asm.steps.map((st) => st.text) : null,
      });
      const sayfalar = isEmriSayfalari(V);
      const jp = [];
      for (const c of sayfalar) { const bl = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); jp.push({ jpeg: new Uint8Array(await bl.arrayBuffer()), w: c.width, h: c.height }); }
      saveBlob(new Blob([pdfFromJpegs(jp)], { type: 'application/pdf' }), fileBase() + '-is-emri.pdf');
      toast('İş emri indirildi (' + sayfalar.length + ' sayfa)');
      d.remove();
    } catch (er) { console.error(er); toast('İş emri oluşturulamadı'); b.disabled = false; b.textContent = 'PDF oluştur'; }
  });
}
// Ekrandaki 3B görünümün videosu (hareket etüdü, montaj sırası). Dönüş: MediaRecorder (durdurulunca dosya iner) ya da null.
function videoKaydiBaslat(ek) {
  let stream = null, mr = null;
  try {
    stream = renderer.domElement.captureStream(30);
    const types = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
    const type = types.find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
    mr = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 8e6 } : undefined);
  } catch (e) { if (stream) stream.getTracks().forEach((t) => t.stop()); toast('Bu tarayıcı video kaydını desteklemiyor'); return null; }
  const chunks = [];
  mr.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
  mr.onstop = () => {
    const type = mr.mimeType || 'video/webm';
    saveBlob(new Blob(chunks, { type }), fileBase() + '-' + ek + '.' + (type.includes('mp4') ? 'mp4' : 'webm'));
    toast('Video indirildi');
    stream.getTracks().forEach((t) => t.stop());
  };
  mr.start();
  return mr;
}
function animStart(record, motor) {
  anim.motor = null;
  if (motor) {
    const M = mechData.motor, c = M && parts.find((x) => x.id === M.id);
    if (!c || !c.joint || c.joint.type !== 'hinge' || !(Math.abs(M.rpm) > 0)) { toast('Motor için döner (menteşe) eklem ve devir seç'); return; }
    const rate = rpmToDegPerSec(M.rpm);
    // çok hızlı motor ekranda görünmez: görüntü 1 tur ≥ 2 sn olacak şekilde yavaşlatılır (oranlar korunur)
    const shown = Math.sign(rate) * Math.min(Math.abs(rate), 180);
    anim.motor = { id: c.id, start: c.joint.val || 0, rate: shown, recT: 360 / Math.abs(shown), slowed: Math.abs(rate) > 180 };
  } else {
    const ds = animDrivers().filter((d) => anim.cfg[d.key] && anim.cfg[d.key].on);
    if (!ds.length) { toast('Seçili hareket yok'); return; }
  }
  commit();               // oynatmadan önceki durum geri al ile gelir
  anim.playing = true; anim.t0 = 0;
  if (record) {
    const mr = videoKaydiBaslat('hareket');
    if (!mr) { anim.playing = false; return; }
    anim.rec = mr;
  }
  renderPanel();
}
function animStop(finished) {
  anim.playing = false; anim.motor = null;
  if (anim.rec) { const r = anim.rec; anim.rec = null; setTimeout(() => { try { r.stop(); } catch (e) { /* */ } }, 150); }
  syncInputs(); scheduleSave(); updateToolbar();
  if (tab === 'anim') renderPanel();
  if (finished) toast('Hareket bitti');
}
function animAct(act) {
  if (act === 'an-play') { animStart(false); return; }
  if (act === 'an-motor') { animStart(false, true); return; }
  if (act === 'an-motor-rec') { if (!anim.rec) { if (anim.playing) animStop(false); animStart(true, true); } return; }
  if (act === 'an-rec') { if (!anim.rec) { if (anim.playing) animStop(false); animStart(true); } return; }
  if (act === 'an-stop') { animStop(false); return; }
  if (act === 'an-reset') { if (anim.playing) animStop(false); commit(); animApply(0); renderPanel(); return; }
  if (act.startsWith('an-m-')) { anim.mode = act.slice(5); renderPanel(); return; }
  if (act.startsWith('an-tog-')) { const st = anim.cfg[act.slice(7)]; if (st) st.on = !st.on; renderPanel(); return; }
}

/* ---- ⚙ Mekanizma: dişli çark, bağıntılar, motor, hareket çarpışma kontrolü ---- */
const r4g = (n) => Math.round(n * 1e4) / 1e4 + 0;
// dişli türlerinin Ölçü sekmesi alanları ([etiket, anahtar, tür])
const DISLI_ALAN = {
  duz: [['Modül', 'gm'], ['Diş sayısı', 'gz', 'deg'], ['Kalınlık', 'h'], ['Mil deliği çapı (0 = yok)', 'gb']],
  helis: [['Normal modül mₙ', 'gm'], ['Diş sayısı', 'gz', 'deg'], ['Helis açısı β° (− = sol el)', 'gbeta', 'deg'], ['Diş genişliği', 'h'], ['Mil deliği çapı (0 = yok)', 'gb']],
  konik: [['Modül (sırtta)', 'gm'], ['Diş sayısı', 'gz', 'deg'], ['Eş dişlinin diş sayısı', 'gz2', 'deg'], ['Diş genişliği b (koni boyunca)', 'gw'], ['Mil deliği çapı (0 = yok)', 'gb']],
  vida: [['Eksenel modül', 'gm'], ['Ağız sayısı', 'gz1', 'deg'], ['Bölüm çapı d₁', 'gd1'], ['Vida boyu', 'h'], ['Mil deliği çapı (0 = dolu)', 'gb']],
  kremayer: [['Modül', 'gm'], ['Diş sayısı', 'gn', 'deg'], ['Yükseklik (taban → diş ucu)', 'gH'], ['Diş genişliği', 'h']],
  zincir: [['Diş sayısı', 'gz', 'deg'], ['Mil deliği çapı (0 = yok)', 'gb']],
};
const DISLI_ANAHTAR = ['gm', 'gz', 'gb', 'gbeta', 'gz2', 'gw', 'gz1', 'gd1', 'gn', 'gH', 'h'];
const sayi = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
function regenGear(p) {
  const gt = p.gt || 'duz';
  p.gm = Math.max(0.2, sayi(p.gm, 2) || 2); p.gb = Math.max(0, sayi(p.gb, 0));
  if (gt === 'kremayer') {
    p.gn = Math.max(2, Math.min(400, Math.round(sayi(p.gn, 20))));
    p.gH = Math.max(2.5 * p.gm, sayi(p.gH, 4 * p.gm));
    p.plane = 'front'; p.more = [];
    p.pts = DTR.kremayerCevre(p.gm, p.gn, p.gH).map(([x, y]) => [r4g(x - p.gn * Math.PI * p.gm / 2), r4g(y)]);
    p.name = 'Kremayer m' + fmtNum(p.gm, 2) + ' · ' + p.gn + ' diş';
    return;
  }
  p.plane = 'top';
  if (gt === 'vida') {
    p.gz1 = Math.max(1, Math.min(6, Math.round(sayi(p.gz1, 1))));
    p.gd1 = Math.max(4 * p.gm, sayi(p.gd1, 10 * p.gm));
    const o = DTR.vidaOlcu(p.gm, p.gz1, p.gd1);
    if (p.gb >= o.df * 0.8) p.gb = r4g(o.df * 0.5);
    p.pts = circlePts(0, 0, o.da / 2, 48).map(([x, y]) => [r4g(x), r4g(y)]); p.more = [];
    p.name = 'Sonsuz vida m' + fmtNum(p.gm, 2) + ' · ' + p.gz1 + ' ağız';
    return;
  }
  p.gz = Math.max(6, Math.min(400, Math.round(sayi(p.gz, 20))));
  let rf, outline;
  if (gt === 'zincir') {
    const o = DTR.zincirOlcu(p.zn || '08B', p.gz);
    rf = o.df / 2; outline = DTR.zincirCevre(p.zn || '08B', p.gz); p.h = r4g(o.bf);
    p.name = 'Zincir dişlisi ' + (p.zn || '08B') + ' z' + p.gz;
  } else if (gt === 'helis') {
    p.gbeta = Math.max(-45, Math.min(45, sayi(p.gbeta, 15)));
    const o = DTR.helisOlcu(p.gm, p.gz, p.gbeta);
    rf = o.df / 2; outline = DTR.helisCevre(p.gm, p.gz, p.gbeta);
    p.name = 'Helis dişli mₙ' + fmtNum(p.gm, 2) + ' z' + p.gz + ' β' + fmtNum(Math.abs(p.gbeta), 1) + '°' + (p.gbeta < 0 ? ' sol' : ' sağ');
  } else if (gt === 'konik') {
    p.gz2 = Math.max(6, Math.min(400, Math.round(sayi(p.gz2, p.gz))));
    const o = DTR.konikOlcu(p.gm, p.gz, p.gz2, Math.max(1, sayi(p.gw, 0) || p.gm * 8));
    p.gw = r4g(o.b); p.h = r4g(o.yuk);
    rf = (p.gm * p.gz) / 2 - 1.25 * p.gm; outline = gearOutline(p.gm, p.gz);
    p.name = 'Konik dişli m' + fmtNum(p.gm, 2) + ' z' + p.gz + ' (' + p.gz + ':' + p.gz2 + ')';
  } else {
    const d = gearDims(p.gm, p.gz); rf = d.rf; outline = gearOutline(p.gm, p.gz);
    p.name = 'Dişli m' + fmtNum(p.gm, 2) + ' z' + p.gz;
  }
  if (p.gb >= 2 * rf * 0.95) p.gb = r4g(rf * 1.4);
  p.pts = outline.map(([x, y]) => [r4g(x), r4g(y)]);
  p.more = p.gb > 0 ? [circlePts(0, 0, p.gb / 2, 48).map(([x, y]) => [r4g(x), r4g(y)])] : [];
}
// dişli türünü değiştir: türe uygun varsayılanlar
function disliTuru(p, gt) {
  p.gt = gt;
  if (gt === 'helis' && p.gbeta == null) p.gbeta = 15;
  if (gt === 'konik') { if (!p.gz2) p.gz2 = p.gz; p.gw = Math.min(p.gm * 10, DTR.konikOlcu(p.gm, p.gz, p.gz2, 1e9).bMax); }
  if (gt === 'vida') { p.gz1 = p.gz1 || 1; p.gd1 = p.gd1 || 10 * p.gm; p.h = Math.max(clamp(p.h), Math.round(6 * Math.PI * p.gm)); p.gb = 0; }
  if (gt === 'kremayer') { p.gn = p.gn || 20; p.gH = p.gH || 4 * p.gm; }
  if (gt === 'zincir') { p.zn = p.zn || '08B'; if (p.gz < 9) p.gz = 17; }
  regenGear(p);
}
function addGear(base) {
  commit();
  const p = Object.assign(newPart(nextId++, 'box', 'add', null), { type: 'sketch', mode: 'extrude', plane: 'top', h: 10, x: 0, y: 0, z: 0, gear: true, gm: 2, gz: 20, gb: 10 }, base || {});
  regenGear(p);
  parts.push(p); selOff = null; sel = p.id; refreshAll(true);
  toast('Dişli eklendi: modül ve diş sayısı Ölçü sekmesinden değişir');
  return p;
}
function disliTurHtml(p) {
  const gt = p.gt || 'duz';
  return '<div class="lbl h" style="flex:1 0 100%">Dişli türü</div>' + Object.entries(DTR.TURLER).map(([k, l]) => btn(l, 'gt-' + k, gt === k)).join('') +
    (gt === 'zincir' ? '<div class="lbl" style="flex:1 0 100%">Zincir (ISO 606 B)</div>' + Object.keys(DTR.ZINCIR).map((k) => btn(k + ' · ' + fmtNum(DTR.ZINCIR[k][0], 3) + ' mm', 'zn-' + k, (p.zn || '08B') === k)).join('') : '');
}
function gearInfo(p) {
  const gt = p.gt || 'duz', f = (v, n = 2) => fmtNum(v, n).replace('.', ',');
  const kutu = (t) => `<div class="lbl" style="flex:1 0 100%;line-height:1.55">${t}</div>`;
  if (gt === 'helis') {
    const o = DTR.helisOlcu(p.gm, p.gz, p.gbeta);
    return disliTurHtml(p) + kutu(`Alın modülü mₜ ${f(o.mt, 3)} · bölüm dairesi Ø${f(o.d)} · dış çap Ø${f(o.da)} · diş dibi Ø${f(o.df)} · helis hatvesi ${Number.isFinite(o.pz) ? f(o.pz, 1) + ' mm' : '—'}. Eş helis dişli ters elli olur (β aynı, yön ters); eksen mesafesi = mₙ·(z₁+z₂) / (2·cos β).`) +
      `<label class="f"><span>Eş dişlinin diş sayısı</span><input type="number" step="1" min="6" data-mc="pairz" value="${esc(mechForm.pairz || p.gz * 2)}"></label>` + btn('⚙ Eş helis dişliyi ekle (ters el, doğru mesafede)', 'mc-gearpair') +
      kutu('<span style="color:#94a3b8">Diş profili ISO 53 alın kesitinde evolvent; helis ISO 21771 tanımıyla. Eksenel kuvvet doğar: yatağı ona göre seç.</span>');
  }
  if (gt === 'konik') {
    const o = DTR.konikOlcu(p.gm, p.gz, p.gz2, pos(p.gw));
    return disliTurHtml(p) + kutu(`Bölüm konisi açısı δ ${f(o.delta, 2)}° · bölüm dairesi Ø${f(o.d)} (sırtta) · koni uzunluğu R ${f(o.R)} · en büyük diş genişliği R/3 = ${f(o.bMax)} · eksenler 90°, oran ${p.gz}:${p.gz2}.`) +
      btn('⚙ Eş konik dişliyi ekle (90° eksen, tepeler çakışık)', 'mc-gearpair') +
      kutu('<span style="color:#fbbf24">Diş biçimi sırttaki alın profilinin tepeye doğru küçültülmüş hâlidir: montaj ve görünüş için doğru, imalat profili için ISO 23509 hesabı gerekir.</span>');
  }
  if (gt === 'vida') {
    const o = DTR.vidaOlcu(p.gm, p.gz1, p.gd1);
    return disliTurHtml(p) + kutu(`Eksenel adım ${f(o.px, 3)} · hatve ${f(o.pz, 3)} · dış çap Ø${f(o.da)} · diş dibi Ø${f(o.df)} · adım açısı γ ${f(o.gama, 2)}° · çap oranı q ${f(o.q, 1)} (DIN 3975).`) +
      `<label class="f"><span>Çarkın diş sayısı</span><input type="number" step="1" min="10" data-mc="pairz" value="${esc(mechForm.pairz || 40)}"></label>` + btn('⚙ Sonsuz vida çarkını ekle (eksen mesafesi a = (d₁ + m·z₂)/2)', 'mc-gearpair') +
      kutu(`<span style="color:#94a3b8">Oran i = z₂ / ${p.gz1}. γ küçükse (≈ 5° altı) sistem genelde kendiliğinden kilitlenir; verim düşer.</span>`);
  }
  if (gt === 'kremayer') {
    return disliTurHtml(p) + kutu(`Adım π·m = ${f(Math.PI * p.gm, 3)} · boy ${f(p.gn * Math.PI * p.gm)} · diş başı ${f(p.gm)}, diş dibi ${f(1.25 * p.gm)} · yan açı 20° (ISO 53). Bölüm çizgisi tabandan ${f(p.gH - p.gm)} mm yukarıda.`) +
      kutu('<span style="color:#94a3b8">Aynı modüllü düz dişliyle çalışır: dişlinin bölüm dairesi kremayerin bölüm çizgisine teğet olur. Bir turda kayma π·m·z.</span>');
  }
  if (gt === 'zincir') {
    const o = DTR.zincirOlcu(p.zn || '08B', p.gz);
    return disliTurHtml(p) + kutu(`Zincir ${esc(p.zn || '08B')}: hatve ${f(o.p, 3)} · makara Ø${f(o.d1)} · iç genişlik ${f(o.b1)}.<br>Bölüm dairesi Ø${f(o.d)} · dış çap Ø${f(o.da)} (en çok) · diş dibi Ø${f(o.df)} · yuva yarıçapı ${f(o.ri, 3)} · diş genişliği ${f(o.bf)} (ISO 606).`) +
      kutu('<span style="color:#94a3b8">Yuva ve çaplar ISO 606 formülleriyle; diş yanı yaklaşık eğri. İki dişli arası zincir boyu ve oran için Hareket → Mekanizma → Kasnak / zincir.</span>');
  }
  const d = gearDims(p.gm, p.gz);
  return disliTurHtml(p) + `<div class="lbl" style="flex:1 0 100%;line-height:1.5">Bölüm dairesi Ø${fmtNum(d.dp, 2)} · dış çap Ø${fmtNum(d.da, 2)} · diş dibi Ø${fmtNum(d.df, 2)} · adım ${fmtNum(d.pitch, 2)} mm · basınç açısı 20° (evolvent). İki dişli arası eksen mesafesi = m·(z₁+z₂)/2.</div>` +
    `<label class="f"><span>Eş dişlinin diş sayısı</span><input type="number" step="1" min="6" data-mc="pairz" value="${esc(mechForm.pairz || p.gz * 2)}"></label>` +
    `<button data-act="mc-gearpair">⚙ Eş dişliyi ekle (doğru mesafede, dişler kavraşır)</button>` +
    (p.gz < 17 ? '<div class="lbl" style="flex:1 0 100%;color:#fbbf24">⚠ 17\'den az dişte gerçek imalatta diş dibi oyulması (alttan kesilme) olur; profil düzeltmesi gerekir.</div>' : '') +
    disliHesapHtml(p);
}
// Dişli atölye hesapları: kırık dişliden modül bulma ve güç / dayanım (disli-hesap.js)
const dhForm = { z: '', da: '', df: '', a: '', az2: '', n1: '', P: '' };
function dhField(k, l, ph, step = 'any') { return `<label class="f"><span>${l}</span><input type="number" inputmode="decimal" step="${step}" data-dh="${k}" value="${esc(dhForm[k])}" placeholder="${esc(ph)}"></label>`; }
function disliHesapHtml(p) {
  return '<div class="lbl h" style="flex:1 0 100%">🔧 Kırık / bilinmeyen dişliden ölç</div>' +
    '<div class="lbl" style="flex:1 0 100%">Dişleri say, kumpasla dış çapı ölç (iki karşı diş ucu arası). Dış çap ölçülemiyorsa diş dibi çapını ya da eş dişliyle eksen mesafesini gir.</div>' +
    dhField('z', 'Sayılan diş sayısı', String(p.gz), 1) + dhField('da', 'Ölçülen dış çap (mm)', 'ör. 168') +
    dhField('df', 'ya da diş dibi çapı (mm)', 'isteğe bağlı') + dhField('a', 'ya da eksen mesafesi (mm)', 'isteğe bağlı') + dhField('az2', 'eş dişlinin diş sayısı', 'eksen mesafesiyle', 1) +
    '<div id="dh-bul" class="lbl" style="flex:1 0 100%;line-height:1.55">' + dhBulHtml(p) + '</div>' +
    '<div class="lbl h" style="flex:1 0 100%">⚡ Güç, tork ve diş dayanımı</div>' +
    dhField('n1', 'Motor devri (d/dk)', 'ör. 1450') + dhField('P', 'Motor gücü (kW)', 'ör. 5,5') +
    '<div id="dh-guc" class="lbl" style="flex:1 0 100%;line-height:1.55">' + dhGucHtml(p) + '</div>';
}
function dhBulHtml(p) {
  const r = DH.moduldenBul({ z: dhForm.z || p.gz, da: dhForm.da, df: dhForm.df, a: dhForm.a, z2: dhForm.az2 });
  if (!dhForm.da && !dhForm.df && !dhForm.a) return '<span style="color:#94a3b8">Ölçüyü girince modül burada çıkar.</span>';
  if (!r.ok) return '<span style="color:#fbbf24">⚠ ' + esc(r.hata) + '</span>';
  const o = r.oneri, f = (v, d = 2) => fmtNum(v, d).replace('.', ',');
  return `<b>${r.kaynak === 'dış çap' ? 'm = ' + f(+dhForm.da || 0) + ' / (' + r.z + ' + 2)' : r.kaynak === 'diş dibi çapı' ? 'm = ' + f(+dhForm.df || 0) + ' / (' + r.z + ' − 2,5)' : 'm = 2·' + f(+dhForm.a || 0) + ' / (' + r.z + ' + ' + (Math.round(Number(String(dhForm.az2).replace(',', '.'))) || 0) + ')'} = ${f(r.mHam, 3)}</b>` +
    `<br>Standart: <b style="color:#4ade80">${o.tur === 'inç' ? 'DP ' + o.dp + ' (m ' + f(o.m, 3) + ')' : 'modül ' + f(o.m, 3)}</b>` + (o.tur === 'metrik' ? ` · ISO 54 ${r.std.seri}. seri · ölçüyle fark %${f(r.std.fark, 1)}` : '') +
    `<br>Yeni dişli: ${r.z} diş · bölüm dairesi Ø${f(r.d)} · dış çap Ø${f(r.da)} · diş dibi Ø${f(r.df)}` +
    r.notlar.map((n) => '<br><span style="color:#fbbf24">⚠ ' + esc(n) + '</span>').join('') +
    `<br><button data-act="mc-dhkur" style="margin-top:6px">⚙ Bu dişliyi çiz (m ${f(o.m, 3)}, ${r.z} diş)</button>`;
}
function dhGucHtml(p) {
  const z2 = Math.round(Number(mechForm.pairz) || p.gz * 2);
  const r = DH.aktarim({ m: p.gm, z1: p.gz, z2, n1: dhForm.n1, P: dhForm.P, b: p.h, sy: (partMat(p) || {}).sy });
  if (!r.ok) return '';
  const f = (v, d = 2) => fmtNum(v, d).replace('.', ',');
  let h = `Eş dişli ${z2} diş · oran i = ${f(r.i, 3)} · eksen mesafesi <b>${f(r.a)} mm</b> · kavrama oranı <b style="color:${r.eps < 1.2 ? '#f87171' : '#4ade80'}">ε = ${f(r.eps)}</b>`;
  if (r.n2 != null) h += `<br>Çıkış devri <b>${f(r.n2, 1)} d/dk</b> · çevre hızı ${f(r.v)} m/s`;
  if (r.T1 != null) h += `<br>Motor torku <b>T₁ = ${f(r.T1)} N·m</b> · çıkış torku T₂ ≈ ${f(r.T2)} N·m (verim %${Math.round(r.eta * 100)}) · diş kuvveti ${f(r.Ft, 0)} N`;
  if (r.sigma != null) h += `<br>Diş dibi gerilmesi (Lewis, Y ${f(r.Y, 3)}, hız katsayısı ${f(r.Kv)}) <b>${f(r.sigma, 1)} MPa</b>` + (r.guvenlik != null ? ` · ${esc((partMat(p) || {}).name || '')} akmasına göre güvenlik <b style="color:${r.guvenlik < 1 ? '#f87171' : r.guvenlik < 2 ? '#fbbf24' : '#4ade80'}">${f(r.guvenlik)}</b>` : '') + ` <span style="color:#94a3b8">(diş genişliği = parça kalınlığı ${f(p.h, 1)} mm; ön boyutlandırma, kesin hesap ISO 6336)</span>`;
  else if (!dhForm.n1 || !dhForm.P) h += '<br><span style="color:#94a3b8">Devir ve gücü girince tork ve diş dayanımı çıkar.</span>';
  return h + r.notlar.map((n) => '<br><span style="color:#fbbf24">⚠ ' + esc(n) + '</span>').join('');
}
function dhInput(el) {
  dhForm[el.dataset.dh] = el.value;
  const p = hasSel() ? cur() : null;
  if (!p || !p.gear) return;
  const a = document.getElementById('dh-bul'), b = document.getElementById('dh-guc');
  if (a) a.innerHTML = dhBulHtml(p);
  if (b) b.innerHTML = dhGucHtml(p);
}
const mechForm = { t: 'gear', a: '', b: '', z1: '', z2: '', d1: '', d2: '', m: '', p: '', n: 1, k: 1, rev: false, pairz: '' };
const jointParts = () => parts.filter((q) => q.joint && (q.joint.type === 'hinge' || q.joint.type === 'slide'));
function addGearPair() {
  if (!needPart()) return;
  const g = cur();
  if (!g.gear) return;
  if (g.gt === 'helis' || g.gt === 'konik' || g.gt === 'vida') { ozelEsDisli(g); return; }
  const z2 = Math.max(6, Math.round(Number(mechForm.pairz) || g.gz * 2)), a = centerDistance(g.gm, g.gz, z2);
  const ry = (g.ry || 0) * RAD, dir = new THREE.Vector3(Math.cos(-ry), 0, Math.sin(-ry));
  // eş dişli: g'nin yerel +X yönünde; kavrama için çift diş sayısında yarım diş döndürülür
  const half = z2 % 2 === 0 ? 180 / z2 : 0;
  commit();
  const q = Object.assign(newPart(nextId++, 'box', 'add', null), { type: 'sketch', mode: 'extrude', plane: 'top', h: g.h, x: r4g(g.x + dir.x * a), y: g.y, z: r4g(g.z + dir.z * a), rx: g.rx || 0, ry: r4g((g.ry || 0) + half), rz: g.rz || 0, gear: true, gm: g.gm, gz: z2, gb: g.gb, mat: g.mat });
  regenGear(q); parts.push(q);
  let linked = false;
  if (g.parent != null && g.joint && g.joint.type === 'hinge') {
    const par = parts.find((x) => x.id === g.parent);
    if (par) {
      const pv = new THREE.Vector3(pos(q.x), pos(q.y), pos(q.z)).applyMatrix4(poseM(par).invert());
      q.parent = par.id; q.joint = { type: 'hinge', axis: g.joint.axis, pv: [r4g(pv.x), r4g(pv.y), r4g(pv.z)], val: 0 };
      mechData.cs.push({ id: Date.now(), t: 'gear', a: g.id, b: q.id, z1: g.gz, z2: z2 }); linked = true;
    }
  }
  selOff = null; sel = q.id; refreshAll(true);
  toast(linked ? 'Eş dişli eklendi ve dişli bağıntısı kuruldu: birini döndür, öteki kavrar' : 'Eş dişli eklendi (eksen mesafesi ' + fmtNum(a, 2) + ' mm). Döndürmek için ikisini de Bağ sekmesinde bir gövdeye menteşeyle bağla, sonra Hareket → Mekanizma\'dan dişli bağıntısı ekle.');
}
// helis (ters el, a = mₙ(z₁+z₂)/(2cos β)), konik (90°, ortak tepe), sonsuz vida çarkı (helis, β = γ, a = (d₁ + m·z₂)/2)
function ozelEsDisli(g) {
  const base = { type: 'sketch', mode: 'extrude', plane: 'top', rx: 0, ry: 0, rz: 0, gear: true, mat: g.mat, gb: g.gb };
  let q;
  commit();
  if (g.gt === 'helis') {
    const z2 = Math.max(6, Math.round(Number(mechForm.pairz) || g.gz * 2));
    const o1 = DTR.helisOlcu(g.gm, g.gz, g.gbeta), o2 = DTR.helisOlcu(g.gm, z2, g.gbeta), a = (o1.d + o2.d) / 2;
    q = Object.assign(newPart(nextId++, 'box', 'add', null), base, { gt: 'helis', gm: g.gm, gz: z2, gbeta: -pos(g.gbeta), h: g.h, x: r4g(pos(g.x) + a), y: g.y, z: g.z, ry: z2 % 2 === 0 ? r4g(180 / z2) : 0 });
    toast('Eş helis dişli eklendi (ters el) · eksen mesafesi ' + fmtNum(a, 2) + ' mm');
  } else if (g.gt === 'konik') {
    const o1 = DTR.konikOlcu(g.gm, g.gz, g.gz2, pos(g.gw)), o2 = DTR.konikOlcu(g.gm, g.gz2, g.gz, pos(g.gw));
    const tepeY = pos(g.y) + o1.R * Math.cos(o1.delta * RAD);
    q = Object.assign(newPart(nextId++, 'box', 'add', null), base, { gt: 'konik', gm: g.gm, gz: g.gz2, gz2: g.gz, gw: o1.b, x: r4g(pos(g.x) + o2.R * Math.cos(o2.delta * RAD)), y: r4g(tepeY), z: g.z, rz: 90 });
    toast('Eş konik dişli eklendi: eksenler 90°, bölüm konilerinin tepesi ortak');
  } else {
    const z2 = Math.max(10, Math.round(Number(mechForm.pairz) || 40)), o = DTR.vidaOlcu(g.gm, g.gz1, g.gd1);
    const a = (g.gd1 + g.gm * z2) / 2, b2 = Math.round(Math.min(0.75 * o.da, clamp(g.h)));
    const mn = g.gm * Math.cos(o.gama * RAD);   // çarkın alın modülü = vidanın eksenel modülü
    q = Object.assign(newPart(nextId++, 'box', 'add', null), base, { gt: 'helis', gm: r4g(mn), gz: z2, gbeta: r4g(o.gama), h: b2, gb: 0, x: r4g(pos(g.x) + a), y: r4g(pos(g.y) + clamp(g.h) / 2), z: r4g(pos(g.z) - b2 / 2), rx: 90 });
    toast('Sonsuz vida çarkı eklendi · ' + z2 + ' diş · oran 1:' + fmtNum(z2 / g.gz1, 2) + ' · eksen mesafesi ' + fmtNum(a, 2) + ' mm');
  }
  regenGear(q); parts.push(q);
  selOff = null; sel = q.id; refreshAll(true); scheduleSave();
}
function mechPanel() {
  const J = jointParts(), nm = (id) => { const q = parts.find((x) => x.id === id); return q ? partName(q, parts.indexOf(q)) : '?'; };
  const typ = (q) => (q.joint.type === 'hinge' ? 'döner' : 'kayar');
  let h = '<div class="lbl h">⚙ Mekanizma: bağıntılar</div>';
  if (J.length < 2) return h + '<div class="lbl" style="flex:1 0 100%">Bağıntı için en az iki eklem gerekir (Bağ sekmesinde menteşe / kayar). Dişli için şekil çubuğundaki <b>⚙ Dişli</b> ile dişli ekle, Ölçü sekmesinde "Eş dişliyi ekle".</div>';
  for (const [i, c] of mechData.cs.entries()) {
    const k = couplingK(c), A = parts.find((x) => x.id === c.a), B = parts.find((x) => x.id === c.b);
    const unitA = A && A.joint && A.joint.type === 'slide' ? 'mm' : '°', unitB = B && B.joint && B.joint.type === 'slide' ? 'mm' : '°';
    h += `<div style="flex:1 0 100%;display:flex;gap:6px;align-items:center;background:#111a2e;border:1px solid #1e293b;border-radius:10px;padding:7px 9px;font-size:13.5px"><span style="flex:1"><b>${esc(COUPLINGS[c.t].name)}</b>: ${esc(nm(c.a))} → ${esc(nm(c.b))}<br><span style="color:#94a3b8">1 ${unitA} → ${fmtNum(k, 4)} ${unitB}${c.t === 'gear' || c.t === 'igear' ? ' · z ' + esc(c.z1) + ' / ' + esc(c.z2) : ''}${!A || !B ? ' · ⚠ eklem yok' : ''}</span></span><button data-act="mc-del-${i}" class="danger" style="flex:0 0 auto;padding:8px 10px">Sil</button></div>`;
  }
  const F = mechForm, opts = (sel2, filt) => '<option value="">— seç —</option>' + J.filter(filt).map((q) => `<option value="${esc(q.id)}"${String(sel2) === String(q.id) ? ' selected' : ''}>${esc(partName(q, parts.indexOf(q)))} (${typ(q)})</option>`).join('');
  const T = COUPLINGS[F.t], fromOK = (q) => T.from === 'any' || q.joint.type === T.from, toOK = (q) => T.to === 'any' || q.joint.type === T.to;
  h += `<label class="f w2" style="flex:1 0 100%"><span>Yeni bağıntı türü</span><select data-mc="t">${Object.entries(COUPLINGS).map(([k, v]) => `<option value="${k}"${F.t === k ? ' selected' : ''}>${v.name}</option>`).join('')}</select></label>`;
  h += `<label class="f"><span>Sürücü (1)</span><select data-mc="a">${opts(F.a, fromOK)}</select></label><label class="f"><span>Sürülen (2)</span><select data-mc="b">${opts(F.b, toOK)}</select></label>`;
  const nf = (k, l, st = 'any') => `<label class="f"><span>${l}</span><input type="number" step="${st}" data-mc="${k}" value="${esc(F[k] ?? '')}"></label>`;
  if (F.t === 'gear' || F.t === 'igear') h += nf('z1', 'z₁ (sürücü diş)', 1) + nf('z2', 'z₂ (sürülen diş)', 1);
  if (F.t === 'belt') h += nf('d1', 'd₁ sürücü kasnak çapı') + nf('d2', 'd₂ sürülen kasnak çapı');
  if (F.t === 'rack') h += nf('m', 'Modül') + nf('z1', 'Pinyon diş sayısı', 1);
  if (F.t === 'screw') h += nf('p', 'Vida adımı (mm)') + nf('n', 'Ağız sayısı', 1);
  if (F.t === 'ratio') h += nf('k', 'Oran (Δ2 / Δ1)');
  h += btn((F.rev ? '☑' : '☐') + ' Ters yön', 'mc-rev', F.rev) + btn('+ Bağıntıyı ekle', 'mc-add');
  h += `<div class="lbl" style="flex:1 0 100%">${esc(T.note)} Sürücü dönünce / kayınca sürülen eklem bu oranla hareket eder (Bağ sekmesindeki kaydırıcıda da, oynatmada da). Sürülen eklemin kendi Baş / Son ayarı kullanılmaz.</div>`;
  // motor
  const H = J.filter((q) => q.joint.type === 'hinge'), M = mechData.motor || {};
  h += '<div class="lbl h">Motor (sürekli dönüş)</div>';
  if (!H.length) h += '<div class="lbl" style="flex:1 0 100%">Motor için döner (menteşe) eklem gerekir.</div>';
  else {
    h += `<label class="f"><span>Motor eklemi</span><select data-mc="motor">${'<option value="">— seç —</option>' + H.map((q) => `<option value="${esc(q.id)}"${M.id === q.id ? ' selected' : ''}>${esc(partName(q, parts.indexOf(q)))}</option>`).join('')}</select></label>` +
      `<label class="f"><span>Devir (d/dk, − ters)</span><input type="number" step="any" data-mc="rpm" value="${esc(M.rpm ?? 30)}"></label>`;
    h += (anim.playing && anim.motor ? btn('⏹ Durdur', 'an-stop', true) : btn('▶ Motorla çalıştır', 'an-motor')) + btn(anim.rec ? '⏺ Kaydediliyor…' : '🎬 Video (1 tur)', 'an-motor-rec', !!anim.rec);
    if (M.id && M.rpm) {
      const rows = [];
      const deg = rpmToDegPerSec(M.rpm), { deltas } = mechPropagate(mechData.cs.filter(couplingValid), M.id, deg);
      for (const [id, dd] of deltas) { const q = parts.find((x) => x.id === id); if (!q || !q.joint || id === M.id) continue; rows.push(esc(partName(q, parts.indexOf(q))) + ': ' + (q.joint.type === 'hinge' ? fmtNum(dd / 6, 2) + ' d/dk' : fmtNum(dd, 2) + ' mm/s')); }
      if (rows.length) h += `<div class="lbl" style="flex:1 0 100%">Motor ${fmtNum(M.rpm, 1)} d/dk iken: ${rows.join(' · ')}</div>`;
      if (Math.abs(deg) > 180) h += '<div class="lbl" style="flex:1 0 100%">Ekranda 30 d/dk\'ya yavaşlatılarak gösterilir (oranlar aynı kalır).</div>';
    }
  }
  // çarpışma
  h += '<div class="lbl h">Hareket sırasında çarpışma kontrolü</div>' + btn(mechCol.busy ? '⏳ Kontrol ediliyor… ' + mechCol.busy : '🔍 Çarpışmaları bul (bir tur)', 'mc-col', false, 'flex:1 0 100%');
  if (mechCol.res) {
    const R = mechCol.res;
    if (!R.hits.length) h += `<div class="lbl" style="flex:1 0 100%;color:#22c55e">🟢 ${R.frames} konumda kontrol edildi: hareket eden parçalar hiçbir parçaya çarpmıyor.</div>`;
    else R.hits.forEach((x, i) => { h += `<button data-act="mc-show-${i}" style="all:unset;box-sizing:border-box;flex:1 0 100%;background:#2a1010;border:1px solid #7f1d1d;border-radius:10px;padding:8px 10px;cursor:pointer;font-size:13.5px"><b style="color:#f87171">🔴 ${esc(x.a)} ↔ ${esc(x.b)}</b><br>${esc(x.at)} · en fazla ${fmtNum(x.depth, 2)} mm batma · ${x.n} konumda${x.atStart ? ' · başlangıçta da çakışıyor' : ''} <span style="color:#94a3b8">(dokun: o konumu göster)</span></button>`; });
    h += `<div class="lbl" style="flex:1 0 100%">${R.frames} konum, ${R.pairs} parça çifti denetlendi. Yalnızca birbirine giren hacimler sayılır; değen yüzeyler (dişlerin teması, mil–delik) çarpışma değildir.</div>`;
  }
  return h;
}
function mechInput(el) {
  const k = el.dataset.mc, v = el.value;
  if (k === 'motor') { mechData.motor = { ...(mechData.motor || { rpm: 30 }), id: v ? Number(v) : null }; scheduleSave(); renderPanel(); return; }
  if (k === 'rpm') { mechData.motor = { ...(mechData.motor || {}), rpm: Number(String(v).replace(',', '.')) || 0 }; scheduleSave(); if (el.type !== 'number' || document.activeElement !== el) renderPanel(); return; }
  mechForm[k] = k === 't' || k === 'a' || k === 'b' ? v : v;
  if (k === 'pairz') { const g = cur(), b = document.getElementById('dh-guc'); if (g && g.gear && b) b.innerHTML = dhGucHtml(g); }
  if (k === 't' || k === 'a' || k === 'b') {
    const A = parts.find((x) => String(x.id) === String(mechForm.a)), B = parts.find((x) => String(x.id) === String(mechForm.b));
    if (A && A.gear && !mechForm.z1) mechForm.z1 = A.gz; if (B && B.gear && !mechForm.z2) mechForm.z2 = B.gz;
    if (A && A.gear && !mechForm.m) mechForm.m = A.gm;
    if (k === 'a' && A && A.gear) { mechForm.z1 = A.gz; mechForm.m = A.gm; } if (k === 'b' && B && B.gear) mechForm.z2 = B.gz;
    renderPanel();
  }
}
function mechAct(act) {
  if (act === 'mc-gearpair') { addGearPair(); return; }
  if (act === 'mc-dhkur') {
    const p = cur();
    const r = DH.moduldenBul({ z: dhForm.z || (p && p.gz), da: dhForm.da, df: dhForm.df, a: dhForm.a, z2: dhForm.az2 });
    if (!r.ok) { toast(r.hata); return; }
    if (p && p.gear) { commit(); p.gm = r.oneri.m; p.gz = r.z; regenGear(p); refreshAll(true); scheduleSave(); }
    else addGear({ gm: r.oneri.m, gz: r.z });
    toast('Dişli çizildi: m ' + fmtNum(r.oneri.m, 3) + ', ' + r.z + ' diş. STEP / DXF ile tezgâha gönderebilirsin.');
    return;
  }
  if (act === 'mc-rev') { mechForm.rev = !mechForm.rev; renderPanel(); return; }
  if (act === 'mc-add') {
    const F = mechForm, a = Number(F.a), b = Number(F.b), num = (x) => Number(String(x).replace(',', '.'));
    if (!a || !b || a === b) { toast('Farklı iki eklem seç'); return; }
    const c = { id: Date.now(), t: F.t, a, b, z1: num(F.z1), z2: num(F.z2), d1: num(F.d1), d2: num(F.d2), m: num(F.m), p: num(F.p), n: num(F.n) || 1, k: num(F.k), rev: !!F.rev };
    if (!couplingValid(c)) { toast('Oran için gereken ölçüleri gir'); return; }
    const test = mechPropagate([...mechData.cs.filter(couplingValid), c], a, 1);
    if (test.conflict) { toast('Bu bağıntı mevcutlarla çelişiyor (kapalı döngü); eklenmedi'); return; }
    commit(); mechData.cs.push(c); scheduleSave(); renderPanel();
    // dişli eşleşme uyumu (modül, tür, helis yönü, konik eş, diş sayısı): bağıntı yine eklenir, uyumsuzluk bildirilir
    const DK = ['gear', 'igear', 'rack'].includes(c.t) ? disliUyumu(parts.find((q) => q.id === a), parts.find((q) => q.id === b), c) : [];
    const dh = DK.find((k) => k.duzey === 'hata');
    if (dh) muhendislikOlayi('disli_uyumsuz', { ilk: dh.metin, anahtar: 'bag:' + a + ':' + b + ':' + dh.metin });
    toast(DK.length ? 'Bağıntı eklendi · ⚠ ' + DK[0].metin : 'Bağıntı eklendi'); return;
  }
  let m = act.match(/^mc-del-(\d+)$/); if (m) { commit(); mechData.cs.splice(+m[1], 1); scheduleSave(); renderPanel(); return; }
  if (act === 'mc-col') { mechCollision(); return; }
  m = act.match(/^mc-show-(\d+)$/); if (m) { mechShow(+m[1]); return; }
}
// her parçanın kendi katısı: parça − sırada sonra gelen oyuklar (diğer parçalar düşülmez: çarpışma görünsün)
function collItems() {
  const B = lastBrushes.map(({ p, geo }) => { if (!geo.boundingBox) geo.computeBoundingBox(); return { p, geo, sub: parts.indexOf(p) > 0 && p.op === 'sub', box: geo.boundingBox }; });
  const keep = evaluator.useGroups; evaluator.useGroups = false;
  const out = [];
  try {
    B.forEach((b, i) => {
      if (b.sub) return;
      let tris;
      try {
        const cuts = B.slice(i + 1).filter((o) => o.sub && o.box.intersectsBox(b.box));
        if (!cuts.length) tris = geoTris(b.geo);
        else { let res = new Brush(b.geo.clone()); res.updateMatrixWorld(); for (const o of cuts) { const ob = new Brush(o.geo.clone()); ob.updateMatrixWorld(); const nx = evaluator.evaluate(res, ob, SUBTRACTION); res.geometry.dispose(); ob.geometry.dispose(); res = nx; res.updateMatrixWorld(); } tris = geoTris(res.geometry); res.geometry.dispose(); }
      } catch (e) { tris = geoTris(b.geo); }
      out.push({ id: b.p.id, name: partName(b.p, parts.indexOf(b.p)), tris, key: b.p.x + ',' + b.p.y + ',' + b.p.z + ',' + b.p.rx + ',' + b.p.ry + ',' + b.p.rz });
    });
  } finally { evaluator.useGroups = keep; }
  return out;
}
/* ---- ✂ Çakışanı tıraşla: seçili parçanın başka parçalara giren hacmini bul, istenirse seçili parçadan kes ---- */
const tiras = { id: null, rev: -1, liste: null };
function tirasHtml(p) {
  if (p.op === 'sub' && parts.indexOf(p) > 0) return '';
  let h = '<div class="lbl h" style="flex:1 0 100%">✂ Çakışanı tıraşla</div>' + btn('🔍 Bu parçaya giren parçaları bul', 'tr-bul');
  if (tiras.id === p.id && tiras.rev === rebuildCount && tiras.liste) {
    if (!tiras.liste.length) h += '<div class="lbl" style="flex:1 0 100%;color:#4ade80">✓ Bu parçaya giren parça yok (değen yüzeyler çakışma sayılmaz).</div>';
    else {
      tiras.liste.forEach((x, i) => { h += `<div class="lbl" style="flex:1 0 100%">${esc(x.ad)} · giriş derinliği ${fmtNum(x.derinlik, 2)} mm · ≈ ${fmtNum(x.hacim / 1000, 2)} cm³</div>` + btn('✂ ' + esc(x.ad) + ' kadarını kes', 'tr-kes-' + i); });
      if (tiras.liste.length > 1) h += btn('✂ Hepsini kes', 'tr-kes-hep');
    }
  }
  return h + '<div class="lbl" style="flex:1 0 100%;color:#94a3b8">Montajda üst üste binen yerde seçili parçanın taşan kısmı kesilir (öteki parça değişmez). Sonuç seçili parçanın yerine gelen tek bir katıdır; Geri al ile döner.</div>';
}
function tirasBul() {
  const p = cur(); if (!p) return;
  rebuild(false);
  const items = collItems().map((it) => ({ ...it, mesh: new CMesh(it.tris) }));
  const A = items.find((it) => it.id === p.id);
  if (!A) { toast('Parça modelde görünmüyor'); return; }
  const aile = new Set([p.id, ...parts.filter((q) => q.parent === p.id && q.aux).map((q) => q.id)]);
  const out = [];
  for (const B of items) {
    if (aile.has(B.id)) continue;
    const r = cInterference(A.mesh, B.mesh, [], { samples: 24000 });
    if (r.count > 0 && r.depth > 0.05) out.push({ id: B.id, ad: B.name, derinlik: r.depth, hacim: r.vol || 0 });
  }
  out.sort((a, b) => b.derinlik - a.derinlik);
  Object.assign(tiras, { id: p.id, rev: rebuildCount, liste: out });
  renderPanel();
  toast(out.length ? out.length + ' parça bu parçaya giriyor' : 'Çakışma yok');
}
// seçili parçanın katısı − seçilen parçaların katıları → yeni ağ parçası (aynı ad, renk, malzeme), eski parça silinir
function tirasKes(ids) {
  const p = cur(); if (!p || !ids.length) return;
  const B = new Map(lastBrushes.map(({ p: q, geo }) => [q.id, geo]));
  const kendi = collItems().find((it) => it.id === p.id);
  if (!kendi) return;
  const keep = evaluator.useGroups; evaluator.useGroups = false;
  let pos;
  try {
    const g0 = new THREE.BufferGeometry(); g0.setAttribute('position', new THREE.BufferAttribute(new Float32Array(kendi.tris), 3)); g0.computeVertexNormals();
    g0.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((kendi.tris.length / 3) * 2), 2));   // CSG ortak öznitelikleri ister
    let res = new Brush(g0); res.updateMatrixWorld();
    for (const id of ids) {
      const geo = B.get(id); if (!geo) continue;
      const ob = new Brush(geo.clone()); ob.updateMatrixWorld();
      const nx = evaluator.evaluate(res, ob, SUBTRACTION); res.geometry.dispose(); ob.geometry.dispose(); res = nx; res.updateMatrixWorld();
    }
    pos = geoTris(res.geometry); res.geometry.dispose();
  } finally { evaluator.useGroups = keep; }
  if (!pos || pos.length < 36) { toast('Kesim sonucu boş: parça tamamen öteki parçanın içinde'); return; }
  commit();
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], pos[i + k]); mx[k] = Math.max(mx[k], pos[i + k]); }
  const c = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2];
  const P = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) { P[i] = pos[i] - c[0]; P[i + 1] = pos[i + 1] - c[1]; P[i + 2] = pos[i + 2] - c[2]; }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  try { g = toCreasedNormals(g, 30 * RAD); } catch (e) { g.computeVertexNormals(); }
  const key = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  meshStore.set(key, packMesh(g.attributes.position.array, g.attributes.normal.array));
  const ad = (p.name || partName(p, parts.indexOf(p))).replace(/ \(tıraşlandı\)$/, '') + ' (tıraşlandı)';
  const m = { id: nextId++, type: 'mesh', op: 'add', ...DEFAULTS, x: r4g(c[0]), y: r4g(mn[1]), z: r4g(c[2]), h: r4g(mx[1] - mn[1]), mk: key, name: ad };
  for (const k of ['color', 'mat', 'parent', 'joint', 'aux']) if (p[k] != null) m[k] = JSON.parse(JSON.stringify(p[k]));
  const i = parts.indexOf(p);
  parts.splice(i, 1, m);
  for (const q of parts) if (q.parent === p.id) q.parent = m.id;
  cleanLinks(parts);
  selOff = null; sel = m.id; Object.assign(tiras, { id: null, liste: null });
  refreshAll(true); scheduleSave();
  toast(ad + ': ' + ids.length + ' parçanın girdiği hacim kesildi');
}
const mechCol = { busy: null, res: null, frames: [] };
const mechGroup = new THREE.Group(); scene.add(mechGroup);
function drawMechOverlay() { /* animasyon sırasında çarpışma kutusu gizlenir */ if (mechGroup.children.length && anim.playing) { mechGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); mechGroup.clear(); } }
async function mechCollision() {
  if (mechCol.busy) return;
  const M = mechData.motor, mc = M && M.id && parts.find((x) => x.id === M.id && x.joint);
  const ds = animDrivers().filter((d) => anim.cfg[d.key] && anim.cfg[d.key].on);
  if (!mc && !ds.length) { toast('Önce motor seç ya da Oynatma listesinde bir hareket aç'); return; }
  const snap = snapshot(), N = mc ? 36 : 24, start = mc ? mc.joint.val || 0 : 0;
  const setF = (i) => { if (mc) { setJointVal(mc, start + (360 * i) / N * Math.sign(M.rpm || 1)); rebuild(false); } else animApply(i / (N - 1)); };
  const pairs = new Map(); let base = null, meshCache = new Map(), npairs = 0;
  mechCol.res = null;
  try {
    for (let i = 0; i < N; i++) {
      mechCol.busy = (i + 1) + '/' + N; if (tab === 'anim') renderPanel();
      await new Promise((r) => setTimeout(r, 0));
      setF(i);
      const items = collItems().map((it) => { let m = meshCache.get(it.id + '|' + it.key); if (!m) { m = new CMesh(it.tris); meshCache.set(it.id + '|' + it.key, m); } return { ...it, mesh: m }; });
      if (!base) base = new Map(items.map((it) => [it.id, it.key]));
      for (let a = 0; a < items.length; a++) for (let b = a + 1; b < items.length; b++) {
        const A = items[a], B = items[b];
        if (base.get(A.id) === A.key && base.get(B.id) === B.key && i > 0) continue;   // ikisi de hareket etmedi
        if (i === 0) npairs++;
        const r = cInterference(A.mesh, B.mesh, [], { samples: 8000 });
        if (r.count > 0 && r.depth > 0.1) {
          const key = A.id + '-' + B.id, x = pairs.get(key) || { a: A.name, b: B.name, depth: 0, n: 0, frame: i, atStart: false, box: r.region };
          x.n++; if (r.depth > x.depth) { x.depth = r.depth; x.frame = i; x.box = r.region; } if (i === 0) x.atStart = true;
          pairs.set(key, x);
        }
      }
      if (meshCache.size > 400) meshCache = new Map();
    }
  } finally {
    restore(snap); mechCol.busy = null; refreshAll();
  }
  const hits = [...pairs.values()].sort((a, b) => b.depth - a.depth).map((x) => ({ ...x, at: mc ? 'motor ' + fmtNum((360 * x.frame) / N, 0) + '° konumunda' : 'hareketin %' + Math.round((x.frame / (N - 1)) * 100) + "'inde" }));
  mechCol.res = { hits, frames: N, pairs: npairs, N, motor: !!mc, start };
  { const o = mekanizmaCarpismaOlayi(mechCol.res); if (o) muhendislikOlayi(o.tur, o.veri); }
  if (tab === 'anim') renderPanel();
  toast(hits.length ? hits.length + ' çarpışma bulundu' : 'Çarpışma yok');
}
function mechShow(i) {
  const R = mechCol.res, x = R && R.hits[i];
  if (!x) return;
  commit();
  const M = mechData.motor, mc = M && parts.find((q) => q.id === M.id && q.joint);
  if (R.motor && mc) { setJointVal(mc, (mc.joint.val || 0) + (360 * x.frame) / R.N * Math.sign(M.rpm || 1)); rebuild(false); } else animApply(x.frame / (R.N - 1));
  mechGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); mechGroup.clear();
  if (x.box) { const bx = new THREE.Box3(new THREE.Vector3(...x.box.min), new THREE.Vector3(...x.box.max)).expandByScalar(1); const hlp = new THREE.Box3Helper(bx, 0xef4444); hlp.material.depthTest = false; hlp.renderOrder = 999; mechGroup.add(hlp); fit(bx.clone().expandByScalar(bx.getSize(new THREE.Vector3()).length() * 2 + 20)); }
  toast('Çarpışma konumu gösteriliyor (Geri al ile önceki duruma dön)');
}

/* ---- kalıcı eşleşmeler (mate) ---- */
// Her eşleşme hareket eden parçada (A) saklanır: { t, b (referans parça id), pa, na (A'nın yerel çerçevesinde yüz noktası / normali), pb, nb, v, flip }
let mateErr = 0;
const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
function rotAbout(A, q, c) {
  const D = new THREE.Matrix4().makeTranslation(c.x, c.y, c.z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(q)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
  carry(A, () => setPoseM(A, D.multiply(poseM(A))));
}
function shiftBy(A, d) { carry(A, () => { A.x = r4m(pos(A.x) + d.x); A.y = r4m(pos(A.y) + d.y); A.z = r4m(pos(A.z) + d.z); }); }
// tek eşleşmeyi bir adım uygula; dönüş: kalan hata
function mateStep(A, m) {
  const B = parts.find((x) => x.id === m.b);
  if (!B || B === A) return 0;
  const qA = partQuat(A), qB = partQuat(B);
  let err = 0;
  if (m.t === 'conc') {
    const up = new THREE.Vector3(0, 1, 0);
    let aA = up.clone().applyQuaternion(qA), aB = up.clone().applyQuaternion(qB);
    const oA = new THREE.Vector3(pos(A.x), pos(A.y), pos(A.z)), oB = new THREE.Vector3(pos(B.x), pos(B.y), pos(B.z));
    const tgt = aA.dot(aB) >= 0 ? aB : aB.clone().negate();
    const ang = aA.angleTo(tgt);
    if (ang > 1e-6) { rotAbout(A, new THREE.Quaternion().setFromUnitVectors(aA, tgt), oA); err = Math.max(err, ang * 10); }
    const oA2 = new THREE.Vector3(pos(A.x), pos(A.y), pos(A.z));
    const foot = oB.clone().addScaledVector(aB, oA2.clone().sub(oB).dot(aB));
    const d = foot.sub(oA2);
    if (d.length() > 1e-6) { shiftBy(A, d); err = Math.max(err, d.length()); }
    return err;
  }
  let nA = V3(m.na).applyQuaternion(qA).normalize();
  const nB = V3(m.nb).applyQuaternion(qB).normalize();
  let pA = V3(m.pa).applyMatrix4(poseM(A));
  const pB = V3(m.pb).applyMatrix4(poseM(B));
  // dönüş
  let target = null;
  if (m.t === 'coinc' || m.t === 'dist') target = m.flip ? nB.clone() : nB.clone().negate();
  else if (m.t === 'par') target = m.flip ? nB.clone() : (nA.dot(nB) >= 0 ? nB.clone() : nB.clone().negate());
  if (target) {
    const ang = nA.angleTo(target);
    if (ang > 1e-6) { rotAbout(A, new THREE.Quaternion().setFromUnitVectors(nA, target), pA); err = Math.max(err, ang * 10); }
  } else if (m.t === 'ang') {
    const want = Math.min(Math.max(pos(m.v), 0), 180) * RAD, cur = nA.angleTo(nB);
    let k = nA.clone().cross(nB);
    if (k.length() < 1e-9) { k = new THREE.Vector3(1, 0, 0).cross(nA); if (k.length() < 1e-6) k = new THREE.Vector3(0, 0, 1).cross(nA); }
    k.normalize();
    const phi = cur - want;
    if (Math.abs(phi) > 1e-6) { rotAbout(A, new THREE.Quaternion().setFromAxisAngle(k, phi), pA); err = Math.max(err, Math.abs(phi) * 10); }
    return err;
  }
  if (m.t === 'coinc' || m.t === 'dist') {
    pA = V3(m.pa).applyMatrix4(poseM(A));
    const gap = m.t === 'dist' ? pos(m.v) : 0;
    const off = pA.clone().sub(pB).dot(nB);
    const sgn = m.flip ? -1 : 1; // aynı yönde bakan yüzlerde mesafe karşı yöne ölçülür
    const delta = gap * sgn - off;
    if (Math.abs(delta) > 1e-6) { shiftBy(A, nB.clone().multiplyScalar(delta)); err = Math.max(err, Math.abs(delta)); }
  }
  return err;
}
// tüm eşleşmeleri yinelemeli çöz; bir şey hareket ettiyse true
function solveMates() {
  const list = [];
  for (const A of parts) if (A.mates && A.mates.length) for (const m of A.mates) list.push([A, m]);
  if (!list.length) { mateErr = 0; return false; }
  let moved = false, err = 0;
  for (let it = 0; it < 40; it++) {
    err = 0;
    for (const [A, m] of list) err = Math.max(err, mateStep(A, m));
    if (err > 1e-4) moved = true;
    if (err < 1e-4) break;
  }
  // son hata (bir tur daha ölç, değiştirmeden)
  mateErr = err;
  return moved;
}
function mateAdd() {
  if (!mate.a || !mate.b) { toast('Önce iki yüze dokun (1. hareket eden, 2. bağlanacağı).'); return; }
  const A = parts.find((q) => q.id === mate.a.id), B = parts.find((q) => q.id === mate.b.id);
  if (!A || !B) return;
  if (descendantsOf(parts, A.id).includes(B)) { toast('Referans parça, hareket eden parçanın alt parçası olamaz.'); return; }
  const invA = poseM(A).invert(), invB = poseM(B).invert();
  const qiA = partQuat(A).invert(), qiB = partQuat(B).invert();
  const pa = (cp.mcenter ? mate.a.center : mate.a.point).clone().applyMatrix4(invA), pb = (cp.mcenter ? mate.b.center : mate.b.point).clone().applyMatrix4(invB);
  const na = mate.a.normal.clone().applyQuaternion(qiA), nb = mate.b.normal.clone().applyQuaternion(qiB);
  const r = (v) => [v.x, v.y, v.z].map((x) => Math.round(x * 1e5) / 1e5);
  const m = { t: cp.mtype, b: B.id, pa: r(pa), na: r(na), pb: r(pb), nb: r(nb) };
  if (cp.mtype === 'dist') m.v = pos(cp.mval);
  if (cp.mtype === 'ang') m.v = pos(cp.mang);
  if (cp.mflip && ['coinc', 'dist', 'par'].includes(cp.mtype)) m.flip = true;
  commit();
  (A.mates = A.mates || []).push(m);
  mate.a = mate.b = null;
  disposeOverlay(faceGroup);
  selOff = null; sel = A.id;
  refreshAll();
  toast(mateErr > 1e-2 ? 'Eşleşme eklendi ama diğerleriyle çelişiyor' : 'Eşleşme eklendi');
}
function mateApply() {
  if (!mate.a || !mate.b) { toast('Önce iki yüz seç.'); return; }
  const A = parts.find((q) => q.id === mate.a.id);
  if (!A) { toast('Parça bulunamadı'); return; }
  const nA = mate.a.normal, nB = mate.b.normal;
  const pA = cp.mcenter ? mate.a.center : mate.a.point;
  const pB = cp.mcenter ? mate.b.center : mate.b.point;
  const q1 = new THREE.Quaternion().setFromUnitVectors(nA, nB.clone().negate());
  const q = new THREE.Quaternion().setFromAxisAngle(nB, pos(cp.mrot) * RAD).multiply(q1);
  const newQ = q.clone().multiply(partQuat(A));
  const np = pB.clone().add(new THREE.Vector3(pos(A.x), pos(A.y), pos(A.z)).sub(pA).applyQuaternion(q)).addScaledVector(nB, pos(cp.mgap));
  commit();
  const r4 = (v) => Math.round(v * 1e4) / 1e4 + 0;
  carry(A, () => {
    A.x = r4(np.x); A.y = r4(np.y); A.z = r4(np.z);
    [A.rx, A.ry, A.rz] = quatToEulerXYZ([newQ.x, newQ.y, newQ.z, newQ.w]);
  });
  selOff = null; sel = A.id;
  mate.a = mate.b = null;
  disposeOverlay(faceGroup);
  refreshAll();
  toast('Parça yüzü yüze birleştirildi');
}

/* ---- teknik resim: ön / yan / üst / izometrik (ya da kesit), ölçü, delik ölçüsü, gizli çizgi, PNG + PDF ---- */
let sheetCut = false; // sağ alttaki kutuda izometrik yerine kesit görünüşü
// Görünüş çizgileri: modelin keskin + siluet kenarları, bakan gözden ışın atılarak görünen / gizli diye ayrılır.
// Dönüş: { vis:[[x1,y1,x2,y2],...], hid:[...] } (kağıt koordinatı) ya da çok ayrıntılıysa null
function viewLines(bvh, view, bbo, box, s, eps, piece = 3, aux = null) {
  const dir = aux ? aux.dir : VIEW_TO_VIEWER[view];
  const segs = viewEdges(lastClean.attributes.position.array, dir);
  const dv = new THREE.Vector3(...dir).normalize();
  let pieces = 0;
  const cnt = segs.map((e) => { const n = Math.max(1, Math.ceil(Math.hypot(e[3] - e[0], e[4] - e[1], e[5] - e[2]) * s / piece)); pieces += n; return n; });
  if (pieces > 40000) return null;
  const ray = new THREE.Ray(new THREE.Vector3(), dv);
  const vis = [], hid = [];
  segs.forEach((e, i) => {
    const n = cnt[i];
    const at = (t) => {const p=[e[0] + (e[3] - e[0]) * t, e[1] + (e[4] - e[1]) * t, e[2] + (e[5] - e[2]) * t];return aux?auxProject(p,aux):sheetProject(view,p,bbo,box,s);};
    let run = -1, start = 0;
    const flush = (k0, k1, h) => { const A = at(k0 / n), B = at(k1 / n); (h ? hid : vis).push([A[0], A[1], B[0], B[1]]); };
    for (let k = 0; k < n; k++) {
      const tm = (k + 0.5) / n;
      ray.origin.set(e[0] + (e[3] - e[0]) * tm + dv.x * eps, e[1] + (e[4] - e[1]) * tm + dv.y * eps, e[2] + (e[5] - e[2]) * tm + dv.z * eps);
      // bakış yönüne paralel (kenarın kendi duvarı gibi) yüzeye sürtünerek değen ışın örtme sayılmaz
      const h = bvh.raycast(ray, THREE.DoubleSide).some((x) => x.face && Math.abs(x.face.normal.dot(dv)) > 1e-3 && !onTriEdge(bvh, x, eps * 0.01)) ? 1 : 0;
      if (run < 0) { run = h; start = k; } else if (h !== run) { flush(start, k, run); run = h; start = k; }
    }
    flush(start, n, run);
  });
  return cleanViewLines(vis, hid, Math.max(0.05, 0.1 * s));
}
// ışın üçgene tam kenarından değdiyse (ör. cep tabanından yukarı giden ışın üst yüzün cep ağzındaki kenarına) örtme sayılmaz
const _tA = new THREE.Vector3(), _tB = new THREE.Vector3(), _tC = new THREE.Vector3(), _tL = new THREE.Line3(), _tP = new THREE.Vector3();
function onTriEdge(bvh, x, tol) {
  const P = bvh.geometry.attributes.position, f = x.face;
  _tA.fromBufferAttribute(P, f.a); _tB.fromBufferAttribute(P, f.b); _tC.fromBufferAttribute(P, f.c);
  for (const [u, v] of [[_tA, _tB], [_tB, _tC], [_tC, _tA]]) {
    _tL.set(u, v); _tL.closestPointToPoint(x.point, true, _tP);
    if (_tP.distanceTo(x.point) <= tol) return true;
  }
  return false;
}
function makeBvh() {
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(lastClean.attributes.position.array), 3));
  return new MeshBVH(pg);
}
const bboxObj = (bb) => ({ min: [bb.min.x, bb.min.y, bb.min.z], max: [bb.max.x, bb.max.y, bb.max.z] });
// Görünen ve gizli kenarlar; gizliler kesik çizgi deseni aksın diye uç uca bağlı çok noktalı çizgiler olarak
function hiddenLines(bvh, view, bb, box, s, eps) {
  const r = viewLines(bvh, view, bboxObj(bb), box, s, eps);
  return r ? { vis: r.vis, hid: chainPolylines(r.hid) } : null;
}

function makeSheet(cut) {
  if (!lastClean || !lastClean.boundingBox) { toast('Önce bir model olmalı'); return; }
  const cv = sheetCanvas(cut);
  if (cv) showSheet(cv, sheetCut);
}
// teknik resim tuvali (ekranda göstermeden; proje raporu da kullanır)
function sheetCanvas(cut, vectorOnly = false, sectionFull = false, pageOnly = false) {
  if (!lastClean || !lastClean.boundingBox) return null;
  if (vectorOnly && typeof cut!=='boolean') throw new Error('Kesit modu belirtilmeli');
  if (typeof cut === 'boolean' && !vectorOnly) sheetCut = cut;
  const cutMode = vectorOnly ? cut : sheetCut;
  const bb = lastClean.boundingBox;
  const size = bb.getSize(new THREE.Vector3()), ctr = bb.getCenter(new THREE.Vector3());
  const L = resimYerlesim(size.x, size.y, size.z, drawCfg.kagit, drawCfg.yon, drawCfg.antet);
  const K = vectorOnly ? 6 : resimPikselOlcegi(L.sheet.w,L.sheet.h); // vektörde fiziksel çizgi kalınlığı sabit; rasterde tuval sınırı
  // parça listesi ve delik tablosu izometrik alanın altına yerleşir; izometrik görünüş küçülür (en az 35 mm kalır)
  const numT = (v) => fmtNum(toUnit(v, settings.unit), 2).replace('.', ',');
  const matName = (q) => (partMat(q) || {}).name || '';
  const bomAll = TK.resimParcaListesi(parts, (q) => (q.std && q.std.yazi ? q.std.yazi : partDims(q, numT)), matName);
  const bom = drawCfg.bom && bomAll.length >= 2 ? bomAll : [];   // tek parçalı resimde liste yerine antette malzeme yazılır
  const dtab = drawCfg.delik ? TK.delikTablosu(parts, numT) : [];
  const RH = 4.6, TH = 10.4;   // satır yüksekliği; başlık + sütun adları
  const tables = [];
  const tx0 = L.iso.x + 2, tw0 = Math.max(40, L.sheet.w - 10 - 2 - tx0);
  const plan = (rows, room) => {   // sığan satır sayısı ve yükseklik; sığmayanlar için "… N satır daha" satırı
    if (!rows.length || room < TH + RH) return null;
    const shown = rows.length <= Math.floor((room - TH) / RH) ? rows.length : Math.max(1, Math.floor((room - TH - RH) / RH));
    return { shown, h: TH + shown * RH + (shown < rows.length ? RH : 0) };
  };
  const room0 = Math.max(0, L.iso.h - 35);
  let tabH = 0;
  if (bom.length && dtab.length && tw0 >= 150) {   // geniş alanda yan yana
    const a1 = plan(bom, room0), a2 = plan(dtab, room0);
    const wb = tw0 * 0.6 - 2;
    if (a1) tables.push({ kind: 'bom', rows: bom, ...a1, x: tx0, w: wb });
    if (a2) tables.push({ kind: 'delik', rows: dtab, ...a2, x: tx0 + wb + 4, w: tw0 - wb - 4 });
    tabH = Math.max(0, ...tables.map((t) => t.h)) + (tables.length ? 3 : 0);
    tables.forEach((t) => { t.dy = 0; });
  } else {
    let room = room0, dy = 0;
    for (const [kind, rows] of [['bom', bom], ['delik', dtab]]) {
      const a1 = plan(rows, room);
      if (!a1) continue;
      tables.push({ kind, rows, ...a1, x: tx0, w: tw0, dy });
      dy += a1.h + 3; room -= a1.h + 3;
    }
    tabH = dy;
  }
  const tabY = L.iso.y + L.iso.h - tabH;
  if (tabH) L.iso.h -= tabH;
  sheetInfo = { tol: drawCfg.tol, ra: drawCfg.ra, bom: bom.map((r) => ({ ...r })), delik: dtab.map((r) => ({ ...r })), holes: [], tables: tables.map((t) => ({ kind: t.kind, shown: t.shown, rows: t.rows.length })) };
  const cv = vectorOnly ? null : document.createElement('canvas');
  if(cv){cv.width=Math.round(L.sheet.w*K);cv.height=Math.round(L.sheet.h*K);cv.resimKagit={...L.sheet};}
  const g = vectorOnly ? vectorSheet(L.sheet.w,L.sheet.h,K) : cv.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, L.sheet.w*K, L.sheet.h*K);
  const mm = (v) => v * K;

  // Kesit seçimi pafta ayarından veya etkin model kesitinden; diğer görünüşler tam modeldir.
  const sec = cutMode ? cutPlan(bboxObj(bb), L, drawCfg, section) : null;
  sheetInfo.cut = sec ? {axis:sec.axis,pos:sec.pos,flip:sec.flip,w:sec.w,h:sec.h,scale:sec.scale,marker:sec.marker,angle:sec.angle,plane:sec.plane,pos2:sec.pos2,split:sec.split,strips:sec.strips} : null;
  if (cutMode && !sec) toast('Kesit bu modele veya pafta alanına sığmıyor');
  const detail=!cutMode&&drawCfg.detailView!=='off'?detailPlan(L,drawCfg):null;
  sheetInfo.detail=detail?{...detail,drawn:false,visibleCount:0,hiddenCount:0}:null;
  const aux=!cutMode&&drawCfg.detailView==='off'&&drawCfg.auxOn?auxPlan(bboxObj(bb),L,drawCfg):null;
  sheetInfo.aux=aux?{...aux,drawn:false,visibleCount:0,hiddenCount:0}:null;
  if(!cutMode&&drawCfg.detailView==='off'&&drawCfg.auxOn&&!aux)toast('Yardımcı görünüş paftaya sığmıyor');
  if(!cutMode&&drawCfg.detailView!=='off'&&!detail)toast('Detay paftaya sığmıyor; yarıçapı, merkezi veya büyütmeyi değiştir');
  const isoVector=vectorOnly&&!cutMode&&!detail&&!aux?auxPlan(bboxObj(bb),L,{auxOn:true,auxAz:45,auxEl:35.264389682754654}):null;
  const isoInfo={drawn:false,visibleCount:0,hiddenCount:0};
  if(vectorOnly&&cutMode){
    if(!sec||(!sectionFull&&sec.axis==='step'))throw new Error('Bu kesit yüzeyi vektör olarak desteklenmiyor');
  }else if(vectorOnly){
    if(drawCfg.detailView!=='off'&&!detail)throw new Error('Detay paftaya sığmıyor');
    if(drawCfg.detailView==='off'&&drawCfg.auxOn&&!aux)throw new Error('Yardımcı görünüş paftaya sığmıyor');
    if(!detail&&!aux&&!isoVector)throw new Error('İzometrik görünüş paftaya sığmıyor');
  }
  // Vektör dışa aktarımında hiçbir WebGL görüntüsü çizilmez, kamera ve 3B kesit durumu değişmez.
  if (!vectorOnly) {
  const keepSec = { on: section.on, axis: section.axis, pos: section.pos, flip: section.flip };

  const saved = {
    pos: camera.position.clone(), quat: camera.quaternion.clone(), up: camera.up.clone(),
    fov: camera.fov, near: camera.near, far: camera.far, aspect: camera.aspect, pr: renderer.getPixelRatio(),
    color: edgeMat.uniforms.uColor.value.clone(),
  };
  const R = size.length() / 2;
  const shot = (box, dir, up, ppm, hatch) => {
    const pad = 4;
    const VW = Math.max(16, Math.round(box.w * K + 2 * pad)), VH = Math.max(16, Math.round(box.h * K + 2 * pad));
    renderer.setPixelRatio(1);
    renderer.setSize(VW, VH, false);
    rt.setSize(VW, VH);
    edgeMat.uniforms.uTexel.value.set(1 / VW, 1 / VH);
    camera.fov = 1.5; camera.aspect = VW / VH;
    const dist = (VH / (2 * ppm)) / Math.tan(camera.fov * RAD / 2);
    camera.position.copy(ctr).addScaledVector(dir.clone().normalize(), dist);
    camera.up.copy(up);
    camera.lookAt(ctr);
    camera.near = Math.max(dist - R - 10, 1); camera.far = dist + R + 10;
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    renderer.setRenderTarget(null);
    renderer.setClearColor(0xffffff, 1);
    renderer.clear();
    drawEdges();
    g.drawImage(renderer.domElement, 0, 0, VW, VH, box.x * K - pad, box.y * K - pad, VW, VH);
    if (!hatch) return;
    // kesilen yüzey: kesit düzleminden görünen iç (arka) yüzler = kesit alanı; 45° taramayla doldurulur
    const tmp = new THREE.Scene();
    const cm = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide });
    cm.clippingPlanes = [secPlane];
    tmp.add(new THREE.Mesh(lastClean, cm));
    renderer.setRenderTarget(null);
    renderer.setClearColor(0xffffff, 1);
    renderer.clear();
    renderer.render(tmp, camera);
    const mk = document.createElement('canvas'); mk.width = VW; mk.height = VH;
    const mg = mk.getContext('2d');
    mg.drawImage(renderer.domElement, 0, 0, VW, VH, 0, 0, VW, VH);
    const id = mg.getImageData(0, 0, VW, VH), px = id.data;
    for (let i = 0; i < px.length; i += 4) { const dark = px[i] < 128; px[i] = px[i + 1] = px[i + 2] = 0; px[i + 3] = dark ? 255 : 0; }
    mg.putImageData(id, 0, 0);
    const hc = document.createElement('canvas'); hc.width = VW; hc.height = VH;
    const hg = hc.getContext('2d');
    hg.strokeStyle = '#555'; hg.lineWidth = 1.2;
    const sp = mm(2.6);
    for (let k = -VH; k < VW + VH; k += sp) { hg.beginPath(); hg.moveTo(k, VH); hg.lineTo(k + VH, 0); hg.stroke(); }
    hg.globalCompositeOperation = 'destination-in';
    hg.drawImage(mk, 0, 0);
    g.save(); g.globalCompositeOperation = 'multiply'; g.drawImage(hc, box.x * K - pad, box.y * K - pad); g.restore();
    cm.dispose();
  };
  const thVis = threadLines ? threadLines.visible : false, tsVis = threadShells ? threadShells.visible : false;
  if (threadLines) threadLines.visible = false;
  if (threadShells) threadShells.visible = false;   // resimde dişler ISO 6410 çizgileriyle ayrıca çizilir
  try {
    edgeMat.uniforms.uColor.value.set(0x111111);
    const ppm = L.scale * K;
    if (section.on) { section.on = false; applySection(); }
    shot(L.front, new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), ppm);
    shot(L.side, new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), ppm);
    shot(L.top, new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1), ppm);
    if (sec) {
      section.on = true; section.axis = sec.axis; section.pos = sec.pos; section.flip = sec.flip;
      if (sec.strips) {
        // Aynı kamera ve pafta ölçeğinde iki gerçek kesme düzlemi. Her geçiş yalnız kendi ekran şeridine yazılır.
        // Mevcut raster perspektif yaklaşımı korunur; tam B-Rep/vectör kesit değildir.
        const b=sec.box, pad=4, splitPx=Math.round((b.x+b.w*sec.strips[0].to)*K);
        const left=Math.floor(b.x*K-pad),right=Math.ceil((b.x+b.w)*K+pad);
        for (const [i,strip] of sec.strips.entries()) {
          const x0=i===0?left:splitPx,x1=i===0?splitPx:right;
          section.pos=strip.pos;
          applySection(strip.plane);
          g.save();
          try {
            g.beginPath();g.rect(x0,Math.floor(b.y*K-pad),x1-x0,Math.ceil(b.h*K+2*pad+2));g.clip();
            shot(b,new THREE.Vector3(...sec.dir),new THREE.Vector3(...sec.up),sec.scale*K,true);
          } finally {g.restore();}
        }
      } else {
        applySection(sec.plane);
        shot(sec.box, new THREE.Vector3(...sec.dir), new THREE.Vector3(...sec.up), sec.scale * K, true);
      }
    } else if (!detail && !aux) {
      const ippm = Math.min(L.iso.w, L.iso.h) * K / (2 * R * 1.15);
      shot(L.iso, new THREE.Vector3(1, 0.8, 1), new THREE.Vector3(0, 1, 0), ippm);
    }
  } finally {
    if (threadLines) threadLines.visible = thVis;
    if (threadShells) threadShells.visible = tsVis;
    if (sec || keepSec.on) { section.on = keepSec.on; section.axis = keepSec.axis; section.pos = keepSec.pos; section.flip = keepSec.flip; applySection(); }
    edgeMat.uniforms.uColor.value.copy(saved.color);
    camera.position.copy(saved.pos); camera.up.copy(saved.up); camera.quaternion.copy(saved.quat);
    camera.fov = saved.fov; camera.near = saved.near; camera.far = saved.far; camera.aspect = saved.aspect;
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    renderer.setPixelRatio(saved.pr);
    resize();
  }
  }

  // --- 2B: çerçeve, ölçü çizgileri, yazılar ---
  const num = (v) => fmtNum(toUnit(v, settings.unit), 2).replace('.', ',');   // Türkçe ondalık virgül
  g.strokeStyle = '#111'; g.fillStyle = '#111'; g.lineWidth = 2;
  g.strokeRect(mm(10), mm(10), mm(L.sheet.w - 20), mm(L.sheet.h - 20));
  const tb = L.titleBlock;
  g.strokeRect(mm(tb.x), mm(tb.y), mm(tb.w), mm(tb.h));
  const font = (mmSize, bold) => { g.font = (bold ? 'bold ' : '') + Math.round(mm(mmSize)) + 'px system-ui, Arial, sans-serif'; };
  font(5, true); g.textBaseline = 'middle';
  g.textAlign = 'left'; g.fillText(projName || 'model', mm(tb.x + 4), mm(tb.y + 7), mm(tb.w * 0.36));
  font(3.4, false);
  g.fillText('Ölçek: ' + scaleLabel(L.scale) + '   Birim: ' + settings.unit + '   Üçüncü açı', mm(tb.x + 4), mm(tb.y + 15), mm(tb.w * 0.36));
  g.textAlign = 'right';
  g.fillText(new Date().toLocaleDateString('tr-TR') + '   Çizim Atölyesi', mm(tb.x + tb.w - 4), mm(tb.y + 15), mm(tb.w * 0.26));
  g.fillText('Genel ölçü: ' + num(size.x) + ' × ' + num(size.z) + ' × ' + num(size.y), mm(tb.x + tb.w - 4), mm(tb.y + 7), mm(tb.w * 0.26));
  g.lineWidth = 1.2;
  const arrow = (x, y, dx, dy) => {
    const a = mm(2.2), b = mm(0.8);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - dx * a - dy * b, y - dy * a + dx * b); g.lineTo(x - dx * a + dy * b, y - dy * a - dx * b); g.closePath(); g.fill();
  };
  const hdim = (x1, x2, yBox, off, v) => {           // yatay ölçü: yBox'tan off kadar aşağıda
    const y = yBox + off;
    g.beginPath(); g.moveTo(mm(x1), mm(yBox + 1.5)); g.lineTo(mm(x1), mm(y + 1.5)); g.moveTo(mm(x2), mm(yBox + 1.5)); g.lineTo(mm(x2), mm(y + 1.5));
    g.moveTo(mm(x1), mm(y)); g.lineTo(mm(x2), mm(y)); g.stroke();
    arrow(mm(x1), mm(y), -1, 0); arrow(mm(x2), mm(y), 1, 0);
    font(3.4, false); g.textAlign = 'center'; g.fillText(num(v), mm((x1 + x2) / 2), mm(y - 2.2));
  };
  const vdim = (y1, y2, xBox, off, v) => {           // dikey ölçü: xBox'tan off kadar sağda (negatif = solda)
    const x = xBox + off, sg = off < 0 ? -1 : 1;
    g.beginPath(); g.moveTo(mm(xBox + sg * 1.5), mm(y1)); g.lineTo(mm(x + sg * 1.5), mm(y1)); g.moveTo(mm(xBox + sg * 1.5), mm(y2)); g.lineTo(mm(x + sg * 1.5), mm(y2));
    g.moveTo(mm(x), mm(y1)); g.lineTo(mm(x), mm(y2)); g.stroke();
    arrow(mm(x), mm(y1), 0, -1); arrow(mm(x), mm(y2), 0, 1);
    g.save(); g.translate(mm(x - 2.2), mm((y1 + y2) / 2)); g.rotate(-Math.PI / 2); font(3.4, false); g.textAlign = 'center'; g.fillText(num(v), 0, 0); g.restore();
  };
  const f = L.front, sd = L.side, tp = L.top;
  hdim(f.x, f.x + f.w, f.y + f.h, 7, size.x);
  vdim(f.y, f.y + f.h, f.x, -7, size.y);
  vdim(tp.y, tp.y + tp.h, tp.x + tp.w, 7, size.z);
  hdim(sd.x, sd.x + sd.w, sd.y + sd.h, 7, size.z);
  font(3.2, true); g.textAlign = 'left';
  g.fillText('Önden', mm(f.x), mm(f.y - 1)); g.fillText('Sağdan', mm(sd.x), mm(sd.y - 1));
  g.fillText('Üstten', mm(tp.x), mm(tp.y - 1));
  if (sec) {
    const sb = sec.box;
    g.fillText((vectorOnly&&!sectionFull?'A-A kesit yüzeyi (ölçek ':'A-A kesiti (ölçek ') + scaleLabel(sec.scale) + ')', mm(sb.x), mm(L.iso.y - 1), mm(L.iso.w));
    // Eğik görünüş kutusu tüm modelin izdüşümüdür; kesit yüzeyinin gerçek genişliği olarak ölçülendirme.
    if (!vectorOnly && sec.axis !== 'oblique') {
      hdim(sb.x, sb.x + sb.w, sb.y + sb.h, 7, sec.w);
      vdim(sb.y, sb.y + sb.h, sb.x, -7, sec.h);
    }
    const m = sec.marker, [dx,dy] = m.arrow;
    g.save();
    g.lineWidth = 1.6; g.setLineDash([mm(8), mm(1.5), mm(1.5), mm(1.5)]);
    g.beginPath(); g.moveTo(mm(m.a[0]),mm(m.a[1])); for(const p of (m.points||[m.a,m.b]).slice(1))g.lineTo(mm(p[0]),mm(p[1])); g.stroke();
    g.setLineDash([]); g.lineWidth = 2.4;
    for (const [pt, sign] of [[m.a,-1],[m.b,1]]) {
      const [x,y]=pt, ex=x+5*dx, ey=y+5*dy;
      g.beginPath();g.moveTo(mm(x),mm(y));g.lineTo(mm(ex),mm(ey));g.stroke();
      arrow(mm(ex),mm(ey),dx,dy);
      font(4,true);g.textAlign='center';
      const tangent=m.tangent||(m.vertical?[0,1]:[1,0]);
      g.fillText('A',mm(x+sign*3*tangent[0]),mm(y+sign*3*tangent[1]));
    }
    g.restore();
  } else if (!detail && !aux) {
    g.fillText(isoVector?'İzometrik · '+detailScaleLabel(isoVector.scale):'İzometrik (ölçeksiz)', mm(L.iso.x), mm(L.iso.y - 1), mm(L.iso.w));
  }

  // --- gizli çizgiler (kesik) ve delik ölçüleri; hata olursa resmin geri kalanı yine verilir ---
  const views = [['front', f], ['side', sd], ['top', tp]];
  try {
    const bvh = makeBvh();
    const eps = Math.max(0.02, size.length() * 2e-4);
    g.save();
    let tooMany = false;
    sheetInfo.lines = {};
    for (const [name, box] of views) {
      const r = hiddenLines(bvh, name, bb, box, L.scale, eps);
      if (!r) { tooMany = true; continue; }
      sheetInfo.lines[name] = { vis: r.vis.map((l) => l.map((v) => Math.round(v * 100) / 100)), hid: r.hid.map((ln) => ln.map((p) => p.map((v) => Math.round(v * 100) / 100))) };
      // görünen kenarlar kalın sürekli çizgi (ekran görüntüsündeki kenar çizgisi dış hatları kaçırabiliyor)
      g.strokeStyle = '#111'; g.lineWidth = 2.2; g.setLineDash([]); g.lineCap = 'round';
      g.beginPath();
      for (const l of r.vis) { g.moveTo(mm(l[0]), mm(l[1])); g.lineTo(mm(l[2]), mm(l[3])); }
      g.stroke();
      g.strokeStyle = '#333'; g.lineWidth = 1.5; g.setLineDash([mm(2), mm(1)]); g.lineCap = 'butt';
      for (const ln of r.hid) {
        g.beginPath(); g.moveTo(mm(ln[0][0]), mm(ln[0][1]));
        for (let i = 1; i < ln.length; i++) g.lineTo(mm(ln[i][0]), mm(ln[i][1]));
        g.stroke();
      }
    }
    g.restore();
    if (detail) drawDetailGeometry(g,K,detail,bvh,bboxObj(bb),eps);
    if (aux) drawAuxGeometry(g,K,aux,bvh,bboxObj(bb),eps);
    if (isoVector) drawAuxGeometry(g,K,isoVector,bvh,bboxObj(bb),eps,isoInfo);
    if(vectorOnly&&sec){if(sectionFull)drawVectorSectionView(g,K,sec,bboxObj(bb));else drawVectorSectionSurface(g,K,sec,bboxObj(bb));}
    if(vectorOnly&&(tooMany||(detail&&!sheetInfo.detail.drawn)||(aux&&!sheetInfo.aux.drawn)||(isoVector&&!isoInfo.drawn)))g.fail('Vektörel görünüş hesaplanamadı');
    if (tooMany) toast('Model çok ayrıntılı: bazı görünüşlerde gizli çizgi çizilmedi');
  } catch (err) {
    if(vectorOnly)g.fail('Vektörel görünüş hesaplanamadı');
    toast('Gizli çizgiler çizilemedi');
  }
  try {
    const holes = holeList(parts);
    const bbo = { min: [bb.min.x, bb.min.y, bb.min.z], max: [bb.max.x, bb.max.y, bb.max.z] };
    const inside = (c, pad) => c[0] >= bb.min.x - pad && c[0] <= bb.max.x + pad && c[1] >= bb.min.y - pad && c[1] <= bb.max.y + pad && c[2] >= bb.min.z - pad && c[2] <= bb.max.z + pad;
    const horiz = { front: 0, side: 2, top: 0 }, vert = { front: 1, side: 1, top: 2 };
    g.save();
    g.lineWidth = 1.1; g.strokeStyle = '#111'; g.fillStyle = '#111';
    for (const [name, box] of views) {
      const want = name === 'front' ? 'z' : name === 'side' ? 'x' : 'y';
      let shown = 0;
      for (const h of holes) {
        const P = parts.find((q) => q.id === h.id);
        if (P && P.aux) continue;   // delik sihirbazının kademe / havşa / uç parçası: ana deliğin yazısında
        // boydan boya delik modelin dışına taşar: eksene dik koordinatlar kutunun içinde olmalı
        const ai = { x: 0, y: 1, z: 2 }[h.axis], hc = h.c.slice();
        hc[ai] = Math.min(Math.max(hc[ai], [bb.min.x, bb.min.y, bb.min.z][ai]), [bb.max.x, bb.max.y, bb.max.z][ai]);
        if (h.axis !== want || shown >= 6 || !inside(hc, 0.5)) continue;
        shown++;
        const [cx, cy] = sheetProject(name, hc, bbo, box, L.scale);
        let hw, hh, lines;
        if (h.kind === 'round') { hw = hh = (P && P.hole && P.hole.kademe ? P.hole.kademe.d : P && P.hole && P.hole.havsa ? P.hole.havsa.d : h.d) * L.scale; lines = P ? TK.delikYazisi(P, num) : ['Ø' + num(h.d)]; }
        else { hw = h.ext[horiz[name]] * L.scale; hh = h.ext[vert[name]] * L.scale; lines = ['□ ' + num(h.ext[horiz[name]]) + ' × ' + num(h.ext[vert[name]])]; }
        const label = lines[0];
        sheetInfo.holes.push({ view: name, lines });
        // eksen çizgileri (nokta-tire)
        g.save(); g.lineWidth = 0.9; g.setLineDash([mm(5), mm(1), mm(1), mm(1)]);
        g.beginPath();
        g.moveTo(mm(cx - hw / 2 - 2.5), mm(cy)); g.lineTo(mm(cx + hw / 2 + 2.5), mm(cy));
        g.moveTo(mm(cx), mm(cy - hh / 2 - 2.5)); g.lineTo(mm(cx), mm(cy + hh / 2 + 2.5));
        g.stroke(); g.restore();
        // gösterme çizgisi: kutunun dışına doğru, omuz + yazı
        // yazı ölçü çizgisinin olmadığı yana: önden görünüşte sağa (ölçü solda), üstten görünüşte sola (ölçü sağda)
        // yazının yeri: sağ ya da sol; çerçeveden taşmayan, ölçü çizgisini ve başka görünüşü kesmeyen taraf seçilir
        font(3.4, true);
        const tw = Math.max(...lines.map((t) => g.measureText(t).width)) / K;
        const dimX = name === 'front' ? [f.x - 7] : name === 'top' ? [tp.x + tp.w + 7] : [];
        const others = views.filter(([n2]) => n2 !== name).map(([, b2]) => b2).concat([L.iso]);
        const fits = (side) => {
          const px0 = cx + side * hw / 2 * 0.7071, x0 = px0 + side * 9, xa = side > 0 ? x0 : x0 - tw, xb = side > 0 ? x0 + tw : x0;
          const ya = cy - hh / 2 * 0.7071 - 7.5, yb = ya + 4 * lines.length + 2;
          if (xa < 11 || xb > L.sheet.w - 11) return false;
          if (dimX.some((dx) => dx > xa - 1 && dx < xb + 1)) return false;
          return !others.some((o) => xa < o.x + o.w && xb > o.x && ya < o.y + o.h && yb > o.y);
        };
        const pref = cx >= box.x + box.w / 2 ? 1 : -1;
        const right = fits(pref) ? pref : fits(-pref) ? -pref : pref;
        const px = cx + right * hw / 2 * 0.7071, py = cy - hh / 2 * 0.7071;
        const ex = px + right * 5, ey = py - 5;
        g.beginPath(); g.moveTo(mm(px), mm(py)); g.lineTo(mm(ex), mm(ey)); g.lineTo(mm(ex + right * 3), mm(ey)); g.stroke();
        arrow(mm(px), mm(py), -right * 0.7071, 0.7071);
        font(3.4, true); g.textAlign = right > 0 ? 'left' : 'right';
        g.fillText(label, mm(ex + right * 4), mm(ey));
        font(3.2, false);
        for (let li = 1; li < lines.length; li++) g.fillText(lines[li], mm(ex + right * 4), mm(ey + 4 * li));
      }
    }
    g.restore();
  } catch (err) { if(vectorOnly)g.fail('Delik ölçüsü çizilemedi'); /* raster resim yine de gösterilir */ }
  try { drawSheetWelds(g, views, bb, L, K); } catch (err) { if(vectorOnly)g.fail('Kaynak sembolü çizilemedi'); }
  try { drawSheetThreads(g, views, bb, L, K); } catch (err) { sheetInfo.thErr = String(err && err.message || err); if(vectorOnly)g.fail('Diş gösterimi çizilemedi'); }
  try { drawSheetNotes(g, L, K, tb, tables, tabY, bomAll); } catch (err) { sheetInfo.err = String(err && err.message || err); if(vectorOnly)g.fail('Pafta notları çizilemedi'); /* not ve tablolar çizilemezse resim yine de gösterilir */ }
  drawSheetRefs(g,L,K,bb,num,arrow);
  if(detail)drawDetailMarker(g,K,L,detail,sheetInfo.detail);
  if(aux)drawAuxMarker(g,K,L,aux,sheetInfo.aux);
  if(vectorOnly){if(sheetInfo.refs.some(r=>!r.drawn))g.fail('Bazı referans ölçüleri çizilemedi');return pageOnly?g.page():g.build();}
  return cv;
}
// Kesit görünüşü: gerçek ağ kenarları, kesit konturları ve tarama; kamera değişmez.
function drawVectorSectionView(g,K,sec,bb){
  const mesh=lastClean.attributes.position.array;
  if(mesh.length>450000)throw new Error('Kesit görünüşü çok ayrıntılı');
  const v=sectionVectorView(mesh,viewEdges(mesh,sec.dir),bb,sec),mm=x=>x*K;
  g.save();try{
    g.setLineDash([]);g.lineCap='butt';
    const draw=(lines,color,width)=>{g.strokeStyle=color;g.lineWidth=width;g.beginPath();for(const l of lines){g.moveTo(mm(l[0]),mm(l[1]));g.lineTo(mm(l[2]),mm(l[3]));}g.stroke();};
    draw(v.behind,'#222',1.6);draw(v.hatch,'#555',1.1);draw(v.contours,'#111',2.2);
  }finally{g.restore();}
  sheetInfo.cut.vectorView={visibleCount:v.behind.length,contourCount:v.contours.length,hatchCount:v.hatch.length,strips:v.surfaces};
}
// Düzlemdeki gerçek ağ kesiti: yalnız kesilen malzeme yüzeyi, arkadaki görünüş değil.
function drawVectorSectionSurface(g,K,sec,bb){
  const data=sectionSurface(lastClean.attributes.position.array,bb,sec);
  const mm=v=>v*K;
  g.save();try{
    g.strokeStyle='#555';g.lineWidth=1.1;g.setLineDash([]);g.lineCap='butt';
    g.beginPath();for(const l of data.hatch){g.moveTo(mm(l[0]),mm(l[1]));g.lineTo(mm(l[2]),mm(l[3]));}g.stroke();
    g.strokeStyle='#111';g.lineWidth=2.2;g.lineJoin='round';
    g.beginPath();for(const loop of data.loops){g.moveTo(mm(loop[0][0]),mm(loop[0][1]));for(const p of loop.slice(1))g.lineTo(mm(p[0]),mm(p[1]));g.closePath();}g.stroke();
  }finally{g.restore();}
  sheetInfo.cut.surface={areaMm2:data.areaMm2,contours:data.loops.length,hatchCount:data.hatch.length};
}
// Açılı dik izdüşüm: modelin kenarlarından yeniden hesaplanır, perspektif kamera kullanılmaz.
function drawAuxGeometry(g,K,p,bvh,bbo,eps,info=sheetInfo.aux){
  const raw=viewLines(bvh,null,bbo,p.box,p.scale,eps,3,p);
  if(!raw){toast('Yardımcı görünüş çizilemedi: model çok ayrıntılı');return;}
  const mm=v=>v*K;
  g.save();
  try{
    g.beginPath();g.rect(mm(p.box.x)-2,mm(p.box.y)-2,mm(p.box.w)+4,mm(p.box.h)+4);g.clip();
    const draw=(lines,dashed)=>{
      g.strokeStyle=dashed?'#333':'#111';g.lineWidth=dashed?1.5:2.2;
      g.setLineDash(dashed?[mm(2),mm(1)]:[]);g.lineCap=dashed?'butt':'round';
      g.beginPath();for(const l of lines){g.moveTo(mm(l[0]),mm(l[1]));g.lineTo(mm(l[2]),mm(l[3]));}g.stroke();
    };
    draw(raw.hid,true);draw(raw.vis,false);
    info.drawn=true;info.visibleCount=raw.vis.length;info.hiddenCount=raw.hid.length;info.sample=raw.vis.slice(0,32);
  }finally{g.restore();}
}
function drawAuxMarker(g,K,L,p,info){
  const mm=v=>v*K;g.save();
  try{
    g.strokeStyle='#111';g.fillStyle='#111';g.lineWidth=1.6;g.setLineDash([]);
    g.font='bold '+Math.round(mm(3.2))+'px system-ui, Arial, sans-serif';g.textAlign='left';
    g.fillText('C · '+detailScaleLabel(p.scale)+' · '+p.az+'° / '+p.el+'°',mm(L.iso.x),mm(L.iso.y-1),mm(L.iso.w));
    // Üst görünüşün sağ üst boşluğunda bakış yönünün yatay bileşeni; düşey bakışta ok yerine C.
    const b=L.top,x=b.x+b.w+8,y=b.y-7,dx=-p.dir[0],dy=-p.dir[2],len=Math.hypot(dx,dy);
    if(len>1e-8){const u=dx/len,v=dy/len,ex=x+5*u,ey=y+5*v;
      g.beginPath();g.moveTo(mm(x-3*u),mm(y-3*v));g.lineTo(mm(ex),mm(ey));g.lineTo(mm(ex-2*u+v),mm(ey-2*v-u));g.moveTo(mm(ex),mm(ey));g.lineTo(mm(ex-2*u-v),mm(ey-2*v+u));g.stroke();}
    g.fillText('C',mm(x+2),mm(y-3));
    if(!info.drawn){g.textAlign='center';g.fillText('Yardımcı görünüş çizilemedi',mm(L.iso.x+L.iso.w/2),mm(L.iso.y+L.iso.h/2),mm(L.iso.w-4));}
  }finally{g.restore();}
}
// Detay görünüşü: aynı model BVH'sinden büyütülmüş ölçekte yeniden hesaplanan görünür/gizli kenarlar.
function drawDetailGeometry(g,K,p,bvh,bbo,eps){
  const raw=viewLines(bvh,p.view,bbo,p.box,p.scale,eps);
  if(!raw){toast('Detay çizilemedi: model çok ayrıntılı');return;}
  const vis=raw.vis.map(l=>clipDetailLine(l,p.target)).filter(Boolean);
  const hid=raw.hid.map(l=>clipDetailLine(l,p.target)).filter(Boolean);
  const mm=v=>v*K;
  g.save();
  try{
    g.beginPath();g.arc(mm(p.target.x),mm(p.target.y),mm(p.target.r),0,Math.PI*2);g.clip();
    const draw=(lines,dashed)=>{
      g.strokeStyle=dashed?'#333':'#111';g.lineWidth=dashed?1.5:2.2;
      g.setLineDash(dashed?[mm(2),mm(1)]:[]);g.lineCap=dashed?'butt':'round';
      g.beginPath();for(const l of lines){g.moveTo(mm(l[0]),mm(l[1]));g.lineTo(mm(l[2]),mm(l[3]));}g.stroke();
    };
    draw(hid,true);draw(vis,false);
    sheetInfo.detail.drawn=true;sheetInfo.detail.visibleCount=vis.length;sheetInfo.detail.hiddenCount=hid.length;
    sheetInfo.detail.sample=vis.slice(0,32);
  }finally{g.restore();}
}
function drawDetailMarker(g,K,L,p,info){
  const mm=v=>v*K;g.save();
  try{
    g.strokeStyle='#111';g.fillStyle='#111';g.lineWidth=1.6;
    const circle=(c)=>{g.beginPath();g.arc(mm(c.x),mm(c.y),mm(c.r),0,Math.PI*2);g.stroke();};
    g.setLineDash([mm(5),mm(1.5),mm(1),mm(1.5)]);circle(p.source);
    g.setLineDash([]);circle(p.target);
    g.font='bold '+Math.round(mm(3.4))+'px system-ui, Arial, sans-serif';g.textAlign='center';g.textBaseline='middle';
    g.fillText('B',mm(p.source.x),mm(p.source.y-p.source.r-2));
    g.textAlign='left';g.fillText('B · '+detailScaleLabel(p.scale),mm(L.iso.x),mm(L.iso.y-1));
    if(!info.drawn||(!info.visibleCount&&!info.hiddenCount)){
      g.textAlign='center';g.font=Math.round(mm(3))+'px system-ui, Arial, sans-serif';
      g.fillText(info.drawn?'Bu bölgede kenar yok':'Detay çizilemedi',mm(p.target.x),mm(p.target.y),mm(p.target.r*1.8));
    }
  }finally{g.restore();}
}
// Kullanıcının seçtiği nominal referans ölçüleri; model yeniden çizildiğinde yeniden hesaplanır.
function drawSheetRefs(g,L,K,bb,num,arrow) {
  const mm=v=>v*K, bbo=bboxObj(bb), visible=modelParts(), occupied=[];
  const inside=(x,y)=>x>=11&&y>=11&&x<=L.sheet.w-11&&y<L.titleBlock.y-1;
  sheetInfo.refs=[];
  g.save();
  try {
    g.strokeStyle='#111';g.fillStyle='#111';g.lineWidth=1.1;g.setLineDash([]);
    g.textAlign='center';g.textBaseline='middle';g.font=Math.round(mm(3.4))+'px system-ui, Arial, sans-serif';
    for(const ref of drawCfg.refs){
      const part=visible.find(p=>p.id===ref.id), p=ref.kind==='edge'&&visible.length!==1?null:refProject(refGeometry(part,ref),bbo,L);
      const row={...ref,drawn:false};
      sheetInfo.refs.push(row);
      if(!p)continue;
      const [ax,ay]=p.a,[bx,by]=p.b,dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy);
      if(!(len>1e-6)||!inside(ax,ay)||!inside(bx,by))continue;
      const ux=dx/len,uy=dy/len,nx=-uy,ny=ux;
      const label='('+p.mark+num(p.value)+')', half=g.measureText(label).width/(2*K)+1;
      const radial=!!p.mark;
      // Komşu görünüşlerin üstüne ya da başka referans etiketinin üstüne yeni etiket koyma.
      const others=['front','side','top'].filter(v=>v!==p.view).map(v=>L[v]).concat([L.iso]);
      const overlaps=(r,o)=>r.x<o.x+o.w&&r.x+r.w>o.x&&r.y<o.y+o.h&&r.y+r.h>o.y;
      let chosen=null;
      for(const offset of [5,-5,9,-9,13,-13,17,-17,21,-21]){
        const sx=ax+(radial?0:nx*offset),sy=ay+(radial?0:ny*offset),ex=bx+(radial?0:nx*offset),ey=by+(radial?0:ny*offset);
        const textOffset=radial?offset:offset+Math.sign(offset)*3;
        const tx=(ax+bx)/2+nx*textOffset,ty=(ay+by)/2+ny*textOffset;
        const rect={x:tx-half,y:ty-2,w:2*half,h:4};
        if(!inside(rect.x,rect.y)||!inside(rect.x+rect.w,rect.y+rect.h)||!inside(sx,sy)||!inside(ex,ey))continue;
        if([...occupied,...others].some(o=>overlaps(rect,o)))continue;
        chosen={sx,sy,ex,ey,tx,ty,rect};break;
      }
      if(!chosen)continue;
      const {sx,sy,ex,ey,tx,ty,rect}=chosen;
      g.beginPath();
      if(!radial){g.moveTo(mm(ax),mm(ay));g.lineTo(mm(sx),mm(sy));g.moveTo(mm(bx),mm(by));g.lineTo(mm(ex),mm(ey));}
      else if(Math.hypot(tx-(ax+bx)/2,ty-(ay+by)/2)>3){g.moveTo(mm((ax+bx)/2),mm((ay+by)/2));g.lineTo(mm(tx),mm(ty));}
      g.moveTo(mm(sx),mm(sy));g.lineTo(mm(ex),mm(ey));g.stroke();
      if(len>=4.5){if(p.mark!=='R')arrow(mm(sx),mm(sy),-ux,-uy);arrow(mm(ex),mm(ey),ux,uy);}
      g.save();g.fillStyle='#fff';g.fillRect(mm(rect.x),mm(rect.y),mm(rect.w),mm(rect.h));g.restore();
      g.fillText(label,mm(tx),mm(ty));
      occupied.push(rect);Object.assign(row,{drawn:true,value:p.value,view:p.view,label,...(p.exact?{exact:true}:{})});
    }
  } finally {g.restore();}
  if(sheetInfo.refs.some(r=>!r.drawn))toast('Bazı referans ölçüleri çizilemedi: görünüş veya parça uygun değil');
}
let sheetInfo = null;   // son çizilen resmin yazıları (test ve hata ayıklama)
// teknik resim: kozmetik dişler ISO 6410'a göre — dış diş: küçük çapta ince çizgi, diş sonunda kalın sınır çizgisi, uçtan bakışta
// küçük çapta 3/4 ince daire; iç diş (kesitsiz, görünmez): dış çapta kesik çizgi, uçtan bakışta dış çapta 3/4 ince daire
function drawSheetThreads(g, views, bb, L, K) {
  const mm = (v) => v * K;
  const bbo = { min: [bb.min.x, bb.min.y, bb.min.z], max: [bb.max.x, bb.max.y, bb.max.z] };
  const dirs = { front: new THREE.Vector3(0, 0, 1), side: new THREE.Vector3(1, 0, 0), top: new THREE.Vector3(0, 1, 0) };
  sheetInfo.threads = [];
  g.save(); g.strokeStyle = '#111';
  for (const p of parts) {
    if (p.hidden) continue;
    const ths = DIS.parcaDisleri(p).filter((t) => !t.eks);   // hazır elemanın dişi (eğik eksen) resimde gösterilmez
    if (!ths.length) continue;
    const ax = new THREE.Vector3(0, 1, 0).applyQuaternion(partQuat(p)).normalize();
    const plen = p.type === 'sketch' ? Math.max(...(p.pts || [[0, 0]]).map((q) => q[1])) : clamp(p.h);
    for (const t of ths) {
      let yazildi = !!(p.hole && p.hole.thread && t.yan === 'ic');   // kılavuz deliğin yazısı delik yazısında
      const w0 = toWorld(p, new THREE.Vector3(0, t.y0, 0)), w1 = toWorld(p, new THREE.Vector3(0, t.y1, 0));
      const minor = t.yan === 'dis' ? DIS.dKucukDis(t.d, t.P) : t.d;   // iç dişte görünmez dış çap kesik çizilir
      for (const [name, box] of views) {
        const dn = Math.abs(ax.dot(dirs[name]));
        const P0 = sheetProject(name, [w0.x, w0.y, w0.z], bbo, box, L.scale), P1 = sheetProject(name, [w1.x, w1.y, w1.z], bbo, box, L.scale);
        if (dn > 0.999) {
          // uçtan bakış: 3/4 ince daire
          g.lineWidth = 1; g.setLineDash([]);
          g.beginPath(); g.arc(mm(P1[0]), mm(P1[1]), mm((t.yan === 'dis' ? minor : t.d) / 2 * L.scale), 0, 1.5 * Math.PI); g.stroke();
          sheetInfo.threads.push({ view: name, kind: 'uc', yan: t.yan, ad: t.ad });
        } else if (dn < 0.001) {
          const ux = P1[0] - P0[0], uy = P1[1] - P0[1], ul = Math.hypot(ux, uy) || 1, vx = -uy / ul, vy = ux / ul;
          const off = (dd) => dd / 2 * L.scale;
          const line = (a, b) => { g.beginPath(); g.moveTo(mm(a[0]), mm(a[1])); g.lineTo(mm(b[0]), mm(b[1])); g.stroke(); };
          const at = (P, o) => [P[0] + vx * o, P[1] + vy * o];
          if (t.yan === 'dis') {
            g.lineWidth = 1; g.setLineDash([]);
            for (const sg of [1, -1]) line(at(P0, sg * off(minor)), at(P1, sg * off(minor)));
            g.lineWidth = 2.2;   // diş sonu (parçanın ucunda değilse) kalın sınır çizgisi
            if (t.y1 < plen - 1e-6) line(at(P1, off(t.d)), at(P1, -off(t.d)));
            if (t.y0 > 1e-6) line(at(P0, off(t.d)), at(P0, -off(t.d)));
          } else {
            g.lineWidth = 1; g.setLineDash([mm(1.5), mm(0.8)]);
            for (const sg of [1, -1]) line(at(P0, sg * off(t.d)), at(P1, sg * off(t.d)));
            line(at(P0, off(t.d)), at(P0, -off(t.d)));
            g.setLineDash([]);
          }
          if (!yazildi) {
            // diş yazısı: dişin ortasından dışa doğru kısa gösterme çizgisi (yalnız bir görünüşte)
            const M = [(P0[0] + P1[0]) / 2, (P0[1] + P1[1]) / 2];
            let sgn = vy > 0 ? -1 : 1, a1 = at(M, sgn * (off(t.d) + 6));
            if (a1[1] - 4 < 12 || a1[1] > L.sheet.h - 34) { sgn = -sgn; a1 = at(M, sgn * (off(t.d) + 3.5)); }   // çerçeveden taşmasın: öbür yana, kısa
            if (a1[1] < 12) a1 = [a1[0], 16];
            const a0 = at(M, sgn * off(t.d));
            g.lineWidth = 1; g.setLineDash([]);
            line(a0, a1); line(a1, [a1[0] + 4, a1[1]]);
            g.fillStyle = '#111'; g.font = 'bold ' + Math.round(mm(3.3)) + 'px system-ui, Arial, sans-serif'; g.textAlign = 'left'; g.textBaseline = a1[1] > M[1] ? 'top' : 'bottom';
            g.fillText(t.ad, mm(a1[0] + 0.5), mm(a1[1] + (a1[1] > M[1] ? 0.4 : -0.4)));
            yazildi = true;
            sheetInfo.threads.push({ view: name, kind: 'yazi', ad: t.ad });
          }
          sheetInfo.threads.push({ view: name, kind: 'yan', yan: t.yan, ad: t.ad });
        }
      }
    }
  }
  g.restore();
}
// teknik resim: antette genel tolerans, malzeme, genel yüzey pürüzlülüğü; izometrik alanın altında parça listesi ve delik tablosu
function drawSheetNotes(g, L, K, tb, tables, tabY, bomAll) {
  const mm = (v) => v * K;
  const font = (s, b) => { g.font = (b ? 'bold ' : '') + Math.round(mm(s)) + 'px system-ui, Arial, sans-serif'; };
  g.save(); g.fillStyle = '#111'; g.strokeStyle = '#111'; g.textBaseline = 'middle';
  // antet: orta sütun
  const dikey = drawCfg.yon === 'dikey', notY = tb.y + (dikey ? 14 : 0);
  const cx = tb.x + (dikey ? 4 : tb.w * 0.4);
  font(3.4, false); g.textAlign = 'left';
  if (drawCfg.tol) g.fillText('Genel toleranslar: ISO 2768-' + drawCfg.tol, mm(cx), mm(notY + 7), mm(tb.w * (dikey ? 0.50 : 0.22)));
  const mats = [...new Set(bomAll.map((r) => r.malzeme).filter(Boolean))];
  if (mats.length === 1) g.fillText('Malzeme: ' + mats[0], mm(cx), mm(notY + 15), mm(tb.w * (dikey ? 0.50 : 0.22)));
  if (drawCfg.ra > 0) {
    // ISO 1302 sembolü (talaş kaldırılarak): kısa sol bacak, iki kat uzun sağ bacak 60°, bacakları kapatan çizgi, üstte yazı
    const x0 = tb.x + tb.w * 0.63, yb = notY + 18.5, h1 = 4.2, dx = h1 / Math.tan(Math.PI / 3);
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(mm(x0 - dx), mm(yb - h1)); g.lineTo(mm(x0), mm(yb)); g.lineTo(mm(x0 + 2 * dx), mm(yb - 2 * h1));
    g.lineTo(mm(x0 + 2 * dx + 16), mm(yb - 2 * h1));
    g.moveTo(mm(x0 - dx), mm(yb - h1)); g.lineTo(mm(x0 + dx), mm(yb - h1));
    g.stroke();
    font(3.4, true); g.textAlign = 'left';
    g.fillText('Ra ' + String(drawCfg.ra).replace('.', ','), mm(x0 + 2 * dx + 1), mm(yb - 2 * h1 - 2.2));
    font(2.6, false);
    g.fillText('genel yüzey', mm(x0 + 2 * dx + 1), mm(yb - h1 + 0.4));
  }
  const cells=antetCells(tb,drawCfg.antet),labels={cizimNo:'Çizim numarası',revizyon:'Revizyon',cizen:'Çizen'};
  sheetInfo.antet={mode:drawCfg.antet,cells:cells.map(c=>({...c,value:drawCfg[c.key]}))};
  for(const c of cells){
    g.lineWidth=1;g.strokeRect(mm(c.x),mm(c.y),mm(c.w),mm(c.h));g.textAlign='left';
    font(2.8,false);g.fillText(labels[c.key],mm(c.x+2),mm(c.y+3),mm(c.w-4));
    font(3.8,true);g.fillText(drawCfg[c.key],mm(c.x+2),mm(c.y+8),mm(c.w-4));
  }
  // tablolar
  const clip = (t, maxW) => { if (g.measureText(t).width <= maxW) return t; while (t.length > 1 && g.measureText(t + '…').width > maxW) t = t.slice(0, -1); return t + '…'; };
  for (const tbl of tables) {
    const x = tbl.x, w = tbl.w, y = tabY + tbl.dy;
    const head = tbl.kind === 'bom' ? ['Poz', 'Ad', 'Adet', 'Malzeme', 'Ölçü (' + settings.unit + ')'] : ['', 'Delik', 'Adet'];
    const body = tbl.rows.slice(0, tbl.shown).map((r) => (tbl.kind === 'bom' ? [r.poz, r.ad || '—', r.adet, r.malzeme, r.olcu] : [r.harf, r.yazi, r.adet]).map(String));
    // sütun genişliği: içeriğe göre; sığmazsa yalnız esnek sütunlar (ad, malzeme, ölçü, delik yazısı) daralır
    const flex = tbl.kind === 'bom' ? [false, true, false, true, true] : [false, true, false];
    const nat = head.map((h, ci) => { font(2.9, true); let m = g.measureText(h).width; font(2.9, false); for (const r of body) m = Math.max(m, g.measureText(r[ci]).width); return m / K + 2; });
    const fixed = nat.reduce((a, v, ci) => a + (flex[ci] ? 0 : v), 0), flexNat = nat.reduce((a, v, ci) => a + (flex[ci] ? v : 0), 0);
    const k = Math.max(0.2, (w - fixed) / Math.max(flexNat, 1e-6));
    const cw0 = nat.map((v, ci) => (flex[ci] ? v * k : v)), sc = w / cw0.reduce((a, v) => a + v, 0);
    const cols = head.map((h, ci) => [h, cw0[ci] * sc / w]);
    font(3.3, true); g.textAlign = 'left';
    g.fillText(tbl.kind === 'bom' ? 'Parça listesi' : 'Delik tablosu', mm(x), mm(y + 2.4));
    let yy = y + 5;
    g.lineWidth = 1;
    const RH_ = 4.6;
    const rowLine = (cells, bold) => {
      g.strokeRect(mm(x), mm(yy), mm(w), mm(RH_));
      let cxx = x;
      font(2.9, bold);
      cells.forEach((c, i) => {
        const cw = cols[i][1] * w;
        if (i) { g.beginPath(); g.moveTo(mm(cxx), mm(yy)); g.lineTo(mm(cxx), mm(yy + RH_)); g.stroke(); }
        g.fillText(clip(String(c), mm(cw - 1.6)), mm(cxx + 0.8), mm(yy + RH_ / 2));
        cxx += cw;
      });
      yy += RH_;
    };
    rowLine(cols.map((c) => c[0]), true);
    for (const r of body) rowLine(r, false);
    if (tbl.shown < tbl.rows.length) { font(2.8, false); g.fillText(clip('… ' + (tbl.rows.length - tbl.shown) + ' satır daha' + (tbl.kind === 'bom' ? ' (tam liste: Hesap → Parça listesi CSV)' : ''), mm(w)), mm(x), mm(yy + 2.3)); }
  }
  g.restore();
}
// teknik resim: onaylı kaynakların ISO 2553 sembolleri, kaynağın en iyi göründüğü görünüşte
function drawSheetWelds(g, views, bb, L, K) {
  if (!weldPlan || weldPlan.symbols === false) return;
  const ws = (weldPlan.welds || []).filter((w) => w.status === 'approved' && w.pos);
  if (!ws.length) return;
  const bbo = { min: [bb.min.x, bb.min.y, bb.min.z], max: [bb.max.x, bb.max.y, bb.max.z] };
  const drop = { front: 2, side: 0, top: 1 };                     // görünüşte kaybolan eksen
  const used = [];
  const vmap = new Map(views);
  for (const w of ws) {
    const pts = w.path && w.path.length ? w.path : [w.pos];
    // dikişin en geniş göründüğü görünüş
    let best = null, bs = -1;
    for (const [name] of views) {
      if (!drop.hasOwnProperty(name)) continue;
      const ax = [0, 1, 2].filter((k) => k !== drop[name]);
      const spread = ax.reduce((s, k) => s + Math.max(...pts.map((p) => p[k])) - Math.min(...pts.map((p) => p[k])), 0);
      if (spread > bs + 1e-6) { bs = spread; best = name; }
    }
    const box = vmap.get(best);
    if (!box) continue;
    const [cx, cy] = sheetProject(best, w.pos, bbo, box, L.scale);
    const dir = cx < box.x + box.w / 2 ? -1 : 1;
    for (let tries = 0; tries < 6; tries++) {
      const rise = 7 + tries * 6;
      const r = { x0: Math.min(cx, cx + dir * 58), x1: Math.max(cx, cx + dir * 58), y0: cy - rise - 4, y1: cy - rise + 4 };
      if (tries < 5 && used.some((u) => r.x0 < u.x1 && r.x1 > u.x0 && r.y0 < u.y1 && r.y1 > u.y0)) continue;
      used.push(r);
      drawWeldSymbol(g, cx * K, cy * K, K, w, dir, weldPlan.set && weldPlan.set.method, rise);
      break;
    }
  }
}
function showSheet(cv, cutMode) {
  let o = $('sheetov');
  if (o) o.remove();
  o = document.createElement('div');
  o.id = 'sheetov';
  o.style.cssText = 'position:fixed;inset:0;z-index:40;background:#0f172a;display:flex;flex-direction:column;font-family:system-ui,sans-serif';
  o.innerHTML = '<div style="display:flex;flex-wrap:wrap;gap:6px;padding:8px"><button data-sh="close" style="flex:1;background:#7f1d1d">✕ Kapat</button>' +
    '<button data-sh="png" style="flex:1">⬇ PNG</button><button data-sh="pdf" style="flex:1">⬇ PDF (raster)</button>' +
    (cutMode?(sheetInfo.cut?'<button data-sh="vector-section-full" style="flex:1 0 130px">⬇ Vektör kesit görünüşü PDF</button>'+(sheetInfo.cut.axis!=='step'?'<button data-sh="vector-section" style="flex:1 0 130px">⬇ Vektör kesit yüzeyi PDF</button>':''):''):'<button data-sh="vector" style="flex:1 0 90px">⬇ Vektör PDF</button>') + '<button data-sh="vector-pair" style="flex:1 0 130px">⬇ Vektör PDF (2 pafta)</button>' +
    (savedBook().pages.length>1?'<button data-sh="vector-all" style="flex:1 0 130px">⬇ Tüm paftalar PDF</button>':'') +
    '<button data-sh="zoom" style="flex:1">🔍 Büyüt</button>' +
    '<button data-sh="mode" style="flex:1">' + (cutMode ? '🧊 İzometrik' : '✂ Kesit') + '</button></div>' +
    '<div id="sheetsc" style="flex:1;overflow:auto;background:#1e293b;touch-action:pan-x pan-y pinch-zoom"></div>';
  o.querySelectorAll('button').forEach((b) => { b.style.cssText += ';font:inherit;font-weight:600;color:#fff;border:0;border-radius:8px;padding:10px 4px;background:' + (b.style.background || '#1e293b') + ';background-color:' + (b.dataset.sh === 'close' ? '#7f1d1d' : '#0369a1'); });
  const sc = o.querySelector('#sheetsc');
  cv.style.cssText = 'width:100%;height:auto;display:block;background:#fff';
  sc.appendChild(cv);
  document.body.appendChild(o);
  let big = false;
  const name = (projName || 'model').replace(/[^\w\-çğıöşüÇĞİÖŞÜ ]+/g, '_') + '-teknik-resim';
  const save = (blob, ext) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name + '.' + ext;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  o.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const a = b.dataset.sh;
    if (a === 'close') o.remove();
    else if (a === 'mode') { o.remove(); makeSheet(!cutMode); }
    else if (a === 'zoom') { big = !big; cv.style.width = big ? '250%' : '100%'; b.textContent = big ? '🔍 Küçült' : '🔍 Büyüt'; }
    else if (a === 'png') cv.toBlob((bl) => { if (bl) { save(bl, 'png'); toast('PNG indirildi'); } }, 'image/png');
    else if (a === 'vector-all') {
      const previous=sheetInfo,original=drawCfg,book=savedBook(),pages=[];
      try {
        for(const cfg of book.pages){
          drawCfg=drawSan(cfg);
          const cut=drawCfg.sheetMode==='cut',record=sheetCanvas(cut,true,cut,true);
          if(!record)throw new Error('Önce bir model olmalı');
          pages.push(record);
        }
        save(new Blob([vectorDocument(pages)],{type:'application/pdf'}),'tum-pafta.vector.pdf');
        toast('Tüm paftalar PDF olarak indirildi');
      }catch(err){
        console.warn('Drawing book PDF:',err);
        toast('Paftalardan biri üretilemedi; tek pafta seçeneklerini kullan');
      }finally{drawCfg=original;sheetInfo=previous;}
    }
    else if (a === 'vector-pair') {
      const previous=sheetInfo;
      try {
        const overview=sheetCanvas(false,true,false,true);
        const sectionPage=sheetCanvas(true,true,true,true);
        if(!overview||!sectionPage)throw new Error('Önce bir model olmalı');
        const bytes=vectorDocument([overview,sectionPage]);
        save(new Blob([bytes],{type:'application/pdf'}),'2-pafta.vector.pdf');
        toast('İki paftalı vektör PDF indirildi');
      } catch(err) {
        console.warn('Multi-page vector PDF:',err);
        toast('İki paftalı PDF üretilemedi; tek pafta seçeneklerini kullan');
      } finally {sheetInfo=previous;}
    }
    else if (a === 'vector' || a === 'vector-section' || a === 'vector-section-full') {
      const previous=sheetInfo;
      try {
        const bytes=sheetCanvas(a!=='vector',true,a==='vector-section-full');
        if(!bytes)throw new Error('Önce bir model olmalı');
        save(new Blob([bytes],{type:'application/pdf'}),a==='vector-section-full'?'section-view.vector.pdf':a==='vector-section'?'section-surface.vector.pdf':'vector.pdf');
        toast('Vektörel PDF indirildi');
      } catch(err) {
        console.warn('Vector PDF:',err);
        toast('Vektörel PDF üretilemedi; raster PDF seçeneği kullanılabilir');
      } finally {sheetInfo=previous;}
    }
    else if (a === 'pdf') {
      const b64 = cv.toDataURL('image/jpeg', 0.92).split(',')[1];
      const bin = atob(b64), u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      save(new Blob([resimPdf(u, cv.width, cv.height, cv.resimKagit.w, cv.resimKagit.h)], { type: 'application/pdf' }), 'pdf');
      toast('PDF indirildi');
    }
  });
}

/* ================= Projeler ================= */
function loadProjects() {
  try { return JSON.parse(localStorage.getItem('cizim:projects') || '{}'); } catch (e) { return {}; }
}
function storeProjects(all) {
  try { localStorage.setItem('cizim:projects', JSON.stringify(all)); return true; } catch (e) { toast('Kaydedilemedi (tarayıcı belleği dolu ya da kapalı)'); return false; }
}
function projeAc(ad, pr) {
  // bozuk kayıt (parça listesi yok / okunamıyor): açılmaz, ekrandaki model korunur (yarım yüklenip hata vermez)
  let gecerli = false;
  try { const o = JSON.parse(pr && pr.data); gecerli = !!(o && typeof o === 'object' && Array.isArray(o.parts)); } catch (e) { /* bozuk */ }
  if (!pr) return;
  if (!gecerli) { toast('Bu proje kaydı bozuk, açılamadı. Ekrandaki model korundu.'); return; }
  commit(); mekaReset(); restore(pr.data); projName = ad; closeDialog(); refreshAll(true); toast('Açıldı: ' + projName);
}
async function saveProject(name) {
  const all = loadProjects();
  const yetki = window.__cizimYetki;   // ücretsiz sürümde yeni proje sınırı; var olan proje her zaman kaydedilir
  if (yetki && !yetki.izin('proje', { adet: Object.keys(all).length, yeni: !all[name] })) { yetki.yukselt('proje'); return; }
  const at = Date.now(), data = snapshotSave(), eskiKayit = all[name];
  if (data.length > KAYIT.ESIK) { const k = await KAYIT.projeKaydi(name, data, at); Object.assign(all, loadProjects()); all[name] = k; }   // büyük proje IndexedDB'ye
  else all[name] = { data, at };
  if (storeProjects(all)) { if (eskiKayit && eskiKayit.idb && !all[name].idb) KAYIT.projeSil(eskiKayit); projName = name; scheduleSave(); toast('Kaydedildi: ' + name); muhendislikOlayi('proje_kaydedildi', { ad: name, anahtar: name + ':' + all[name].at }); }
}
function renderDialog() {
  const all = loadProjects();
  const names = Object.keys(all).sort((a, b) => all[b].at - all[a].at);
  $('pname').value = projName;
  $('plist').innerHTML = names.length
    ? names.map((n) => `<div class="pi"><span data-dil="yok">${esc(n)}<small>${new Date(all[n].at).toLocaleString('tr-TR')}</small></span>` +
        `<button data-open="${esc(n)}">Aç</button><button class="danger" data-delp="${esc(n)}">Sil</button></div>`).join('')
    : '<div class="small">Henüz kayıtlı proje yok.</div>';
}
const openDialog = () => { renderDialog(); $('dlg').classList.add('open'); };
const closeDialog = () => $('dlg').classList.remove('open');

/* ================= Olaylar ================= */
function afterSettings() {
  saveSettings();
  renderPanel();
  refreshOverlays();
  renderMeasure();
}

const SIRALI_ACT = /^(undo$|redo$|del$|add-(box|cylinder|sphere|cone|tube)|hole-)/;   // art arda basılabilen, modeli okumayan işler
document.addEventListener('click', (e) => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.closest('#sk')) return; // kroki editörü kendi düğmelerini yönetir

  if (t.dataset.sel) { selOff = null; sel = Number(t.dataset.sel); renderPanel(); refreshOverlays(); return; }
  if (t.dataset.color !== undefined) { commit(); cur().color = t.dataset.color || undefined; refreshAll(); return; }
  if (t.dataset.saydam !== undefined) { commit(); const v = Number(t.dataset.saydam); cur().saydam = v < 1 ? v : undefined; refreshAll(); return; }
  if (t.dataset.open) {
    const all = loadProjects(), pr = all[t.dataset.open], ad = t.dataset.open;
    if (pr && pr.idb) {   // büyük proje IndexedDB'de
      KAYIT.projeOku(pr).then((data) => projeAc(ad, { data }), () => projeAc(ad, { data: null }));
      return;
    }
    projeAc(ad, pr);
    return;
  }
  if (t.dataset.delp) {
    const all = loadProjects();
    KAYIT.projeSil(all[t.dataset.delp]);
    delete all[t.dataset.delp];
    storeProjects(all);
    renderDialog();
    return;
  }

  const act = t.dataset.act;
  if (act === 'yedek-ac') { closeDialog(); import('./yedek/ui.js?v=20261222a').then((m) => m.openYedek()).catch(() => toast('Yedek penceresi açılamadı')); return; }
  if (act === 'mfg-go') { tab = 'mfg'; renderPanel(); mfg.run(); return; }
  if (act && act.startsWith('mfg-') && mfg.act(act)) return;
  if (act && act.startsWith('wd-') && weldUI.act(act)) return;
  if (act === 'wg-go') { tab = 'wgt'; renderPanel(); return; }
  if (act && act.startsWith('wg-') && weightUI.act(act)) return;
  if (act && act.startsWith('kl-') && kalipUI.act(act)) return;
  if (act && act.startsWith('mk-') && mekaUI.act(act)) return;
  if (act === 'cs-go') { tab = 'cost'; renderPanel(); return; }
  if (act === 'sm-go-tab') { tab = 'sim'; renderPanel(); return; }
  if (act === 'cn-go-tab') { tab = 'cam'; renderPanel(); return; }
  if (act === 'oc-go-tab') { tab = 'occt'; renderPanel(); return; }
  if (act === 'fm-go-tab') { tab = 'fem'; renderPanel(); return; }
  if (act && act.startsWith('fm-') && femUI.act(act)) return;
  if (act && act.startsWith('oc-') && occtUI.act(act)) return;
  if (act === 'lz-on') { camUI.leave(); cam5UI.leave(); }
  if (act && act.startsWith('lz-') && latheUI.act(act)) return;
  if (act && act.startsWith('c5-mode-')) latheUI.setOn(false);
  if (act && act.startsWith('c5-') && cam5UI.act(act)) return;
  if (act && act.startsWith('cn-') && camUI.act(act)) return;
  if (act && act.startsWith('sm-') && simUI.act(act)) return;
  if (act === 'as-go-tab') { tab = 'asm'; renderPanel(); asmUI.start(); return; }
  if (act && act.startsWith('as-') && asmUI.act(act)) return;
  if (act && act.startsWith('cs-') && costUI.act(act)) return;
  if (!act) return;
  if (!SIRALI_ACT.test(act)) kurulumTamam();
  if (delikYer && !act.startsWith('dy-')) delikYerBitir();
  if (act.startsWith('dy-')) { delikYerAct(act); return; }
  const p = cur();

  if (act === 'add-sase') { const q = addPart('frame', 'add'); q.fr = 'serbest'; q.dg = []; q.ck = []; q.fd = 0; tab = 'type'; refreshAll(true); saseAc(q); return; }
  if (act === 'fmode-kaburga') { cp.fmode = 'kaburga'; kb.y1 = face ? { point: face.point.clone(), normal: face.normal.clone() } : null; kb.y2 = null; renderPanel(); return; }
  if (act === 'kb-sifir') { kb.y1 = null; kb.y2 = null; face = null; disposeOverlay(faceGroup); renderPanel(); return; }
  if (act === 'kb-ekle') { kaburgaEkle(); return; }
  if (act === 'boru-csv' && hasSel() && cur().type === 'sweep') { const q = cur(), t = BORU.bukmeTablosu(q.pts || [], pos(q.br)); saveBlob(new Blob(['\ufeff' + csvKoru(BORU.bukmeCsv(t, pos(q.br), q.name || 'Boru'))], { type: 'text/csv;charset=utf-8' }), (q.name || 'boru').replace(/[^\wçğıöşüÇĞİÖŞÜ-]+/g, '_') + '-bukme.csv'); return; }
  if (act === 'add-boru') { addPart('sweep', 'add'); const q = cur(); if (q && q.type === 'sweep') { Object.assign(q, { path: 'poly', prof: 'tube', d: 21.3, di: 16.1, br: 64, pts: [[0, 0, 0], [300, 0, 0], [300, 200, 0], [300, 200, 200]], name: 'Boru hattı' }); tab = 'dims'; refreshAll(true); scheduleSave(); } return; }
  if (act === 'tr-bul') { tirasBul(); return; }
  if (act === 'tr-kes-hep' && tiras.liste) { tirasKes(tiras.liste.map((x) => x.id)); return; }
  if (act.startsWith('tr-kes-') && tiras.liste) { const x = tiras.liste[+act.slice(7)]; if (x) tirasKes([x.id]); return; }
  if (act.startsWith('gt-') && hasSel() && cur().gear && DTR.TURLER[act.slice(3)]) { commit(); disliTuru(cur(), act.slice(3)); refreshAll(true); scheduleSave(); return; }
  if (act.startsWith('zn-') && hasSel() && cur().gear && DTR.ZINCIR[act.slice(3)]) { commit(); cur().zn = act.slice(3); regenGear(cur()); refreshAll(true); scheduleSave(); return; }
  if (act === 'add-gear') { addGear(); return; }
  if (act.startsWith('add-gear-') && DTR.TURLER[act.slice(9)]) { const g = addGear(); disliTuru(g, act.slice(9)); refreshAll(true); scheduleSave(); return; }
  if (act.startsWith('mc-')) { mechAct(act); return; }
  if (act.startsWith('add-')) { addPart(act.slice(4), 'add'); return; }
  if (act.startsWith('tab-')) { tab = act.slice(4); if (tab !== 'asm' && asmUI.active) asmUI.stop(); if (tab !== 'sim' && simUI.active) simUI.exit(); if (tab !== 'fem' && femUI.active) femUI.exit(); if (tab !== 'cam') { camUI.leave(); cam5UI.leave(); latheUI.leave(); } else latheUI.enter(); if (tab !== 'occt') occtUI.leave(); if (tab !== 'face' && tab !== 'edge' && tab !== 'mate' && tab !== 'link') clearFace();
    linkPick = false;
    if (tab !== 'mate') { mate.a = null; mate.b = null; }
    if (tab !== 'edge') edgeSels = []; renderPanel(); return; }
  if (act === 'edge-clear') { edgeSels = []; drawEdgeSelection(); renderPanel(); return; }
  if (act === 'edge-sheet-ref') {
    const visible=modelParts();
    if(edgeBusy||!edgeG||edgeG.rev!==rebuildCount||edgeSels.length!==1||visible.length!==1||edgeG.ids.length!==1||edgeG.ids[0]!==visible[0].id){toast('Tek parçada bir kenar seç ve yeniden dene');return;}
    const ref=edgeRefForPart(visible[0],edgeSels[0]);
    if(!ref){toast('Bu kenar ölçüye bağlanamadı');return;}
    if(drawCfg.refs.some(r=>r.id===ref.id&&r.type===ref.type&&r.kind===ref.kind&&r.edge===ref.edge)){toast('Bu kenar zaten paftada');return;}
    if(drawCfg.refs.length>=REF_LIMIT){toast('Referans ölçüsü sınırına ulaşıldı');return;}
    commit();drawCfg.refs=refSan([...drawCfg.refs,ref]);scheduleSave();renderPanel();toast('Kenar ölçüsü etkin paftaya eklendi');return;
  }
  if (act === 'edge-chamfer') { edgeFeature('chamfer'); return; }
  if (act === 'edge-fillet') { edgeFeature('fillet'); return; }
  if (act.startsWith('fshape-')) { cp.shape = act.slice(7); renderPanel(); return; }
  if (act.startsWith('pat-')) { cp.pat = act.slice(4); renderPanel(); return; }
  if (act === 'shell-top') { cp.openTop = !cp.openTop; renderPanel(); return; }
  if (act === 'shell-bot') { cp.openBot = !cp.openBot; renderPanel(); return; }
  if (act === 'shell-do') { shellFeature(); return; }
  if (act === 'mate-center') { cp.mcenter = !cp.mcenter; renderPanel(); return; }
  if (act.startsWith('mt-')) { if (act === 'mt-flip') cp.mflip = !cp.mflip; else cp.mtype = act.slice(3); renderPanel(); return; }
  if (act === 'mate-add') { mateAdd(); return; }
  if (act.startsWith('mdel-')) {
    const [, aid, idx] = act.split('-'), A = parts.find((x) => x.id === Number(aid));
    if (A && A.mates) { commit(); A.mates.splice(Number(idx), 1); if (!A.mates.length) delete A.mates; refreshAll(); }
    return;
  }
  if (act === 'mate-do') { mateApply(); return; }
  if (act === 'mate-reset') { mate.a = mate.b = null; disposeOverlay(faceGroup); renderPanel(); return; }
  if (act.startsWith('jt-') || act.startsWith('jx-') || act === 'jpick' || act === 'jreset' || act === 'j-unlink') { linkAct(act); return; }
  if (act.startsWith('an-')) { animAct(act); return; }
  if (act.startsWith('sp-')) { const [, k, v] = act.split('-'); cp[k] = v; renderPanel(); return; }
  if (act.startsWith('mat-')) { settings.mat = act.slice(4); saveSettings(); renderPanel(); return; }
  if (act === 'bom-csv') { exportBom(); return; }
  if (act === 'dxf-out') { exportDXF(); return; }
  if (act === 'step-out' || act === 'mf-out') {
    if (!lastClean) { toast('Önce bir model olmalı'); return; }
    const posArr = lastClean.attributes.position.array, tris = posArr.length / 9;
    if (act === 'mf-out') {
      const col = (parts.find((q) => !q.hidden) || {}).color || '#38bdf8';
      saveBlob(new Blob([to3MF(posArr, projName || 'model', col)], { type: 'model/3mf' }), fileBase() + '.3mf');
      toast('3MF indirildi (' + tris + ' üçgen, mm)');
      return;
    }
    if (tris > 60000) { toast('Model çok ayrıntılı (' + tris + ' üçgen); STEP dosyası çok büyük olur. Yuvarlamaları azaltıp dene.'); return; }
    toast('STEP hazırlanıyor…');
    setTimeout(() => {
      try {
        const r = toSTEP(posArr, projName || 'model');
        saveBlob(new Blob([r.text], { type: 'application/step' }), fileBase() + '.step');
        toast('STEP indirildi: ' + r.faces + ' yüz, ' + (r.solid ? 'katı' : 'yüzey modeli (model tam kapalı değil)'));
      } catch (e) { toast('STEP oluşturulamadı'); }
    }, 30);
    return;
  }
  if (act === 'bake') { bakeAll(); return; }
  if (act === 'sheet-make') { makeSheet(drawCfg.sheetMode==='cut'); return; }
  if (act==='sheet-add'||act==='sheet-delete'||act.startsWith('sheet-page-')){
    const action=act==='sheet-add'?'add':act==='sheet-delete'?'delete':Number(act.slice(11));
    const current=savedBook();
    if((action==='add'&&current.pages.length>=PAFTA_LIMIT)||(action==='delete'&&current.pages.length<=1)||
      (typeof action==='number'&&(!Number.isInteger(action)||action<0||action>=current.pages.length||action===current.active)))return;
    commit();drawBook=paftaIslem(current,drawCfg,action,drawSan);
    drawCfg=drawSan(drawBook.pages[drawBook.active]);renderPanel();scheduleSave();return;
  }
  if (act === 'dc-bom' || act === 'dc-delik') { commit(); const k = act.slice(3); drawCfg[k] = !drawCfg[k]; renderPanel(); scheduleSave(); return; }
  if (act.startsWith('dc-ref-rad-')) {
    const i = +act.slice('dc-ref-rad-'.length), r = drawCfg.refs[i];
    if (!edgeRadiusOption(r)) return;
    commit(); drawCfg.refs = refSan(drawCfg.refs.map((x, n) => n === i ? { ...x, rad: !x.rad } : x)); renderPanel(); scheduleSave(); return;
  }
  if (act.startsWith('dc-ref-add-')) {
    const p = cur(), kind = act.slice('dc-ref-add-'.length);
    if (!hasSel() || !refKeys(p).includes(kind)) return;
    if (drawCfg.refs.some(r => r.id === p.id && r.type === p.type && r.kind === kind)) return;
    if (drawCfg.refs.length >= REF_LIMIT) { toast('Referans ölçüsü sınırına ulaşıldı'); return; }
    commit(); drawCfg.refs = refSan([...drawCfg.refs, {id:p.id,type:p.type,kind}]); renderPanel(); scheduleSave(); return;
  }
  if (act.startsWith('dc-ref-del-')) {
    const i = Number(act.slice('dc-ref-del-'.length));
    if (!Number.isInteger(i) || i < 0 || i >= drawCfg.refs.length) return;
    commit(); drawCfg.refs = drawCfg.refs.filter((_,j)=>j!==i); renderPanel(); scheduleSave(); return;
  }
  if (act === 'edges') { settings.edges = settings.edges === false; afterSettings(); return; }
  if (act === 'ao') { settings.ao = settings.ao === false; afterSettings(); return; }
  if (act === 'hq-resim') { hqResim(); return; }
  if (act === 'izgara') { settings.izgara = settings.izgara !== true; sunumUygula(); afterSettings(); toast(settings.izgara ? 'Izgara açık' : 'Düz zemin'); return; }
  if (act === 'yansima') { settings.yansima = settings.yansima === false; afterSettings(); toast(settings.yansima === false ? 'Zemin yansıması kapalı' : 'Zemin yansıması açık'); return; }
  if (act === 'arka') { settings.arka = settings.arka === 'koyu' ? 'acik' : 'koyu'; sunumUygula(); rebuild(); afterSettings(); toast(settings.arka === 'koyu' ? 'Koyu arka plan' : 'Açık arka plan'); return; }
  if (act === 'sunum') {
    // dokunuş hemen karşılık görsün (telefonda ilk açılış birkaç saniye sürebilir): düğme "hazırlanıyor" der, iş bir kare sonra
    const ac = settings.gorunum !== 'sunum';
    t.disabled = true; t.textContent = ac ? '⏳ Sunum görünümü hazırlanıyor…' : '⏳ Çizim görünümüne dönülüyor…';
    requestAnimationFrame(() => setTimeout(() => {
      settings.gorunum = ac ? 'sunum' : ''; sunumUygula(); rebuild(); afterSettings();
      toast(ac ? 'Sunum görünümü: gölge, yansıma ve gerçek malzeme' : 'Çizim görünümü');
    }, 0));
    return;
  }
  if (act === 'fmode-basic' || act === 'fmode-hw' || act === 'fmode-lib' || act === 'fmode-kanal') { cp.fmode = act.slice(6); renderPanel(); return; }
  if (act === 'face-kanal') { faceKanal(); return; }
  if (act.startsWith('kn-yon-')) { cp.knYon = act.slice(7); renderPanel(); return; }
  if (act.startsWith('kn-uc-')) { cp.knUc = act.slice(6); renderPanel(); return; }
  if (act === 'face-std') { faceStdPart(); return; }
  if (act === 'th-add') { threadAdd(); return; }
  if (act.startsWith('th-del-')) { const p = cur(), i = +act.slice(7); if (p && Array.isArray(p.threads) && p.threads[i]) { commit(); p.threads.splice(i, 1); if (!p.threads.length) delete p.threads; refreshAll(); renderPanel(); } return; }
  if (act === 'pmerk-yuz' || act === 'pmerk-nokta') { cp.pmerk = act.slice(6); renderPanel(); return; }
  if (act === 'face-hw') { faceHoleWizard(); return; }
  if (act === 'hw-blind' || act === 'hw-thru') { cp.hwBoydan = act === 'hw-thru'; renderPanel(); return; }
  if (act === 'hw-uc') { cp.hwUc = !cp.hwUc; renderPanel(); return; }
  if (act === 'yk-orta') { if (face && face.kon) { yuzNoktaKoy(yuzOrtasi(face.kon)); renderPanel(); } return; }
  if (act === 'face-hole') { faceFeature('sub'); return; }
  if (act === 'face-boss') { faceFeature('add'); return; }
  if (act === 'face-sk-cut') { faceSketch('sub'); return; }
  if (act === 'face-sk-boss') { faceSketch('add'); return; }
  if (act === 'hole-round' || act === 'hole-square') { const q = addPart(act === 'hole-round' ? 'cylinder' : 'box', 'sub'); if (parts.length > 1) delikYerAc(q); return; }
  if (act === 'sketch-new') { newSketch(); return; }
  if (act === 'cad2d') { open2D(); return; }
  if (act === 'sketch-edit') { editSketch(); return; }
  if (act === 'frt-serbest') { commit(); if (!(p.dg && p.dg.length)) { const H = SASE_HAZIR.masa; p.dg = H.dg.map((q) => q.slice()); p.ck = H.ck.map((c) => c.slice()); p.fd = H.fd; } p.fr = 'serbest'; refreshAll(true); saseAc(p); return; }
  if (act === 'fr-sase') { if (p && p.type === 'frame') saseAc(p); return; }
  if (act.startsWith('frb-')) { commit(); p.fb = act.slice(4); refreshAll(); return; }
  if (act.startsWith('frt-')) { commit(); p.fr = act.slice(4); if (acikProfil(PROFILES[p.pf])) { p.pf = 'k40'; toast('Hazır iskelet kutu / boru profil içindir: Kutu 40×40×2 seçildi'); } refreshAll(); return; }
  if (act === 'fr-csv') { exportCutList(p); return; }
  if (act === 'cut-opt') { openCutOpt({ name: fileBase(), fromCad: cadCutPieces }); return; }
  if (act.startsWith('frj-')) { commit(); p.fj = act.slice(4); refreshAll(); return; }
  if (act.startsWith('shp-')) { commit(); const k = act.slice(4); if (k !== 'tava') delete p.sm; Object.assign(p, JSON.parse(JSON.stringify(SHEET_PRESETS[k]))); refreshAll(); return; }
  if (act === 'pv-add') {
    commit();
    let k = 1; while (paramVars.some((d) => d.ad === 'D' + k)) k++;
    paramVars.push({ ad: paramVars.length ? 'D' + k : 'L', ifade: '100' });
    applyParams(); refreshAll(); return;
  }
  if (act.startsWith('pv-del-')) {
    commit();
    const ad = (paramVars[+act.slice(7)] || {}).ad;
    paramVars.splice(+act.slice(7), 1);
    if (ad && !paramVars.some((d) => d.ad === ad)) for (const v of paramCfg.list) if (v.deg) delete v.deg[ad];   // tablodaki sütunu da sil
    applyParams(); refreshAll(); return;
  }
  if (act === 'roll-end') { rollTo = null; refreshAll(); return; }
  if (act === 'vr-add') {
    commit();
    // yeni varyant şimdiki durumdan başlar: etkin varyantın değerleri ve gizli parçaları
    const a = aktifVaryant();
    paramCfg.list.push({ ad: PRM.yeniVaryantAdi(paramCfg.list), deg: { ...((a && a.deg) || {}) }, gizli: parts.filter((q) => q.hidden).map((q) => q.id) });
    varyantSec(paramCfg.list.length - 1); refreshAll(); return;
  }
  if (act.startsWith('vr-on-')) { commit(); varyantSec(+act.slice(6)); refreshAll(); toast('Etkin varyant: ' + (paramCfg.aktif < 0 ? PRM.ANA : paramCfg.list[paramCfg.aktif].ad)); return; }
  if (act.startsWith('vr-del-')) {
    commit();
    const i = +act.slice(7);
    if (paramCfg.aktif === i) varyantSec(-1);
    paramCfg.list.splice(i, 1);
    if (paramCfg.aktif > i) paramCfg.aktif--;
    applyParams(); refreshAll(); return;
  }
  if (act === 'vr-csv') { saveBlob(new Blob([PRM.tabloCsv(paramVars, paramCfg)], { type: 'text/csv;charset=utf-8' }), fileBase() + '-tasarim-tablosu.csv'); toast('Tasarım tablosu indirildi'); return; }
  if (act === 'vr-csv-in') {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.csv,.txt,text/csv';
    inp.onchange = async () => {
      const f = inp.files && inp.files[0];
      if (!f) return;
      if (f.size > 500000) { toast('Dosya çok büyük (en çok 500 kB)'); return; }
      const r = PRM.csvTablo(await f.text(), paramVars, paramCfg);
      if (r.hata) { toast('Tablo yüklenemedi: ' + r.hata); return; }
      commit();
      const eskiAd = aktifVaryant() && aktifVaryant().ad;
      varyantSec(-1);   // gizli parçalar şimdiki varyantta saklansın
      paramVars = r.vars; paramCfg.list = r.list;
      const k = eskiAd ? r.list.findIndex((v) => v.ad.toLowerCase() === eskiAd.toLowerCase()) : -1;
      varyantSec(k); refreshAll();
      toast('Tablo yüklendi: ' + r.list.length + ' varyant');
    };
    inp.click(); return;
  }
  if (act.startsWith('kk-') && p.sm === 'tava') { commit(); p.kk = act.slice(3) === 'kapali' ? 'kapali' : 'acik'; refreshAll(); return; }
  if (act.startsWith('ko-') && p.sm === 'tava') { commit(); p.ko = act.slice(3) === 'z' ? 'z' : 'x'; refreshAll(); return; }
  if (act === 'sh-flat') { commit(); p.flat = !p.flat; refreshAll(); return; }
  if (act === 'sh-dxf') { exportFlatDXF(p); return; }
  if (act === 'seg-add' && p.seg) { commit(); p.seg.push({ a: 90, L: 30 }); p.sh = 'custom'; refreshAll(); return; }
  if (act === 'seg-del' && p.seg && p.seg.length > 1) { commit(); p.seg.pop(); p.sh = 'custom'; refreshAll(); return; }
  if (act.startsWith('prof-')) { commit(); p.prof = act.slice(5); refreshAll(); return; }
  if (act.startsWith('path-')) { commit(); p.path = act.slice(5); refreshAll(); return; }
  if (act.startsWith('ls0-') || act.startsWith('ls1-')) { commit(); p[act.slice(0, 3)] = act.slice(4); refreshAll(); return; }
  if (act === 'pt-add' && p.pts) { commit(); const e = p.pts[p.pts.length - 1]; p.pts.push([e[0] + 20, e[1], e[2]]); refreshAll(); return; }
  if (act === 'pt-del' && p.pts && p.pts.length > 2) { commit(); p.pts.pop(); refreshAll(); return; }
  if (act.startsWith('type-')) { commit(); p.type = act.slice(5); refreshAll(); return; }
  if (act === 'op-add') { commit(); p.op = 'add'; refreshAll(); return; }
  if (act === 'op-sub') { commit(); p.op = 'sub'; refreshAll(); return; }
  if (act === 'fit') { fit(lastClean ? lastClean.boundingBox : null); return; }
  if (act === 'del') { if (!hasSel()) { toast('Önce silinecek parçayı seç'); return; } removeCur(); return; }
  if (act === 'undo') { doUndo(); return; }
  if (act === 'redo') { doRedo(); return; }
  if (act === 'stl') { exportSTL(); return; }
  if (act === 'scan-import') {
    openScanImport({
      addParts: scanAddParts, addMesh: scanAddMesh, addSolid: scanAddSolid, toast, saveBlob,
      // Ölçüm kontrolü: uydurulan (henüz projeye eklenmemiş) parçalar OCCT tanımına çevrilir, aynı OCCT işçisinde sapma hesabı
      descs: (list) => list.map((q, i) => occtDesc({ ...DEFAULTS, ...q }, i, 'Tarama ' + (i + 1))),
      occt: (op, a) => occtUI.call(op, a),
    });
    return;
  }
  if (act === 'canli-tarama') {
    openCanliTarama({
      addParts: scanAddParts, addMesh: scanAddMesh, addSolid: scanAddSolid, toast, saveBlob,
      descs: (list) => list.map((q, i) => occtDesc({ ...DEFAULTS, ...q }, i, 'Tarama ' + (i + 1))),
      occt: (op, a) => occtUI.call(op, a),
    });
    return;
  }
  if (act === 'parca-tarama') { openParcaTarama({ toast, saveBlob, kalibrasyonAc: () => openKalibrasyon({ toast, saveBlob }) }); return; }
  if (act === 'malzeme-analizi') { openMalzemeAnalizi({ toast }); return; }
  if (act === 'lumen-tarama') { openLumenTarama({ toast }); return; }
  if (act === 'ai-duzenle') { aiDuzenleAc(); return; }
  if (act === 'katalog') {
    openKatalog({
      toast,
      // yüzey seçiliyse yüzeye (delik ağzına), değilse modelin yanına; başlı vidalar kademeli delikte kademeye oturur
      ekle: (t) => { if (face) faceTarifEkle(t, ['iso4762', 'iso4017', 'iso7380'].includes(t.std && t.std.aile)); else { tarifEkle(t); toast(t.ad + ' eklendi'); } },
    });
    return;
  }
  if (act === 'is-emri') { isEmriAc(); return; }
  if (act === 'kamera-kalibrasyon') { openKalibrasyon({ toast, saveBlob }); return; }
  if (act === 'cetvel' || act.startsWith('cetvel-')) {
    openCetvel({
      toast,
      kalibrasyon: () => openKalibrasyon({ toast, saveBlob }),
      sekme: act.slice(7) || undefined,   // cetvel-titresim / cetvel-tirlama: o sekmede açılır
      // seçili parçanın uzunluk alanları (açı alanları hariç); ölçü mm olarak yazılır, birim ayarı yalnız gösterimdir
      alanlar: () => {
        if (!hasSel()) return null;
        const p = cur();
        return { ad: p.name || partName(p, parts.indexOf(p)), liste: fieldsFor(p).filter((f) => f[2] !== 'deg').map(([ad, key]) => ({ ad, key, deger: lenText(+p[key] || 0) })) };
      },
      aktar: (key, mm) => {
        if (!hasSel() || !(mm > 0)) return false;
        commit(); cur()[key] = mm; refreshAll(); return true;
      },
      aciAktar: (eksen, deg) => {
        if (!hasSel() || !['x', 'y', 'z'].includes(eksen)) return false;
        commit(); carry(cur(), () => { cur()['r' + eksen] = deg; }); refreshAll(); return true;
      },
      // Rezonans avcısı: Analiz sekmesindeki son doğal frekans hesabı (yoksa boş)
      modelFrekanslari: () => { const r = femData && Array.isArray(femData.results) ? femData.results.find((x) => x && x.type === 'modal' && x.summary && Array.isArray(x.summary.f)) : null; return r ? r.summary.f.filter((f) => f > 0) : []; },
    });
    return;
  }
  if (act === 'elemanlar') { openElemanlar({ ekle: elemanEkle, toast, stepAl: () => { document.getElementById('elm')?.remove(); occtUI.act('oc-step-yanina'); } }); return; }
  if (act === 'photo-model') { openPhotoModel({ addParts: (l, n, e) => scanAddParts(l.map((q) => ({ ...q, kaynak: 'tahmin' })), n, e), addStd: stdSerbestEkle, toast }); return; }
  if (act === 'mic') { toggleMic(); return; }
  if (act === 'projects') { openDialog(); return; }
  if (act === 'guide') { openGuide(); return; }
  if (act === 'yardim') { yardimAc(); return; }
  if (act === 'muhendis') { muhendisAc(); return; }
  if (act === 'tip-close') { const el = $('tipcard'); if (el) el.style.display = 'none'; return; }
  if (act === 'dlg-close') { closeDialog(); return; }
  if (act === 'dlg-save') { saveProject(($('pname').value || '').trim() || 'model').then(renderDialog); return; }
  if (act === 'dlg-new') {
    commit();
    parts = freshParts(); selOff = null; sel = 0; nextId = 1; projName = 'model'; weldPlan = null; asmAnswers = {}; simData = null; femData = null; mechData = { cs: [], motor: null };
    drawBook = {active:0,pages:[]}; drawCfg = drawSan(null);   // yeni projeye önceki projenin paftaları ve referans ölçüleri taşınmasın
    closeDialog(); refreshAll(true);
    return;
  }
  if (act === 'panel') {
    const w = $('panelwrap');
    const hidden = w.style.display === 'none';
    w.style.display = hidden ? '' : 'none';
    $('b-panel').textContent = hidden ? '▲' : '▼';
    return;
  }

  // çoğaltma
  if (act === 'copy-dup') { doDup(1); return; }
  if (act === 'copy-mx') { doMirror('x'); return; }
  if (act === 'copy-mz') { doMirror('z'); return; }
  if (act === 'copy-lin') { doLinear(); return; }
  if (act === 'copy-circ') { doCircular(); return; }
  // parça yönetimi
  if (act === 'hide') { commit(); p.hidden = !p.hidden; refreshAll(); return; }
  if (act === 'up') { moveCur(-1); return; }
  if (act === 'down') { moveCur(1); return; }
  // görünüm
  if (act.startsWith('view-')) { setView(act.slice(5)); return; }
  if (act === 'ortho') { setOrtho(!settings.ortho); renderPanel(); return; }
  if (act === 'measure') { setMeasure(!measure.on); renderPanel(); return; }
  if (act.startsWith('dim-')) { settings.dim = act.slice(4); afterSettings(); return; }
  if (act.startsWith('unit-')) { settings.unit = UNIT_AD[act.slice(5)] || settings.unit; afterSettings(); return; }
  if (act.startsWith('snap-')) { settings.snap = Number(act.slice(5)); afterSettings(); return; }
  if (act.startsWith('drag-')) { settings.drag = act.slice(5); afterSettings(); return; }
  if (act === 'move') {
    settings.move = !settings.move;
    renderPanel();
    toast(settings.move ? 'Taşı açık: seçili parçayı parmakla sürükle. Dokunarak başka parça seç.' : 'Taşı kapalı: sürükleme sahneyi döndürür.');
    return;
  }
  // kesit
  if (act === 'sec-toggle') {
    section.on = !section.on;
    if (section.on) { const [a, b] = modelRange(section.axis); section.pos = (a + b) / 2; }
    applySection(); renderPanel();
    return;
  }
  if (act.startsWith('sec-') && 'xyz'.includes(act.slice(4)) && act.length === 5) {
    section.axis = act.slice(4);
    const [a, b] = modelRange(section.axis); section.pos = (a + b) / 2;
    applySection(); renderPanel();
    return;
  }
  if (act === 'sec-flip') { section.flip = !section.flip; applySection(); renderPanel(); return; }
});

// Yazarken paneli yeniden çizme (klavye kapanmasın); sadece modeli güncelle
let lastKey = '', lastAt = 0;
document.addEventListener('input', (e) => {
  const el = e.target;
  const d = el.dataset || {};
  if (d.wf) { weldUI.input(el, 'input'); return; }
  if (d.wg) { if (d.wg === 'mat') weightUI.input(el, 'change'); return; }
  if (d.kl) { if (d.kl === 'plastik') kalipUI.input(el); return; }   // sayılar değişince (change) işlenir
  if (d.cf) return;   // maliyet girdileri değişince (change) işlenir
  if (d.as) { asmUI.input(el, 'input'); return; }
  if (d.cs === 'speed') { camUI.input(el, 'input'); return; }
  if (d.c5) { if (d.c5 === 'pos') cam5UI.input(el, 'input'); return; }
  if (d.lz) { if (d.lz === 'speed') latheUI.input(el, 'input'); return; }
  if (d.fm) { if (d.fm === 'frame' || d.fm.startsWith('me.')) femUI.input(el); return; }
  if (d.cs || d.cn || d.ct || d.co) return;   // CNC: değişince işlenir
  if (d.sf || d.sv || d.st) { simUI.input(el, 'input'); return; }
  if (d.thk) {
    const key = { yan: 'thYan', olcu: 'thOlcu', adim: 'thP' }[d.thk];
    if (!key) return;
    cp[key] = key === 'thP' ? +el.value : el.value;
    if (key === 'thOlcu' && el.value !== 'ozel') cp.thP = DIS.madimlar(el.value)[0];
    renderPanel(); return;
  }
  if (d.tht) { cp.thAd = String(el.value).slice(0, 40); return; }
  if (d.spk) {
    const key = { tur: 'spTur', olcu: 'spOlcu', boy: 'spBoy' }[d.spk];
    if (!key) return;
    cp[key] = key === 'spBoy' ? +el.value : el.value;
    const o = STD.normalize({ tur: cp.spTur, olcu: cp.spOlcu, boy: cp.spBoy });
    cp.spTur = o.tur; cp.spOlcu = o.olcu; cp.spBoy = o.boy;
    renderPanel(); return;
  }
  if (d.sm || d.sp || d.sl2) return;   // değişince (change) işlenir
  if (d.s) {
    section.pos = el.valueAsNumber;
    applySection();
    const sl = document.querySelector('[data-sl]');
    if (sl) sl.textContent = 'Kesit konumu: ' + lenText(section.pos);
    return;
  }
  if (d.c) {
    const v = el.valueAsNumber;
    if (isFinite(v)) cp[d.c] = d.u === 'len' ? fromUnit(v, settings.unit) : v;
    if (['n', 'dx', 'dy', 'dz', 'cn', 'ang'].includes(d.c)) cp.touched = true;
    if (d.c === 'lkg' && tab === 'str') { clearTimeout(window.__lkgT); window.__lkgT = setTimeout(() => { const ae = document.activeElement; renderPanel(); const ne = document.querySelector('#tabbody input[data-c="lkg"]'); if (ne && ae && ae.dataset && ae.dataset.c === 'lkg') { ne.focus(); const v = ne.value; ne.value = ''; ne.value = v; } }, 600); }
    return;
  }
  if (d.j === 'val') {
    const c = cur();
    if (!c.joint || !isFinite(el.valueAsNumber)) return;
    const key = c.id + '.jval', now = Date.now();
    if (key !== lastKey || now - lastAt > 1500) { commit(); updateToolbar(); }
    lastKey = key; lastAt = now;
    setJointVal(c, el.valueAsNumber);
    rebuildCanli();
    const isH = c.joint.type === 'hinge';
    const jl = document.querySelector('[data-jl]');
    if (jl) jl.textContent = (isH ? 'Açı: ' + fmtNum(c.joint.val, 1) + '°' : 'Kayma: ' + lenText(c.joint.val));
    scheduleSave();
    return;
  }
  if (d.vr !== undefined || d.vc) {
    const skey = 'vr.' + (d.vr ?? d.vc), snow = Date.now();
    if (skey !== lastKey || snow - lastAt > 1500) { commit(); updateToolbar(); }
    lastKey = skey; lastAt = snow;
    if (d.vr !== undefined) {
      const v = paramCfg.list[+d.vr], ad = el.value.trim().slice(0, 40);
      // ad boş, "Ana" ya da başka varyantla aynıysa eski ad kalır
      if (v && ad && ad.toLowerCase() !== PRM.ANA.toLowerCase() && !paramCfg.list.some((x) => x !== v && x.ad.toLowerCase() === ad.toLowerCase())) { v.ad = ad; el.style.color = ''; } else el.style.color = '#f87171';
      const ak = document.getElementById('vr-aktif'); if (ak) ak.textContent = paramCfg.aktif < 0 ? PRM.ANA : paramCfg.list[paramCfg.aktif].ad;
      scheduleSave(); return;
    }
    const j = d.vc.indexOf(','), v = paramCfg.list[+d.vc.slice(0, j)], vad = d.vc.slice(j + 1);
    if (!v) return;
    v.deg = { ...(v.deg || {}) };
    const x = el.value.trim();
    if (x) v.deg[vad] = x.slice(0, 500); else delete v.deg[vad];
    applyParams(); rebuildCanli(); paramInfoUpdate(cur()); scheduleSave();
    return;
  }
  if (d.pv || d.pe || d.roll) {
    const c = cur();
    if (d.roll) { const v = Math.round(el.valueAsNumber); rollTo = v >= parts.length ? null : Math.max(1, v); const rv = document.getElementById('roll-v'); if (rv) rv.textContent = (rollTo ?? parts.length) + ' / ' + parts.length; rebuildCanli(); return; }
    const skey = (d.pv ? 'pv.' + d.pv : c.id + '.pe.' + d.pe), snow = Date.now();
    if (skey !== lastKey || snow - lastAt > 1500) { commit(); updateToolbar(); }
    lastKey = skey; lastAt = snow;
    if (d.pv) {
      const [i, f] = d.pv.split(','), row = paramVars[+i];
      if (!row) return;
      row[f] = el.value.trim();
    } else {
      const ex = el.value.trim();
      c.eq = { ...(c.eq || {}) };
      if (ex) c.eq[d.pe] = ex; else delete c.eq[d.pe];
      if (!Object.keys(c.eq).length) delete c.eq;
    }
    applyParams(); rebuildCanli(); paramInfoUpdate(c); scheduleSave();
    return;
  }
  if (d.fl || d.tkg) {
    const c = cur(), v = el.valueAsNumber;
    if (c.sm !== 'tava' || !isFinite(v)) return;
    const skey = c.id + '.fl' + (d.fl || 'kg'), snow = Date.now();
    if (skey !== lastKey || snow - lastAt > 1500) { commit(); updateToolbar(); }
    lastKey = skey; lastAt = snow;
    if (d.fl) { c.fl = { ...(c.fl || {}), [d.fl]: Math.max(fromUnit(v, settings.unit), 0) }; } else c.kg = Math.max(fromUnit(v, settings.unit), 0);
    rebuildCanli(); tavaInfoUpdate(c); scheduleSave();
    return;
  }
  if (d.seg) {
    const [si, key] = d.seg.split(','), c = cur(), v = el.valueAsNumber;
    if (!c.seg || !c.seg[+si] || !isFinite(v)) return;
    const skey = c.id + '.seg' + d.seg, snow = Date.now();
    if (skey !== lastKey || snow - lastAt > 1500) { commit(); updateToolbar(); }
    lastKey = skey; lastAt = snow;
    c.seg[+si][key] = key === 'L' ? fromUnit(v, settings.unit) : v;
    c.sh = 'custom';
    rebuildCanli();
    const info = document.querySelector('#tabbody .lbl:last-of-type');
    const sc = sheetCalc(c);
    if (info) { info.innerHTML = sc.ok ? 'Açınım boyu: <b>' + lenText(sc.flatL) + '</b> × ' + lenText(sc.W) + ' · ' + sc.bends.length + ' büküm' : '⚠ ' + sc.err; info.style.color = sc.ok ? '#cbd5e1' : '#f87171'; }
    scheduleSave();
    return;
  }
  if (d.abv !== undefined) { const c = cur(); commit(); if (+el.value) c.abV = +el.value; else delete c.abV; renderPanel(); scheduleSave(); return; }
  if (d.abrm !== undefined) return;   // Enter / alan değişince (change) işlenir: yazarken panel yeniden çizilmesin
  if (d.pmat) { commit(); cur().mat = el.value; refreshAll(); return; }
  if (d.pf) { commit(); cur().pf = el.value; refreshAll(); return; }
  if (d.antet || d.cutpct || d.cutangle || d.cutpct2 || d.cutsplit || d.detailnum || d.auxnum) return; // kesit sayıları change ile kaydedilir
  if (d.dc) { commit(); drawCfg = drawSan({ ...drawCfg, [d.dc]: d.dc === 'ra' ? +el.value : el.value }); renderPanel(); scheduleSave(); return; }
  if (d.pfit) { const c = cur(); commit(); if (el.value) c.fit = el.value; else delete c.fit; renderPanel(); scheduleSave(); return; }
  if (d.hw) {
    const key = { tur: 'hwTur', std: 'hwStd', olcu: 'hwOlcu', adim: 'hwAdim', seri: 'hwSeri' }[d.hw];
    if (!key) return;
    cp[key] = key === 'hwAdim' ? +el.value : el.value;
    if (key === 'hwOlcu' || key === 'hwTur') cp.hwAdim = 0;   // yeni ölçüde kaba adım
    hwSync(); renderPanel(); return;
  }
  if (d.dh) { dhInput(el); return; }
  if (d.mc) { mechInput(el); return; }
  if (d.boru && hasSel() && cur().type === 'sweep') {
    if (!el.value) return;
    const [D, s] = el.value.split(',').map(Number), q = cur();
    commit(); q.prof = 'tube'; q.d = D; q.di = r4g(D - 2 * s); refreshAll(true); scheduleSave(); return;
  }
  if (d.kb) { const v = parseFloat(String(el.value).replace(',', '.')); if (Number.isFinite(v) && v > 0) { kb[d.kb] = v; disposeOverlay(faceGroup); if (kb.y1 && kb.y2) { faceGroup.add(regionMesh(faceRegion(kb.y1.normal, kb.y1.point, null).out, 0xfacc15, 0.45)); kaburgaOnizle(); } } return; }
  if (d.yk !== undefined) { const v = el.valueAsNumber; if (face && face.kon && Number.isFinite(v)) yuzNoktaKoy(yuzdeNokta(face.kon, +d.yk, fromUnit(v, settings.unit))); return; }
  if (d.an) {
    const [key, which] = d.an.split(','), st = anim.cfg[key], dd = animDrivers().find((x) => x.key === key);
    if (!st || !dd || !isFinite(el.valueAsNumber)) return;
    st[which] = dd.unit === '°' ? el.valueAsNumber : fromUnit(el.valueAsNumber, settings.unit);
    return;
  }
  if (d.mv) {
    const [aid, idx] = d.mv.split(',').map(Number), A = parts.find((x) => x.id === aid), m = A && A.mates && A.mates[idx];
    if (!m || !isFinite(el.valueAsNumber)) return;
    const mkey = 'mv' + d.mv, mnow = Date.now();
    if (mkey !== lastKey || mnow - lastAt > 1500) { commit(); updateToolbar(); }
    lastKey = mkey; lastAt = mnow;
    m.v = d.u === 'len' ? fromUnit(el.valueAsNumber, settings.unit) : el.valueAsNumber;
    rebuildCanli(); scheduleSave();
    return;
  }
  if (d.pt) {
    const [pi, ax] = d.pt.split(',').map(Number), c = cur();
    if (!c.pts || !c.pts[pi] || !isFinite(el.valueAsNumber)) return;
    const pkey = c.id + '.pt' + d.pt, pnow = Date.now();
    if (pkey !== lastKey || pnow - lastAt > 1500) { commit(); updateToolbar(); }
    lastKey = pkey; lastAt = pnow;
    c.pts[pi][ax] = fromUnit(el.valueAsNumber, settings.unit);
    rebuildCanli();
    scheduleSave();
    return;
  }
  const k = d.k;
  if (!k) return;
  const key = cur().id + '.' + k, now = Date.now();
  if (key !== lastKey || now - lastAt > 1500) { commit(); updateToolbar(); }
  lastKey = key; lastAt = now;
  if (d.t === 'text') { cur()[k] = el.value; renderChips(); scheduleSave(); return; }
  const setv = () => { cur()[k] = d.u === 'deg' ? el.valueAsNumber : fromUnit(el.valueAsNumber, settings.unit); };
  if (POSE_KEYS.includes(k)) carry(cur(), setv); else setv();
  if (cur().gear && DISLI_ANAHTAR.includes(k)) { const once = cur().h; regenGear(cur()); if (cur().h !== once) syncInputs(); }
  rebuildCanli();
  if (cur().sm === 'tava') tavaInfoUpdate(cur());
  if (cur().kaynak) { const ks = document.querySelector('#tabbody [data-kaynak]'); if (ks) ks.outerHTML = kaynakSatiri(cur()); }
  scheduleSave();
});

/* ================= Sesli komut ================= */
function describe(c) {
  if (c.cmd === 'add') return TYPE_LABEL[c.type] + (c.op === 'sub' ? ' oyuğu' : '') + ' eklendi';
  if (c.cmd === 'set') return 'ölçü değişti';
  if (c.cmd === 'rotate') return c.axis.toUpperCase() + ' ekseninde ' + c.deg + '° döndürüldü';
  if (c.cmd === 'copy') return 'kopyalandı';
  if (c.cmd === 'mirror') return c.axis.toUpperCase() + ' yönünde aynalandı';
  if (c.cmd === 'view') return 'görünüm değişti';
  return 'tamam';
}

function applyCommands(cmds, heard) {
  for (const c of cmds) {
    let ok = true;
    switch (c.cmd) {
      case 'undo': ok = doUndo(); break;
      case 'redo': ok = doRedo(); break;
      case 'fit': fit(lastClean ? lastClean.boundingBox : null); break;
      case 'export': exportSTL(); return;
      case 'save': saveProject(projName || 'model'); return;
      case 'delete': ok = hasSel() ? removeCur() : (toast('Önce silinecek parçayı seç'), false); break;
      case 'add': addPart(c.type, c.op, c.dims); break;
      case 'set': if (!needPart()) return; commit(); if (POSE_KEYS.includes(c.key)) carry(cur(), () => { cur()[c.key] = c.value; }); else cur()[c.key] = c.value; refreshAll(); break;
      case 'rotate': if (!needPart()) return; commit(); carry(cur(), () => { cur()['r' + c.axis] = c.deg; }); refreshAll(); break;
      case 'copy': doDup(c.count); break;
      case 'mirror': doMirror(c.axis); break;
      case 'view': setView(c.view); break;
      default:
        toast('Anlayamadım: "' + heard + '"');
        return;
    }
    if (ok) toast('🎤 "' + heard + '" → ' + describe(c));
  }
}

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;
function toggleMic() {
  if (!SR) { toast('Bu tarayıcıda sesli komut yok. Chrome kullan.'); return; }
  if (rec) { rec.stop(); return; }
  rec = new SR();
  rec.lang = 'tr-TR';
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  rec.onresult = (e) => {
    const text = e.results[0][0].transcript;
    applyCommands(parseVoice(text), text);
  };
  rec.onerror = (e) => {
    toast(e.error === 'not-allowed' ? 'Mikrofon izni verilmedi' : 'Ses hatası: ' + e.error);
  };
  rec.onend = () => { rec = null; $('b-mic').classList.remove('rec'); };
  $('b-mic').classList.add('rec');
  toast('Dinliyorum... örnek: "elli milimetre çapında silindir ekle"');
  try { rec.start(); } catch (err) { rec = null; $('b-mic').classList.remove('rec'); }
}

/* ================= Rehber ve örnek projeler ================= */
// Hazır makineyi ekrandaki modelin yanına ekler (önceki model kalır). Dönüş: ana parça ya da null
function ornekEkle(key) {
  const ex = buildExample(key);
  if (!ex) return null;
  commit();
  const dolu = parts.some((q) => !q.hidden) && lastClean ? lastClean.boundingBox.max.x : null, eskiN = parts.length;
  const yeniId = new Map(ex.parts.map((q) => [q.id, nextId++]));
  const cev = (id) => yeniId.get(id);
  for (const q of ex.parts) {
    const c = JSON.parse(JSON.stringify(q));
    c.id = cev(q.id);
    if (c.parent != null) c.parent = cev(c.parent);
    if (c.mates) c.mates = c.mates.map((m) => ({ ...m, b: cev(m.b) }));
    parts.push(c);
  }
  for (const { o, yer, ad } of ex.elemanlar || []) { const m = elemanEkle(o, yer, true); if (m && ad) m.name = ad; }
  cleanLinks(parts);
  const yeni = parts.slice(eskiN);
  if (dolu != null) {
    let mn = Infinity;
    for (const q of yeni) if (q.op !== 'sub') { const g = makeBrush(q, pickMat).geometry; g.computeBoundingBox(); mn = Math.min(mn, g.boundingBox.min.x); g.dispose(); }
    if (Number.isFinite(mn)) { const dx = Math.round(dolu + 50 - mn); for (const q of yeni) q.x = pos(q.x) + dx; }
  } else projName = ex.name;
  selOff = null; sel = (yeni.find((q) => q.id === cev(ex.sel)) || yeni[0]).id;
  tab = 'dims';
  refreshAll(true);
  toast(ex.name + (dolu != null ? ' modelin yanına eklendi' : ' eklendi'));
  return yeni[0];
}
// Ekranda model varken örnek seçilince: yanına mı, yeni proje olarak mı? (eskiden sormadan yerine geçiyordu)
function ornekSor(key, is) {
  if (!parts.length) { is(() => loadExample(key)); return; }
  const ad = (EXAMPLES.find((e) => e.key === key) || {}).name || 'Örnek', d = document.createElement('div');
  d.id = 'orneksor'; d.setAttribute('role', 'dialog');
  d.style.cssText = 'position:fixed;inset:0;z-index:62;display:flex;align-items:flex-end;justify-content:center;background:rgba(3,8,18,.6);font-family:system-ui,sans-serif';
  const bs = 'display:block;width:100%;min-height:50px;margin-top:9px;border:0;border-radius:13px;font:600 15px system-ui,sans-serif;';
  d.innerHTML = '<div style="width:min(460px,100%);box-sizing:border-box;padding:18px 16px 22px;border-radius:20px 20px 0 0;background:#111a2c;color:#e6ecf5"><b style="font-size:16px">' + esc(ad) + '</b><div style="margin-top:4px;font-size:13.5px;color:#9aa8bc">Ekranda ' + parts.length + ' parça var.</div>' +
    '<button data-os="ekle" style="' + bs + 'background:#f0a43a;color:#1b1304">Yanına ekle</button><button data-os="ac" style="' + bs + 'background:#273449;color:#e6ecf5">Ekrandakini kapat, bunu aç</button><button data-os="" style="' + bs + 'background:transparent;color:#9aa8bc">Vazgeç</button></div>';
  d.addEventListener('click', (e) => {
    const b = e.target.closest('[data-os]');
    if (!b && e.target !== d) return;
    d.remove();
    if (b && b.dataset.os) is(() => (b.dataset.os === 'ekle' ? ornekEkle(key) : loadExample(key)));
  });
  document.body.appendChild(d);
}
function loadExample(key) {
  const ex = buildExample(key);
  if (!ex) return;
  commit();
  parts = ex.parts; nextId = ex.nextId; selOff = null; sel = ex.sel; projName = ex.name; weldPlan = null; asmAnswers = {}; simData = null; femData = null; mechData = { cs: [], motor: null };
  drawBook = {active:0,pages:[]}; drawCfg = drawSan(null);
  cleanLinks(parts);
  if (ex.anim) Object.assign(anim.cfg, ex.anim);
  if (ex.elemanlar) for (const { o, yer, ad } of ex.elemanlar) { const m = elemanEkle(o, yer, true); if (m && ad) m.name = ad; }
  tab = 'dims';
  refreshAll(true);
  showTip('📘 ' + ex.name, ex.tip);
}
function showTip(title, text) {
  let el = $('tipcard');
  if (!el) {
    el = document.createElement('div');
    el.id = 'tipcard';
    el.style.cssText = 'position:absolute;left:8px;right:8px;top:8px;z-index:5;background:rgba(15,23,42,.94);border:1px solid #0284c7;border-radius:10px;padding:8px 36px 8px 10px;font-size:13px;line-height:1.35;color:#e2e8f0';
    view.appendChild(el);
  }
  el.innerHTML = `<b style="color:#7dd3fc">${esc(title)}</b><br>${esc(text)}<button data-act="tip-close" style="position:absolute;right:4px;top:4px;flex:none;width:28px;padding:4px 0;background:#1e293b">✕</button>`;
  el.style.display = 'block';
}
// 🔎 Nasıl yaparım?: kullanıcı cümlesinden konu bulur; "Beni oraya götür" sekmeyi açar ve eylemleri sırayla çalıştırır
function yardimGit(g) {
  if (!g) return;
  if (g.tab) gotoTab(g.tab);
  for (const a of g.act || []) clickAct(a);
}
// yeni arayüzde "Yerini ekranda göster": düğmeyi yapmadan, nerede olduğunu işaretler (kabuk: yeni/shell.js)
function yardimAc(sorgu) { const sh = window.__shell; openYardim({ bolum: 'makine', sorgu, git: yardimGit, goster: sh && sh.goster ? (g) => sh.goster(g) : null }); }
function openGuide() {
  let o = $('guideov');
  if (o) o.remove();
  o = document.createElement('div');
  o.id = 'guideov';
  // yeni arayüzün renk ve ölçüleriyle (değişken yoksa klasik arayüzde aynı değerler)
  o.innerHTML = `<style>
#guideov{position:fixed;inset:0;z-index:45;overflow-y:auto;background:var(--bg,#0a1120);color:var(--text,#e6ecf5);font-family:var(--font,system-ui,sans-serif);padding:0 14px 28px}
#guideov .gh{position:sticky;top:0;z-index:1;display:flex;align-items:center;gap:8px;margin:0 -14px 12px;padding:10px 8px 10px 16px;background:var(--bg,#0a1120);border-bottom:1px solid var(--line,#24304a)}
#guideov .gh b{flex:1;font-size:17px;font-weight:600}
#guideov .gx{flex:none;width:44px;height:44px;padding:0;border:0;border-radius:12px;background:transparent;color:var(--text,#e6ecf5);font-size:20px}
#guideov .gc{display:flex;align-items:center;gap:12px;width:100%;min-height:58px;padding:10px 14px;margin-bottom:8px;border:1px solid var(--line,#24304a);border-radius:14px;background:var(--s1,#111a2c);color:inherit;text-align:left;text-decoration:none;font:inherit}
#guideov .gc.on{border-color:rgba(240,164,58,.55);background:var(--acc-soft,rgba(240,164,58,.15))}
#guideov .gc i{font-style:normal;font-size:20px;width:28px;text-align:center;flex:none}
#guideov .gc span{display:flex;flex-direction:column;min-width:0}
#guideov .gc b{font-size:15px;font-weight:600}
#guideov .gc small,#guideov .gs{font-size:12.5px;color:var(--muted,#9aa8bc);line-height:1.35}
#guideov h4{margin:18px 2px 8px;font-size:11.5px;font-weight:600;letter-spacing:.08em;color:var(--muted,#9aa8bc)}
#guideov .gg{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#guideov .ge{display:block;padding:10px 11px;border:1px solid var(--line,#24304a);border-radius:12px;background:var(--s1,#111a2c);color:inherit;text-align:left;white-space:normal;font:inherit}
#guideov .ge b{display:block;font-size:14px;font-weight:600}
#guideov .ge small{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin-top:3px;font-size:12px;color:var(--muted,#9aa8bc);line-height:1.35}
#guideov details{margin-top:8px;border:1px solid var(--line,#24304a);border-radius:12px;background:var(--s1,#111a2c)}
#guideov summary{padding:12px 14px;font-size:14px;font-weight:600;cursor:pointer}
#guideov .gt{padding:0 14px 10px}
#guideov .gt b{display:block;margin:8px 0 3px;font-size:13px;color:var(--acc,#f0a43a);font-weight:600}
#guideov .gt div{font-size:13px;line-height:1.4;margin:2px 0;color:#cdd6e3}
</style>` +
    '<div class="gh"><b>Yardım ve örnekler</b><button data-g="close" class="gx" aria-label="Kapat">✕</button></div>' +
    '<button data-g="yardim" class="gc on"><i>🔎</i><span><b>Nasıl yaparım?</b><small>Ne yapmak istediğini kendi cümlenle yaz, adım adım anlatsın</small></span></button>' +
    `<a href="${/\/yeni\//.test(location.pathname) ? '../' : ''}kilavuz/index.html" class="gc"><i>📖</i><span><b>Komut kılavuzu</b><small>Bütün komutlar, sesli komutlar ve tuşlar</small></span></a>` +
    '<h4>HAZIR ÖRNEKLER</h4><div class="gs" style="margin:0 2px 8px">Bir örneğe dokun: proje yüklenir, ne deneyeceğin yazar. Önceki çalışman ↶ Geri ile geri gelir.</div>' +
    '<div class="gg">' + EXAMPLES.map((e) => `<button data-ex="${e.key}" class="ge"><b>${e.icon} ${esc(e.name)}</b><small>${esc(e.about)}</small></button>`).join('') + '</div>' +
    '<details><summary>Kısa ipuçları</summary><div class="gt">' +
    GUIDE.map((g) => `<b>${esc(g.t)}</b>` + g.s.map((x) => `<div>• ${esc(x)}</div>`).join('')).join('') +
    '<div class="gs" style="margin-top:8px">Her sekmenin altındaki gri yazı o sekmenin kısa açıklamasıdır.</div></div></details>';
  o.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.g === 'close') { o.remove(); return; }
    if (b.dataset.g === 'yardim') { o.remove(); yardimAc(); return; }
    if (b.dataset.ex) {
      // büyük makinede kurulum telefonda birkaç saniye sürer: önce "kuruluyor" görünsün, iş bir kare sonra başlasın (ekran donmuş sanılmasın)
      o.remove();
      ornekSor(b.dataset.ex, (yap) => {
      const ad = (EXAMPLES.find((e) => e.key === b.dataset.ex) || {}).name || 'Örnek';
      const k = document.createElement('div');
      k.id = 'kuruluyor'; k.setAttribute('role', 'status');
      k.style.cssText = 'position:fixed;left:50%;top:40%;transform:translate(-50%,-50%);z-index:60;padding:14px 18px;border-radius:14px;background:rgba(15,23,42,.94);color:#e6ecf5;border:1px solid #33415d;font:600 15px system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.4)';
      k.textContent = '⏳ ' + ad + ' kuruluyor…';
      document.body.appendChild(k);
      requestAnimationFrame(() => setTimeout(() => { try { yap(); } finally { k.remove(); } }, 0));
      });
    }
  });
  document.body.appendChild(o);
  try { localStorage.setItem('cizim:guideSeen', '1'); } catch (e) { /* */ }
}


/* ================= Masaüstü komut sistemi ================= */
// Kısayollar yalnızca 3B çalışma alanı odaktayken çalışır.
// Form alanları ve metin editörleri ShortcutResolver tarafından korunur.
const commandRegistry = new CommandRegistry();
const shortcutResolver = new ShortcutResolver();
const commandDispatcher = new CommandDispatcher(commandRegistry, {
  getContext: () => ({ hasSelection: hasSel(), partCount: parts.length, tab, unit: settings.unit }),
  onError: ({ error }) => toast(error.message || 'Komut çalıştırılamadı.')
});

const registerCadCommand = (definition) => commandRegistry.register(definition);
// parça ya da onunla taşınan alt parçalarından birinin konumu / açısı değişkene bağlıysa komut değiştirmez (ƒx kuralı)
const POSE_EQ = ['x', 'y', 'z', 'rx', 'ry', 'rz'];
const poseLocked = (p) => [p, ...descendantsOf(parts, p.id)].some((q) => q.eq && POSE_EQ.some((k) => q.eq[k]));
// merkezden boydan boya deliğin sığacağı çap sınırı (parçanın en dar kesiti)
function holeRoom(p) {
  if (p.type === 'box') return Math.min(clamp(p.w), clamp(p.l));
  if (p.type === 'cone') return p.d2 > 0 ? Math.min(clamp(p.d), clamp(p.d2)) : 0;
  return clamp(p.d);
}

let commandUiLanguage = 'tr';
// komut adlarının dili uygulamanın dilini izler; paletteki TR / EN düğmesiyle ayrıca seçilebilir
const komutDili = () => { let k = null; try { k = localStorage.getItem('cizim:command-language'); } catch (e) { /* */ } return k === 'en' || k === 'tr' ? k : (window.__dil && window.__dil.dil) || 'tr'; };
commandUiLanguage = komutDili();
window.addEventListener('cizim:dil', () => { commandUiLanguage = komutDili(); });
let commandPalette = null;
let commandPaletteInput = null;
let commandPaletteResults = null;
function closeCommandPalette() {
  if (commandPalette) commandPalette.hidden = true;
  if (document.activeElement === commandPaletteInput) view.focus({ preventScroll: true });
}
function renderCommandPaletteResults(query = '') {
  if (!commandPaletteResults) return;
  const q = String(query).trim().toLocaleLowerCase('tr-TR');
  const items = commandRegistry.list().filter((c) => {
    const hay = [c.id, c.names.tr, c.names.en, ...c.aliases.tr, ...c.aliases.en].join(' ').toLocaleLowerCase('tr-TR');
    return !q || hay.includes(q);
  }).slice(0, 10);
  commandPaletteResults.replaceChildren();
  for (const command of items) {
    const button = document.createElement('button');
    button.type = 'button';
    button.style.cssText = 'display:flex;width:100%;justify-content:space-between;gap:12px;padding:10px 12px;border:0;border-radius:8px;background:transparent;color:#e5e7eb;text-align:left;cursor:pointer';
    const label = document.createElement('span');
    label.textContent = command.names[commandUiLanguage] || command.names.tr;
    const shortcut = document.createElement('small');
    shortcut.textContent = command.shortcuts.join(' · ');
    shortcut.style.color = '#94a3b8';
    button.append(label, shortcut);
    button.addEventListener('mouseenter', () => { button.style.background = '#263449'; });
    button.addEventListener('mouseleave', () => { button.style.background = 'transparent'; });
    button.addEventListener('click', () => {
      closeCommandPalette();
      commandDispatcher.dispatch(command.id, {}, { source: 'palette' }).catch(() => {});
    });
    commandPaletteResults.appendChild(button);
  }
  if (!items.length) {
    const empty = document.createElement('p');
    empty.textContent = commandUiLanguage === 'en' ? 'No matching command. Example: BOX 100 50 30' : 'Eşleşen komut bulunamadı. Örnek: BOX 100 50 30';
    empty.style.cssText = 'margin:8px 12px;color:#94a3b8;font-size:13px';
    commandPaletteResults.appendChild(empty);
  }
}
function openCommandPalette() {
  if (!commandPalette) {
    commandPalette = document.createElement('section');
    commandPalette.setAttribute('aria-label', 'Komut paleti');
    commandPalette.style.cssText = 'position:fixed;z-index:10000;top:12vh;left:50%;transform:translateX(-50%);width:min(560px,calc(100vw - 28px));max-height:70vh;overflow:auto;padding:12px;background:#111c2e;border:1px solid #475569;border-radius:14px;box-shadow:0 18px 60px #0009;color:#e5e7eb';
    const heading = document.createElement('div');
    const headingLabel = document.createElement('span');
    headingLabel.textContent = commandUiLanguage === 'en' ? 'COMMAND PALETTE  ·  Ctrl+K' : 'KOMUT PALETİ  ·  Ctrl+K';
    const languageButton = document.createElement('button');
    languageButton.type = 'button';
    languageButton.textContent = commandUiLanguage === 'en' ? 'TR' : 'EN';
    languageButton.title = commandUiLanguage === 'en' ? 'Switch to Turkish' : 'Switch to English';
    languageButton.style.cssText = 'float:right;padding:3px 8px;border:1px solid #475569;border-radius:6px;background:#1e293b;color:#e5e7eb;cursor:pointer';
    languageButton.addEventListener('click', () => {
      commandUiLanguage = commandUiLanguage === 'tr' ? 'en' : 'tr';
      try { localStorage.setItem('cizim:command-language', commandUiLanguage); } catch (e) { /* */ }
      headingLabel.textContent = commandUiLanguage === 'en' ? 'COMMAND PALETTE  ·  Ctrl+K' : 'KOMUT PALETİ  ·  Ctrl+K';
      languageButton.textContent = commandUiLanguage === 'en' ? 'TR' : 'EN';
      languageButton.title = commandUiLanguage === 'en' ? 'Switch to Turkish' : 'Switch to English';
      commandPaletteInput.placeholder = commandUiLanguage === 'en' ? 'Type a command… e.g. BOX 100 50 30 / KUTU' : 'Komut yaz… ör. BOX 100 50 30 / KUTU';
      renderCommandPaletteResults(commandPaletteInput.value);
    });
    heading.append(headingLabel, languageButton);
    heading.style.cssText = 'padding:4px 8px 10px;color:#94a3b8;font-size:11px;font-weight:700;letter-spacing:.08em';
    commandPaletteInput = document.createElement('input');
    commandPaletteInput.type = 'text';
    commandPaletteInput.placeholder = commandUiLanguage === 'en' ? 'Type a command… e.g. BOX 100 50 30 / KUTU' : 'Komut yaz… ör. BOX 100 50 30 / KUTU';
    commandPaletteInput.autocomplete = 'off';
    commandPaletteInput.spellcheck = false;
    commandPaletteInput.style.cssText = 'box-sizing:border-box;width:100%;padding:13px 14px;border:1px solid #64748b;border-radius:9px;background:#0b1220;color:#fff;font-size:16px;outline:none';
    commandPaletteResults = document.createElement('div');
    commandPaletteResults.style.cssText = 'display:grid;gap:3px;margin-top:9px';
    commandPalette.append(heading, commandPaletteInput, commandPaletteResults);
    document.body.appendChild(commandPalette);
    commandPaletteInput.addEventListener('input', () => renderCommandPaletteResults(commandPaletteInput.value));
    commandPaletteInput.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') { event.preventDefault(); closeCommandPalette(); }
      if (event.key === 'Enter') {
        const line = commandPaletteInput.value.trim();
        if (!line) return;
        event.preventDefault();
        closeCommandPalette();
        // çalışma sırasındaki hatayı dispatcher zaten gösterir (onError); burada yalnız ayrıştırma hataları
        commandDispatcher.dispatchLine(line, { source: 'terminal' }).catch((error) => { if (error.code !== 'EXECUTION_FAILED' && error.code !== 'NOT_AVAILABLE') toast(error.message); });
      }
    });
    commandPalette.addEventListener('pointerdown', (event) => event.stopPropagation());
    renderCommandPaletteResults();
  }
  commandPalette.hidden = false;
  commandPaletteInput.value = '';
  renderCommandPaletteResults();
  commandPaletteInput.focus({ preventScroll: true });
}

registerCadCommand({
  id: 'model.createBox', names: { tr: 'Kutu oluştur', en: 'Create box' },
  aliases: { tr: ['kutu', 'kutu oluştur'], en: ['box', 'create box'] },
  description: { tr: 'İsteğe bağlı genişlik, derinlik ve yükseklik (mm)', en: 'Optional width, depth and height (mm)' },
  parameters: [
    { name: 'width', type: 'number', min: 0.1 },
    { name: 'depth', type: 'number', min: 0.1 },
    { name: 'height', type: 'number', min: 0.1 }
  ],
  category: 'model', shortcuts: ['B'],
  execute: (_ctx, args) => { const dims = {}; if (args.width != null) dims.w = args.width; if (args.depth != null) dims.l = args.depth; if (args.height != null) dims.h = args.height; return addPart('box', 'add', Object.keys(dims).length ? dims : undefined); }
});
registerCadCommand({
  id: 'model.createCylinder', names: { tr: 'Silindir oluştur', en: 'Create cylinder' },
  aliases: { tr: ['silindir'], en: ['cylinder'] },
  category: 'model', shortcuts: ['C'],
  execute: () => addPart('cylinder', 'add')
});
registerCadCommand({
  id: 'model.createSphere', names: { tr: 'Küre oluştur', en: 'Create sphere' },
  aliases: { tr: ['küre'], en: ['sphere'] },
  category: 'model', shortcuts: ['S'],
  execute: () => addPart('sphere', 'add')
});
registerCadCommand({
  id: 'model.createCone', names: { tr: 'Koni oluştur', en: 'Create cone' },
  aliases: { tr: ['koni'], en: ['cone'] },
  category: 'model', shortcuts: ['K'],
  execute: () => addPart('cone', 'add')
});
registerCadCommand({
  id: 'model.deleteSelected', names: { tr: 'Seçili parçayı sil', en: 'Delete selected part' },
  aliases: { tr: ['sil', 'seçili parçayı sil'], en: ['delete', 'delete selected'] },
  category: 'edit', shortcuts: ['DELETE'],
  canExecute: (ctx) => ctx.hasSelection,
  execute: () => removeCur()
});
registerCadCommand({
  id: 'edit.undo', names: { tr: 'Geri al', en: 'Undo' },
  aliases: { tr: ['geri al'], en: ['undo'] }, category: 'edit', shortcuts: ['CTRL+Z'],
  execute: () => doUndo()
});
registerCadCommand({
  id: 'edit.redo', names: { tr: 'Yinele', en: 'Redo' },
  aliases: { tr: ['yinele', 'ileri al'], en: ['redo'] }, category: 'edit',
  shortcuts: ['CTRL+Y', 'CTRL+SHIFT+Z'], execute: () => doRedo()
});
registerCadCommand({
  id: 'view.fitAll', names: { tr: 'Modeli ekrana sığdır', en: 'Fit all' },
  aliases: { tr: ['ekrana sığdır', 'tümünü sığdır'], en: ['fit', 'fit all'] },
  category: 'view', shortcuts: ['F'],
  execute: () => fit(lastClean ? lastClean.boundingBox : null)
});
registerCadCommand({
  id: 'file.save', names: { tr: 'Projeyi kaydet', en: 'Save project' },
  aliases: { tr: ['kaydet'], en: ['save'] }, category: 'file', shortcuts: ['CTRL+S'],
  execute: () => saveProject(projName || 'model')
});

registerCadCommand({
  id: 'model.moveSelected', names: { tr: 'Seçili parçayı taşı', en: 'Move selected part' },
  aliases: { tr: ['taşı', 'hareket ettir'], en: ['move', 'translate'] },
  description: { tr: 'X, Y ve Z yönlerinde mm cinsinden hareket', en: 'Translate along X, Y and Z in mm' },
  parameters: [
    { name: 'dx', type: 'number' }, { name: 'dy', type: 'number' }, { name: 'dz', type: 'number' }
  ],
  category: 'transform', canExecute: (ctx) => ctx.hasSelection,
  execute: (_ctx, args) => {
    const dx = args.dx || 0, dy = args.dy || 0, dz = args.dz || 0;
    if (![dx, dy, dz].some((v) => v !== 0)) { toast('Kullanım: MOVE 10 0 0 (mm)'); return false; }
    if (poseLocked(cur())) { toast('Parçanın ya da alt parçalarının konumu değişkene bağlı; ƒx sekmesinden değiştir'); return false; }
    commit();
    carry(cur(), () => { cur().x = pos(cur().x) + dx; cur().y = pos(cur().y) + dy; cur().z = pos(cur().z) + dz; });
    refreshAll(); return true;
  }
});
registerCadCommand({
  id: 'model.rotateSelected', names: { tr: 'Seçili parçayı döndür', en: 'Rotate selected part' },
  aliases: { tr: ['döndür', 'döndürme'], en: ['rotate', 'turn'] },
  description: { tr: 'Eksen ve açı: ROTATE Z 90', en: 'Axis and angle: ROTATE Z 90' },
  parameters: [{ name: 'axis', type: 'string', required: true }, { name: 'degrees', type: 'number', required: true }],
  category: 'transform', canExecute: (ctx) => ctx.hasSelection,
  execute: (_ctx, args) => {
    const axis = String(args.axis || '').toLowerCase();
    if (!['x', 'y', 'z'].includes(axis)) { toast('Eksen x, y veya z olmalı'); return false; }
    if (args.degrees === 0) { toast('Dönüş açısı 0 olamaz'); return false; }
    if (poseLocked(cur())) { toast('Parçanın ya da alt parçalarının konumu değişkene bağlı; ƒx sekmesinden değiştir'); return false; }
    commit();
    carry(cur(), () => { const key = 'r' + axis; cur()[key] = pos(cur()[key]) + args.degrees; });
    refreshAll(); return true;
  }
});
registerCadCommand({
  id: 'model.createHole', names: { tr: 'Seçili parçaya delik aç', en: 'Create hole in selected part' },
  aliases: { tr: ['delik aç', 'delik'], en: ['hole', 'drill'] },
  description: { tr: 'Seçili parçanın merkezinden Y ekseninde boydan boya delik. Örnek: HOLE 10', en: 'Through-hole along local Y through selected part. Example: HOLE 10' },
  parameters: [{ name: 'diameter', type: 'number', required: true, min: 0.1 }],
  category: 'features', canExecute: (ctx) => ctx.hasSelection,
  execute: (_ctx, args) => {
    const base = cur();
    const h = Math.max(heightOf(base), 0.1);
    if (!Number.isFinite(h) || !['box', 'cylinder', 'cone', 'sphere', 'tube'].includes(base.type)) {
      toast('Bu parça türünde otomatik delik açılamıyor'); return false;
    }
    if (base.op === 'sub') { toast('Oyuk (çıkarma) parçasına delik açılmaz; dolu bir parça seç'); return false; }
    const diameter = args.diameter;
    const room = holeRoom(base);
    if (!(room > 0)) { toast('Sivri koninin tepesinden boydan boya delik geçmez'); return false; }
    if (!(diameter < room)) { toast('Delik çapı parçadan büyük: Ø' + fmtNum(room, 2) + ' mm\'den küçük olmalı'); return false; }
    if (base.type === 'tube' && diameter <= clamp(base.di)) { toast('Borunun iç çapı zaten Ø' + fmtNum(clamp(base.di), 2) + ' mm; daha büyük çap gir'); return false; }
    const cutter = cutterPart(base, 'sub', 'cylinder', { d: diameter, h: h + 2, w: diameter, l: diameter },
      new THREE.Vector3(0, h / 2, 0), new THREE.Quaternion(), 'Komut deliği Ø' + diameter);
    commit(); parts.push(cutter); selOff = null; sel = cutter.id; refreshAll();
    toast('Boydan boya delik açıldı'); return true;
  }
});
registerCadCommand({
  id: 'sketch.extrude', names: { tr: '2B çizimden ekstrüzyon', en: 'Extrude from 2D sketch' },
  aliases: { tr: ['ekstrüzyon', 'ekstrüde et', '2b', '2b çizim'], en: ['extrude', 'extrusion', '2d', 'cad2d'] },
  description: { tr: '2B çizim ekranını açar; çizimi tamamlayınca 3B parça oluşur', en: 'Opens the 2D sketch editor; completing the sketch creates a 3D part' },
  category: 'features', execute: () => open2D()
});
registerCadCommand({
  id: 'model.chamferSelectedEdges', names: { tr: 'Seçili kenarlara pah', en: 'Chamfer selected edges' },
  aliases: { tr: ['pah', 'kenara pah'], en: ['chamfer', 'bevel'] },
  description: { tr: 'Önce Kenar sekmesinde kenarları seç. Örnek: CHAMFER 2', en: 'Select edges in the Edges tab first. Example: CHAMFER 2' },
  parameters: [{ name: 'size', type: 'number', min: 0.01 }],
  category: 'features', canExecute: () => edgeSels.length > 0 && !!edgeG && !edgeBusy,
  execute: (_ctx, args) => { if (args.size != null) cp.es = args.size; return edgeFeature('chamfer'); }
});
registerCadCommand({
  id: 'model.filletSelectedEdges', names: { tr: 'Seçili kenarları yuvarlat', en: 'Fillet selected edges' },
  aliases: { tr: ['yuvarlat', 'kenar yuvarlat'], en: ['fillet', 'round edges'] },
  description: { tr: 'Önce Kenar sekmesinde kenarları seç. Örnek: FILLET 2', en: 'Select edges in the Edges tab first. Example: FILLET 2' },
  parameters: [{ name: 'radius', type: 'number', min: 0.01 }],
  category: 'features', canExecute: () => edgeSels.length > 0 && !!edgeG && !edgeBusy,
  execute: (_ctx, args) => { if (args.radius != null) cp.es = args.radius; return edgeFeature('fillet'); }
});

/* ---- Klavye 2. aşama: 3B'nin geri kalanı, görünümler, sekmeler ---- */
// düğme işlemini klavyeden çalıştır: aynı tıklama işleyicisinden geçer (sekme geçişi, panel temizliği vb. aynen olur)
function clickAct(a) {
  const b = document.createElement('button');
  b.type = 'button'; b.dataset.act = a; b.hidden = true;
  document.body.appendChild(b);
  try { b.click(); } finally { b.remove(); }
}
const tabFold = (s) => String(s || '').replace(/[^\p{L}\p{N} ]/gu, '').trim().toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i');
const TAB_SYN = { cnc: 'cam', freze: 'cam', torna: 'cam', gkodu: 'cam', analiz: 'fem', fea: 'fem', fem: 'fem', brep: 'occt', occt: 'occt', mekatronik: 'meka', teknik: 'sheet', 'teknik resim': 'sheet', resim: 'sheet', kenar: 'edge', yuz: 'face', delik: 'face', olcu: 'dims', konum: 'pos', dondur: 'rot', cogalt: 'copy', kabuk: 'shell', montaj: 'mate', bag: 'link', parca: 'part', gorunum: 'view', hareket: 'anim', dayanim: 'str', hesap: 'calc', agirlik: 'wgt', maliyet: 'cost', uretim: 'mfg', kaynak: 'weld', 'montaj plani': 'asm', gelecek: 'sim', degisken: 'param', tur: 'type' };
function findTab(name) {
  const q = tabFold(name);
  if (!q) return null;
  const hit = TABS.find(([k]) => k === q) || TABS.find(([, l]) => tabFold(l) === q);
  return hit ? hit[0] : (TAB_SYN[q] || TAB_SYN[q.replace(/ /g, '')] || null);
}
function gotoTab(k) {
  if (!TABS.some(([t]) => t === k)) return false;
  if (window.__shell) window.__shell.showTab(k); else clickAct('tab-' + k);
  return true;
}
const AXIS_ARG = (v) => { const a = tabFold(v); return a === 'x' || a === 'y' || a === 'z' ? a : null; };
const simpleAdd = (id, tr, en, trAl, enAl, run, desc) => registerCadCommand({
  id, names: { tr, en }, aliases: { tr: trAl, en: enAl }, description: desc || { tr: '', en: '' }, category: 'model', execute: run
});
simpleAdd('model.createTube', 'Boru oluştur', 'Create tube', ['boru', 'tüp'], ['tube', 'pipe'], () => addPart('tube', 'add'));
simpleAdd('model.createGear', 'Dişli oluştur', 'Create gear', ['dişli', 'dişli çark'], ['gear'], () => addGear());
simpleAdd('model.createSketch', 'Kroki çiz', 'New sketch', ['kroki', 'kroki çiz', 'profil'], ['sketch', 'new sketch'], () => newSketch());
simpleAdd('model.createSweep', 'Süpürme oluştur', 'Create sweep', ['süpürme', 'süpür'], ['sweep'], () => addPart('sweep', 'add'));
simpleAdd('model.createLoft', 'Loft oluştur', 'Create loft', ['loft', 'geçiş'], ['loft'], () => addPart('loft', 'add'));
simpleAdd('model.createSheet', 'Sac metal oluştur', 'Create sheet metal', ['sac', 'sac metal'], ['sheet', 'sheet metal'], () => addPart('sheet', 'add'));
simpleAdd('model.createFrame', 'Konstrüksiyon oluştur', 'Create frame', ['konstrüksiyon', 'iskelet', 'çerçeve'], ['frame', 'weldment'], () => addPart('frame', 'add'));
simpleAdd('model.squareHole', 'Kare delik / cep', 'Square hole / pocket', ['kare delik', 'cep'], ['square hole', 'pocket'], () => { if (!needPart()) return false; return addPart('box', 'sub'); },
  { tr: 'Seçili parçaya kare oyuk parça ekler (ölçüsü Ölçü sekmesinden)', en: 'Adds a square cutting part' });
registerCadCommand({
  id: 'model.shell', names: { tr: 'Kabuk yap', en: 'Shell' }, aliases: { tr: ['kabuk', 'içini boşalt'], en: ['shell'] },
  description: { tr: 'Et kalınlığı (mm). Örnek: KABUK 2', en: 'Wall thickness (mm). Example: SHELL 2' },
  parameters: [{ name: 'wall', type: 'number', min: 0.1 }], category: 'features', canExecute: (ctx) => ctx.hasSelection,
  execute: (_c, a) => { if (a.wall != null) cp.wall = a.wall; return shellFeature(); }
});
registerCadCommand({
  id: 'model.duplicate', names: { tr: 'Çoğalt', en: 'Duplicate' }, aliases: { tr: ['çoğalt', 'kopyala', 'kopya'], en: ['duplicate', 'copy'] },
  description: { tr: 'Seçili parçanın kopyası (Ctrl+D)', en: 'Copy of the selected part (Ctrl+D)' },
  category: 'edit', shortcuts: ['CTRL+D'], canExecute: (ctx) => ctx.hasSelection, execute: () => doDup(1)
});
registerCadCommand({
  id: 'model.mirror', names: { tr: 'Ayna kopya', en: 'Mirror copy' }, aliases: { tr: ['ayna', 'aynala'], en: ['mirror'] },
  description: { tr: 'Eksen X ya da Z. Örnek: AYNA X', en: 'Axis X or Z. Example: MIRROR X' },
  parameters: [{ name: 'axis', type: 'string', required: true }], category: 'edit', canExecute: (ctx) => ctx.hasSelection,
  execute: (_c, a) => { const ax = AXIS_ARG(a.axis); if (ax !== 'x' && ax !== 'z') { toast('Ayna ekseni X ya da Z olmalı'); return false; } return doMirror(ax); }
});
registerCadCommand({
  id: 'model.linearArray', names: { tr: 'Doğrusal dizi', en: 'Linear pattern' }, aliases: { tr: ['dizi', 'doğrusal dizi'], en: ['array', 'linear pattern'] },
  description: { tr: 'Kopya sayısı ve X Y Z aralığı (mm). Örnek: DİZİ 4 40 0 0', en: 'Copies and X Y Z spacing (mm). Example: ARRAY 4 40 0 0' },
  parameters: [{ name: 'n', type: 'number', required: true, min: 1, max: 40 }, { name: 'dx', type: 'number' }, { name: 'dy', type: 'number' }, { name: 'dz', type: 'number' }],
  category: 'edit', canExecute: (ctx) => ctx.hasSelection,
  execute: (_c, a) => {
    if (!Number.isInteger(a.n)) { toast('Kopya sayısı tam sayı olmalı'); return false; }
    cp.n = a.n; if (a.dx != null || a.dy != null || a.dz != null) { cp.dx = a.dx || 0; cp.dy = a.dy || 0; cp.dz = a.dz || 0; }
    if (!(cp.dx || cp.dy || cp.dz)) { toast('Aralık 0 olamaz: DİZİ 4 40 0 0'); return false; }
    return doLinear();
  }
});
registerCadCommand({
  id: 'model.circularArray', names: { tr: 'Dairesel dizi', en: 'Circular pattern' }, aliases: { tr: ['dairesel dizi', 'çember dizi'], en: ['polar array', 'circular pattern'] },
  description: { tr: 'Toplam adet ve açı (derece). Örnek: DAİRESEL DİZİ 6 360', en: 'Total count and angle. Example: POLAR ARRAY 6 360' },
  parameters: [{ name: 'n', type: 'number', required: true, min: 2, max: 41 }, { name: 'ang', type: 'number' }],
  category: 'edit', canExecute: (ctx) => ctx.hasSelection,
  execute: (_c, a) => { if (!Number.isInteger(a.n)) { toast('Adet tam sayı olmalı'); return false; } cp.cn = a.n; if (a.ang != null) { if (!a.ang) { toast('Açı 0 olamaz'); return false; } cp.ang = a.ang; } return doCircular(); }
});
registerCadCommand({
  id: 'model.toggleHidden', names: { tr: 'Gizle / göster', en: 'Hide / show' }, aliases: { tr: ['gizle', 'göster'], en: ['hide', 'show'] },
  category: 'view', shortcuts: ['H'], canExecute: (ctx) => ctx.hasSelection,
  execute: () => { commit(); const p = cur(); p.hidden = !p.hidden; refreshAll(); toast(p.hidden ? 'Parça gizlendi (H ile geri gelir)' : 'Parça gösteriliyor'); }
});
registerCadCommand({
  id: 'model.setAdd', names: { tr: 'Birleştir (ekle)', en: 'Set as add' }, aliases: { tr: ['birleştir', 'ekle'], en: ['union', 'add'] },
  description: { tr: 'Seçili parça dolu (eklenen) olur', en: 'Selected part becomes solid' },
  category: 'features', canExecute: (ctx) => ctx.hasSelection, execute: () => { commit(); cur().op = 'add'; refreshAll(); }
});
registerCadCommand({
  id: 'model.setSub', names: { tr: 'Oyuk aç (çıkar)', en: 'Set as cut' }, aliases: { tr: ['oyuk', 'çıkar', 'oyuk aç'], en: ['subtract', 'cut'] },
  description: { tr: 'Seçili parça diğerlerinden oyulur', en: 'Selected part cuts the others' },
  category: 'features', canExecute: (ctx) => ctx.hasSelection, execute: () => { commit(); cur().op = 'sub'; refreshAll(); }
});
try {
  registerCadCommand({ id: 'help.muhendis', names: { tr: 'AI Mühendis', en: 'AI Engineer' }, aliases: { tr: ['yapay zeka mühendis', 'ai asistan', 'mühendis asistanı'], en: ['ai engineer', 'ai assistant'] }, description: { tr: 'Uygulamayı kullanırken ve tasarımda yardım eden yapay zekâ; projeyi uygulamanın kendi araçlarıyla inceler', en: 'AI assistant for the app and engineering' }, category: 'help', execute: () => muhendisAc() });
} catch (e) { console.warn('AI Mühendis komutu kaydedilemedi', e); }
simpleAdd('model.bake', 'Tek parça yap', 'Combine to one part', ['tek parça', 'tek parça yap'], ['combine', 'bake'], () => bakeAll());
registerCadCommand({
  id: 'view.measure', names: { tr: 'Ölçüm aracı', en: 'Measure tool' }, aliases: { tr: ['ölç', 'ölçüm', 'mesafe'], en: ['measure', 'dist'] },
  description: { tr: 'İki noktaya dokunarak mesafe ölç (M)', en: 'Measure distance between two points (M)' },
  category: 'view', shortcuts: ['M'], execute: () => { setMeasure(!measure.on); renderPanel(); toast(measure.on ? 'Ölçüm açık: iki noktaya dokun' : 'Ölçüm kapandı'); }
});
registerCadCommand({
  id: 'view.section', names: { tr: 'Kesit görünüşü', en: 'Section view' }, aliases: { tr: ['kesit', 'kesit al'], en: ['section'] },
  description: { tr: 'KESİT (aç / kapat) ya da KESİT X / Y / Z', en: 'SECTION (toggle) or SECTION X / Y / Z' },
  parameters: [{ name: 'axis', type: 'string' }], category: 'view',
  execute: (_c, a) => {
    if (a.axis == null) { clickAct('sec-toggle'); return; }
    const ax = AXIS_ARG(a.axis);
    if (!ax) { toast('Kesit ekseni X, Y ya da Z olmalı'); return false; }
    if (!section.on) clickAct('sec-toggle');
    clickAct('sec-' + ax);
  }
});
const VIEW_ARG = { on: 'front', onden: 'front', front: 'front', ust: 'top', usten: 'top', top: 'top', yan: 'side', yandan: 'side', side: 'side', right: 'side', izo: 'iso', izometrik: 'iso', iso: 'iso', isometric: 'iso' };
registerCadCommand({
  id: 'view.named', names: { tr: 'Görünüm', en: 'View' }, aliases: { tr: ['görünüm', 'bakış'], en: ['view'] },
  description: { tr: 'ÖN, ÜST, YAN ya da İZO (kısayol 1 2 3 4)', en: 'FRONT, TOP, SIDE or ISO (keys 1 2 3 4)' },
  parameters: [{ name: 'name', type: 'string', required: true }], category: 'view',
  execute: (_c, a) => { const v = VIEW_ARG[tabFold(a.name)]; if (!v) { toast('Görünüm: ÖN, ÜST, YAN ya da İZO'); return false; } setView(v); }
});
for (const [k, v, tr, en] of [['1', 'front', 'Önden bak', 'Front view'], ['2', 'top', 'Üstten bak', 'Top view'], ['3', 'side', 'Yandan bak', 'Side view'], ['4', 'iso', 'İzometrik bak', 'Isometric view']]) {
  registerCadCommand({ id: 'view.' + v, names: { tr, en }, aliases: { tr: [tabFold(tr)], en: [v + ' view'] }, category: 'view', shortcuts: [k], execute: () => setView(v) });
}
registerCadCommand({
  id: 'edit.clearSelection', names: { tr: 'Seçimi bırak', en: 'Clear selection' }, aliases: { tr: ['seçimi bırak', 'seçme'], en: ['deselect', 'clear selection'] },
  category: 'edit', shortcuts: ['ESCAPE'],
  execute: () => { if (measure.on) { setMeasure(false); renderPanel(); return; } if (hasSel()) { selOff = sel; renderPanel(); refreshOverlays(); } }
});
registerCadCommand({
  id: 'ui.gotoTab', names: { tr: 'Sekmeye git', en: 'Go to tab' }, aliases: { tr: ['git', 'sekme', 'aç'], en: ['go', 'tab', 'goto'] },
  description: { tr: 'Örnek: GİT KAYNAK, GİT CNC, GİT ANALİZ, GİT RESİM', en: 'Example: GO WELD, GO CNC, GO FEA' },
  parameters: [{ name: 'tab', type: 'string', required: true }], category: 'interface',
  execute: (_c, a) => { const k = findTab(a.tab); if (!k || !gotoTab(k)) { toast('Sekme bulunamadı: ' + a.tab); return false; } }
});
const stepTab = (d) => { const i = Math.max(0, TABS.findIndex(([k]) => k === tab)); gotoTab(TABS[(i + d + TABS.length) % TABS.length][0]); };
registerCadCommand({ id: 'ui.nextTab', names: { tr: 'Sonraki sekme', en: 'Next tab' }, aliases: { tr: ['sonraki sekme'], en: ['next tab'] }, category: 'interface', shortcuts: ['PAGEDOWN'], execute: () => stepTab(1) });
registerCadCommand({ id: 'ui.prevTab', names: { tr: 'Önceki sekme', en: 'Previous tab' }, aliases: { tr: ['önceki sekme'], en: ['previous tab', 'prev tab'] }, category: 'interface', shortcuts: ['PAGEUP'], execute: () => stepTab(-1) });
registerCadCommand({
  id: 'settings.unit', names: { tr: 'Birim', en: 'Units' }, aliases: { tr: ['birim'], en: ['units', 'unit'] },
  description: { tr: 'BİRİM MM, CM ya da İNÇ', en: 'UNITS MM, CM or IN' }, parameters: [{ name: 'u', type: 'string', required: true }], category: 'interface',
  execute: (_c, a) => { const u = { mm: 'mm', cm: 'cm', in: 'in', inc: 'in', inch: 'in' }[tabFold(a.u)]; if (!u) { toast('Birim: MM, CM ya da İNÇ'); return false; } clickAct('unit-' + u); }
});

/* ---- Klavye 3. aşama: üretim ve analiz ---- */
// Sekmeyi aç, o sekmede görünen gerçek düğmeye bas (kullanıcının basacağı düğmenin aynısı). Panel geç çiziliyorsa kısa süre bekler.
async function pressInTab(k, acts, missing) {
  if (k && tab !== k) gotoTab(k);
  for (let i = 0; i < 12; i++) {
    for (const a of acts) {
      const b = [...document.querySelectorAll(`#tabbody [data-act="${a}"]`)].find((x) => !x.disabled);
      if (b) { b.click(); return true; }
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  toast(missing || 'Bu işlem şu an yapılamıyor; sekmedeki adımları tamamla');
  return false;
}
const prodCmd = (id, tr, en, trAl, enAl, run, desc, shortcuts) => registerCadCommand({
  id, names: { tr, en }, aliases: { tr: trAl, en: enAl }, description: desc || { tr: '', en: '' }, category: 'production', shortcuts: shortcuts || [], execute: run
});
// dışa aktarma
prodCmd('export.step', 'STEP dışa aktar', 'Export STEP', ['step', 'step kaydet'], ['step out', 'export step'], () => clickAct('step-out'), { tr: 'SolidWorks, Fusion, FreeCAD için (Ctrl+E)', en: 'For SolidWorks, Fusion, FreeCAD (Ctrl+E)' }, ['CTRL+E']);
prodCmd('export.stl', 'STL indir', 'Export STL', ['stl', 'stl indir'], ['export stl'], () => clickAct('stl'));
prodCmd('export.hqresim', 'Yüksek kaliteli resim (PNG)', 'High quality image', ['yüksek kaliteli resim', 'sunum resmi', 'render al'], ['render image', 'hq image'], () => clickAct('hq-resim'), { tr: 'Sunum görünümünde büyük çözünürlüklü PNG', en: 'Large presentation PNG' });
prodCmd('export.3mf', '3MF indir (3B yazıcı)', 'Export 3MF', ['3mf'], ['export 3mf'], () => clickAct('mf-out'));
prodCmd('export.dxfViews', 'DXF görünüşler', 'Export DXF views', ['dxf görünüş', 'dxf görünüşler'], ['dxf views', 'export dxf'], () => clickAct('dxf-out'), { tr: 'Ön, yan ve üst görünüş DXF', en: 'Front, side, top DXF' });
prodCmd('export.bom', 'Parça listesi (CSV)', 'Bill of materials (CSV)', ['parça listesi', 'malzeme listesi'], ['bom', 'bill of materials'], () => clickAct('bom-csv'));
// teknik resim
prodCmd('drawing.open', 'Teknik resim', 'Technical drawing', ['teknik resim', 'resim'], ['drawing', 'drafting'], () => clickAct('sheet-make'), { tr: 'A4 teknik resmi açar (Ctrl+P: PDF)', en: 'Opens the A4 drawing (Ctrl+P: PDF)' });
prodCmd('drawing.pdf', 'Teknik resim PDF', 'Drawing PDF', ['resim pdf', 'teknik resim pdf'], ['drawing pdf', 'print'], () => {
  if (!document.getElementById('sheetov')) clickAct('sheet-make');
  const b = document.querySelector('#sheetov [data-sh="pdf"]');
  if (!b) return false;
  b.click();
}, { tr: 'Teknik resmi PDF olarak indirir', en: 'Downloads the drawing as PDF' }, ['CTRL+P']);
// CNC
prodCmd('cam.toolpath', 'Takım yolu oluştur', 'Generate toolpath', ['takım yolu'], ['toolpath'], () => pressInTab('cam', ['c5-run', 'cn-go'], 'CNC sekmesinde parçayı ve takımı seç'));
prodCmd('cam.gcode', 'G-kodu indir', 'Download G-code', ['g kodu', 'gkodu', 'g-kodu', 'nc'], ['gcode', 'g-code'], () => pressInTab('cam', ['lz-dl-nc', 'c5-gcode', 'cn-dl'], 'Önce takım yolunu oluştur (TAKIM YOLU)'), { tr: 'Etkin CNC modunun (freze, 4/5 eksen, torna) G-kodu (Ctrl+G)', en: 'G-code of the active CNC mode (Ctrl+G)' }, ['CTRL+G']);
prodCmd('cam.sim', 'CNC simülasyonu', 'CNC simulation', ['cnc simülasyon', 'talaş simülasyonu'], ['cnc sim', 'machining sim'], () => pressInTab('cam', ['cn-sim', 'c5-run'], 'Önce takım yolunu oluştur'));
prodCmd('cam.jobsheet', 'CNC iş kartı (PDF)', 'CNC job sheet (PDF)', ['iş kartı'], ['job sheet'], () => pressInTab('cam', ['cn-pdf'], 'İş kartı 3 eksen freze modunda; önce takım yolunu oluştur'));
prodCmd('cam.lathe', 'CNC torna', 'CNC lathe', ['torna'], ['lathe', 'turning'], () => pressInTab('cam', ['lz-on']));
// analiz ve testler
prodCmd('fea.mesh', 'Analiz ağı oluştur', 'Generate FEA mesh', ['ağ', 'ağ oluştur'], ['mesh'], () => pressInTab('fem', ['fm-mesh']));
prodCmd('fea.solve', 'Analizi çöz', 'Solve FEA', ['analiz', 'analiz çöz', 'çöz'], ['solve', 'fea', 'run analysis'], () => pressInTab('fem', ['fm-solve'], 'Analiz sekmesinde mesnet ve yük ekle'), { tr: 'Mühendislik analizi (statik, modal, ısı, burkulma)', en: 'Engineering analysis' });
prodCmd('fea.report', 'Analiz raporu indir', 'Download FEA report', ['analiz raporu'], ['fea report'], () => pressInTab('fem', ['fm-repdl'], 'Önce analizi çöz'));
prodCmd('sim.strength', 'Dayanım testi', 'Strength test', ['dayanım testi', 'sanal test'], ['strength test', 'virtual test'], () => pressInTab('sim', ['sm-run']));
prodCmd('sim.vibration', 'Titreşim testi', 'Vibration test', ['titreşim testi'], ['vibration test'], () => pressInTab('sim', ['sm-vib']));
prodCmd('sim.thermal', 'Sıcaklık testi', 'Thermal test', ['sıcaklık testi'], ['thermal test'], () => pressInTab('sim', ['sm-temp']));
prodCmd('occt.validate', 'B-Rep doğrula', 'Validate B-Rep', ['brep', 'doğrula'], ['validate', 'brep'], () => pressInTab('occt', ['oc-model']));
// üretim raporları
prodCmd('mfg.check', 'Üretilebilirlik kontrolü', 'Manufacturability check', ['üretilebilirlik', 'üretim kontrolü'], ['dfm', 'manufacturability'], () => clickAct('mfg-go'));
prodCmd('mfg.cutopt', 'Kesim optimizasyonu', 'Cut optimization', ['kesim optimizasyonu', 'kesim'], ['cut list', 'nesting'], () => clickAct('cut-opt'));
prodCmd('report.mfg', 'Üretim raporu (PDF)', 'Manufacturing report (PDF)', ['üretim raporu'], ['mfg report'], () => pressInTab('mfg', ['mfg-pdf'], 'Önce üretilebilirlik kontrolünü çalıştır'));
prodCmd('report.weight', 'Ağırlık raporu (PDF)', 'Weight report (PDF)', ['ağırlık raporu', 'ağırlık'], ['weight report', 'mass'], () => pressInTab('wgt', ['wg-pdf']));
prodCmd('report.cost', 'Maliyet raporu (PDF)', 'Cost report (PDF)', ['maliyet raporu', 'maliyet'], ['cost report', 'cost'], () => pressInTab('cost', ['cs-pdf']));
prodCmd('report.weld', 'Kaynak raporu (PDF)', 'Weld report (PDF)', ['kaynak raporu'], ['weld report'], () => pressInTab('weld', ['wd-pdf']));
prodCmd('report.assembly', 'Montaj raporu (PDF)', 'Assembly report (PDF)', ['montaj raporu', 'montaj sırası'], ['assembly report'], () => pressInTab('asm', ['as-pdf', 'as-go']));
prodCmd('report.meka', 'Mekatronik raporu (PDF)', 'Mechatronics report (PDF)', ['mekatronik raporu'], ['mechatronics report'], () => pressInTab('meka', ['mk-bompdf', 'mk-pdf'], 'Mekatronik sekmesinde bir hesap kartı doldur'));
// yeni araçlar: katalog, makine elemanları, telefonla ölçüm, iş emri (tek harfli tuşlar yalnız çizim alanı seçiliyken)
prodCmd('tool.katalog', 'Ürün Kataloğu', 'Product catalog', ['katalog', 'ürün kataloğu', 'standart parça kataloğu'], ['catalog', 'product catalog'], () => clickAct('katalog'), { tr: 'Cıvata, somun, pul, rulman, demir profil, pim, segman, kama, O-ring, pnömatik silindir, valf ve rakor (U)', en: 'Standard parts (U)' }, ['U']);
prodCmd('tool.elemanlar', 'Makine elemanları', 'Machine elements', ['makine elemanları', 'hazır makine elemanları'], ['machine elements'], () => clickAct('elemanlar'), { tr: 'Motor, redüktör, yataklı rulman, sigma profil, ayak, teker (E)', en: 'Motor, gearbox, bearing unit (E)' }, ['E']);
prodCmd('tool.cetvel', 'Telefon cetveli', 'Phone ruler', ['cetvel', 'telefon cetveli', 'su terazisi', 'açı ölçer'], ['ruler', 'level'], () => clickAct('cetvel'), { tr: 'Su terazisi, açı ölçer, ekran cetveli, fotoğraftan ölçü (T)', en: 'Level, protractor, ruler (T)' }, ['T']);
prodCmd('tool.canliTarama', 'Canlı 3B tarama', 'Live 3D scan', ['canlı tarama', '3b tarama', 'arcore', 'kamerayla tara', 'derinlik tarama'], ['live scan', '3d scan', 'arcore'], () => clickAct('canli-tarama'), { tr: 'Telefonu nesnenin çevresinde gezdir: ARCore derinliğiyle gerçek zamanlı ağ (Android uygulaması)', en: 'Move the phone around the object: real-time mesh from ARCore depth (Android app)' });
prodCmd('tool.parcaTarama', 'Parça tarama (fotoğraf)', 'Part scan (photos)', ['parça tarama', 'fotoğrafla tarama', 'fotogrametri', 'kırık parça tara'], ['part scan', 'photogrammetry'], () => clickAct('parca-tarama'), { tr: 'Dokunduğun parçayı izleyip farklı açılardan otomatik fotoğraf çeker (Android uygulaması)', en: 'Tracks the tapped part and captures photos automatically (Android app)' });
prodCmd('tool.malzeme', 'Malzeme analizi', 'Material analysis', ['malzeme analizi', 'hangi malzeme', 'mıknatıs testi', 'yoğunluk', 'alüminyum mu çelik mi'], ['material', 'magnet test', 'density'], () => clickAct('malzeme-analizi'), { tr: 'Mıknatıs testi (telefon pusulası) + yoğunluk → olası malzeme', en: 'Magnet test + density → likely material' });
prodCmd('tool.lumen', 'LUMEN SCAN (deneysel)', 'LUMEN SCAN (experimental)', ['lumen', 'lumen scan', 'flaşlı tarama', 'ışıklı tarama', 'optik tarama'], ['lumen scan', 'flash scan'], () => clickAct('lumen-tarama'), { tr: 'Telefon ışığını uygulama yönetir: flaşlı / flaşsız ölçüm kareleri tek akışta (Android)', en: 'App-controlled phone light: flash / no-flash frames in one stream (Android)' });
prodCmd('tool.kalibrasyon', 'Kamera kalibrasyonu', 'Camera calibration', ['kamera kalibrasyonu', 'kalibrasyon', 'lens düzeltme', 'charuco'], ['camera calibration', 'lens calibration'], () => clickAct('kamera-kalibrasyon'), { tr: 'ChArUco tahtasıyla lens profili; fotoğraftan ölçüde bozulma düzeltmesi', en: 'Lens profile with a ChArUco board' });
prodCmd('tool.titresim', 'Titreşim ölçümü', 'Vibration measurement', ['titreşim ölç', 'titreşim ölçümü', 'rezonans', 'rezonans avcısı'], ['vibration', 'resonance'], () => clickAct('cetvel-titresim'), { tr: 'Telefonun ivme sensörüyle doğal frekans ve devir katları (R)', en: 'Natural frequency with the phone sensor (R)' }, ['R']);
prodCmd('tool.tirlama', 'Tırlama dinleyici', 'Chatter listener', ['tırlama', 'tırlama dinle', 'kesimi dinle'], ['chatter'], () => clickAct('cetvel-tirlama'), { tr: 'Kesim sesinden tırlama ve kararlı devirler (D)', en: 'Chatter from cutting sound (D)' }, ['D']);
prodCmd('report.isemri', 'İş emri (PDF)', 'Work order (PDF)', ['iş emri', 'is emri'], ['work order'], () => clickAct('is-emri'), { tr: 'Parça listesi, işlem sırası, kesim listesi, satın alma, kontrol ve imza (I)', en: 'Work order PDF (I)' }, ['I']);
// montaj planı araçları: sonuç yoksa önce montaj sırası çıkarılır (analiz birkaç saniye sürebilir)
async function asmSonra(act, missing) {
  if (tab !== 'asm') gotoTab('asm');
  const bul = () => [...document.querySelectorAll(`#tabbody [data-act="${act}"]`)].find((x) => !x.disabled);
  for (let i = 0; i < 8 && !bul(); i++) await new Promise((r) => setTimeout(r, 150));
  if (!bul()) {
    const go = [...document.querySelectorAll('#tabbody [data-act="as-go"]')].find((x) => !x.disabled);
    if (!go) { toast(missing); return false; }
    go.click();
    for (let i = 0; i < 200 && !bul(); i++) await new Promise((r) => setTimeout(r, 150));
  }
  const b = bul();
  if (!b) { toast(missing); return false; }
  b.click(); return true;
}
prodCmd('asm.kitapcik', 'Montaj kitapçığı (PDF)', 'Assembly booklet (PDF)', ['montaj kitapçığı', 'kitapçık'], ['assembly booklet', 'assembly instructions'], () => asmSonra('as-kitap', 'Montaj kitapçığı için modelde en az iki parça olmalı'), { tr: 'Adım adım resimli montaj talimatı, sıkma torkları, alet listesi (Shift+K)', en: 'Step-by-step assembly PDF (Shift+K)' }, ['SHIFT+K']);
prodCmd('asm.video', 'Montaj videosu', 'Assembly video', ['montaj videosu', 'montaj video'], ['assembly video'], () => asmSonra('as-rec', 'Montaj videosu için modelde en az iki parça olmalı'), { tr: 'Montaj sırası baştan sona oynatılır, WebM olarak iner (V)', en: 'Records the assembly sequence (V)' }, ['V']);
prodCmd('asm.pokayoke', 'Ters takılamaz kontrolü', 'Poka-yoke check', ['poka yoke', 'pokayoke', 'ters takılma', 'ters takılamaz'], ['poka-yoke', 'mistake proofing'], () => pressInTab('asm', ['as-py'], 'Montaj planı sekmesini aç'), { tr: 'Ters çevrilince yine oturan parçaları bulur (P)', en: 'Finds parts that fit upside down (P)' }, ['P']);
prodCmd('meka.hareket', 'Hareketi anlat', 'Describe the motion', ['hareketi anlat', 'hareket anlat'], ['describe motion'], () => pressInTab('meka', ['mk-v-hareket'], 'Mekatronik sekmesini aç'), { tr: 'Hareketi yaz; uygun mekanizmayı uygulama seçsin (A)', en: 'Describe a motion, get a mechanism (A)' }, ['A']);
prodCmd('meka.gecme', 'Sıcakta geçme', 'Fit at temperature', ['sıcakta geçme', 'geçme sıcaklığı'], ['thermal fit', 'fit temperature'], async () => {
  if (!(await pressInTab('meka', ['mk-v-mek'], 'Mekatronik sekmesini aç'))) return false;
  return pressInTab('meka', ['mk-mtur-gecme'], 'Mekanizmalar bölümü açılamadı');
}, { tr: 'Delik / mil geçmesi çalışma sıcaklığında (ISO 286) (G)', en: 'Hole / shaft fit at temperature (G)' }, ['G']);
// F9: bulunulan sekmenin "çalıştır" düğmesi
const RUN_IN_TAB = { fem: ['fm-solve'], sim: ['sm-run'], cam: ['c5-run', 'cn-go'], mfg: ['mfg-run', 'mfg-go'], asm: ['as-go'], occt: ['oc-model'] };
prodCmd('run.tab', 'Sekmede çalıştır', 'Run in tab', ['çalıştır'], ['run'], () => {
  const acts = RUN_IN_TAB[tab];
  if (!acts) { toast('Bu sekmede çalıştırılacak bir işlem yok (F9: Analiz, Gelecek, CNC, Üretim, Montaj planı, B-Rep)'); return false; }
  if (tab === 'mfg') { clickAct('mfg-go'); return; }
  return pressInTab(tab, acts);
}, { tr: 'Analiz: çöz · Gelecek: dayanım testi · CNC: takım yolu · Üretim: kontrol · Montaj planı: analiz · B-Rep: doğrula (F9)', en: 'Runs the current tab (F9)' }, ['F9']);

registerCadCommand({
  id: 'ui.commandPalette', names: { tr: 'Komut paletini aç', en: 'Open command palette' },
  aliases: { tr: ['komut paleti'], en: ['command palette'] },
  category: 'interface', shortcuts: ['CTRL+K'],
  execute: () => openCommandPalette()
});

// Yeni arayüzde (yeni/index.html) Ctrl+K kabuğun kendi arama paletini açar; komut satırı da oraya bağlanır.
// Aynı tuşla ikinci bir palet açılmasın diye o arayüzde Ctrl+K bu sisteme bağlanmaz.
const shellPalette = !!document.getElementById('palette');
// tuşlar sabittir (kılavuzdaki tuşlar her kullanıcıda aynı çalışır)
for (const command of commandRegistry.list()) {
  for (const shortcut of command.shortcuts) {
    if (shellPalette && command.id === 'ui.commandPalette') continue;
    shortcutResolver.bind(shortcut, command.id);
  }
}

/* ---- Klavye 6. aşama: ? yardım ekranı ---- */
const KEYS_2D = [['ENTER', 'Komut satırını çalıştır · boşsa bitir / son komutu tekrarla'], ['SPACE', 'Enter ile aynı'], ['ESCAPE', 'Yazılanı, sonra komutu ve seçimi iptal et'],
  ['BACKSPACE', 'Komut satırından bir karakter sil'], ['DELETE', 'Seçilenleri sil'], ['CTRL+Z', 'Geri al'], ['CTRL+Y', 'İleri al'], ['CTRL+A', 'Tümünü seç'], ['CTRL+S', 'DXF kaydet'],
  ['F3', 'Uç nokta yakalama aç / kapat'], ['F8', 'Dik çizim (ortho) aç / kapat']];
const NUM_2D = [['X,Y', 'Mutlak nokta (ör. 0,0)'], ['@dX,dY', 'Son noktaya göre (dikdörtgende genişlik,yükseklik)'], ['@L<açı', 'Son noktadan L uzunlukta, açıyla'], ['L', 'İmleç yönünde L mm (çizgi, taşı, kopyala) · daire çapı · ofset · radyus · açı'], ['R5', 'Daire yarıçapı'], ['Ø12', 'Çap'], ['X;Y', 'Türkçe ondalıkla nokta (10;2,5)']];
const KEYS_SHEET = [['ESCAPE', 'Kapat'], ['CTRL+P', 'PDF'], ['CTRL+SHIFT+P', 'PNG'], ['Z', 'Büyüt / küçült'], ['K', 'Kesit ↔ izometrik']];
function helpSections() {
  const keyItems = [], cmdItems = [];
  for (const c of commandRegistry.list()) {
    for (const k of c.shortcuts) if (!(shellPalette && c.id === 'ui.commandPalette')) keyItems.push({ key: k, label: c.names.tr });
    const words = [...new Set([...c.aliases.tr, ...c.aliases.en].map((w) => w.toLocaleUpperCase('tr-TR')))].slice(0, 4).join(' / ');
    const pars = c.parameters.map((p) => (p.required ? p.name : '[' + p.name + ']')).join(' ');
    cmdItems.push({ cmd: words + (pars ? ' ' + pars : ''), label: c.names.tr, note: c.description.tr || '' });
  }
  const s2 = [
    { id: '2b-tus', title: '2B çizim: tuşlar', items: KEYS_2D.map(([key, label]) => ({ key, label })) },
    { id: '2b-komut', title: '2B çizim: komutlar (yaz + Enter)', items: CAD2D_COMMANDS.map((c) => ({ cmd: c.names.slice(0, 3).map((w) => w.toLocaleUpperCase('tr-TR')).join(' / '), label: c.label })) },
    { id: '2b-deger', title: '2B çizim: nokta ve değer girişi', items: NUM_2D.map(([cmd, label]) => ({ cmd, label })) },
  ];
  const s3 = [
    { id: 'makine', title: '3B tuşları (çizim alanı seçiliyken)', items: keyItems },
    { id: '3b-komut', title: '3B yazılı komutlar (Ctrl+K paletine yaz)', items: cmdItems },
    { id: 'resim', title: 'Teknik resim ekranı', items: KEYS_SHEET.map(([key, label]) => ({ key, label })) },
  ];
  return document.getElementById('cad') ? [...s2, ...s3] : [...s3, ...s2];
}
const openKeysHelp = () => openHelp({ title: 'Klavye kısayolları · Makine', sections: helpSections() });
installHelpKey(() => ({ title: 'Klavye kısayolları · Makine', sections: helpSections() }));
registerCadCommand({
  id: 'ui.help', names: { tr: 'Klavye kısayolları', en: 'Keyboard shortcuts' },
  aliases: { tr: ['kısayollar', 'kısayol', 'tuşlar', 'yardım'], en: ['shortcuts', 'keys', 'help'] },
  description: { tr: 'Bütün tuşlar ve komutlar (? ya da F1)', en: 'All keys and commands (? or F1)' },
  category: 'interface', execute: () => { openKeysHelp(); }
});

view.tabIndex = view.tabIndex >= 0 ? view.tabIndex : 0;
view.addEventListener('pointerdown', () => {
  if (document.activeElement !== view) view.focus({ preventScroll: true });
}, { passive: true });

document.addEventListener('keydown', (event) => {
  // Sadece CAD çalışma alanı odaktayken kısayol yakala. Formlarda ve diğer panellerde yazıyı bozma.
  if (document.activeElement !== view && !view.contains(event.target)) return;
  // 2B çizim / teknik resim ekranı açıkken 3B kısayolları çalışmaz (o ekranların kendi tuşları var)
  if (document.getElementById('cad') || document.getElementById('sheetov') || document.getElementById('kbh')) return;
  const commandId = shortcutResolver.resolve(event);
  if (!commandId) return;
  event.preventDefault();
  // aynı tuşu, komutun açtığı ekranın (teknik resim vb.) kendi dinleyicisi ikinci kez işlemesin
  event.stopImmediatePropagation();
  // tuş basılı tutulunca: geri al / yinele tekrarlansın; parça oluşturma, silme, kaydetme tekrarlanmasın
  if (event.repeat && commandId !== 'edit.undo' && commandId !== 'edit.redo') return;
  commandDispatcher.dispatch(commandId, {}, { source: 'keyboard' }).catch(() => {});
}, true);

// Teknik resim ekranı: Esc kapatır, Ctrl+P PDF, Ctrl+Shift+P / P PNG, Z büyüt / küçült, K kesit ↔ izometrik
document.addEventListener('keydown', (event) => {
  const o = document.getElementById('sheetov');
  if (!o || document.getElementById('cad')) return;
  const t = event.target;
  if (t && /^(input|textarea|select)$/i.test(t.tagName || '')) return;
  const k = String(event.key || '').toLowerCase(), mod = event.ctrlKey || event.metaKey;
  const press = (a) => { event.preventDefault(); event.stopImmediatePropagation(); const b = o.querySelector(`[data-sh="${a}"]`); if (b) b.click(); };
  if (k === 'escape') press('close');
  else if (mod && k === 'p') press(event.shiftKey ? 'png' : 'pdf');
  else if (!mod && !event.altKey && k === 'z') press('zoom');
  else if (!mod && !event.altKey && k === 'k') press('mode');
}, true);

// E2E ve ilerideki komut paleti / komut satırı aynı dispatcher'ı kullanır.
window.__commandSystem = {
  registry: commandRegistry,
  dispatcher: commandDispatcher,
  shortcuts: shortcutResolver,
  run: (id, args = {}, source = 'api') => commandDispatcher.dispatch(id, args, { source }),
  runLine: (line, source = 'terminal') => commandDispatcher.dispatchLine(line, { source }),
  // yeni arayüzün arama paleti için: satır bir komut mu? (çalıştırmadan) → { id, name, usage, error } ya da null
  inspect(line, lang = commandUiLanguage) {
    const info = (c, error) => ({ id: c.id, name: c.names[lang] || c.names.tr, usage: c.description[lang] || c.description.tr || '', error });
    try {
      const r = parseCommandLine(line, commandRegistry);
      return r ? info(r.command, null) : null;
    } catch (e) {
      if (e.code === 'UNKNOWN_COMMAND' || e.code === 'UNCLOSED_QUOTE') return null;
      const w = String(line).trim().split(/\s+/);
      for (let n = Math.min(3, w.length); n >= 1; n--) { const c = commandRegistry.resolve(w.slice(0, n).join(' ')); if (c) return info(c, e.message); }
      return null;
    }
  },
  toast: (m) => toast(m)
};

// Telefon ekran kartı belleğini geri alırsa (çok büyük model, arka plan) görüntü donar: çalışma hemen kaydedilir, görüntü kendiliğinden döner
let baglamZaman = 0;
renderer.domElement.addEventListener('webglcontextlost', (e) => {
  e.preventDefault(); clearTimeout(saveT); otoKaydet();
  setMsg('⏳ Görüntü yenileniyor… (çalışman kaydedildi)', false);
  clearTimeout(baglamZaman);
  baglamZaman = setTimeout(() => setMsg('Görüntü geri gelmedi. Çalışman kaydedildi: uygulamayı kapatıp yeniden aç.', true), 8000);
});
renderer.domElement.addEventListener('webglcontextrestored', () => { clearTimeout(baglamZaman); golgeHazir = false; setTimeout(() => rebuild(false), 0); });

/* ================= Başlangıç ================= */
try {
  const a = JSON.parse(localStorage.getItem('cizim:auto') || 'null');
  if (a && a.snap) { mekaReset(); restore(a.snap); projName = a.projName || 'model'; }
  else if (a && a.idb) {   // büyük proje: IndexedDB'den gelir
    otoYukleniyor = true; projName = a.projName || 'model';
    setTimeout(() => setMsg('⏳ Son çalışman açılıyor…', false), 0);
    KAYIT.oku(a.idb).then((m) => {
      const o = JSON.parse(m || 'null');
      if (!o || !o.snap) throw new Error('kayıt boş');
      if (parts.length) { otoYukleniyor = false; scheduleSave(); return; }   // kullanıcı bu arada çizmeye başladı
      mekaReset(); restore(o.snap); otoYukleniyor = false; refreshAll(true);
    }).catch(() => { otoYukleniyor = false; setMsg('', false); toast('Son çalışma açılamadı. Projeler menüsünden kayıtlı projeni açabilirsin.'); });
  }
} catch (e) { /* bozuk kayıt: varsayılanla devam */ }

// test / hata ayıklama için küçük kanca (arayüzü etkilemez)
window.__app = { get rebuildCount() { return rebuildCount; }, tarifEkle: (t) => tarifEkle(t), get disKabuk() { return threadShells ? threadShells.children.length : 0; }, get muhOnizleme() { return !!muhOnizleme; }, get histLen() { return hist.undoStack.length; }, elemanEkle, controls, get sunum() { return { on: settings.gorunum === 'sunum', shadow: renderer.shadowMap.enabled, env: !!scene.environment, bgTex: !!(scene.background && scene.background.isTexture), edge: edgeMat.uniforms.uColor.value.getHexString(), grid: gridMesh.visible, izgara: settings.izgara === true, yans: zeminGrp.visible && yansimaGrp.visible, golge: golgeZemini.visible, arka: settings.arka === 'koyu' ? 'koyu' : 'acik', zemin: golgeZemin.visible, cast: !!(modelMesh && modelMesh.castShadow), mats: modelMesh ? (Array.isArray(modelMesh.material) ? modelMesh.material : [modelMesh.material]).map((m) => m.type + ':' + m.color.getHexString() + ':' + m.metalness) : [] }; }, get param() { return { vars: paramVars, cfg: paramCfg, deger: paramState.deger, satir: paramState.satir, err: paramErr, rollTo }; }, get sheetInfo() { return sheetInfo; }, get drawCfg() { return drawCfg; }, get drawBook(){return savedBook();}, get lathe() { return latheUI; }, get edgeSel() { return { n: edgeSels.length, g: edgeG ? edgeG.edges.length : 0, busy: edgeBusy, sel: edgeSels.map((e) => ({ type: e.type, mid: e.mid.map((v) => Math.round(v * 100) / 100) })) }; }, edgeMat, selfTestEdges, get edgesBroken() { return edgesBroken; }, applyCommands, parseVoice, get parts() { return parts; }, get lastClean() { kurulumTamam(); return lastClean; }, get surukOnz() { return !!surukOnz; }, get modelMesh() { return modelMesh; }, get weightMarkerCount() { return wgtGroup.children.length; }, get kalip() { return kalipUI; }, get kalipGroup() { return kalipGroup; }, get asmGroup() { return asmGroup; }, kalipParcalar: () => kalipParcalar().map((x) => ({ op: x.op, tris: Array.from(x.tris) })), get tab() { return tab; }, get hasSel() { return hasSel(); }, get sel() { return sel; }, settings, section, measure, rebuild, refreshAll, THREE, camera, frameCalc };
window.__app.hqResimCanvas = hqResimCanvas;   // e2e: resmin boyutu ve dolu olduğu sınanır
window.__app.kapakDurum = () => ({ kurulu: !!kapak, acik: kapakAcik() });
window.__app.ustaModel = () => ustaModel();
window.__app.fircaKurulan = () => fircaKurulan;
window.__app.sunumIsit = () => { sunumIsitAnahtar = ''; sunumIsit(true); return { tm: renderer.toneMapping, sh: renderer.shadowMap.enabled, g: settings.gorunum, env: !!scene.environment }; };   // e2e: ön hazırlık görünüşü değiştirmez
window.__app.montajKipi = () => sonMontajKipi;   // e2e: çok parçalı model montaj kipinde mi (birleştirmesiz, hızlı)   // e2e: usta gözü girdisi (örnek projelerin kritik bulgusu yok mu)

sunumUygula();   // açılışta arka plan / sunum ayarı uygulanır
renderPanel();
// ücretsiz sürüm durumu (hesap/guard.js) belli olunca sekme kilitleri güncellenir
if (window.__cizimYetki) window.__cizimYetki.bekle().then(() => renderPanel()).catch(() => {});
updateToolbar();
rebuild(true);
edgesBroken = !selfTestEdges();
// başka bölümün yardımından "Makine bölümünde aç" ile gelindiyse o konu açık başlar
if (!adrestenYardim({ bolum: 'makine', git: yardimGit })) {
  try { if (!localStorage.getItem('cizim:guideSeen')) setTimeout(openGuide, 600); } catch (e) { /* */ }
}
if (edgesBroken) toast('Bu cihazda kenar çizgisi doğru çizilemiyor; kapatıldı (Görünüm sekmesinden denenebilir).');
