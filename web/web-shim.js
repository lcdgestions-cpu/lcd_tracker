// Version web / iPhone : remplace le pont Electron (window.auron). Les jetons restent dans le stockage de ce navigateur.
(function(){
const BASE='appbZwHABq0FBRm9A',LINK_FIELD='fldnkX5pG1qaryHu0',MSG_TABLE='tbllBZyjXhfXfJvIh';
const RK='auron_read_token',WK='auron_write_token';
const get=k=>{try{return localStorage.getItem(k)||null}catch(e){return null}};
const set=(k,v)=>{try{localStorage.setItem(k,v);return true}catch(e){return false}};
const del=k=>{try{localStorage.removeItem(k)}catch(e){}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const FMT=/^pat[A-Za-z0-9]+\.[A-Za-z0-9]+$/;
const BAD='Ce jeton n’a pas le bon format (il commence par « pat »).';
async function api(url,token,init){
  for(let i=0;i<4;i++){
    let res;try{res=await fetch(url,Object.assign({},init,{headers:Object.assign({Authorization:'Bearer '+token},(init&&init.headers)||{})}))}catch(e){throw new Error('Connexion impossible : vérifie ta connexion internet.')}
    if(res.status===429){await sleep(1500*(i+1));continue}
    if(res.status===401)throw new Error('Jeton refusé par Airtable (401). Vérifie le jeton.');
    if(res.status===403)throw new Error('Accès refusé (403). Le jeton n’a pas accès à cette base ou à la lecture des enregistrements.');
    if(res.status===404)throw new Error('Table ou base introuvable (404).');
    if(!res.ok){let m='Erreur Airtable '+res.status;try{const j=await res.json();if(j.error&&j.error.message)m=j.error.message}catch(e){}throw new Error(m)}
    return res.json();
  }
  throw new Error('Airtable est saturé (trop de requêtes). Réessaie dans une minute.');
}
const norm=(f,v)=>Array.isArray(v)?(f===LINK_FIELD?v.map(x=>typeof x==='string'?{id:x}:x):(v.length?v[0]:null)):v;
async function fetchTable(tableId,fieldIds,opts){
  const token=get(RK);if(!token)throw new Error('NO_TOKEN');
  const out=[];let offset;
  do{
    const u=new URL('https://api.airtable.com/v0/'+BASE+'/'+tableId);
    u.searchParams.set('returnFieldsByFieldId','true');u.searchParams.set('pageSize','100');
    fieldIds.forEach(f=>u.searchParams.append('fields[]',f));
    if(opts&&opts.recentDays&&/^fld[A-Za-z0-9]{14}$/.test(opts.dateField||'')){
      const n=Math.min(365,Math.max(1,Number(opts.recentDays)|0));
      u.searchParams.set('filterByFormula',"IS_AFTER({"+opts.dateField+"}, DATEADD(TODAY(), -"+n+", 'day'))");
    }
    if(offset)u.searchParams.set('offset',offset);
    const j=await api(u.toString(),token);
    for(const r of j.records){const c={};for(const[k,v]of Object.entries(r.fields||{}))c[k]=norm(k,v);out.push({id:r.id,cellValuesByFieldId:c})}
    offset=j.offset;if(offset)await sleep(220);
  }while(offset);
  return out;
}
const wrap=fn=>async(...a)=>{try{return await fn(...a)}catch(e){return{ok:false,error:e.message}}};
window.auron={
  status:async()=>({hasToken:!!get(RK),encrypted:false}),
  saveToken:wrap(async t=>{t=String(t||'').trim();if(!FMT.test(t))return{ok:false,error:BAD};
    await api('https://api.airtable.com/v0/'+BASE+'/tbl0a0ZXTB1Ig6EQs?maxRecords=1&returnFieldsByFieldId=true',t);
    return set(RK,t)?{ok:true}:{ok:false,error:'Ce navigateur refuse de mémoriser le jeton (navigation privée ?).'}}),
  clearToken:async()=>{del(RK);return{ok:true}},
  fetchTable:async(a,b,c)=>{if(!/^tbl[A-Za-z0-9]{14}$/.test(a)||!Array.isArray(b)||!b.every(f=>/^fld[A-Za-z0-9]{14}$/.test(f)))throw new Error('Requête invalide');
    try{return{ok:true,records:await fetchTable(a,b,c)}}catch(e){return{ok:false,error:e.message}}},
  writeStatus:async()=>({hasWrite:!!get(WK)}),
  saveWriteToken:wrap(async t=>{t=String(t||'').trim();if(!FMT.test(t))return{ok:false,error:BAD};
    const me=await api('https://api.airtable.com/v0/meta/whoami',t);
    if(Array.isArray(me.scopes)&&me.scopes.length&&!me.scopes.includes('data.records:write'))return{ok:false,error:'Ce jeton n’a pas la portée data.records:write.'};
    return set(WK,t)?{ok:true}:{ok:false,error:'Ce navigateur refuse de mémoriser le jeton.'}}),
  clearWriteToken:async()=>{del(WK);return{ok:true}},
  updateMessage:wrap(async p=>{const{id,reply,decision}=p||{};
    if(!/^rec[A-Za-z0-9]{14}$/.test(id||'')||!['Oui','Non'].includes(decision)||typeof reply!=='string'||reply.length>10000)return{ok:false,error:'Requête invalide'};
    if(decision==='Oui'&&!reply.trim())return{ok:false,error:'La réponse est vide.'};
    const token=get(WK)||get(RK);if(!token)return{ok:false,error:'NEED_WRITE'};
    const fields={fldLuwOypnMz6rKrZ:decision};if(decision==='Oui')fields.fld4AZ8sUG3mRw2QW=reply;
    try{await api('https://api.airtable.com/v0/'+BASE+'/'+MSG_TABLE+'/'+id,token,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({fields,typecast:true})})}
    catch(e){if(/401|403|refusé/i.test(e.message))return{ok:false,error:'NEED_WRITE'};throw e}
    return{ok:true}}),
  checkUpdate:async()=>({available:false}),
  openRelease:async()=>{},
  onRefresh:()=>{},
  onSettings:()=>{}
};
})();
