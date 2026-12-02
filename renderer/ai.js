(function(){
const $=id=>document.getElementById(id);
const {eur,nb}=window.caFmt;
const e0=v=>v==null?'—':eur.format(v),pct=v=>v==null?'—':Math.round(v*100)+' %';
const MF=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];

const SYSTEM=`Tu es l'assistant de rédaction d'Alexandre VELASCO, fondateur de la Conciergerie des Auronais, conciergerie de prestige à Auron (Saint-Étienne-de-Tinée, 06660) : chalets et appartements haut de gamme, clientèle exigeante.
Tu rédiges au nom d'Alexandre, à la première personne du pluriel ou du singulier selon le contexte, avec un style soigné, chaleureux, précis, sans emphase ni formules creuses.
Règles :
- Réponds dans la langue du message reçu (français par défaut) ; vouvoie sauf demande contraire.
- N'invente jamais une information (code d'accès, horaire, prix, politique). Si une information manque, écris un repère entre crochets, par exemple [à compléter].
- Utilise uniquement les chiffres et les dates fournis dans le contexte du tableau de bord. N'en cite aucun autre.
- Réponse à un avis : courte (3 à 6 phrases), remercie, reconnaît les points évoqués, reste factuelle et sans polémique, ne divulgue jamais de données personnelles du voyageur.
- Message à un voyageur : clair, rassurant, orienté solution, avec les prochaines étapes concrètes.
- Message à un propriétaire : professionnel et transparent, chiffres du contexte seulement, explication simple.
- Renvoie uniquement le texte prêt à envoyer, sans commentaire, sans titre, sans guillemets autour.
Repères sur l'activité : formules de gestion Essentiel 20 %, Sérénité 25 %, Prestige 30 % des revenus nets (après commissions des plateformes). Services sur devis : mise en chauffe avant arrivée, déneigement, décoration de sapin, traitement des terrasses bois, hivernage, reportage photo, gardiennage. Location de matériel bébé (livraison incluse) : poussette Hauck Runner 2 de 25 € (1 jour) à 90 € (semaine), porte-bébé Deuter Kid Comfort de 15 € à 50 €, lit bébé de 10 € à 30 €, chaise haute de 8 € à 25 €, baignoire bébé de 5 € à 15 €. Contact : WhatsApp 06 33 89 19 69.`;

let hist=[],lastCtx='';
const first=s=>String(s||'Voyageur').trim().split(/\s+/)[0];
const dfr=s=>s?new Date(s+'T00:00:00Z').toLocaleDateString('fr-FR',{day:'numeric',month:'long',timeZone:'UTC'}):'?';

function context(){
  const R=dash.data('resa_enrichie'),C=dash.data('commissions_all'),L=dash.data('logements_data');
  if(R.status!=='ok'||C.status!=='ok'||L.status!=='ok')return 'Données du tableau de bord non chargées.';
  const H=window.caH,T=H.T(),P=dash.params();
  const lg=P.ai_logement||'',own=P.ai_proprietaire||'',yr=P.ai_annee||P.annee||'',mo=P.ai_mois||P.mois||'';
  const per=!yr&&!mo?'depuis la première arrivée':(mo?MF[Number(mo)-1]+' ':'année ')+(yr||'(toutes années)');
  let perf=H.perf(R.data,C.data,L.data,yr,mo,'',lg).filter(p=>!own||(p.proprietaire||'')===own);
  const out=['Date du jour : '+dfr(T)+' ('+T+')','Période des chiffres : '+per];
  const line=p=>`${p.nom} (propriétaire : ${p.proprietaire||'non renseigné'}) : ventes ${e0(p.ventes)}, ${nb.format(p.nuits)} nuits occupées, remplissage ${pct(p.taux)}, prix moyen par nuit ${e0(p.adr)}, RevPAR ${e0(p.revpar)}, commission conciergerie ${e0(p.comm)}, ménage payé ${e0(p.menage)}, ${p.sejours} séjour${p.sejours>1?"s":""}`;
  if(lg){
    const live=R.data.filter(r=>r.cle===lg&&!r.annule&&r.checkin);
    const nom=(live[0]&&live[0].nom)||'logement choisi';
    const desc=r=>`${first(r.voyageur)}, ${r.plateforme}${r.personnes?', '+r.personnes+' pers.':''}, du ${dfr(r.checkin)} au ${dfr(r.checkout)}`;
    const cur=live.filter(r=>r.checkin<=T&&r.checkout&&r.checkout>T);
    const nxt=live.filter(r=>r.checkin>T).sort((a,b)=>a.checkin<b.checkin?-1:1).slice(0,3);
    const prev=live.filter(r=>r.checkout&&r.checkout<=T).sort((a,b)=>a.checkout<b.checkout?1:-1).slice(0,2);
    out.push('Logement concerné : '+nom);
    out.push('Séjour en cours : '+(cur.length?cur.map(desc).join(' ; '):'aucun'));
    out.push('Prochaines arrivées : '+(nxt.length?nxt.map(desc).join(' ; '):'aucune'));
    out.push('Derniers départs : '+(prev.length?prev.map(desc).join(' ; '):'aucun'));
    perf.forEach(p=>out.push(line(p)));
  }else if(own){
    perf.forEach(p=>out.push(line(p)));
    const t=perf.reduce((a,p)=>({v:a.v+p.ventes,c:a.c+p.comm,m:a.m+p.menage}),{v:0,c:0,m:0});
    out.push(`Total propriétaire ${own} : ventes ${e0(t.v)}, commission ${e0(t.c)}, ménage payé ${e0(t.m)}, solde commission moins ménage ${e0(t.c-t.m)}`);
  }else{
    perf.sort((a,b)=>b.ventes-a.ventes).slice(0,6).forEach(p=>out.push(line(p)));
    out.push('(Aucun logement ni propriétaire choisi : seuls les 6 premiers logements par ventes sont listés.)');
  }
  return out.join('\n').slice(0,6000);
}

const TYPES={voyageur:'Message à un voyageur',avis:'Réponse à un avis voyageur (public)',proprio:'Message à un propriétaire'};
function firstPrompt(){
  const useCtx=$('ai_ctx').checked;
  lastCtx=useCtx?context():'(données du tableau de bord non utilisées)';
  return `Type de demande : ${TYPES[$('ai_type').value]}\nTon souhaité : ${$('ai_ton').value}\n\nContexte du tableau de bord (données réelles) :\n${lastCtx}\n\nMessage reçu, avis ou situation à traiter :\n${$('ai_in').value.trim()}\n\nRédige la réponse prête à envoyer.`;
}

const showErr=t=>{$('ai_err').textContent=t||'';$('ai_err').hidden=!t};
let hasKey=false;
const setKeyUi=()=>{$('ai_key_del').hidden=!hasKey;$('ai_key_btn').textContent=hasKey?'Clé API ✓':'Clé API';if(!hasKey)$('ai_keybox').hidden=false};

async function run(){
  showErr('');
  if(!hasKey){$('ai_keybox').hidden=false;showErr('Ajoute d’abord ta clé API Anthropic.');return}
  const busy=[$('ai_go'),$('ai_redo')];busy.forEach(b=>{b.disabled=true});$('ai_go').textContent='Rédaction…';
  try{
    const r=await window.auron.ai({system:SYSTEM,messages:hist});
    if(!r.ok){if(r.error==='NO_KEY'){hasKey=false;setKeyUi()}showErr(r.error==='NO_KEY'?'Clé API manquante.':r.error);return}
    hist.push({role:'assistant',content:r.text});
    $('ai_out').value=r.text;$('ai_outbox').hidden=false;$('ai_ctx_view').textContent=lastCtx;
  }finally{busy.forEach(b=>{b.disabled=false});$('ai_go').textContent='Rédiger la réponse'}
}

$('ai_go').addEventListener('click',()=>{
  if(!$('ai_in').value.trim()){showErr('Colle d’abord le message, l’avis ou la situation à traiter.');return}
  hist=[{role:'user',content:firstPrompt()}];run();
});
$('ai_redo').addEventListener('click',()=>{
  const f=$('ai_follow').value.trim();if(!f||!hist.length)return;
  // la version éventuellement modifiée à la main remplace la dernière réponse de l'IA
  if(hist.length&&hist[hist.length-1].role==='assistant')hist[hist.length-1].content=$('ai_out').value;
  hist.push({role:'user',content:'Modifie la réponse : '+f+'\nRenvoie uniquement la nouvelle version prête à envoyer.'});$('ai_follow').value='';run();
});
$('ai_follow').addEventListener('keydown',e=>{if(e.key==='Enter')$('ai_redo').click()});
$('ai_copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('ai_out').value);$('ai_copy').textContent='Copié ✓';setTimeout(()=>{$('ai_copy').textContent='Copier'},1500)}catch(e){$('ai_out').select();document.execCommand('copy')}});
$('ai_clear').addEventListener('click',()=>{hist=[];$('ai_in').value='';$('ai_out').value='';$('ai_outbox').hidden=true;showErr('')});
$('ai_key_btn').addEventListener('click',()=>{$('ai_keybox').hidden=!$('ai_keybox').hidden});
$('ai_key_save').addEventListener('click',async()=>{
  const r=await window.auron.saveAiKey($('ai_key').value);
  if(!r.ok){showErr(r.error);return}
  $('ai_key').value='';hasKey=true;showErr('');setKeyUi();$('ai_keybox').hidden=true;
});
$('ai_key_del').addEventListener('click',async()=>{await window.auron.clearAiKey();hasKey=false;setKeyUi()});
(async()=>{try{const s=await window.auron.aiStatus();hasKey=!!s.hasKey}catch(e){}setKeyUi();$('ai_keybox').hidden=hasKey})();
})();
