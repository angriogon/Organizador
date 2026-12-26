'use strict';
/* Dos dispositivos contra los emuladores de Firebase (npm run test:sync).
   Usa un proyecto ficticio y corta toda petición https: no puede tocar datos reales. */
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const R=path.join(__dirname,'..')+path.sep,P='demo-org';let b,URL_;
const TYPES={'.html':'text/html','.js':'text/javascript','.css':'text/css'};
const server=http.createServer((q,r)=>{const f=path.join(R,path.normalize(q.url.split('?')[0]).replace(/\/$/,'/index.html'));if(!f.startsWith(R)||!fs.existsSync(f)){r.writeHead(404).end();return}r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'}).end(fs.readFileSync(f))});
const ok=(n)=>console.log('OK  '+n);
async function dev(name,tasks=[],extra={}){const c=await b.newContext({viewport:{width:1300,height:850},serviceWorkers:'block',bypassCSP:true});
 await c.route(/^https:/,r=>{r.abort()});
 await c.route('**/config.js*',r=>r.fulfill({contentType:'text/javascript',body:`window.OPI_CONFIG={googleClientId:'',firebase:{apiKey:'x',authDomain:'x',projectId:'${P}',appId:'x'}}`}));
 await c.route('**/firebase-firestore-compat.js*',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(R+'vendor/firebase-firestore-compat.js','utf8')+`;{const i=firebase.initializeApp;firebase.initializeApp=(...a)=>{const x=i(...a);firebase.auth().useEmulator('http://127.0.0.1:9099');firebase.firestore().useEmulator('127.0.0.1',8085);return x}}`}));
 const p=await c.newPage();p.name=name;p.setDefaultTimeout(6000);p.on('pageerror',e=>console.log('ERR',name,e.message));
 await p.addInitScript(([t,x])=>{if(localStorage.getItem('opi_tasks_v2'))return;localStorage.setItem('opi_tasks_v2',JSON.stringify(t));for(const k in x)localStorage.setItem(k,x[k])},[tasks,extra]);
 await p.goto(URL_);await p.waitForFunction(()=>state.sync.auth);return p}
const auth=(p,fn,e='a@example.com')=>p.evaluate(async([fn,e])=>{els.syncEmail.value=e;els.syncPassword.value='una-clave-larga';await window[fn]()},[fn,e]);
const live=p=>p.waitForFunction(()=>state.sync.initialized&&state.sync.status==='live'&&!state.sync.inFlight.size&&countPendingChanges()===0,null,{timeout:12000});
const has=(p,id,f='true')=>p.waitForFunction(([id,f])=>{const t=state.tasks.find(x=>x.id===id);return t&&new Function('t','return '+f)(t)},[id,f],{timeout:8000});
const add=(p,id,o={})=>p.evaluate(([id,o])=>{state.tasks.push(createTask({title:id,area:'rutas',...o}));state.tasks.at(-1).id=id;saveAll();render()},[id,o]);
const mod=(p,id,o)=>p.evaluate(([id,o])=>{Object.assign(state.tasks.find(t=>t.id===id),o,{modifiedAt:new Date().toISOString()});saveAll();render()},[id,o]);
const cloud=async()=>{const r=await fetch(`http://127.0.0.1:8085/v1/projects/${P}/databases/(default)/documents:runQuery`,{method:'POST',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({structuredQuery:{from:[{collectionId:'tasks',allDescendants:true}]}})});return Object.fromEntries((await r.json()).filter(x=>x.document).map(x=>[x.document.name.split('/').pop(),x.document.fields]))};
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));URL_=`http://127.0.0.1:${server.address().port}/`;b=await chromium.launch();const now=new Date().toISOString();
 const A=await dev('A',[{id:'w1',title:'trabajo',category:'work',createdAt:now},{id:'p1',title:'pan',category:'personal',createdAt:now}]);
 await auth(A,'createSyncAccount');await live(A);let c=await cloud();assert(c.w1&&c.p1.deletedAt.stringValue);ok('alta: sube trabajo y lo personal ya en papelera');
 // nube con documento 6.x personal escrito por un cliente antiguo
 await A.evaluate(async()=>{await userRefs().tasks.doc('old').set({id:'old',title:'estudiar',category:'study',createdAt:'2026-01-01T00:00:00.000Z',modifiedAt:'2026-01-01T00:00:00.000Z'})});
 await has(A,'old','!!t.deletedAt');await live(A);await A.waitForTimeout(500);assert((await cloud()).old.deletedAt.stringValue);ok('documento 6.x de Estudios pasa a la papelera en la nube');
 // B crea tarea ANTES de conectarse
 const B=await dev('B',[{id:'offB',title:'creada sin cuenta',category:'work',createdAt:now}]);await auth(B,'signInSyncAccount');await live(B);
 await has(A,'offB');await has(B,'w1');ok('tarea creada antes de conectar no se pierde y llega a A');
 await add(A,'n1');await has(B,'n1');await mod(B,'n1',{title:'desde B'});await has(A,'n1','t.title==="desde B"');ok('tiempo real en ambos sentidos');
 for(let i=0;i<6;i++){await mod(A,'n1',{title:'v'+i});}await has(B,'n1','t.title==="v5"');await live(A);ok('ráfaga de cambios: llega el último');
 await A.context().setOffline(true);await add(A,'offA');await mod(A,'n1',{title:'offline A'});await add(B,'dur');await A.waitForTimeout(300);await A.context().setOffline(false);
 await has(B,'offA');await has(B,'n1','t.title==="offline A"');await has(A,'dur');ok('sin conexión y vuelta: nada se pierde');await live(A);await live(B);
 // conflicto
 await A.context().setOffline(true);await B.context().setOffline(true);await mod(A,'n1',{title:'conf A'});await mod(B,'n1',{title:'conf B'});await B.context().setOffline(false);await live(B);
 await A.evaluate(()=>0);await A.context().setOffline(false);await A.waitForTimeout(2500);
 assert.equal(await A.evaluate(()=>state.conflicts.length),1);assert.equal(await B.evaluate(()=>state.tasks.find(t=>t.id==='n1').title),'conf B');for(const p of [A,B])if(await p.evaluate(()=>state.conflicts.length)){await p.evaluate(()=>resolveConflict('local'));}
 await A.waitForTimeout(1200);const ts=await Promise.all([A,B].map(p=>p.evaluate(()=>state.tasks.find(t=>t.id==='n1').title)));assert.equal(ts[0],ts[1]);assert.equal(ts[0],'conf A');ok('tras resolver, ambos iguales: '+ts[0]);
 // recarga con cambio pendiente
 await A.context().setOffline(true);await add(A,'pend');await A.context().setOffline(false);await A.reload();await has(B,'pend');ok('recargar con cambios pendientes no los pierde');await live(A);
 await A.evaluate(()=>{state.tasks=state.tasks.filter(t=>t.id!=='dur');saveAll()});await B.waitForFunction(()=>!state.tasks.some(t=>t.id==='dur'));ok('borrado definitivo se propaga');
 await A.evaluate(()=>{state.settings.areas=normalizeAreas([...state.settings.areas,{id:'imp',name:'Impresión',color:'teal'}]);saveAll()}).catch(e=>console.log(e.message));await B.waitForFunction(()=>state.settings.areas.some(a=>a.id==='imp'));ok('las áreas se sincronizan');
 // reglas
 const uidA=await A.evaluate(()=>state.sync.user.uid);const X=await dev('X');await auth(X,'createSyncAccount','b@example.com');await live(X);
 const t=await X.evaluate(async u=>{const d=state.sync.db,r={};const go=async(n,f)=>{try{await f();r[n]='PERMITIDO'}catch(e){r[n]=e.code}};
  await go('leer ajenas',()=>d.collection('users').doc(u).collection('tasks').get({source:'server'}));
  await go('escribir ajena',()=>d.doc(`users/${u}/tasks/z`).set({title:'z'}));
  await go('colección suelta',()=>d.doc('otra/z').set({a:1}));
  await go('título gigante',()=>userRefs().tasks.doc('z').set({title:'x'.repeat(201)}));return r},uidA);assert(Object.values(t).every(v=>v==='permission-denied'));ok('reglas: accesos ajenos e inválidos rechazados');
 // cambio de cuenta no mezcla
 await X.evaluate(()=>signOutCloud('keep'));await add(X,'deX');await auth(X,'signInSyncAccount');await live(X);assert(!(await cloud()).deX);assert(!(await X.evaluate(()=>state.tasks.some(t=>t.id==='deX'))));ok('cambiar de cuenta no mezcla datos');
 await Promise.all([X.waitForEvent('load'),X.evaluate(()=>{signOutCloud('wipe')})]);await X.waitForTimeout(800); const dbs=await X.evaluate(async()=>(await indexedDB.databases()).map(d=>d.name));assert(!dbs.some(n=>/firestore/.test(n)));assert.equal(await X.evaluate(()=>state.tasks.length),0);ok('borrar de este equipo elimina también la copia de Firestore');
 await b.close();server.close()})().catch(e=>{console.log('FALLO',e.message.slice(0,600),e.stack.split('\n').filter(x=>/sync.js/.test(x)).join());process.exit(1)});
