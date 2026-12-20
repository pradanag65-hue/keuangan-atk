/* Cetak label QR: satu QR per barang (membuka form dengan barang terpilih) dan satu poster untuk lemari */
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let items=[];
const base=new URL('ambil.html',location.href).href;
function qr(text){const q=qrcode(0,'M');q.addData(text);q.make();return q.createSvgTag({cellSize:4,margin:2,scalable:true})}
function render(){
  const f=$('#lq').value.trim().toLowerCase();
  const l=items.filter(i=>!f||(i.nama+' '+i.kode).toLowerCase().includes(f)).sort((a,b)=>String(a.nama).localeCompare(b.nama));
  $('#lg').innerHTML=`<div class="lb big">${qr(base)}<div><b>Scan untuk ambil ATK</b><span>Arahkan kamera HP ke kode ini, lalu isi form pengambilan.</span></div></div>`+
    l.map(i=>`<div class="lb">${qr(base+'?kode='+encodeURIComponent(i.kode))}<b>${esc(i.nama)}</b><span>${esc(i.kode)}${i.lokasi?', '+esc(i.lokasi):''}</span></div>`).join('');
  $('#ct').textContent=l.length+' label barang, ditambah 1 poster lemari';
}
$('#lq').oninput=render;
$('#lp').onclick=()=>print();
(async()=>{
  let cfg={};try{cfg=await (await fetch('data/config.json',{cache:'no-store'})).json()}catch(e){}
  if(!cfg.apiUrl){$('#ct').textContent='Isi apiUrl di data/config.json';return}
  try{items=(await (await fetch(cfg.apiUrl+'?a=barang')).json()).atk||[];render()}
  catch(e){$('#ct').textContent='Gagal memuat daftar barang. Pastikan apiUrl benar dan akses web app Anyone.'}
})();
