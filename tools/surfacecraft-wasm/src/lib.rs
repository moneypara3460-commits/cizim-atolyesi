//! Çizim Atölyesi ← SurfaceCraft: tarama ağından bölgeleme, ilkel yüzey tanıma, NURBS için ızgara örnekleme,
//! bölge kırpma sınırı, gürültü kestirimi ve iki taramanın hizalanması. WebAssembly işlevleri (wasm-bindgen).
//!
//! Tasarım: SurfaceCraft'ın saf Rust `geom` / `fit` / `align` crate'leri olduğu gibi kullanılır; NURBS yüzeyi,
//! yüz, kalınlık ve STEP uygulamanın OCCT çekirdeğinde yapılır (bkz. occt-ops.js 'serbest'). Girdi: köşe
//! koordinatları (x,y,z…) ve üçgen indisleri (a,b,c…), mm. Çıktı: JSON metin. Hatalar JSON `{"hata": "..."}`.
use serde_json::{Value, json};
use surfacecraft_align::{PairOptions, PairVerdict, pair_coarse};
use surfacecraft_fit::charts::{SplitParams, split_charts};
use surfacecraft_fit::outline::region_outline;
use surfacecraft_fit::resample::height_grid;
use surfacecraft_fit::segment::{SegmentOptions, region_points, segment};
use surfacecraft_fit::{Primitive, fit_auto, noise::noise_estimate};
use surfacecraft_geom::{Cancel, Mesh, Point3};
use wasm_bindgen::prelude::*;

/// Kapalı / tutarsız girdi için en çok üçgen (telefon belleği): 2 milyon.
const MAX_TRIANGLES: usize = 2_000_000;

fn hata(m: impl Into<String>) -> String {
    json!({ "hata": m.into() }).to_string()
}

fn mesh_of(positions: &[f64], triangles: &[u32]) -> Result<Mesh, String> {
    if positions.len() % 3 != 0 || triangles.len() % 3 != 0 {
        return Err("köşe ve üçgen dizileri 3'ün katı olmalı".into());
    }
    if triangles.len() / 3 > MAX_TRIANGLES {
        return Err(format!("en çok {MAX_TRIANGLES} üçgen"));
    }
    if positions.iter().any(|v| !v.is_finite()) {
        return Err("köşe koordinatlarında geçersiz sayı".into());
    }
    let pts: Vec<Point3> = positions.chunks_exact(3).map(|c| Point3::new(c[0], c[1], c[2])).collect();
    let tris: Vec<[u32; 3]> = triangles.chunks_exact(3).map(|c| [c[0], c[1], c[2]]).collect();
    Mesh::new(pts, tris).map_err(|e| format!("ağ kurulamadı: {e}"))
}

fn prim_json(p: &Primitive) -> Value {
    serde_json::to_value(p).unwrap_or(Value::Null)
}

/// Sürüm ve kaynak bilgisi.
#[wasm_bindgen]
pub fn surum() -> String {
    json!({ "surfacecraft": "0.4.0", "crates": ["geom", "fit", "align"], "lisans": "MIT OR Apache-2.0" }).to_string()
}

/// Tarayıcı gürültüsü (sigma, mm) — SurfaceCraft `fit::noise::noise_estimate`.
#[wasm_bindgen]
pub fn gurultu(positions: &[f64], triangles: &[u32]) -> String {
    match mesh_of(positions, triangles) {
        Ok(m) => {
            let n = noise_estimate(&m);
            json!({ "sigma": n.sigma, "duz": n.smooth }).to_string()
        }
        Err(e) => hata(e),
    }
}

/// Otomatik bölgeleme: her üçgenin bölgesi (-1: hiçbiri) ve her bölgenin ilkel yüzeyi (düzlem, silindir,
/// koni, küre, simit) ya da serbest yüzey olduğu. `secenek`: SegmentOptions JSON (boş: varsayılan).
#[wasm_bindgen]
pub fn bolgele(positions: &[f64], triangles: &[u32], secenek: &str) -> String {
    let m = match mesh_of(positions, triangles) {
        Ok(m) => m,
        Err(e) => return hata(e),
    };
    let opts: SegmentOptions = if secenek.trim().is_empty() {
        SegmentOptions::default()
    } else {
        match serde_json::from_str(secenek) {
            Ok(o) => o,
            Err(e) => return hata(format!("seçenek: {e}")),
        }
    };
    let segs = segment(&m, &opts);
    let mut etiket = vec![-1i32; m.triangle_count()];
    let normals = m.vertex_normals();
    let mut bolgeler = Vec::with_capacity(segs.len());
    for (i, s) in segs.iter().enumerate() {
        for &t in &s.triangles {
            if let Some(e) = etiket.get_mut(t as usize) {
                *e = i as i32;
            }
        }
        // serbest bölge için ilkel aday listesi (neden serbest): otomatik ilkel uydurma
        let aday = if s.freeform {
            let (p, n) = region_points(&m, &normals, &s.triangles);
            fit_auto(&p, &n).map(|a| json!({ "en_iyi": prim_json(&a.best.primitive), "rms": a.best.rms, "max": a.best.max, "adaylar": a.candidates }))
        } else {
            None
        };
        bolgeler.push(json!({
            "ucgen": s.triangles.len(), "serbest": s.freeform, "ilkel": prim_json(&s.primitive), "rms": s.rms,
            "aday": aday,
        }));
    }
    json!({ "etiket": etiket, "bolgeler": bolgeler }).to_string()
}

/// Bölgenin düzenli ızgaraya örneklenmesi (OCCT B-spline yaklaştırması bunu alır) ve kırpma sınırı.
/// `bolge`: üçgen indisleri. Bölge tek bir yükseklik haritası değilse (kıvrılıyorsa) hata döner; o zaman
/// `parcala` ile parçalara ayrılır.
#[wasm_bindgen]
pub fn izgara(positions: &[f64], triangles: &[u32], bolge: &[u32], nu: u32, nv: u32, sinir_tol: f64) -> String {
    let m = match mesh_of(positions, triangles) {
        Ok(m) => m,
        Err(e) => return hata(e),
    };
    let (nu, nv) = (nu.clamp(4, 200) as usize, nv.clamp(4, 200) as usize);
    let normals = m.vertex_normals();
    let (p, n) = region_points(&m, &normals, bolge);
    if p.len() < 10 {
        return hata("bölgede yeterli nokta yok (en az 10)");
    }
    let Some(g) = height_grid(&p, &n, nu, nv) else {
        return hata("bölge tek bir yükseklik haritası değil (kıvrılıyor ya da katlanıyor): önce parçalara böl");
    };
    let tol = if sinir_tol.is_finite() && sinir_tol > 0.0 { sinir_tol } else { 0.1 };
    let sinir = region_outline(&m, bolge, &g, tol, 400).map(|o| {
        json!({
            "dis": o.outer.iter().map(|q| [q.x, q.y, q.z]).collect::<Vec<_>>(),
            "delikler": o.holes.iter().map(|h| h.iter().map(|q| [q.x, q.y, q.z]).collect::<Vec<_>>()).collect::<Vec<_>>(),
            "sapma": o.deviation, "alan": o.area, "yok_sayilan_delik": o.holes_ignored, "yok_sayilan_ada": o.islands_ignored,
        })
    });
    let flat: Vec<f64> = g.grid.iter().flatten().flat_map(|q| q.iter().copied()).collect();
    json!({
        "nu": nu, "nv": nv, "izgara": flat,
        "orijin": [g.origin.x, g.origin.y, g.origin.z], "u": [g.u.x, g.u.y, g.u.z], "v": [g.v.x, g.v.y, g.v.z], "n": [g.n.x, g.n.y, g.n.z],
        "katlanma": g.fold, "alan": g.domain(), "sinir": sinir,
        "noktalar": p.iter().flat_map(|q| [q.x, q.y, q.z]).collect::<Vec<_>>(),
    })
    .to_string()
}

/// Kıvrılan bölgeyi yükseklik haritası parçalarına ayırır (SurfaceCraft `fit::charts`).
#[wasm_bindgen]
pub fn parcala(positions: &[f64], triangles: &[u32], bolge: &[u32], aci: f64, en_cok: u32) -> String {
    let m = match mesh_of(positions, triangles) {
        Ok(m) => m,
        Err(e) => return hata(e),
    };
    let p = SplitParams { max_angle_deg: if aci.is_finite() { aci.clamp(10.0, 80.0) } else { 45.0 }, min_triangles: 30, max_pieces: en_cok.clamp(1, 64) as usize };
    let s = split_charts(&m, bolge, &p);
    json!({ "parcalar": s.charts, "dusen": s.dropped }).to_string()
}

/// İki taramanın hizalanması: hareketli taramayı sabite oturtan dönüşüm (SurfaceCraft `align::pair_coarse`:
/// tanımlayıcı arama + ICP inceltme). `baslangic`: 16 sayılık satır düzeni 4x4 (boş: tam arama).
#[wasm_bindgen]
pub fn hizala(hp: &[f64], ht: &[u32], sp: &[f64], st: &[u32], baslangic: &[f64], tolerans: f64) -> String {
    let (a, b) = match (mesh_of(hp, ht), mesh_of(sp, st)) {
        (Ok(a), Ok(b)) => (a, b),
        (Err(e), _) | (_, Err(e)) => return hata(e),
    };
    let given = if baslangic.len() == 16 {
        let r = [
            [baslangic[0], baslangic[1], baslangic[2], baslangic[3]],
            [baslangic[4], baslangic[5], baslangic[6], baslangic[7]],
            [baslangic[8], baslangic[9], baslangic[10], baslangic[11]],
            [baslangic[12], baslangic[13], baslangic[14], baslangic[15]],
        ];
        surfacecraft_geom::Transform::from_rows(&r)
    } else {
        None
    };
    let opts = PairOptions { tolerance: (tolerans.is_finite() && tolerans > 0.0).then_some(tolerans), probe_step: None, given, noises: None };
    match pair_coarse(&a, &b, &opts, &Cancel::new()) {
        Ok(r) => json!({
            "donusum": r.transform.to_rows(),
            "karar": match r.verdict { PairVerdict::Unique => "tek", PairVerdict::Ambiguous => "belirsiz", PairVerdict::NoMatch => "eslesme_yok" },
            "guven": r.confidence, "tolerans": r.tolerance, "gurultu": r.noise,
            "ortusme_hareketli": r.overlap_moving, "ortusme_sabit": r.overlap_fixed,
            "celiski_hareketli": r.conflict_moving, "celiski_sabit": r.conflict_fixed, "celisiyor": r.contradicted,
        })
        .to_string(),
        Err(e) => hata(format!("hizalanamadı: {e}")),
    }
}
