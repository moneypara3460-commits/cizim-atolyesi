// Precision Gate V1 — evidence evaluation only, never production authorization.
import { CONTRACT, kapiGirdisiDogrula, toleransKarari, yuzeyKarari, ayir, belirsizlikKanitMi, ondalik } from './olcum-sozlesmesi.js';
const obj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const fin = v => typeof v === 'number' && Number.isFinite(v);
const str = v => typeof v === 'string' && !!v.trim();
const fraction = v => fin(v) && v >= 0 && v <= 1;
const decimalDifference = (a,b) => {
  const x=ondalik(a), y=ondalik(b), s=Math.max(x.s,y.s);
  const d=x.m*10n**BigInt(s-x.s)-y.m*10n**BigInt(s-y.s);
  return Number(d.toString()+'e-'+s);
};
export function evaluatePrecisionV1(input) {
  const out={contract:CONTRACT,status:'NOT_MEASURED',productionAuthorized:false,reasons:[],results:[]};
  let rejected=false, uncertain=false, missing=false;
  const reason=(level,code,path,message,checkId)=>{
    out.reasons.push({code,path,message,...(checkId===undefined?{}:{checkId})});
    if(level==='reject') rejected=true; else if(level==='uncertain') uncertain=true; else missing=true;
  };
  const finish=()=>{out.status=rejected?'REJECTED':missing?'NOT_MEASURED':uncertain?'INDETERMINATE':'EVIDENCE_PASS';return out;};
  try {
    const validation=kapiGirdisiDogrula(input);
    if(!validation.valid){for(const e of validation.errors) reason('reject',e.code,e.path,e.message);return finish();}
    const g=input;
    // R2 contract allows angle in an mm-only check; do not interpret radians as lengths.
    const signatures=new Set(), quantities=new Set(), features=new Set();
    for(const c of g.checks){
      const path='checks.'+c.id;
      if(c.quantity==='angle'){reason('missing','ANGLE_NOT_SUPPORTED',path,'Açısal kontrol için ayrı rad sözleşmesi gerekli.',c.id);continue;}
      if(!str(c.feature)){reason('missing','FEATURE_REQUIRED',path,'Kontrolün parça özelliği belirtilmeli.',c.id);}
      else {
        const key=JSON.stringify([c.feature.trim(),c.quantity]);
        if(signatures.has(key)) reason('missing','DUPLICATE_MEASURAND',path,'Aynı özellik ve ölçüm türü bağımsız çeşitlilik sayılmaz.',c.id);
        signatures.add(key);quantities.add(c.quantity);features.add(c.feature.trim());
      }
      const errorMm=decimalDifference(c.modelMm,c.measuredMm);
      const d=toleransKarari({errorMm,expandedMm:c.uncertainty.expandedMm,tolerance:c.tolerance});
      out.results.push({id:c.id,errorMm,...d});
      if(d.decision!=='accept') reason(d.decision==='reject'||d.decision==='invalid'?'reject':d.decision==='insufficient'?'missing':'uncertain','CHECK_'+d.decision.toUpperCase(),path,'Ölçüm kararı: '+d.decision,c.id);
    }
    if(signatures.size<3||quantities.size<2||features.size<2) reason('missing','INSUFFICIENT_DIVERSITY','checks','En az üç farklı ölçülen özellik/tür çifti, iki tür ve iki özellik gerekli.');
    const sources=g.sources||[], fs=g.features||[];
    const sourceIds=new Set(sources.map(s=>s?.id));
    const featureIds=new Set(fs.map(f=>f?.id));
    for(const c of g.checks) if(!featureIds.has(c.feature)) reason('missing','UNKNOWN_FEATURE','checks.'+c.id,'Kontrol özelliği model kaydında yok.',c.id);
    if(!fs.length||!sources.length) reason('missing','MISSING_PROVENANCE','features','Geometri ve kaynak kaydı gerekli.');
    for(const f of fs){
      if(!obj(f)||!str(f.id)||!obj(f.params)||!Object.keys(f.params).length){reason('reject','INVALID_FEATURE','features','Geçersiz geometri kaydı.');continue;}
      for(const [key,p] of Object.entries(f.params)){
        if(!obj(p)||!fin(p.value)||!['mm','rad'].includes(p.unit)) reason('reject','INVALID_PARAMETER','features.'+f.id+'.'+key,'Geçersiz parametre veya birim.');
      }
    }
    const split=ayir(fs,{sources,features:fs});
    if(split.estimated.length||split.nominal.length) reason('missing','UNVERIFIED_GEOMETRY','features','Tahmini veya nominal geometri doğrulanmış ölçüm değildir.');
    // These are producer attestations, not authentication of physical evidence.
    if(g.scale.verified!==true||!['charuco','kumpas','tarayici'].includes(g.scale.source)||!fin(g.scale.errorPpm)||!fin(g.scale.maxErrorPpm)||g.scale.maxErrorPpm<=0)
      reason('missing','SCALE_UNVERIFIED','scale','Fiziksel ölçek ve hata sınırı gerekli.');
    else if(Math.abs(g.scale.errorPpm)>g.scale.maxErrorPpm) reason('reject','SCALE_OUT_OF_TOLERANCE','scale','Ölçek hatası sınırı aşıyor.');
    if(g.topology.valid!==true||!str(g.topology.source)) reason('missing','TOPOLOGY_UNVERIFIED','topology','Geometrik bütünlük doğrulanmadı.');
    const cov=g.coverage;
    if(!obj(cov)||!fraction(cov.ratio)||!fraction(cov.minRequired)||cov.minRequired<=0)
      reason('missing','COVERAGE_UNVERIFIED','coverage','Geçerli kapsama oranı ve alt sınır gerekli.');
    else if(cov.ratio<cov.minRequired) reason('uncertain','COVERAGE_LOW','coverage','Kapsama yetersiz.');
    if(!g.deviation||!g.surfaceTolerance||!belirsizlikKanitMi(g.scanUncertainty))
      reason('missing','SURFACE_EVIDENCE_REQUIRED','deviation','Yüzey raporu, tolerans ve bütçeli tarama belirsizliği gerekli.');
    else {
      const r=g.deviation;
      const bound=r.reference.meshDeviation;
      // scan/sapma-is.js boundExceeded'i SAYI olarak yazar (sınırı aşan nokta adedi). Eski boolean biçim de okunur:
      // false = 0, true = aşım var. Sayı dışı / eksi / kesirli değer doğrulanmamış sayılır (kapalı tarafta kalınır).
      const exceeded=bound?.boundExceeded===false?0:bound?.boundExceeded===true?1:bound?.boundExceeded;
      if(!obj(bound)||!Number.isSafeInteger(exceeded)||exceeded!==0||!Number.isSafeInteger(bound.failedSamples)||bound.failedSamples!==0||!Number.isSafeInteger(bound.samples)||bound.samples<=0||!fin(bound.boundMm)||bound.boundMm<0) reason('missing','MESH_BOUND_UNVERIFIED','deviation.reference.meshDeviation','Ağ sapma sınırı veya örnekleme doğrulanmadı.');
      if(Number.isSafeInteger(exceeded)&&exceeded>0) reason('uncertain','MESH_BOUND_EXCEEDED','deviation.reference.meshDeviation','Gözlenen ağ sapması sınırı aşıldı.');
      if(!obj(cov)||!fraction(cov.ratio)||Math.abs(r.coverage.ratio-cov.ratio)>1e-9) reason('reject','COVERAGE_MISMATCH','coverage','Kapsama raporuyla giriş uyuşmuyor.');
      if(r.method!=='mesh+occt-exact') reason('missing','EXACT_SURFACE_REQUIRED','deviation.method','Kesin CAD uzaklık hesabı gerekli.');
      if(r.uncertaintyContributions.some(c=>!obj(c)||!fin(c.uMm)||c.uMm<0||!str(c.name)||!str(c.basis)||c.basis==='estimate'))
        reason('missing','UNVERIFIED_SURFACE_BUDGET','deviation.uncertaintyContributions','Yüzey belirsizlik katkıları doğrulanmadı.');
      // Maximum error is always decisive; percentiles are diagnostic only.
      const d=yuzeyKarari({report:r,tolerance:g.surfaceTolerance,scanUncertainty:g.scanUncertainty,statistic:'max'});
      out.surface={decision:d.decision,p99Mm:r.stats.abs.p99,maxMm:r.stats.abs.max,coverage:r.coverage.ratio};
      if(d.decision!=='accept') reason(d.decision==='reject'||d.decision==='invalid'?'reject':d.decision==='insufficient'?'missing':'uncertain','SURFACE_'+d.decision.toUpperCase(),'deviation','Yüzey kararı: '+d.decision);
      if(r.unmatched+r.exactFailed+r.exactSkipped>0) reason('missing','POINTS_NOT_EVALUATED','deviation','Tüm noktalar değerlendirilemedi.');
    }
    return finish();
  } catch(e) {
    reason('reject','INVALID_INPUT','', 'Girdi güvenli biçimde reddedildi: '+String(e?.message||e));return finish();
  }
}
