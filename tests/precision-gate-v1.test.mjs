import assert from 'node:assert/strict';
import {evaluatePrecisionV1 as evaluate} from '../scan/precision-gate.js';
const u={expandedMm:.02,k:2,components:[{name:'cal',uMm:.01,type:'B',basis:'certificate'}]};
const tol={lowerMm:-.05,upperMm:.05};
const p={value:10,unit:'mm',source:'scan',uncertainty:u};
const check=(id,feature,quantity)=>({id,feature,quantity,unit:'mm',measuredMm:10,modelMm:10,tolerance:tol,uncertainty:u,independent:true,source:'reference',traceability:{instrument:'fixture',certificate:'synthetic-test-only'}});
const stats={n:3,signed:{min:-.01,max:.01,mean:0,p1:-.01,p99:.01},abs:{mean:.007,rms:.008,p50:.01,p95:.01,p99:.01,max:.01}};
// JSON kopyası: structuredClone ortak alt nesneleri (u, p) kopyada da paylaştırır; bir kontrolün belirsizliğini değiştiren
// senaryo hepsini değiştirirdi ('estimated scan uncertainty' bu yüzden yanlış sonuç veriyordu).
const base=()=>JSON.parse(JSON.stringify({contract:'olcum/1',unit:'mm',checks:[check('a','f1','length'),check('b','f2','diameter'),check('c','f1','position')],sources:[{id:'s1',source:'scan',uncertainty:u}],features:[{id:'f1',params:{x:p}},{id:'f2',params:{d:p}}],scale:{verified:true,source:'charuco',errorPpm:1,maxErrorPpm:100},topology:{valid:true,source:'occt'},coverage:{ratio:1,minRequired:.98},surfaceTolerance:tol,scanUncertainty:u,deviation:{contract:'olcum/1',unit:'mm',method:'mesh+occt-exact',points:3,n:3,unmatched:0,exactFailed:0,exactSkipped:0,ambiguousSign:0,stats,perFace:[stats],coverage:{ratio:1},reference:{quality:{signReliable:true},meshDeviation:{boundExceeded:false,failedSamples:0,samples:100,boundMm:.01}},uncertaintyContributions:[]}}));
const cases=[
['missing mesh bound',g=>{delete g.deviation.reference.meshDeviation},'NOT_MEASURED'],
['exceeded mesh bound',g=>{g.deviation.reference.meshDeviation.boundExceeded=true},'NOT_MEASURED'],
['failed mesh samples',g=>{g.deviation.reference.meshDeviation.failedSamples=1},'NOT_MEASURED'],
['valid synthetic evidence',g=>{},'EVIDENCE_PASS'],
['null',()=>null,'REJECTED'],
['wrong unit',g=>{g.unit='inch'},'REJECTED'],
['missing independent',g=>{delete g.checks[0].independent},'REJECTED'],
['negative error',g=>{g.checks[0].modelMm=9.9},'REJECTED'],
['positive error',g=>{g.checks[0].modelMm=10.1},'REJECTED'],
['exact boundary',g=>{g.checks[0].modelMm=10.03},'EVIDENCE_PASS'],
['signed position',g=>{g.checks[2].modelMm=-5;g.checks[2].measuredMm=-5},'EVIDENCE_PASS'],
['asymmetric',g=>{g.checks[0].tolerance={lowerMm:0,upperMm:.1};g.checks[0].modelMm=10.05},'EVIDENCE_PASS'],
['zero uncertainty',g=>{g.checks[0].uncertainty.expandedMm=0},'REJECTED'],
['two checks',g=>{g.checks.pop()},'NOT_MEASURED'],
['duplicate measurand',g=>{g.checks[2].quantity='length'},'NOT_MEASURED'],
['missing feature',g=>{delete g.checks[0].feature},'NOT_MEASURED'],
['unknown feature',g=>{g.checks[0].feature='unknown'},'NOT_MEASURED'],
['estimated parameter',g=>{g.features[0].params.x.source='estimate'},'NOT_MEASURED'],
['no scale',g=>{g.scale.verified=false},'NOT_MEASURED'],
['scale outside limit',g=>{g.scale.errorPpm=101},'REJECTED'],
['no topology',g=>{g.topology.valid=false},'NOT_MEASURED'],
['no surface',g=>{g.deviation=null},'NOT_MEASURED'],
['estimated scan uncertainty',g=>{g.scanUncertainty.components[0].basis='estimate'},'NOT_MEASURED'],
['coverage mismatch',g=>{g.coverage.ratio=.99},'REJECTED'],
['coverage too low',g=>{g.coverage.ratio=.9;g.deviation.coverage.ratio=.9},'INDETERMINATE'],
['mesh only',g=>{g.deviation.method='mesh'},'NOT_MEASURED'],
['missing point',g=>{g.deviation.points=4;g.deviation.exactSkipped=1},'NOT_MEASURED'],
['gerçek rapor biçimi: boundExceeded sayı 0',g=>{g.deviation.reference.meshDeviation.boundExceeded=0},'EVIDENCE_PASS'],
['gerçek rapor biçimi: boundExceeded sayı 3',g=>{g.deviation.reference.meshDeviation.boundExceeded=3},'NOT_MEASURED'],
['boundExceeded kesirli / eksi',g=>{g.deviation.reference.meshDeviation.boundExceeded=-1},'NOT_MEASURED'],
['max over tolerance',g=>{g.deviation.stats.signed.max=.1;g.deviation.stats.abs.max=.1},'REJECTED'],
];
for(const [name,mutate,expected] of cases){let g=base();const ret=mutate(g);if(ret===null)g=null;const r=evaluate(g);assert.equal(r.status,expected,name+': '+JSON.stringify(r.reasons));assert.equal(r.productionAuthorized,false,name);console.log('ok',name);}
console.log(cases.length+' synthetic tests passed');
