(function(){
// Replie les longues notes d'aide sous un petit lien « Aide » pour alléger la page.
document.querySelectorAll('.ca-card p.ca-sub, .ca-card p.ca-note').forEach(p=>{
  if(p.dataset.draw||p.closest('#definitions,#ca-overlay,details.ca-fold'))return;
  if((p.textContent||'').length<110)return;
  const d=document.createElement('details');d.className='ca-fold';
  const s=document.createElement('summary');s.textContent='ⓘ Aide';
  p.before(d);d.append(s,p);
});
})();
