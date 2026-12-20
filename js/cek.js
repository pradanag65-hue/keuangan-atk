/* Diagnosa koneksi ke Apps Script. Buka cek.html di browser yang bermasalah. */
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const L=$('#log');
function add(ok,judul,isi){
  const w=ok==='ok'?['tag o','Berhasil']:ok==='bad'?['tag r','Bermasalah']:['tag w','Perhatian'];
  L.insertAdjacentHTML('beforeend','<div class="card"><div class="row sp" style="margin-bottom:6px"><b>'+esc(judul)+'</b><span class="'+w[0]+'">'+w[1]+'</span></div><div class="mu" style="font-size:13px;white-space:pre-wrap;word-break:break-word">'+isi+'</div></div>');
}
const ringkas=t=>esc(String(t).replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim().slice(0,220));
const SARAN_BLOK='Kemungkinan diblokir browser atau ekstensi. Coba:\n• buka di jendela biasa (bukan InPrivate/Incognito)\n• matikan ekstensi adblock/VPN\n• Edge: ikon gembok di address bar > Pencegahan pelacakan > ubah ke Basic untuk situs ini';

async function tanya(api,metode){
  const opt=metode==='GET'?{}:{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'ping'})};
  const url=metode==='GET'?api+'?a=ping':api;
  let r;
  try{r=await fetch(url,opt)}catch(e){return{err:'blok'}}
  const tx=await r.text();
  return{status:r.status,redirected:r.redirected,host:(()=>{try{return new URL(r.url).host}catch(e){return ''}})(),tx};
}
function tafsir(m,h){
  if(h.err)return['bad','Tidak bisa terhubung ('+m+')',SARAN_BLOK];
  const t=h.tx.trim();
  if(!t)return['bad','Balasan kosong ('+m+', status '+h.status+')','Server Google tidak mengirim isi apa pun. Penyebab tersering: izin skrip belum disetujui, atau eksekusinya gagal.\n1. Buka spreadsheet > Extensions > Apps Script\n2. Pilih fungsi doGet di dropdown atas, klik Run, lalu setujui izin (Review permissions > pilih akun > Advanced > Go to ... > Allow)\n3. Deploy > Manage deployments > ikon pensil > Version: New version > Deploy\n4. Cek menu Executions: kalau ada baris Failed, klik untuk melihat pesan error aslinya.\nKalau GET berhasil tapi POST kosong, coba juga di jendela biasa.'];
  let j;try{j=JSON.parse(t)}catch(e){
    if(/accounts\.google|ServiceLogin|Sign in|Masuk/i.test(t))return['bad','Server meminta login Google ('+m+')','Deploy > Manage deployments > edit > Who has access: Anyone, lalu New version.'];
    return['bad','Google mengirim halaman error ('+m+')','Isi pesannya: “'+ringkas(t)+'”\nBiasanya berarti alamat apiUrl salah (harus berakhiran /exec), skrip belum dideploy sebagai Web app, atau izin belum disetujui.'];
  }
  if(j.error&&/Aksi tidak dikenal/.test(j.error))return['bad','Kode di Apps Script masih versi lama ('+m+')','Server menjawab, tapi belum mengenal fungsi cek. Tempel Code.gs terbaru lalu Deploy > Manage deployments > New version.'];
  if(j.error)return['bad','Server menjawab dengan error ('+m+')',esc(j.error)+'\nKalau pesannya menyebut getActiveSpreadsheet atau null: skrip dibuat di luar spreadsheet. Buka Apps Script dari Extensions di dalam spreadsheet.'];
  if(j.ok){
    const hilang=(j.tabHilang||[]).length?'\nTab yang belum ada: '+j.tabHilang.join(', ')+' (nama harus persis).':'';
    return[hilang?'warn':'ok','Server menjawab dengan benar ('+m+')','Versi skrip: '+esc(j.versi)+'\nTab di spreadsheet: '+esc((j.tab||[]).join(', '))+'\nJumlah barang: '+j.barang+hilang];
  }
  return['warn','Balasan tidak dikenal ('+m+')',ringkas(t)];
}
async function run(){
  L.innerHTML='';$('#go').disabled=true;
  let cfg;
  try{cfg=await (await fetch('data/config.json',{cache:'no-store'})).json();add('ok','Berkas konfigurasi','data/config.json terbaca.')}
  catch(e){add('bad','Berkas konfigurasi','data/config.json tidak terbaca. Pastikan folder data ikut di-upload ke hosting.');$('#go').disabled=false;return}
  const api=(cfg.apiUrl||'').trim();
  if(!api){add('bad','Alamat apiUrl','apiUrl di data/config.json masih kosong.');$('#go').disabled=false;return}
  add(/\/exec$/.test(api)?'ok':'bad','Alamat apiUrl',/\/exec$/.test(api)?esc(api):'Alamat harus berakhiran /exec. Sekarang:\n'+esc(api));
  add('warn','Browser','Halaman ini dibuka di: '+esc(navigator.userAgent.replace(/\(.*?\)/,'').slice(0,90))+'\nJendela InPrivate/Incognito dan ekstensi pemblokir bisa mengganggu koneksi ke Google.');
  for(const m of['GET','POST']){const h=await tanya(api,m);const[o,t,d]=tafsir(m,h);add(o,t,d)}
  $('#go').disabled=false;
}
$('#go').onclick=run;run();
