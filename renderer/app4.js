(function(){
const {eur,nb}=window.caFmt;
const e0=v=>v==null?'—':eur.format(v),pct=v=>v==null?'—':Math.round(v*100)+' %';
const el2=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};
const MF=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];

dash.calc('commissions_all',{title:'Commissions avec logement',description:'Lignes de commission rattachées à leur logement, sans filtre.',inputs:['commissions_brut','logements_data'],fn:(coms,logs)=>{
  const key=s=>(s||'').replace(/^[* ]+/,'').trim().toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g,' ').trim();
  const by=new Map(logs.map(l=>[l.id,l]));
  return coms.map(c=>{const l=by.get((c.logement_ids||[])[0]);return{...c,cle:l?key(l.logement):null,gestion:!l?'inconnu':(/^velasco/i.test(l.proprietaire||'')?'alexandre':'conciergerie')}});
}});

dash.calc('classement',{title:'Classement des logements',description:'Performance de chaque logement sur la période (ventes, remplissage, RevPAR, prix moyen), avec les filtres du classement.',inputs:['resa_enrichie','commissions_all','logements_data'],fn:(res,coms,logs)=>{
  const P=dash.params();
  let rows=window.caH.perf(res,coms,logs,P.cls_annee||P.annee||'',P.cls_mois||P.mois||'',P.cls_plateforme||P.plateforme||'',P.logement||'');
  if(P.gestion)rows=rows.filter(r=>P.gestion==='alexandre'?/^velasco/i.test(r.proprietaire||''):P.gestion==='conciergerie'?(r.proprietaire&&!/^velasco/i.test(r.proprietaire)):!r.proprietaire);
  return rows.filter(r=>r.ventes>0||r.taux>0);
}});

const gate=(el,g,empty)=>{el.classList.toggle('dash-skeleton',g.status==='loading');if(g.status==='error'){el.textContent="Ces données n'ont pas pu être chargées.";return false}if(g.status!=='ok'){el.replaceChildren();return false}if(!g.data.length){el.textContent=empty;return false}return true};

const list=(el,rows,val,fmt,sub)=>{
  const max=Math.max(...rows.map(val),0)||1;
  el.replaceChildren(...rows.map((d,i)=>{
    const r=el2('div','ca-r');const t=el2('div','ca-rt');
    const n=el2('span','ca-rn');n.append(el2('span','ca-rank'+(i<3?' top':''),String(i+1)),document.createTextNode(d.nom));n.title=d.nom;
    const v=el2('span','ca-rv',fmt(val(d)));if(rows.length>3&&i===rows.length-1)v.classList.add('ca-low');
    t.append(n,v);
    const b=el2('div','ca-bar');const s=el2('span','');s.style.width=Math.max(2,val(d)/max*100)+'%';s.style.background=i<3?'var(--ca-gold)':'var(--color-fg-muted)';s.style.opacity=i<3?'1':'.45';b.append(s);
    r.append(t,b,el2('div','ca-rs',sub(d)));return r;
  }));
};
dash.draw('c_cls_ca',el=>{const g=dash.data('classement');if(!gate(el,g,'Aucune donnée sur cette période.'))return;
  const rows=[...g.data].sort((a,b)=>b.ventes-a.ventes);
  list(el,rows,d=>d.ventes,e0,d=>`${d.proprietaire||'Propriétaire non renseigné'} · ${nb.format(d.nuits)} nuits · prix moyen ${e0(d.adr)}`)});
dash.draw('c_cls_occ',el=>{const g=dash.data('classement');if(!gate(el,g,'Aucune donnée sur cette période.'))return;
  const rows=[...g.data].sort((a,b)=>b.taux-a.taux);
  list(el,rows,d=>d.taux,pct,d=>`${d.proprietaire||'Propriétaire non renseigné'} · ${nb.format(d.nuits)} nuits sur ${nb.format(d.jours)} jours · RevPAR ${e0(d.revpar)}`)});
dash.draw('c_cls_top',el=>{const g=dash.data('classement');if(!gate(el,g,'')){if(g.status==='ok')el.replaceChildren();return}
  const best=(k)=>[...g.data].filter(d=>d[k]!=null).sort((a,b)=>b[k]-a[k])[0];
  const cards=[['Meilleur chiffre d’affaires',best('ventes'),d=>e0(d.ventes)],['Meilleur remplissage',best('taux'),d=>pct(d.taux)],['Meilleur RevPAR',best('revpar'),d=>e0(d.revpar)]];
  el.replaceChildren(...cards.map(([k,d,f])=>{const c=el2('div','ca-card');c.append(el2('p','ca-k',k),el2('b','ca-v',d?f(d):'—'),el2('p','ca-rs',d?d.nom:'—'));return c}));
});
dash.draw('x_cls',el=>{const P=dash.params();const yr=P.cls_annee||P.annee||'',mo=P.cls_mois||P.mois||'';
  el.textContent=!yr&&!mo?'Toutes les dates':(mo?MF[Number(mo)-1]+' ':'Tous les mois de ')+(yr||'toutes les années')});
})();
