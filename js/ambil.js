/* ATK Kantor: form pengambilan untuk karyawan. Konfigurasi: data/config.json */
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function ls(k,v){try{if(v===undefined)return localStorage.getItem(k)||'';localStorage.setItem(k,v)}catch(e){return ''}}
let tt;function toast(m){const t=$('#toast');t.textContent=m;t.style.display='block';t.classList.remove('show');void t.offsetWidth;t.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>t.style.display='none',3400)}
let API='',CFG={},items=[],cart=[],scanStream=null,scanning=false,zxr=null,lastCode='',lastAt=0,camStream=null,foto=null,busy=false,posPromise=Promise.resolve(null);
const EMB=new URLSearchParams(location.search).has('embed');
const DIV=['Keuangan','SDM','CC Room','Operasional','Umum','Mekanik','Security','Korlap','Kasir Halte'];
function isiDivisi(l){const v=$('#dv').value||ls('atk_dv');$('#dv').innerHTML='<option value="">Pilih bagian</option>'+l.map(d=>'<option>'+esc(d)+'</option>').join('');$('#dv').value=v}
async function jawab(r){
  const tx=await r.text();if(!tx.trim())throw new Error('Server tidak memberi jawaban. Hubungi admin untuk memeriksa Apps Script.');
  let j;try{j=JSON.parse(tx)}catch(e){throw new Error('Server mengirim halaman error. Hubungi admin.')}
  if(j.error)throw new Error(j.error);return j;
}
const need=k=>((CFG.pengambilan||{})[k])!==false;

/* Cari barang: toleran huruf besar kecil, spasi, nol di depan, dan tautan ?kode= */
const norm=s=>String(s==null?'':s).trim().toLowerCase().replace(/\s+/g,'');
const nz=s=>norm(s).replace(/^0+(?=\d)/,'');
function cari(code){
  let k=String(code).trim();
  try{k=new URL(k).searchParams.get('kode')||k}catch(e){}
  const a=norm(k),b=nz(k);
  return items.find(i=>norm(i.kode)===a)||items.find(i=>nz(i.kode)===b)||items.find(i=>norm(i.nama)===a)||null;
}
function hint(t,bad){const h=$('#hint');h.textContent=t;h.style.color=bad?'#b3382d':''}

/* Daftar barang yang diambil */
function pick(code){
  const raw=String(code).trim();
  if(!items.length){hint('Daftar barang belum dimuat atau masih kosong. Muat ulang halaman.',true);return false}
  const it=cari(raw);
  if(!it){hint('Kode “'+raw+'” tidak ada di daftar barang. Pastikan kode di menu Barang sama dengan isi barcode.',true);toast('Kode tidak ditemukan: '+raw);return false}
  if(it.stok<=0){hint(it.nama+' sedang habis.',true);toast(it.nama+': stok habis');return false}
  const l=cart.find(x=>x.id===it.id);
  if(l){if(l.qty>=it.stok){toast('Stok '+it.nama+' tinggal '+it.stok);return true}l.qty++}else cart.push({id:it.id,qty:1});
  hint('Terbaca '+raw+': '+it.nama+' ditambahkan');
  $('#kd').value='';$('#pb').value='';if(navigator.vibrate)navigator.vibrate(40);
  render();return true;
}
function render(){
  const has=cart.length>0;
  $('#fl').hidden=!has;$('#fm').hidden=!has;$('#fs').hidden=!has;$('#fc3').hidden=!has;
  $('#cart').innerHTML=cart.map((l,i)=>{const it=items.find(x=>x.id===l.id);return `<div class="row sp" style="padding:9px 0;border-bottom:1px solid var(--ln)"><div style="min-width:0"><div class="b">${esc(it.nama)}</div><div class="mu">${esc(it.kode)}${it.lokasi?', '+esc(it.lokasi):''}, tersedia ${it.stok} ${esc(it.satuan||'')}</div></div><div class="row" style="flex:none;gap:6px"><button data-m="${i}" aria-label="Kurangi">−</button><b style="min-width:24px;text-align:center">${l.qty}</b><button data-p="${i}" aria-label="Tambah">+</button><button data-x="${i}" aria-label="Hapus">×</button></div></div>`}).join('');
}
$('#cart').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.m!=null){const l=cart[+d.m];if(--l.qty<1)cart.splice(+d.m,1)}
  if(d.p!=null){const l=cart[+d.p],it=items.find(x=>x.id===l.id);if(l.qty<it.stok)l.qty++;else toast('Stok tinggal '+it.stok)}
  if(d.x!=null)cart.splice(+d.x,1);
  render();
};
$('#kd').onkeydown=e=>{if(e.key==='Enter'&&e.target.value.trim())pick(e.target.value)};
$('#pb').onchange=e=>{if(e.target.value)pick(e.target.value)};
$('#nm').value=ls('atk_nm');isiDivisi(DIV);
$('#nm').oninput=e=>ls('atk_nm',e.target.value);$('#dv').oninput=e=>ls('atk_dv',e.target.value);

/* Scan barcode dan QR: pemindai bawaan browser, dengan cadangan ZXing untuk iPhone, Firefox, dan desktop */
function onCode(c){const n=Date.now();if(c===lastCode&&n-lastAt<1800)return;lastCode=c;lastAt=n;pick(c)}
async function startScan(){
  stopCam();stopScan();
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)return toast('Kamera tidak tersedia di browser ini. Ketik kode atau pilih nama barang.');
  $('#cam').hidden=false;
  if('BarcodeDetector' in window){
    try{scanStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}})}catch(e){$('#cam').hidden=true;return toast('Kamera tidak diizinkan. Izinkan kamera di pengaturan browser.')}
    const v=$('#vid');v.srcObject=scanStream;try{await v.play()}catch(e){}
    const det=new BarcodeDetector();scanning=true;
    const loop=async()=>{if(!scanning)return;try{const r=await det.detect(v);if(r.length)onCode(r[0].rawValue)}catch(e){}setTimeout(loop,200)};loop();
  }else if(window.ZXing){
    try{zxr=new ZXing.BrowserMultiFormatReader();await zxr.decodeFromConstraints({video:{facingMode:'environment'}},$('#vid'),res=>{if(res)onCode(res.getText())})}
    catch(e){stopScan();toast('Kamera tidak diizinkan atau tidak ditemukan.')}
  }else{$('#cam').hidden=true;toast('Pemindai belum termuat. Muat ulang halaman.')}
}
function stopScan(){scanning=false;if(scanStream){scanStream.getTracks().forEach(t=>t.stop());scanStream=null}if(zxr){try{zxr.reset()}catch(e){}zxr=null}$('#cam').hidden=true}
$('#bs').onclick=startScan;$('#bx').onclick=stopScan;

/* Tanda tangan */
const sg=$('#sg'),sx=sg.getContext('2d');let drawing=false,signed=false;
function sgInit(){sx.fillStyle='#fff';sx.fillRect(0,0,sg.width,sg.height);sx.lineWidth=3.5;sx.lineCap='round';sx.lineJoin='round';sx.strokeStyle='#111';signed=false}
const pt=e=>{const r=sg.getBoundingClientRect();return[(e.clientX-r.left)*sg.width/r.width,(e.clientY-r.top)*sg.height/r.height]};
sg.addEventListener('pointerdown',e=>{e.preventDefault();drawing=true;sg.setPointerCapture(e.pointerId);const[x,y]=pt(e);sx.beginPath();sx.moveTo(x,y);sx.lineTo(x+.1,y+.1);sx.stroke();signed=true});
sg.addEventListener('pointermove',e=>{if(!drawing)return;const[x,y]=pt(e);sx.lineTo(x,y);sx.stroke()});
['pointerup','pointercancel'].forEach(n=>sg.addEventListener(n,()=>{drawing=false}));
$('#sgc').onclick=sgInit;sgInit();

/* Foto bergeotag: waktu, koordinat, dan alamat lengkap ditempel ke gambar */
const gps=()=>new Promise(ok=>navigator.geolocation?navigator.geolocation.getCurrentPosition(ok,()=>ok(null),{enableHighAccuracy:true,timeout:15000,maximumAge:0}):ok(null));
async function alamat(lat,lng){
  const url=(CFG.geocodeUrl||'').replace('{lat}',lat).replace('{lng}',lng);if(!url)return '';
  const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),8000);
  try{const j=await (await fetch(url,{signal:ctl.signal})).json();return j.display_name||''}catch(e){return ''}finally{clearTimeout(t)}
}
function stamp(c,lines){
  const x=c.getContext('2d'),fs=Math.max(13,Math.round(c.width/42)),pad=fs*.6,out=[];
  x.font='600 '+fs+'px sans-serif';
  lines.forEach(t=>{let cur='';t.split(' ').forEach(w=>{const n=cur?cur+' '+w:w;if(x.measureText(n).width>c.width-pad*2&&cur){out.push(cur);cur=w}else cur=n});out.push(cur)});
  const h=out.length*fs*1.3+pad*1.3;
  x.fillStyle='rgba(0,0,0,.68)';x.fillRect(0,c.height-h,c.width,h);x.fillStyle='#fff';
  out.forEach((t,i)=>x.fillText(t,pad,c.height-h+pad*.65+fs*1.1+i*fs*1.3));
}
function canvasOf(src,w,h){
  const sc=Math.min(1,(CFG.fotoMaxPx||1280)/Math.max(w,h)),c=document.createElement('canvas');
  c.width=Math.round(w*sc);c.height=Math.round(h*sc);c.getContext('2d').drawImage(src,0,0,c.width,c.height);return c;
}
let seq=0;
function pratinjau(src,ket){$('#fp').innerHTML='<img src="'+src+'" alt="Foto bukti" style="display:block;width:100%;max-width:520px;border-radius:18px;margin-top:10px"><div class="mu" style="margin-top:6px">'+esc(ket)+'</div>'}
async function finish(c,tag){
  const n=++seq;foto=null;
  const now=new Date();
  $('#fp').innerHTML='<div class="mu" style="margin-top:10px">Mencari lokasi dan alamat…</div>';
  let pos=await gps();if(!pos)pos=await posPromise;
  const lat=pos?pos.coords.latitude:null,lng=pos?pos.coords.longitude:null,acc=pos?Math.round(pos.coords.accuracy):null,al=pos?await alamat(lat,lng):'';
  if(n!==seq)return;
  const t=now.toLocaleString('id-ID',{weekday:'long',day:'2-digit',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false,timeZoneName:'short'})+tag;
  const lines=[t,pos?lat.toFixed(6)+', '+lng.toFixed(6)+' (±'+acc+' m)':'Lokasi tidak tersedia',al||(pos?'Alamat tidak ditemukan':'')].filter(Boolean);
  stamp(c,lines);
  foto={data:c.toDataURL('image/jpeg',CFG.fotoKualitas||.72),lat,lng,acc,al};
  $('#fp').innerHTML='<img src="'+foto.data+'" alt="Foto bukti" style="display:block;width:100%;max-width:520px;border-radius:18px;margin-top:10px"><div class="mu" style="margin-top:6px">'+esc(lines.join(', '))+'</div>'+(need('wajibLokasi')&&!pos?'<div class="mu" style="margin-top:6px;color:#8a1f14">Lokasi belum terdeteksi. Aktifkan GPS dan izin lokasi, lalu ambil foto ulang.</div>':'');
}
function stopCam(){if(camStream){camStream.getTracks().forEach(t=>t.stop());camStream=null}$('#cw').hidden=true}
$('#fb').onclick=async()=>{
  stopScan();
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)return $('#ff').click();
  try{camStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}})}catch(e){return toast('Kamera tidak diizinkan. Izinkan kamera di pengaturan browser.')}
  const v=$('#cv');v.srcObject=camStream;$('#cw').hidden=false;try{await v.play()}catch(e){}
  posPromise=gps();
};
$('#cx').onclick=stopCam;
$('#fbu').onclick=()=>{stopScan();stopCam();$('#fu').click()};
$('#fu').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{const bm=await createImageBitmap(f),c=canvasOf(bm,bm.width,bm.height);seq++;
    foto={data:c.toDataURL('image/jpeg',CFG.fotoKualitas||.72),lat:null,lng:null,acc:null,al:'',file:true};
    pratinjau(foto.data,'Foto dari file, tanpa geotagging');
  }catch(x){toast('File tidak bisa dibaca sebagai gambar')}
};
$('#cj').onclick=async()=>{const v=$('#cv');if(!v.videoWidth)return;const c=canvasOf(v,v.videoWidth,v.videoHeight);stopCam();await finish(c,'')};
$('#ff').onchange=async e=>{const f=e.target.files[0];if(!f)return;const bm=await createImageBitmap(f);await finish(canvasOf(bm,bm.width,bm.height),' (kamera bawaan)');e.target.value=''};

/* Kirim */
$('#go').onclick=async()=>{
  if(busy)return;
  if(!API)return toast('apiUrl belum diisi. Hubungi admin.');
  const nama=$('#nm').value.trim();
  if(!cart.length)return toast('Scan barang dulu');
  if(!nama)return toast('Isi nama pengambil');
  if(!$('#dv').value)return toast('Pilih bagian dulu');
  for(const l of cart){const it=items.find(x=>x.id===l.id);if(l.qty>it.stok)return toast('Stok '+it.nama+' tidak cukup. Sisa '+it.stok)}
  if(need('wajibTtd')&&!signed)return toast('Tanda tangan dulu');
  if(need('wajibFoto')&&!foto)return toast('Ambil foto bukti dulu');
  if(need('wajibLokasi')&&foto&&!foto.file&&foto.lat==null)return toast('Lokasi belum terdeteksi. Ambil foto ulang dengan GPS aktif');
  busy=true;$('#go').disabled=true;
  try{
    const r=await fetch(API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'ambil',lines:cart.map(l=>({id:l.id,qty:l.qty})),pengambil:nama,divisi:$('#dv').value.trim(),keperluan:$('#kp').value.trim(),foto:foto&&foto.data,lat:foto&&foto.lat,lng:foto&&foto.lng,akurasi:foto&&foto.acc,alamat:foto&&foto.al,ttd:signed?sg.toDataURL('image/png'):null})});
    await jawab(r);
    const ringkas=cart.map(l=>{const it=items.find(x=>x.id===l.id);it.stok-=l.qty;return l.qty+' '+esc(it.satuan||'')+' '+esc(it.nama)}).join(', ');
    $('#done').innerHTML='<div class="b" style="font-size:18px">Pengambilan tercatat</div><div class="mu" style="margin:4px 0 12px">'+ringkas+' atas nama '+esc(nama)+'</div><button class="pri" id="again" style="width:100%">Ambil barang lain</button>';
    $('#done').hidden=false;$('#main').hidden=true;
    if(EMB)parent.postMessage({atkDone:true},location.origin);
    $('#again').onclick=()=>{$('#done').hidden=true;$('#main').hidden=false;cart=[];foto=null;seq++;sgInit();$('#kd').value='';$('#kp').value='';$('#fp').innerHTML='';hint('');render();scrollTo(0,0)};
  }catch(e){toast(e.message||'Gagal menyimpan. Periksa koneksi lalu coba lagi.')}
  finally{busy=false;$('#go').disabled=false}
};

/* Ambil data dari Apps Script dengan pesan error yang jelas */
async function muat(url,pick){
  let tx;
  try{tx=await (await fetch(url)).text()}catch(e){throw new Error('Tidak bisa menghubungi server. Periksa internet, dan pastikan akses web app Apps Script diset “Anyone”.')}
  if(!tx.trim())throw new Error('Server tidak memberi jawaban. Hubungi admin: izin Apps Script belum disetujui atau versi lama.');
  let j;
  try{j=JSON.parse(tx)}catch(e){throw new Error(/accounts\.google|ServiceLogin|Sign in/i.test(tx)?'Server meminta login Google. Deploy ulang web app dengan akses “Anyone”.':'Server mengirim halaman error, bukan data. Buka apiUrl di browser untuk melihat pesannya.')}
  if(j.error)throw new Error(j.error);
  return pick(j);
}

/* Kembali ke halaman sebelumnya di aplikasi, atau ke dashboard bila form dibuka langsung */
$('#back').onclick=()=>{
  stopScan();stopCam();
  if(document.referrer.startsWith(location.origin+'/')&&history.length>1)history.back();
  else location.href='index.html';
};

/* Mulai */
(async()=>{
  try{CFG=await (await fetch('data/config.json',{cache:'no-store'})).json()}catch(e){}
  API=CFG.apiUrl||'';
  if(CFG.divisi&&CFG.divisi.length)isiDivisi(CFG.divisi);
  if(CFG.namaAplikasi){document.title='Pengambilan ATK, '+CFG.namaAplikasi;$('#brand').innerHTML='<b>'+esc(CFG.namaAplikasi)+'</b><span>Form pengambilan</span>'}
  if(!API){$('#st').textContent='apiUrl belum diisi di data/config.json. Hubungi admin.';return}
  $('#st').textContent='Memuat daftar barang…';
  try{items=await muat(API+'?a=barang',j=>j.atk||[]);$('#pb').innerHTML='<option value="">Pilih nama barang</option>'+items.slice().sort((a,b)=>String(a.nama).localeCompare(b.nama)).map(i=>'<option value="'+esc(i.kode)+'">'+esc(i.nama)+' ('+i.stok+' '+esc(i.satuan||'')+')</option>').join('');
  $('#st').textContent=items.length?'':'Daftar barang masih kosong. Hubungi admin.';const kq=new URLSearchParams(location.search).get('kode');if(kq)pick(kq)}
  catch(e){$('#st').textContent=e.message}
})();

/* Mode tersemat di menu Transaksi admin */
if(EMB){
  document.documentElement.classList.add('embed');
  const kirimTinggi=()=>{const a=document.querySelector('.app');parent.postMessage({atkH:Math.ceil(a.getBoundingClientRect().height)+8},location.origin)};
  new ResizeObserver(kirimTinggi).observe(document.querySelector('.app'));
  addEventListener('message',e=>{if(e.origin===location.origin&&e.data&&e.data.stop){stopScan();stopCam()}});
}
