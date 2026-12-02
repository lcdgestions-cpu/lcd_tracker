(function(){
const $=id=>document.getElementById(id);
const ov=$('ca-overlay'),tok=$('tok'),err=$('tok-err'),ok=$('tok-ok'),cancel=$('tok-cancel'),del=$('tok-del'),ban=$('ca-erreur'),maj=$('maj');
let hasToken=false,lastLoad=0,loading=false;
const showErr=t=>{err.textContent=t||'';err.hidden=!t};
const openSetup=(canCancel)=>{showErr('');tok.value='';cancel.hidden=!canCancel;del.hidden=!hasToken;ov.hidden=false;tok.focus()};
const closeSetup=()=>{ov.hidden=true;tok.value=''};
async function refresh(){
  if(loading||!hasToken)return;
  loading=true;maj.textContent='Chargement des données Airtable…';ban.hidden=true;
  const errs=await dash.loadAll();
  loading=false;
  if(errs.length){
    ban.textContent='Impossible de charger toutes les données : '+[...new Set(errs)].join(' / ');ban.hidden=false;
    maj.textContent='Dernière tentative : '+new Date().toLocaleTimeString('fr-FR');
    if(errs.some(e=>/401|refusé|Accès refusé/i.test(e)))openSetup(true);
  }else{
    lastLoad=Date.now();
    maj.textContent='Données Airtable à jour · '+new Date().toLocaleString('fr-FR',{weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'});
  }
}
ok.addEventListener('click',async()=>{
  showErr('');ok.disabled=true;ok.textContent='Vérification…';
  const r=await window.auron.saveToken(tok.value);
  ok.disabled=false;ok.textContent='Se connecter';
  if(!r.ok){showErr(r.error);return}
  hasToken=true;closeSetup();refresh();
});
tok.addEventListener('keydown',e=>{if(e.key==='Enter')ok.click()});
cancel.addEventListener('click',closeSetup);
del.addEventListener('click',async()=>{await window.auron.clearToken();hasToken=false;del.hidden=true;cancel.hidden=true;maj.textContent='Jeton supprimé';showErr('')});
$('f_refresh').addEventListener('click',()=>{hasToken?refresh():openSetup(false)});
$('f_settings').addEventListener('click',()=>openSetup(hasToken));
window.auron.onRefresh(()=>{hasToken?refresh():openSetup(false)});
window.auron.onSettings(()=>openSetup(hasToken));
window.addEventListener('focus',()=>{if(hasToken&&Date.now()-lastLoad>10*60*1000)refresh()});
$('ca-maj-go').addEventListener('click',()=>window.auron.openRelease());
async function checkUpdate(){
  try{const u=await window.auron.checkUpdate();
    if(u&&u.available){$('ca-maj-txt').textContent='Nouvelle version disponible : '+u.version+' (vous avez la '+u.current+').';$('ca-maj').hidden=false}
  }catch(e){}
}
(async()=>{
  checkUpdate();
  const s=await window.auron.status();hasToken=s.hasToken;
  dash.render();
  if(hasToken)refresh();else{maj.textContent='Connexion à Airtable requise';openSetup(false)}
})();
})();
