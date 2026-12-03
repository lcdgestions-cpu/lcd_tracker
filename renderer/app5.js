(function(){
const $=id=>document.getElementById(id);
const el2=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};
const BASE_URL='https://airtable.com/appbZwHABq0FBRm9A/tbllBZyjXhfXfJvIh/';

dash.loader('messages_brut',{description:'Messages voyageurs reçus et réponses IA préparées (table Messages).',fn:({answer})=>{
  if(!answer||!Array.isArray(answer.records))throw new Error('Réponse Airtable inattendue');
  const sel=v=>v&&typeof v==='object'?(v.name??null):(v??null);
  return{data:answer.records.map(r=>{const c=r.cellValuesByFieldId||{};return{id:r.id,theme:c.fldFNuhVy4DXopuSA??null,appart:c.fldv8maGarres8TlO??null,date:c.fldga5a8uxNGNMvGy??null,prenom:c.fldGOp8YV81PM0P3l??null,msg:c.fldJnYTpodhleVUza??null,reponse:c.fld4AZ8sUG3mRw2QW??null,checkin:c.fldA6VJHWofCfZHf9??null,checkout:c.fldBz9GSCgKCaseWc??null,envoye:c.fld7a1RDhG23UIBNz===true,traite:c.fld8J29FncDmHeEpN??null,notes:c.fldgOGE7e0cNaHQ8U??null,valide:sel(c.fldLuwOypnMz6rKrZ),source:c.fldVRDqXxssbndgPv??null,objet:c.fldJHMAeaV1KX24o5??null}}),columns:['id'],truncated:false};
}});

const nameOf=m=>{if(m.prenom&&String(m.prenom).trim())return String(m.prenom).trim();const mm=/^(.+?) nous a envoy/i.exec(m.objet||'');return mm?mm[1].trim():''};
const statusOf=m=>{
  if(m.envoye)return'sent';
  if(m.valide==='Oui')return'sending';
  if(m.valide==='Non')return'refused';
  if(!(m.reponse||'').trim())return'none';
  return'pending';
};
dash.calc('messages',{title:'Messages voyageurs',description:'Messages des 90 derniers jours avec leur statut (à valider, envoyé, refusé, sans réponse IA), triés du plus récent au plus ancien.',inputs:['messages_brut'],fn:(rows)=>{
  const P=dash.params();
  return rows.map(m=>({...m,statut:statusOf(m)})).filter(m=>{
    const f=P.msg_statut||'pending';
    return(f==='all'||(f==='new'?isNew(m):m.statut===f))&&(!P.msg_source||(m.source||'').startsWith(P.msg_source));
  }).sort((a,b)=>(a.date||'')<(b.date||'')?1:-1);
}});

const drafts=new Map();
// « Nouveau » = reçu depuis la dernière fois où l'onglet Messages a été consulté (mémorisé sur cet ordinateur).
let seenBase=(()=>{try{const v=localStorage.getItem('msg_last_seen');if(v&&!isNaN(Date.parse(v)))return Date.parse(v)}catch(e){}return Date.now()-864e5})();
const saveSeen=()=>{seenBase=Date.now();try{localStorage.setItem('msg_last_seen',new Date(seenBase).toISOString())}catch(e){}};
const isNew=m=>m.date&&Date.parse(m.date)>seenBase;
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('.ca-tab');const cur=$('tab_messages');if(t&&cur&&t!==cur&&cur.getAttribute('aria-selected')==='true')saveSeen()},true);
window.addEventListener('beforeunload',()=>{try{if($('tab_messages').getAttribute('aria-selected')==='true')saveSeen()}catch(e){}});
const fdt=s=>s?new Date(s).toLocaleString('fr-FR',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'';
const showErr=t=>{$('msg_err').textContent=t||'';$('msg_err').hidden=!t};
const showOk=t=>{$('msg_ok').textContent=t||'';$('msg_ok').hidden=!t};

async function decide(m,decision,btns){
  showErr('');showOk('');
  const reply=drafts.has(m.id)?drafts.get(m.id):(m.reponse||'');
  if(decision==='Oui'){
    if(!reply.trim()){showErr('La réponse est vide.');return}
    if(!window.confirm('Envoyer cette réponse à '+(nameOf(m)||'le voyageur')+' ?'))return;
  }
  btns.forEach(b=>{b.disabled=true});
  const r=await window.auron.updateMessage({id:m.id,reply,decision});
  btns.forEach(b=>{b.disabled=false});
  if(!r.ok){
    if(r.error==='NEED_WRITE'){$('msg_keybox').hidden=false;showErr('Il faut un jeton Airtable avec le droit d’écriture pour envoyer.')}
    else showErr(r.error);
    return;
  }
  drafts.delete(m.id);
  showOk(decision==='Oui'?'Validé : Make va envoyer la réponse à '+(nameOf(m)||'le voyageur')+'.':'Réponse refusée, rien ne sera envoyé.');
  try{await dash.reload('messages_brut')}catch(e){showErr('Envoi pris en compte, mais le rechargement a échoué : '+e.message)}
}

dash.draw('c_messages',el=>{
  const g=dash.data('messages');
  el.classList.toggle('dash-skeleton',g.status==='loading');
  if(g.status==='error'){el.textContent="Ces données n'ont pas pu être chargées.";return}
  if(g.status!=='ok'){el.replaceChildren();return}
  if(!g.data.length){el.textContent='Aucun message dans cette catégorie.';return}
  const TAG={pending:['À valider','mid'],sending:['Validé · envoi en cours','mid'],sent:['Envoyé','ok'],refused:['Refusé','no'],none:['Sans réponse IA','']};
  el.replaceChildren(...g.data.slice(0,60).map(m=>{
    const card=el2('div','ca-msg'+(isNew(m)?' ca-msg-new':''));
    const h=el2('div','ca-msg-h');
    const left=el2('div','');left.append(el2('b','',[nameOf(m)||'Voyageur inconnu',m.appart].filter(Boolean).join(' · ')),el2('div','ca-rs',[m.source,'Reçu '+fdt(m.date),m.statut==='sent'&&m.traite?'Envoyé le '+fdt(m.traite):null,m.statut==='refused'&&m.traite?'Refusé le '+fdt(m.traite):null,m.statut==='sending'&&m.traite?'Validé le '+fdt(m.traite)+((Date.now()-Date.parse(m.traite)>1800000)?' · pas encore envoyé, à vérifier dans Make':''):null,m.checkin?'Séjour '+m.checkin:null,m.theme?'Thème : '+m.theme:null].filter(Boolean).join(' · ')));
    const t=TAG[m.statut];const tag=el2('span','ca-msg-tag '+t[1],m.valide==='Presque'?'À revoir':t[0]);
    h.append(left);if(isNew(m))h.append(el2('span','ca-msg-tag new','Nouveau'));h.append(tag);card.append(h);
    const gm=(m.msg||'').replace(/\r\n/g,'\n').replace(/\n {2,}/g,'\n').trim();
    card.append(el2('div','ca-msg-lbl','Message du voyageur'+(nameOf(m)?' · '+nameOf(m):'')));
    card.append(el2('div','ca-msg-guest'+(gm?'':' ca-msg-empty'),gm||("Aucun message d'origine enregistré (échec de l'automatisation Make/IA). La réponse ci-dessous n'est probablement pas fiable : à ne pas envoyer sans vérifier dans Airtable.")));
    if(m.statut==='pending'||m.statut==='sending'||m.statut==='sent'||m.statut==='refused'){
      const ta=el2('textarea','dash-select ca-ta');ta.rows=Math.min(12,Math.max(4,Math.ceil((m.reponse||'').length/80)+1));
      ta.value=drafts.has(m.id)?drafts.get(m.id):(m.reponse||'');
      ta.readOnly=m.statut!=='pending';
      ta.addEventListener('input',()=>drafts.set(m.id,ta.value));
      card.append(el2('div','ca-rs','Réponse IA'),ta);
    }else card.append(el2('div','ca-rs','Aucune réponse IA n’a été préparée pour ce message.'));
    const row=el2('div','ca-filters');
    if(m.statut==='pending'){
      const ok=el2('button','ca-btn ca-go','Envoyer');ok.type='button';
      const no=el2('button','ca-btn','Ne pas envoyer');no.type='button';
      ok.onclick=()=>decide(m,'Oui',[ok,no]);no.onclick=()=>decide(m,'Non',[ok,no]);
      row.append(ok,no);
    }
    const a=el2('a','',"Ouvrir dans Airtable");a.href=BASE_URL+m.id;a.target='_blank';a.rel='noopener noreferrer';row.append(a);
    card.append(row);return card;
  }));
});

dash.draw('x_msg_sum',el=>{const g=dash.data('messages_brut');if(g.status!=='ok'){el.replaceChildren();return}
  const n={pending:0,sending:0,sent:0,refused:0,none:0};g.data.forEach(m=>{n[statusOf(m)]++});
  const cur=dash.params().msg_statut||'pending';
  const nn0=g.data.filter(isNew).length;const items=[['new','Nouveaux',nn0],['pending','À répondre',n.pending],['sending','Envoi en cours',n.sending],['sent','Envoyés',n.sent],['refused','Refusés',n.refused],['none','Sans réponse IA',n.none]];
  el.replaceChildren(...items.map(([k,l,v])=>{const b=el2('button','ca-sumb'+(cur===k?' on':'')+(k==='pending'&&v?' todo':''),'');b.type='button';b.append(el2('b','',String(v)),el2('span','',l));b.onclick=()=>dash.setParams({msg_statut:k==='pending'?'':k});if(k==='new'&&nn0)b.classList.add('newc');return b}));
  const nn=g.data.filter(isNew).length;const tot=el2('div','ca-rs',(nn?nn+' nouveau'+(nn>1?'x':'')+' depuis ta dernière visite · ':'')+'Messages des 90 derniers jours : '+g.data.length+(n.pending?' · il reste '+n.pending+' réponse'+(n.pending>1?'s':'')+' à valider.':' · tout est traité.'));el.append(tot);
  const bad=g.data.filter(m=>statusOf(m)==='pending'&&!(m.msg||'').trim());
  if(bad.length){const bb=el2('button','ca-btn','Refuser les '+bad.length+' message'+(bad.length>1?'s':'')+' sans message d\u2019origine');bb.type='button';
    bb.onclick=async()=>{
      if(!window.confirm('Passer '+bad.length+' réponse'+(bad.length>1?'s':'')+' à « Refusé » ? Rien ne sera envoyé aux voyageurs.'))return;
      showErr('');showOk('');bb.disabled=true;let done=0,fail='';
      for(const m of bad){bb.textContent='Refus en cours… '+done+'/'+bad.length;const r=await window.auron.updateMessage({id:m.id,reply:m.reponse||'',decision:'Non'});
        if(!r.ok){fail=r.error;break}done++}
      if(fail==='NEED_WRITE'){$('msg_keybox').hidden=false;showErr('Il faut un jeton Airtable avec le droit d\u2019écriture.')}else if(fail)showErr(fail);
      if(done)showOk(done+' message'+(done>1?'s':'')+' refusé'+(done>1?'s':'')+', rien n\u2019a été envoyé.');
      try{await dash.reload('messages_brut')}catch(e){showErr(e.message)}};
    el.append(bb)}});

dash.draw('x_msg_n',el=>{const g=dash.data('messages_brut');if(g.status!=='ok'){el.textContent='—';return}
  const n=g.data.filter(m=>statusOf(m)==='pending').length;el.textContent=n+' à valider'});
dash.onData(()=>{const g=dash.data('messages_brut');const b=$('tab_messages');if(!b||g.status!=='ok')return;
  const n=g.data.filter(m=>statusOf(m)==='pending').length;
  b.replaceChildren(document.createTextNode('Messages'));if(n){b.append(el2('span','ca-n',String(n)))}});

$('f_msg_statut').addEventListener('change',e=>dash.setParams({msg_statut:e.target.value}));
$('f_msg_source').addEventListener('change',e=>dash.setParams({msg_source:e.target.value}));
dash.onData(()=>{const P=dash.params();$('f_msg_statut').value=P.msg_statut||'';$('f_msg_source').value=P.msg_source||''});
$('f_msg_reload').addEventListener('click',async()=>{showErr('');try{await dash.reload('messages_brut')}catch(e){showErr(e.message)}});
$('msg_key_save').addEventListener('click',async()=>{
  const r=await window.auron.saveWriteToken($('msg_key').value);
  if(!r.ok){showErr(r.error);return}
  $('msg_key').value='';$('msg_keybox').hidden=true;showErr('');showOk('Jeton d’envoi enregistré. Tu peux maintenant envoyer.');
});
})();
