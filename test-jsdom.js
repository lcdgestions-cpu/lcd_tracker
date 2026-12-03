// Test de fumée : charge la page dans jsdom avec de fausses données Airtable.
const {JSDOM}=require('jsdom');const fs=require('fs'),path=require('path');
const R=path.join(__dirname,'renderer');
const html=fs.readFileSync(path.join(R,'index.html'),'utf8');
const today=new Date().toISOString().slice(0,10);
const add=(n)=>{const d=new Date(today+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const resa=(i,lg,a,b,bk,net)=>({id:'rec'+i,cellValuesByFieldId:{fldrlTwkFpK4Rsh56:lg,fldCTMuxFzr9SiukV:add(a),fldDm0rIlrW9NL11Y:add(b),fldnFvpv5TWnY4KCr:'Test'+i,fld5g1GWWnqTCar6x:null,fldrbaAkLtFFFaNQd:bk?'OUI':null,fld1FM1UGTew5zfWo:net,fld5XucpzGnIbK0ZS:4,fldqLj0vV7CChylox:net*.2,fldPp0rRRcRRClRA3:'Marie'}});
const data={tblnoQj9GsruS2iN3:[resa(1,'Chalet UMAMI',0,4,false,1200),resa(2,'Chalet UMAMI',-10,-6,false,900),resa(3,'T2 Himalaya',1,3,true,null),resa(4,'T2 Himalaya',4,9,false,700),resa(5,'Chalet UMAMI',4,7,false,800),resa(6,'Studio Casini',2,5,false,500)],
 tblxPEfmQjF8cmEri:[{id:'recC1',cellValuesByFieldId:{fldnqTX3J7KHTIDnp:add(-20),fldUrZM65Fgpa6gNw:1000,fldtLpOpU91U48kJm:200,fldYyntOFWO9zZDi9:'Booking.com',fldnkX5pG1qaryHu0:[{id:'recL2'}]}}],
 tbllBZyjXhfXfJvIh:[{id:'recM1',cellValuesByFieldId:{fldGOp8YV81PM0P3l:'Charlotte',fldv8maGarres8TlO:'Studio',fldga5a8uxNGNMvGy:new Date().toISOString(),fldJnYTpodhleVUza:'Bonjour, où sont les clés ?',fld4AZ8sUG3mRw2QW:'Bonjour Charlotte, les clés sont dans la boîte.',fldVRDqXxssbndgPv:'Airbnb',fldLuwOypnMz6rKrZ:null}},{id:'recM2',cellValuesByFieldId:{fldGOp8YV81PM0P3l:'Paul',fldga5a8uxNGNMvGy:new Date().toISOString(),fldJnYTpodhleVUza:'Merci',fld7a1RDhG23UIBNz:true,fld8J29FncDmHeEpN:new Date().toISOString(),fldLuwOypnMz6rKrZ:'Oui',fld4AZ8sUG3mRw2QW:'ok'}}],
 tbl0a0ZXTB1Ig6EQs:[{id:'recL1',cellValuesByFieldId:{fldbYLEuXR4deeTkf:'Chalet UMAMI',fldKa8auCLlt1FheY:80,fldhwWL4hst72ilYi:'DE OLIVEIRA'}},{id:'recL2',cellValuesByFieldId:{fldbYLEuXR4deeTkf:'T2 Himalaya',fldKa8auCLlt1FheY:40,fldhwWL4hst72ilYi:'VELASCO Alexandre'}},{id:'recL3',cellValuesByFieldId:{fldbYLEuXR4deeTkf:'Studio Casini',fldKa8auCLlt1FheY:30,fldhwWL4hst72ilYi:'CASINI E.',fldW4FF6rNaET99JB:[{name:'Ménage'}]}}]};
const errors=[];
const dom=new JSDOM(html.replace(/<script src=[^>]*><\/script>/g,''),{runScripts:'outside-only',pretendToBeVisual:true,url:'file:///x/index.html'});
const w=dom.window;w.addEventListener('error',e=>errors.push(e.message));
w.console.error=(...a)=>errors.push(a.map(String).join(' '));
w.auron={status:async()=>({hasToken:true}),saveToken:async()=>({ok:true}),clearToken:async()=>({}),fetchTable:async(t)=>({ok:true,records:data[t]||[]}),checkUpdate:async()=>({available:true,version:'9.9.9',current:'1.1.0'}),openRelease(){},aiStatus:async()=>({hasKey:true}),saveAiKey:async()=>({ok:true}),clearAiKey:async()=>({}),ai:async(p)=>{w.__aiPayload=p;return{ok:true,text:'Bonjour, merci pour votre message.'}},updateMessage:async(p)=>{w.__upd=p;return{ok:true}},onRefresh(){},onSettings(){}};
w.matchMedia=()=>({matches:false});
const load=f=>w.eval(fs.readFileSync(path.join(R,f),'utf8'));
load('vendor/d3.min.js');['dash-shim.js','app1.js','app2.js','app3.js','app4.js','app5.js','polish.js','boot.js'].forEach(load);
setTimeout(()=>{
  const g=n=>w.document.querySelector(n)?.textContent;
  console.log('lead:',g('#resume'));
  console.log('maj:',g('#maj'));
  console.log('in:',g('[data-draw=j_in_n]'),'out:',g('[data-draw=j_out_n]'));
  console.log('perf rows:',w.document.querySelectorAll('[data-draw=t_perf] tr').length,'occ:',w.document.querySelectorAll('[data-draw=c_occupation] .ca-r').length);
  console.log('svg:',!!w.document.querySelector('[data-draw=c_mensuel] svg'),'nb_conc:',g('#nb_conc'),'nb_perso:',g('#nb_perso'));
  console.log('classement ca:',w.document.querySelectorAll('[data-draw=c_cls_ca] .ca-r').length,'top:',w.document.querySelectorAll('[data-draw=c_cls_top] .ca-card').length);
  console.log('gestion:',JSON.stringify(w.dash.data('resa_enrichie').data.filter(r=>r.id).map(r=>[r.nom,r.gestion,r.commission])));
  console.log('union (attendu 8):',w.caH.union([[0,5*864e5],[3*864e5,8*864e5]],[[0,10*864e5]]));
  console.log('summary:',w.document.getElementById('msg_sum').textContent);
  console.log('ordre:',[...w.document.querySelector('.ca-wrap').children].map(e=>e.id||e.className.split(' ')[0]).slice(0,9).join(' > '));
  console.log('new cards:',w.document.querySelectorAll('.ca-msg-new').length);
  console.log('msgs cards:',w.document.querySelectorAll('[data-draw=c_messages] .ca-msg').length,'badge:',g('#tab_messages'));
  w.confirm=()=>true;w.document.querySelector('[data-draw=c_messages] .ca-go').click();
  setTimeout(()=>console.log('upd:',JSON.stringify(w.__upd)),50);
  setTimeout(()=>{console.log('errors:',errors.length?errors:'aucune');
  process.exit(errors.length?1:0);},300);
},1500);
