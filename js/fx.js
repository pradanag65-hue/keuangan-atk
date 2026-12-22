/* Efek gerak kecil: riak di tombol, hitung naik pada angka, toast yang muncul */
const fx=(()=>{
  const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.addEventListener('pointerdown',e=>{
    const b=e.target.closest('button');if(!b||calm||b.disabled)return;
    const r=b.getBoundingClientRect(),d=Math.max(r.width,r.height),s=document.createElement('span');
    s.className='rpl';s.style.cssText='width:'+d+'px;height:'+d+'px;left:'+(e.clientX-r.left-d/2)+'px;top:'+(e.clientY-r.top-d/2)+'px';
    b.appendChild(s);setTimeout(()=>s.remove(),650);
  });
  function count(el,to,f,ms){
    f=f||(n=>String(Math.round(n)));
    if(calm||!isFinite(to)||to===0){el.textContent=f(to);return}
    const t0=performance.now(),dur=ms||900;
    (function step(t){const p=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-p,3);el.textContent=f(to*e);if(p<1)requestAnimationFrame(step)})(t0);
  }
  return{count};
})();

/* Mode maintenance: atur di data/config.json. Admin bisa melewati dengan ?tes=1 di alamat. */
(()=>{
  if(/cek\.html/.test(location.pathname))return;
  if(new URLSearchParams(location.search).get('tes')==='1')return;
  let el=null;
  async function cek(){
    let c;
    try{c=await (await fetch('data/config.json',{cache:'no-store'})).json()}catch(e){return}
    if(!c.maintenance){if(el)location.reload();return}
    if(!el){
      el=document.createElement('div');el.id='mt';el.setAttribute('role','alert');
      el.innerHTML='<div class="card"><h1>Sedang maintenance</h1><p></p><p class="mu"></p></div>';
      document.body.appendChild(el);
      [...document.body.children].forEach(x=>{if(x!==el)x.inert=true});
    }
    const p=el.querySelectorAll('p');
    p[0].textContent=c.pesanMaintenance||'Sistem sedang diperbarui.';
    p[1].textContent=c.perkiraanSelesai?'Perkiraan selesai: '+c.perkiraanSelesai:'';
  }
  cek();setInterval(cek,30000);
})();
