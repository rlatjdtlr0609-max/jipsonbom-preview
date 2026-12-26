const known = new Set(['policy-customer','policy-private-repair','policy-guest','policy-worker','policy-company']);
function openLinkedPolicy() {
  const id = location.hash.slice(1);
  if (!known.has(id)) return;
  const article = document.getElementById(id);
  const details = article?.querySelector('details');
  if (details) details.open = true;
}
window.addEventListener('hashchange',openLinkedPolicy);
openLinkedPolicy();
document.querySelectorAll('.w888-policy-nav a').forEach(a=>a.addEventListener('click',()=>{ const id=a.hash.slice(1); if(known.has(id)){const d=document.getElementById(id)?.querySelector('details');if(d)d.open=true;} }));
