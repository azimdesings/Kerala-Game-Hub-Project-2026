// Kerala Game Hub — lightweight client-side game search
document.addEventListener('DOMContentLoaded',()=>{
 const search=document.getElementById('gameSearch');
 const cards=[...document.querySelectorAll('.game-card')];
 if(search)search.addEventListener('input',()=>{
  const q=search.value.trim().toLowerCase();
  cards.forEach(card=>{card.hidden=!((card.dataset.game||'')+' '+card.innerText).toLowerCase().includes(q)});
 });
});