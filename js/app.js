/* ATK Kantor: logika aplikasi. Konfigurasi ada di data/config.json */
let API='',CFG={};
let beli=[],cs=null,fotos=[],items=[],logs=[],sel=null,stream=null,scanning=false,view='dash',rows=[];
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const rp=n=>'Rp '+Math.round(n||0).toLocaleString('id-ID');
const fmt=ts=>new Date(ts).toLocaleString('id-ID',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
const day=ts=>new Date(ts).toISOString().slice(0,10);
function ls(k,v){try{if(v===undefined)return localStorage.getItem(k)||'';localStorage.setItem(k,v)}catch(e){return ''}}
let tt;function toast(m){const t=$('#toast');t.textContent=m;t.style.display='block';t.classList.remove('show');void t.offsetWidth;t.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>t.style.display='none',2800)}

async function call(x){
  if(!API)throw new Error('apiUrl belum diisi di data/config.json. Isi dengan URL Web app Apps Script (berakhiran /exec), upload ulang ke Vercel, lalu buka cek.html.');
  x.pin=$('#pin').value;
  let tx;
  try{tx=await (await fetch(API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(x)})).text()}
  catch(e){throw new Error('Tidak bisa menghubungi server. Cek internet dan alamat apiUrl.')}
  if(!tx.trim())throw new Error('Server tidak memberi jawaban. Di Apps Script jalankan fungsi doGet sekali untuk menyetujui izin, lalu Deploy > Manage deployments > New version.');
  let j;
  try{j=JSON.parse(tx)}catch(e){throw new Error(/accounts\.google|ServiceLogin|Sign in/i.test(tx)?'Server meminta login Google. Deploy ulang dengan akses “Anyone”.':'Server mengirim halaman error, bukan data. Buka apiUrl di browser untuk melihat pesannya.')}
  if(j.error)throw new Error(j.error);
  return j;
}
async function load(){
  let tx;
  try{tx=await (await fetch(API)).text()}catch(e){$('#st').textContent='Tidak bisa menghubungi server. Cek internet dan akses web app (Anyone)';return}
  if(!tx.trim()){$('#st').textContent='Server tidak memberi jawaban. Setujui izin di Apps Script lalu deploy versi baru';return}
  let j;try{j=JSON.parse(tx)}catch(e){$('#st').textContent=/accounts\.google|ServiceLogin|Sign in/i.test(tx)?'Server meminta login Google. Deploy ulang dengan akses Anyone':'Server mengirim halaman error. Buka apiUrl di browser untuk melihat pesannya';return}
  if(j.error){$('#st').textContent=j.error;return}
  items=j.atk;logs=j.log;beli=j.beli||[];$('#st').textContent='Sinkron '+new Date().toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'});refresh()
}

const SUB={dash:'Ringkasan stok dan pemakaian',brg:'Kelola data barang dan stok',trx:'Catat barang masuk dari nota pembelian',klm:'Konfirmasi klaim dan buat laporan Dishub',lap:'Pemakaian dan mutasi barang'};
function setTitle(t){$('#ttl').textContent=t;$('#sub').textContent=SUB[view]||''}
const TT={dash:'Dashboard',trx:'Transaksi',brg:'Master barang',lap:'Laporan',klm:'Klaim Dishub'};
document.querySelectorAll('#nv button').forEach(b=>b.onclick=()=>{
  view=b.dataset.v;document.querySelectorAll('#nv button').forEach(x=>x.classList.toggle('on',x===b));
  Object.keys(TT).forEach(n=>$('#v-'+n).hidden=n!==view);setTitle(TT[view]);
  if(view!=='trx'){stopCam();stopKeluar()}dash.anim=true;refresh();
});
$('#rf').onclick=load;
/* Dashboard */
const jns=l=>l.tipe==='keluar'?{t:'Keluar',p:false}:l.tipe==='masuk'?{t:'Masuk',p:true}:l.tipe==='awal'?{t:'Stok awal',p:true}:{t:'Koreksi',p:l.qty>=0};
let dp=30;
const PAL=['#f0683f','#8f6fe0','#1fa39c','#3b82c4','#e0a82e','#8a9aa0'];
const ICO={box:'<svg viewBox="0 0 24 24"><path d="M21 8l-9-5-9 5v8l9 5 9-5V8z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>',cash:'<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" rx="3"/><circle cx="12" cy="12" r="2.5"/></svg>',alert:'<svg viewBox="0 0 24 24"><path d="M12 4l9 16H3L12 4z"/><path d="M12 10v4M12 17h.01"/></svg>',out:'<svg viewBox="0 0 24 24"><path d="M7 7h12l-3-3M17 17H5l3 3"/></svg>'};
const ini=n=>String(n||'?').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase();
const col=n=>PAL[[...String(n)].reduce((a,c)=>a+c.charCodeAt(0),0)%5];
const ago=ts=>{const m=Math.round((Date.now()-ts)/6e4);return m<1?'Baru saja':m<60?m+' menit lalu':m<1440?Math.round(m/60)+' jam lalu':fmt(ts)};
function dash(){
  const an=dash.anim;dash.anim=false;
  const lim=dp?Date.now()-dp*864e5:0,k=logs.filter(l=>l.tipe==='keluar'&&l.ts>=lim),per=dp?dp+' hari':'semua waktu';
  const low=items.filter(i=>i.stok<=(i.min||0)).sort((a,b)=>a.stok-b.stok);
  const nilai=items.reduce((a,i)=>a+i.stok*(i.harga||0),0);
  const tl=(c,ic,v,l,f,i)=>`<div class="tile ${c}${an?' in':''}" style="--i:${i}"><div class="ti">${ic}</div><div class="tn" data-to="${v}" data-f="${f}">${f==='rp'?rp(v):v}</div><div class="tl">${l}</div></div>`;
  $('#kpi').innerHTML=tl('t1',ICO.box,items.length,'Jenis barang','n',0)+tl('t2',ICO.cash,nilai,'Nilai persediaan','rp',1)+tl('t3',ICO.alert,low.length,'Perlu restock','n',2)+tl('t4',ICO.out,k.length,'Pengambilan, '+per,'n',3);
  if(an)document.querySelectorAll('#kpi .tn').forEach(e=>fx.count(e,+e.dataset.to,e.dataset.f==='rp'?rp:null));
  const useRp=k.some(l=>l.nilai>0),g={};
  k.forEach(l=>{const d=l.divisi||'Tanpa divisi';g[d]=(g[d]||0)+(useRp?l.nilai||0:l.qty)});
  let e=Object.entries(g).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
  if(e.length>5){const r=e.slice(5).reduce((s,x)=>s+x[1],0);e=e.slice(0,5).concat([['Lainnya',r]])}
  const tot=e.reduce((s,x)=>s+x[1],0),fm=useRp?rp:(n=>n+' unit');
  $('#dcap').textContent='Pengambilan, '+per;
  if(!e.length)$('#dv-ch').innerHTML='<div class="mu">Belum ada pengambilan pada periode ini.</div>';
  else{
    const R=54,C=2*Math.PI*R;let off=0;
    const seg=e.map(([n,v],i)=>{const len=v/tot*C,gap=e.length>1?4:0,s=`<circle class="seg-c" style="--i:${i}" cx="70" cy="70" r="${R}" fill="none" stroke="${PAL[i]}" stroke-width="16" stroke-linecap="round" stroke-dasharray="${Math.max(len-gap,.5)} ${C}" stroke-dashoffset="${-off}"/>`;off+=len;return s}).join('');
    $('#dv-ch').innerHTML=`<div class="dn${an?' draw':''}"><div class="ring"><svg viewBox="0 0 140 140"><circle cx="70" cy="70" r="${R}" fill="none" stroke="rgba(40,80,92,.08)" stroke-width="16"/><g transform="rotate(-90 70 70)">${seg}</g></svg><div class="mid"><b>${fm(tot)}</b><span>Total pemakaian</span></div></div><div class="lg">${e.map(([n,v],i)=>`<div class="lgi"><i style="background:${PAL[i]}"></i><b>${fm(v)}</b><span>${esc(n)}, ${Math.round(v/tot*100)}%</span></div>`).join('')}</div></div>`;
  }
  $('#ak').innerHTML=logs.length?logs.slice(0,6).map(l=>{const J=jns(l),m=J.p,nm=l.tipe==='keluar'?(l.pengambil||'-'):(l.keperluan||J.t);
    return `<div class="tx"><div class="av" style="background:${col(nm)}">${esc(ini(nm))}</div><div class="tm"><b>${esc(nm)}</b><span>${esc(l.nama)}${l.divisi?', '+esc(l.divisi):''}</span><span class="ago">${ago(l.ts)}</span></div><div class="ts${m?'':' wn'}"><i></i>${J.t}, ${ago(l.ts)}</div><div class="amt ${m?'pos':'neg'}">${m?'+':'−'}${Math.abs(l.qty)} ${esc(l.satuan||'')}</div></div>`}).join(''):'<div class="mu">Belum ada aktivitas.</div>';
  $('#rs-ls').innerHTML=low.length?'<div class="rsg">'+low.slice(0,8).map(i=>{const p=i.min?Math.max(4,Math.min(100,i.stok/i.min*100)):4;return `<div class="rs"><div class="b">${esc(i.nama)}</div><div class="mu">Stok ${i.stok} ${esc(i.satuan||'')}, minimal ${i.min||0}</div><div class="bar${an?' gr':''}" style="width:${p}%"></div></div>`}).join('')+'</div>':'<div class="mu">Semua stok aman.</div>';
}
$('#pp').onclick=e=>{const b=e.target.closest('button');if(!b)return;dp=+b.dataset.p;document.querySelectorAll('#pp button').forEach(x=>x.classList.toggle('on',x===b));dash.anim=true;dash()};
function tbl(h,r,nc){return `<table><thead><tr>${h.map((x,i)=>`<th class="${nc&&nc.includes(i)?'n':''}">${x}</th>`).join('')}</tr></thead><tbody>${r.length?r.map(x=>`<tr>${x.map((c,i)=>`<td class="${nc&&nc.includes(i)?'n':''}">${c}</td>`).join('')}</tr>`).join(''):`<tr><td colspan="${h.length}" class="mu">Belum ada data.</td></tr>`}</tbody></table>`}

let tfl='',tn=30,mdId='';
function aksiTx(l){
  if(l.tipe==='keluar'&&l.id)return '<button data-e="'+esc(l.id)+'">Ubah</button> <button data-x="'+esc(l.id)+'">Hapus</button>';
  if(l.tipe==='masuk'&&l.nota)return '<button data-un="'+esc(l.nota)+'">Ubah nota</button> <button data-hn="'+esc(l.nota)+'">Hapus nota</button>';
  return '';
}
function renderTx(){
  const q=$('#tq').value.trim().toLowerCase();
  const L=logs.filter(l=>(!tfl||(tfl==='masuk'?l.tipe!=='keluar':l.tipe==='keluar'))&&(!q||[l.nama,l.kode,l.pengambil,l.divisi,l.keperluan].join(' ').toLowerCase().includes(q)));
  $('#tr').innerHTML=tbl(['Waktu','Tipe','Barang','Jumlah','Oleh / keterangan','Bagian','Bukti','Aksi'],L.slice(0,tn).map(l=>{const J=jns(l);
    return[fmt(l.ts),'<span class="tag '+(J.p?'o':'w')+'">'+J.t+'</span>',esc(l.nama)+' <span class="mu">'+esc(l.kode)+'</span>',(J.p?'+':'−')+Math.abs(l.qty)+' '+esc(l.satuan||''),esc(l.tipe==='keluar'?l.pengambil:(l.keperluan||'')),esc(l.divisi||''),(l.foto?'<a href="#" data-ph="'+esc(l.foto)+'">Foto</a> ':'')+(l.ttd?'<a href="#" data-ph="'+esc(l.ttd)+'">TTD</a>':''),aksiTx(l)]}),[3]);
  $('#tmore').hidden=L.length<=tn;
}
$('#tf').onclick=e=>{const b=e.target.closest('button');if(!b)return;tfl=b.dataset.f;tn=30;document.querySelectorAll('#tf button').forEach(x=>x.classList.toggle('on',x===b));renderTx()};
$('#tq').oninput=()=>{tn=30;renderTx()};
$('#tmore').onclick=()=>{tn+=30;renderTx()};
function bukaUbah(id){
  const l=logs.find(x=>x.id===id);if(!l)return;mdId=id;
  $('#mdi').textContent=l.nama+' ('+l.kode+'), '+fmt(l.ts);
  $('#mq').value=l.qty;$('#mn').value=l.pengambil||'';$('#mk').value=l.keperluan||'';
  const dv=(CFG.divisi||[]).slice();if(l.divisi&&!dv.includes(l.divisi))dv.push(l.divisi);
  $('#mv').innerHTML='<option value="">Pilih bagian</option>'+dv.map(d=>'<option>'+esc(d)+'</option>').join('');$('#mv').value=l.divisi||'';
  $('#md').hidden=false;
}
$('#mc').onclick=()=>{$('#md').hidden=true};
$('#md').onclick=e=>{if(e.target===$('#md'))$('#md').hidden=true};
$('#ms').onclick=async()=>{
  const q=parseInt($('#mq').value,10);
  if(!(q>0))return toast('Jumlah minimal 1');if(!$('#mn').value.trim())return toast('Isi nama pengambil');
  $('#ms').disabled=true;
  try{await call({action:'keluaredit',id:mdId,qty:q,pengambil:$('#mn').value.trim(),divisi:$('#mv').value,keperluan:$('#mk').value.trim()});$('#md').hidden=true;toast('Perubahan tersimpan, stok disesuaikan');load()}
  catch(e){toast(e.message)}finally{$('#ms').disabled=false}
};
$('#tr').addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.e)return bukaUbah(d.e);
  if(d.un)return mulaiUbahNota(d.un);
  const awal=b.textContent;
  if(b.dataset.arm!=='1'){b.dataset.arm='1';b.textContent='Yakin?';setTimeout(()=>{b.dataset.arm='';b.textContent=awal},3000);return}
  try{
    if(d.x){await call({action:'keluarhapus',id:d.x});toast('Transaksi dihapus, stok dikembalikan')}
    if(d.hn){await call({action:'notahapus',nota:d.hn});toast('Nota dihapus, stok disesuaikan')}
    load();
  }catch(x){toast(x.message)}
});
function stopKeluar(){const f=$('#kf');if(f.contentWindow)f.contentWindow.postMessage({stop:true},location.origin)}
$('#tm').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;const k=b.dataset.m;
  document.querySelectorAll('#tm button').forEach(x=>x.classList.toggle('on',x===b));
  $('#p2').hidden=k!=='masuk';$('#p1').hidden=k!=='keluar';
  if(k==='keluar'){const f=$('#kf');if(!f.getAttribute('src'))f.src=f.dataset.src}else{stopKeluar();stopCam()}
};
addEventListener('message',e=>{
  if(e.origin!==location.origin||!e.data)return;
  if(e.data.atkH)$('#kf').style.height=e.data.atkH+'px';
  if(e.data.atkDone)load();
});
$('#bo').onclick=()=>open(new URL('ambil.html',location.href).href,'_blank');
$('#cl').onclick=async()=>{const u=new URL('ambil.html',location.href).href;try{await navigator.clipboard.writeText(u);toast('Tautan disalin')}catch(e){toast(u)}};

/* Barang */
function isiKategori(){
  const v=$('#fc').value,kat=[...new Set((CFG.kategori||[]).concat(items.map(i=>i.kategori).filter(Boolean)))];
  const k='<option value="">Pilih kategori</option>'+kat.map(x=>'<option>'+esc(x)+'</option>').join('')+'<option value="__baru">+ Kategori baru…</option>';
  if(isiKategori.k!==k){$('#fc').innerHTML=k;isiKategori.k=k;if(v&&kat.includes(v))$('#fc').value=v}
}
const kategoriDipilih=()=>($('#fc').value==='__baru'?$('#fcn').value.trim():$('#fc').value)||'Umum';
$('#fc').onchange=()=>{const b=$('#fc').value==='__baru';$('#fcn').hidden=!b;if(b)$('#fcn').focus()};
function brg(){
  isiKategori();
  const q=$('#bq').value.trim().toLowerCase(),kt=$('#bk').value;
  const cats=[...new Set(items.map(i=>i.kategori||'Umum'))].sort();
  if($('#bk').options.length!==cats.length+1){$('#bk').innerHTML='<option value="">Semua kategori</option>'+cats.map(c=>`<option>${esc(c)}</option>`).join('')}
  const l=items.filter(i=>(!q||(i.nama+' '+i.kode).toLowerCase().includes(q))&&(!kt||(i.kategori||'Umum')===kt)).sort((a,b)=>String(a.nama).localeCompare(b.nama));
  $('#bl').innerHTML=tbl(['Kode','Nama','Kategori','Lokasi','Stok','Harga',''],l.map(i=>{
    const tg=i.stok<=0?' <span class="tag r">Habis</span>':i.stok<=(i.min||0)?' <span class="tag w">Menipis</span>':'';
    return [esc(i.kode),esc(i.nama),esc(i.kategori||'Umum'),esc(i.lokasi||'-'),i.stok+' '+esc(i.satuan||'')+tg,rp(i.harga),`<button data-e="${esc(i.id)}">Ubah</button> <button data-d="${esc(i.id)}">Hapus</button>`]}),[5]);
}
$('#lb').onclick=()=>open('label.html','_blank');
$('#bq').oninput=brg;$('#bk').onchange=brg;
$('#bl').onclick=async e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.e){const i=items.find(x=>x.id===b.dataset.e);$('#fk').value=i.kode;$('#fn').value=i.nama;$('#fc').value=i.kategori||'';$('#fl').value=i.lokasi||'';$('#fs').value=i.satuan||'';$('#ft').value=i.stok;$('#fm').value=i.min||0;$('#fh').value=i.harga||0;$('#fn').scrollIntoView({block:'center'})}
  if(b.dataset.d){if(b.dataset.arm!=='1'){b.dataset.arm='1';b.textContent='Yakin?';return}
    try{await call({action:'hapus',id:b.dataset.d});toast('Barang dihapus');load()}catch(x){toast(x.message)}}
};
$('#sv').onclick=async()=>{
  const k=$('#fk').value.trim(),n=$('#fn').value.trim();if(!k||!n)return toast('Kode dan nama wajib diisi');
  const v=id=>$('#'+id).value;
  try{await call({action:'simpan',item:{kode:k,nama:n,kategori:kategoriDipilih(),lokasi:v('fl').trim(),satuan:v('fs').trim()||'pcs',stok:Math.max(0,parseInt(v('ft'),10)||0),min:Math.max(0,parseInt(v('fm'),10)||0),harga:Math.max(0,parseInt(v('fh'),10)||0)}});
    toast('Barang tersimpan');['fk','fn','fc','fl','fs','ft','fm','fh'].forEach(x=>$('#'+x).value='');$('#fcn').hidden=true;$('#fcn').value='';load()}
  catch(e){toast(e.message)}
};
const TPL=[['Kode','Nama','Kategori','Satuan','Stok','Minimal','Lokasi','Harga'],['ATK001','HVS A4','Kertas','rim',0,0,'',0],['ATK002','HVS F4','Kertas','rim',0,0,'',0],['ATK003','Bantex Odner','Map dan arsip','pcs',0,0,'',0],['ATK004','Map File','Map dan arsip','pcs',0,0,'',0],['ATK005','Buku Batik','Alat tulis','pcs',0,0,'',0],['ATK006','Gunting','Alat tulis','pcs',0,0,'',0],['ATK007','Spidol Whiteboard','Alat tulis','pcs',0,0,'',0],['ATK008','Marker Putih','Alat tulis','pcs',0,0,'',0],['ATK009','Snowman Kecil','Alat tulis','pcs',0,0,'',0],['ATK010','Double Tape Kecil','Perekat','pcs',0,0,'',0]];
let xr=[];
/* Angka dari Excel: terima 3500, "3.500", "Rp 3.500", atau "3.500,50" */
function num(v){
  if(typeof v==='number')return isFinite(v)?v:0;
  let t=String(v||'').replace(/[^0-9,.-]/g,'');
  if(t.includes(',')&&t.includes('.'))t=t.replace(/\./g,'').replace(',','.');
  else if(t.includes(','))t=t.replace(',','.');
  else if(/^-?\d{1,3}(\.\d{3})+$/.test(t))t=t.replace(/\./g,'');
  return Number(t)||0;
}
$('#tp').onclick=()=>{
  const ws=XLSX.utils.aoa_to_sheet(TPL);ws['!cols']=[{wch:12},{wch:28},{wch:18},{wch:9},{wch:8},{wch:9},{wch:14},{wch:12}];
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Barang');XLSX.writeFile(wb,'template-barang.xlsx');
};
$('#ix').onchange=async e=>{
  const f=e.target.files[0];xr=[];$('#ib').disabled=true;$('#xi').textContent='';if(!f)return;
  try{
    const wb=XLSX.read(await f.arrayBuffer(),{type:'array'}),ws=wb.Sheets[wb.SheetNames[0]];
    const g=(o,...ks)=>{for(const k of Object.keys(o)){if(ks.includes(k.toLowerCase().replace(/[^a-z]/g,'')))return o[k]}return ''};
    xr=XLSX.utils.sheet_to_json(ws,{defval:'',raw:true}).map(o=>({kode:String(g(o,'kode','kodebarang','code')).trim(),nama:String(g(o,'nama','namabarang','barang')).trim(),kategori:String(g(o,'kategori')).trim()||'Umum',satuan:String(g(o,'satuan')).trim()||'pcs',stok:num(g(o,'stok')),min:num(g(o,'minimal','min','stokminimal')),lokasi:String(g(o,'lokasi')).trim(),harga:num(g(o,'harga','hargasatuan'))})).filter(x=>x.kode&&x.nama);
    $('#xi').textContent=xr.length?xr.length+' barang terbaca dari sheet “'+wb.SheetNames[0]+'”. Contoh: '+xr.slice(0,2).map(x=>x.kode+' '+x.nama).join(', '):'Tidak ada baris yang terbaca. Pastikan ada kolom Kode dan Nama di baris pertama.';
    $('#ib').disabled=!xr.length;
  }catch(x){$('#xi').textContent='File tidak bisa dibaca. Gunakan file Excel (.xlsx).'}
};
$('#ib').onclick=async()=>{
  if(!xr.length)return;$('#ib').disabled=true;
  try{await call({action:'impor',rows:xr});toast(xr.length+' barang diimpor');xr=[];$('#ix').value='';$('#xi').textContent='';load()}
  catch(e){toast(e.message);$('#ib').disabled=false}
};


/* Laporan */
const sg=l=>l.tipe==='keluar'?-l.qty:l.qty;
const mi=l=>(l.tipe==='masuk'||l.tipe==='awal')?l.qty:(l.tipe==='koreksi'&&l.qty>0?l.qty:0);
const ko=l=>l.tipe==='keluar'?l.qty:(l.tipe==='koreksi'&&l.qty<0?-l.qty:0);
const ymd=ts=>{const d=new Date(ts);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
async function semua(){
  if(semua.c&&Date.now()-semua.t<15000)return semua.c;
  const tx=await (await fetch(API+'?a=log')).text();let j;
  try{j=JSON.parse(tx)}catch(e){throw new Error('Server mengirim halaman error. Pastikan Code.gs sudah versi terbaru.')}
  if(j.error)throw new Error(j.error);
  if(!j.log)throw new Error('Server belum mendukung riwayat lengkap. Deploy Code.gs versi terbaru.');
  semua.c=j.log;semua.t=Date.now();return semua.c;
}
function setPage(o){let p=document.getElementById('pgs');if(!p){p=document.createElement('style');p.id='pgs';document.head.appendChild(p)}p.textContent='@page{size:A4 '+o+';margin:12mm}'}
/* Format 1: rekap penggunaan ATK bulanan (sisa bulan lalu, stok masuk, keluar, sisa, harga) */
function bulanan(all){
  const [y,m]=($('#lbn').value||ymd(Date.now()).slice(0,7)).split('-').map(Number);
  const st=new Date(y,m-1,1).getTime(),en=new Date(y,m,1).getTime(),by={};
  all.forEach(l=>{(by[l.kode]=by[l.kode]||[]).push(l)});
  const rows=items.map((it,i)=>{let after=0,inm=0,masuk=0,keluar=0;
    (by[it.kode]||[]).forEach(l=>{if(l.ts>=en)after+=sg(l);else if(l.ts>=st){inm+=sg(l);masuk+=mi(l);keluar+=ko(l)}});
    const akhir=it.stok-after;return{no:i+1,nama:it.nama,awal:akhir-inm,masuk,keluar,akhir,harga:it.harga||0}});
  return{y,m,prev:BLN[(m+10)%12],cur:BLN[m-1].toUpperCase(),rows};
}
function htmlBulanan(d){
  return `<h2>REKAP PENGGUNAAN ATK TAHUN ${d.y}</h2><table><thead><tr><th rowspan="2">No</th><th rowspan="2">Nama</th><th>${d.prev}</th><th colspan="3">${d.cur}</th><th rowspan="2">Harga Satuan</th></tr><tr><th>Sisa</th><th>Stok Masuk</th><th>Keluar</th><th>Sisa</th></tr></thead><tbody>`+
    (d.rows.map(r=>`<tr><td class="c">${r.no}</td><td>${esc(r.nama)}</td><td class="n">${r.awal}</td><td class="n">${r.masuk}</td><td class="n">${r.keluar}</td><td class="n">${r.akhir}</td><td class="n">${r2(r.harga)}</td></tr>`).join('')||'<tr><td colspan="7" style="text-align:center">Belum ada barang.</td></tr>')+'</tbody></table>';
}
function xlsxBulanan(d){
  const aoa=[['REKAP PENGGUNAAN ATK TAHUN '+d.y],[],['No','Nama',d.prev,d.cur,'','','Harga Satuan'],['','','Sisa','Stok Masuk','Keluar','Sisa','']].concat(d.rows.map(r=>[r.no,r.nama,r.awal,r.masuk,r.keluar,r.akhir,r.harga]));
  const ws=XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges']=[{s:{r:0,c:0},e:{r:0,c:6}},{s:{r:2,c:0},e:{r:3,c:0}},{s:{r:2,c:1},e:{r:3,c:1}},{s:{r:2,c:3},e:{r:2,c:5}},{s:{r:2,c:6},e:{r:3,c:6}}];
  ws['!cols']=[{wch:5},{wch:42},{wch:10},{wch:11},{wch:9},{wch:9},{wch:16}];
  for(let i=4;i<aoa.length;i++){const c=ws[XLSX.utils.encode_cell({r:i,c:6})];if(c)c.z='"Rp" #,##0'}
  return ws;
}
/* Format 2: data gabungan barang keluar, kolom keterangan berisi divisi */
const HK=['NO','BULAN','TANGGAL','NAMA BARANG','KODE BARANG','JUMLAH KELUAR','SATUAN','KETERANGAN'];
function rentang(){return[$('#l1').value?new Date($('#l1').value+'T00:00').getTime():0,$('#l2').value?new Date($('#l2').value+'T00:00').getTime()+864e5:Infinity]}
function keluarData(all){
  const [a,z]=rentang(),dv=$('#lv').value;
  return keluarDari(all.filter(l=>l.tipe==='keluar'&&l.ts>=a&&l.ts<z&&(!dv||(l.divisi||'Tanpa divisi')===dv)),dv);
}
function keluarDari(L,dv){
  L=L.slice().sort((x,y)=>x.ts-y.ts);
  let jdl='BELUM ADA DATA';
  if(L.length){const f=new Date(L[0].ts),e=new Date(L[L.length-1].ts),fm=BLN[f.getMonth()].toUpperCase(),em=BLN[e.getMonth()].toUpperCase();
    jdl=f.getFullYear()===e.getFullYear()?(f.getMonth()===e.getMonth()?fm+' '+f.getFullYear():fm+' - '+em+' '+f.getFullYear()):fm+' '+f.getFullYear()+' - '+em+' '+e.getFullYear()}
  return{dv,jdl,rows:L.map((l,i)=>[i+1,BLN[new Date(l.ts).getMonth()].toUpperCase(),ymd(l.ts),l.nama,l.kode,l.qty,l.satuan||'',l.divisi||''])};
}
const judulK=d=>d.per?'DATA BARANG KELUAR DIVISI '+d.dv.toUpperCase()+' ('+d.jdl+')':'DATA GABUNGAN BARANG KELUAR ('+d.jdl+')';
function htmlKeluar(d){
  return `<h2>${esc(judulK(d))}</h2>`+(d.dv&&!d.per?`<p style="text-align:center;margin:-6px 0 10px">Divisi: ${esc(d.dv)}</p>`:'')+`<table><thead><tr>${HK.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>`+
    (d.rows.map(r=>`<tr><td class="c">${r[0]}</td><td>${r[1]}</td><td class="c">${r[2]}</td><td>${esc(r[3])}</td><td>${esc(r[4])}</td><td class="n">${r[5]}</td><td>${esc(r[6])}</td><td>${esc(r[7])}</td></tr>`).join('')||'<tr><td colspan="8" style="text-align:center">Tidak ada data pada periode ini.</td></tr>')+'</tbody></table>';
}
function xlsxKeluar(d){
  const sub=d.dv&&!d.per,aoa=[[judulK(d)]].concat(sub?[['Divisi: '+d.dv]]:[],[[],HK],d.rows);
  const ws=XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges']=[{s:{r:0,c:0},e:{r:0,c:7}}].concat(sub?[{s:{r:1,c:0},e:{r:1,c:7}}]:[]);
  ws['!cols']=[{wch:5},{wch:11},{wch:12},{wch:38},{wch:14},{wch:15},{wch:9},{wch:18}];
  return ws;
}
/* Lampiran foto barang keluar: 6 foto per halaman, barang dengan foto yang sama digabung */
function lampiran(L,datar){
  const g=new Map();
  L.filter(l=>l.foto).sort((x,y)=>x.ts-y.ts).forEach(l=>{if(!g.has(l.foto))g.set(l.foto,[]);g.get(l.foto).push(l)});
  const A=[...g.entries()],uni=(a,k)=>[...new Set(a.map(l=>l[k]).filter(Boolean))].join(', ');
  let h='';
  for(let p=0;p<A.length;p+=6)h+=`<div class="lmp ${datar?'datar':'tegak'}"><h2>LAMPIRAN DOKUMENTASI PENGGUNAAN BARANG KELUAR</h2><div class="lmg">`+
    A.slice(p,p+6).map(([id,a],i)=>`<figure><img data-foto="${esc(id)}" alt="Memuat foto…"><figcaption><b>${p+i+1}. ${esc(a.map(l=>l.nama+' ('+l.qty+' '+(l.satuan||'')+')').join(', '))}</b><br>Digunakan untuk: ${esc(uni(a,'keperluan')||'-')}<br>${ymd(a[0].ts)}, ${esc(uni(a,'divisi')||'Tanpa divisi')}, ${esc(uni(a,'pengambil')||'-')}</figcaption></figure>`).join('')+'</div></div>';
  return h;
}
const cacheFoto={};
function muatFoto(){
  $('#lp').querySelectorAll('img[data-foto]').forEach(im=>{
    const id=im.dataset.foto;
    cacheFoto[id]=cacheFoto[id]||fetch(API+'?foto='+id).then(r=>r.json()).then(j=>{if(!j.data)throw 0;return j.data});
    cacheFoto[id].then(d=>{im.src=d}).catch(()=>{delete cacheFoto[id];im.alt='Foto gagal dimuat'});
  });
}
async function lap(){
  const j=$('#lj').value;
  $('#lbx').hidden=j!=='bln';$('#ldx').hidden=$('#lsx').hidden=j==='bln';$('#lvx').hidden=j!=='klr'&&j!=='pdv';
  if(!$('#lbn').value)$('#lbn').value=ymd(Date.now()).slice(0,7);
  let all;
  try{all=await semua()}catch(e){$('#lstat').textContent='Gagal memuat riwayat: '+e.message;return}
  $('#lstat').textContent=all.length+' transaksi dimuat dari riwayat lengkap';
  const dvs=[...new Set((CFG.divisi||[]).concat(all.filter(l=>l.tipe==='keluar').map(l=>l.divisi||'Tanpa divisi')))],cur=$('#lv').value;
  $('#lv').innerHTML='<option value="">Semua divisi</option>'+dvs.map(d=>'<option>'+esc(d)+'</option>').join('');$('#lv').value=cur;
  const paper=j==='bln'||j==='klr'||j==='pdv';$('#lp').hidden=!paper;$('#lr').hidden=paper;
  setPage(j==='klr'||j==='pdv'?'landscape':'portrait');
  if(j==='bln'){const d=bulanan(all);const bl=d.y+'-'+String(d.m).padStart(2,'0');$('#lp').innerHTML=htmlBulanan(d)+lampiran(all.filter(l=>l.tipe==='keluar'&&ymd(l.ts).startsWith(bl)),false);muatFoto();lap.last={ws:xlsxBulanan(d),nama:'Rekap-ATK-'+d.y+'-'+String(d.m).padStart(2,'0')+'.xlsx'};return}
  if(j==='pdv'){
    const [a,z]=rentang(),dv=$('#lv').value,L=all.filter(l=>l.tipe==='keluar'&&l.ts>=a&&l.ts<z),g={};
    L.forEach(l=>{const d=l.divisi||'Tanpa divisi';(g[d]=g[d]||[]).push(l)});
    const urut=(CFG.divisi||[]).concat(Object.keys(g).filter(d=>!(CFG.divisi||[]).includes(d)));
    const bag=urut.filter(d=>g[d]&&(!dv||d===dv)).map(d=>Object.assign(keluarDari(g[d],d),{per:true}));
    $('#lp').innerHTML=bag.length?bag.map((x,i)=>'<div'+(i?' class="pbrk"':'')+'>'+htmlKeluar(x)+'</div>').join(''):htmlKeluar({dv:'',jdl:'BELUM ADA DATA',rows:[]});
    $('#lp').insertAdjacentHTML('beforeend',lampiran(dv?L.filter(l=>(l.divisi||'Tanpa divisi')===dv):L,true));muatFoto();
    lap.last={sheets:(bag.length?[{nama:'Semua divisi',ws:xlsxKeluar(keluarDari(dv?L.filter(l=>(l.divisi||'Tanpa divisi')===dv):L,dv))}]:[]).concat(bag.map(x=>({nama:x.dv,ws:xlsxKeluar(x)}))),nama:'Barang-keluar-per-divisi.xlsx'};
    return;
  }
  if(j==='klr'){const d=keluarData(all);const [a,z]=rentang();$('#lp').innerHTML=htmlKeluar(d)+lampiran(all.filter(l=>l.tipe==='keluar'&&l.ts>=a&&l.ts<z&&(!d.dv||(l.divisi||'Tanpa divisi')===d.dv)),true);muatFoto();lap.last={ws:xlsxKeluar(d),nama:'Barang-keluar'+(d.dv?'-'+d.dv.replace(/\s+/g,'-'):'')+'.xlsx'};return}
  const [a,z]=rentang(),l=all.filter(x=>x.ts>=a&&x.ts<z),k=l.filter(x=>x.tipe==='keluar');let h;
  if(j==='mut'){h=['Waktu','Tipe','Kode','Barang','Jumlah','Divisi','Oleh/Ket','Lokasi','Nilai'];rows=l.map(x=>[fmt(x.ts),x.tipe,x.kode,x.nama,x.qty,x.divisi||'',x.tipe==='keluar'?x.pengambil:x.keperluan,{t:x.alamat||'',h:'<span style="white-space:normal;display:inline-block;max-width:300px">'+esc(x.alamat||'')+'</span>'+(x.foto?' <a href="#" data-ph="'+esc(x.foto)+'">Foto</a>':'')+(x.ttd?' <a href="#" data-ph="'+esc(x.ttd)+'">TTD</a>':'')},x.nilai||0])}
  else{const f=j==='div'?x=>x.divisi||'Tanpa divisi':x=>x.nama,g={};
    k.forEach(x=>{const n=f(x);g[n]=g[n]||{t:0,q:0,v:0};g[n].t++;g[n].q+=x.qty;g[n].v+=x.nilai||0});
    h=[j==='div'?'Divisi':'Barang','Transaksi','Jumlah','Nilai'];rows=Object.entries(g).sort((x,y)=>y[1].v-x[1].v).map(([n,v])=>[n,v.t,v.q,v.v])}
  const tot=rows.reduce((s,x)=>s+(x[x.length-1]||0),0);
  $('#lr').innerHTML=tbl(h,rows.map(x=>x.map((c,i)=>i===x.length-1?rp(c):(c&&c.h!=null?c.h:esc(c)))).concat([['<b>Total nilai</b>'].concat(Array(h.length-2).fill('')).concat(['<b>'+rp(tot)+'</b>'])]),[h.length-1]);
  lap.last={ws:XLSX.utils.aoa_to_sheet([h].concat(rows.map(x=>x.map(c=>c&&c.h!=null?c.t:c)))),nama:'laporan-atk-'+j+'.xlsx'};
}
['lj','lbn','l1','l2','lv'].forEach(i=>$('#'+i).onchange=lap);
$('#ex').onclick=()=>{
  if(!lap.last)return toast('Laporan belum siap');
  const S=lap.last.sheets||[{nama:'Laporan',ws:lap.last.ws}];
  if(!S.length)return toast('Tidak ada data untuk diunduh');
  const wb=XLSX.utils.book_new(),pakai={};
  S.forEach((x,i)=>{let n=String(x.nama||'Laporan').replace(/[\\\/\?\*\[\]:]/g,' ').trim().slice(0,28)||'Laporan';if(pakai[n])n=n.slice(0,25)+' '+(i+1);pakai[n]=1;XLSX.utils.book_append_sheet(wb,x.ws,n)});
  XLSX.writeFile(wb,lap.last.nama);
};
$('#pr').onclick=async()=>{
  const im=[...$('#lp').querySelectorAll('img[data-foto]')];
  if(!$('#lp').hidden&&im.length){toast('Menyiapkan foto lampiran…');await Promise.allSettled(im.map(i=>cacheFoto[i.dataset.foto]));await Promise.allSettled(im.map(i=>i.decode()))}
  print();
};
document.addEventListener('click',async e=>{const a=e.target.closest('[data-ph]');if(!a)return;e.preventDefault();const w=open('','_blank');
  try{const j=await (await fetch(API+'?foto='+a.dataset.ph)).json();w.document.write('<title>Bukti pengambilan</title><img src="'+j.data+'" style="max-width:100%">')}catch(x){if(w)w.close();toast('Foto gagal dimuat')}});


/* Klaim Dishub */
const BLN=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const sum=a=>a.reduce((t,b)=>t+b.jumlah,0),dm=t=>t.slice(8,10)+'/'+t.slice(5,7)+'/'+t.slice(0,4),r2=n=>'Rp '+Math.round(n).toLocaleString('en-US');
function periode(){
  const [y,m]=($('#km').value||ymd(Date.now()).slice(0,7)).split('-').map(Number),p=$('#kq').value,last=new Date(y,m,0).getDate(),a=p==='1'?1:16,z=p==='1'?15:last;
  return{y,m,txt:String(a).padStart(2,'0')+' - '+z+' '+BLN[m-1].toUpperCase()+' '+y,in:t=>+t.slice(0,4)===y&&+t.slice(5,7)===m&&+t.slice(8,10)>=a&&+t.slice(8,10)<=z};
}
function lst(){const P=periode();return beli.filter(b=>P.in(b.tanggal)).sort((a,b)=>a.tanggal.localeCompare(b.tanggal))}
let ed={};
const ql=l=>ed[l.id]!=null?ed[l.id]:l.klaim;
function klm(f){
  const ae=document.activeElement;if(!f&&ae&&ae.tagName==='INPUT'&&ae.closest('#kl2'))return;
  if(!$('#km').value)$('#km').value=ymd(Date.now()).slice(0,7);
  const L=lst(),seen={};
  klm.tot=()=>{let k=0,t=0;L.forEach(l=>{const q=ql(l);k+=q*l.harga;t+=(l.qty-q)*l.harga});return 'Diklaim '+rp(k)+', tidak diklaim '+rp(t)};
  const gulir=$('#kl2 .tw')?.scrollTop||0;
  $('#kl2').innerHTML=`<div class="row sp" style="margin-bottom:10px;flex-wrap:wrap"><h3 style="margin:0">Konfirmasi klaim periode ${periode().txt}</h3><div class="row"><button data-all="1">Klaim semua</button><button data-all="0">Tidak klaim semua</button></div></div><div class="mu" id="ksum" style="margin-bottom:8px">${klm.tot()}</div>`+
    '<div class="tw">'+tbl(['Tanggal','Barang','Qty beli','Harga','Qty klaim','Tidak diklaim','Nilai klaim',''],L.map(l=>{const q=ql(l),first=!seen[l.nota];seen[l.nota]=1;
      return [dm(l.tanggal),esc(l.ket),l.qty+(l.satuan?' '+esc(l.satuan):''),rp(l.harga),`<input type="number" min="0" max="${l.qty}" value="${q}" data-k="${esc(l.id)}" style="width:76px;margin:0">`,String(l.qty-q),rp(q*l.harga),first?`<button data-u="${esc(l.nota)}">Ubah nota</button> <button data-n="${esc(l.nota)}">Hapus nota</button>`:'']}),[2,3,5,6])+'</div>'+
    `<div class="row" style="margin-top:12px"><button class="pri" id="ksv">Simpan konfirmasi</button></div>`;
  $('#kl2 .tw').scrollTop=gulir;
}
$('#km').onchange=$('#kq').onchange=()=>klm(true);
$('#kl2').oninput=e=>{const k=e.target.dataset.k;if(!k)return;const l=beli.find(x=>x.id===k);ed[k]=Math.max(0,Math.min(l.qty,parseFloat(e.target.value)||0));$('#ksum').textContent=klm.tot()};
$('#kl2').onchange=e=>{if(e.target.dataset.k)klm(true)};
$('#kl2').onclick=async e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.u)return mulaiUbahNota(b.dataset.u);
  if(b.dataset.all!=null){lst().forEach(l=>{ed[l.id]=b.dataset.all==='1'?l.qty:0});return klm(true)}
  try{
    if(b.id==='ksv'){const x=Object.entries(ed).map(([id,klaim])=>({id,klaim}));if(!x.length)return toast('Belum ada perubahan');await call({action:'klaim',set:x});ed={};toast('Konfirmasi klaim tersimpan');load()}
    if(b.dataset.n){if(b.dataset.arm!=='1'){b.dataset.arm='1';b.textContent='Yakin? Stok ikut dikurangi';return}await call({action:'notahapus',nota:b.dataset.n});toast('Nota dihapus, stok dikoreksi');load()}
  }catch(x){toast(x.message)}
};
function renderFotos(){$('#fph').innerHTML=fotos.map((f,i)=>`<div style="position:relative"><img src="${f.data}" style="height:70px;border-radius:6px"><button data-r="${i}" style="position:absolute;top:0;right:0;padding:0 6px">×</button></div>`).join('')}
$('#fph').onclick=e=>{const b=e.target.closest('button');if(b){fotos.splice(+b.dataset.r,1);renderFotos()}};
function stopCam(){if(cs){cs.getTracks().forEach(t=>t.stop());cs=null}$('#cw').hidden=true}
$('#fc1').onclick=async()=>{
  try{cs=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}})}catch(e){return toast('Kamera tidak diizinkan. Pakai tombol Pilih file.')}
  $('#cv').srcObject=cs;$('#cw').hidden=false;try{await $('#cv').play()}catch(e){}
};
$('#cx').onclick=stopCam;
const gps=()=>new Promise(ok=>navigator.geolocation?navigator.geolocation.getCurrentPosition(ok,()=>ok(null),{enableHighAccuracy:true,timeout:8000}):ok(null));
function addFoto(src,w,h,pos,tag){
  const sc=Math.min(1,(CFG.fotoMaxPx||1280)/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.round(w*sc);c.height=Math.round(h*sc);
  const x=c.getContext('2d');x.drawImage(src,0,0,c.width,c.height);
  const now=new Date(),t=now.toLocaleString('id-ID',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false})+tag;
  const g=pos?pos.coords.latitude.toFixed(6)+', '+pos.coords.longitude.toFixed(6)+' (±'+Math.round(pos.coords.accuracy)+' m)':'Lokasi tidak tersedia';
  const fs=Math.max(14,Math.round(c.width/48));x.font='600 '+fs+'px sans-serif';
  x.fillStyle='rgba(0,0,0,.65)';x.fillRect(0,c.height-fs*3.1,c.width,fs*3.1);
  x.fillStyle='#fff';x.fillText(t,fs*.6,c.height-fs*1.8);x.fillText(g,fs*.6,c.height-fs*.5);
  fotos.push({data:c.toDataURL('image/jpeg',CFG.fotoKualitas||.72),ts:now.getTime(),lat:pos?pos.coords.latitude:null,lng:pos?pos.coords.longitude:null});renderFotos();
}
$('#cj').onclick=async()=>{const v=$('#cv');if(!v.videoWidth)return;const p=await gps();addFoto(v,v.videoWidth,v.videoHeight,p,'');stopCam()};
$('#ff').onclick=()=>$('#ffile').click();
$('#ffile').onchange=async e=>{const f=e.target.files[0];if(!f)return;const p=await gps(),bm=await createImageBitmap(f);addFoto(bm,bm.width,bm.height,p,' (unggah)');e.target.value=''};
let nl=[],notaEdit=null;
const lbl=i=>i.nama+' ('+i.kode+')';
function cariItem(v){const q=String(v||'').trim().toLowerCase();if(!q)return null;return items.find(i=>lbl(i).toLowerCase()===q)||items.find(i=>String(i.kode).toLowerCase()===q)||items.find(i=>String(i.nama).toLowerCase()===q)||null}
function isiDatalist(){const k=items.slice().sort((a,b)=>String(a.nama).localeCompare(b.nama)).map(i=>'<option value="'+esc(lbl(i))+'">').join('');if(isiDatalist.k!==k){$('#dlb').innerHTML=k;isiDatalist.k=k}}
const petunjuk=l=>{const it=items.find(x=>x.id===l.id);return it?'Stok sekarang '+it.stok+' '+esc(it.satuan||'')+(it.harga?', harga terakhir '+rp(it.harga):''):'Pilih barang dari saran yang muncul saat mengetik.'};
function rNl(){
  isiDatalist();
  $('#nl').innerHTML=nl.map((l,i)=>l.t!=='b'?'':`<div class="nline"><label>Barang</label><input list="dlb" data-i="${i}" data-f="cari" value="${esc(l.cari||'')}" placeholder="Ketik nama atau kode barang" autocomplete="off"><div class="mu nhint" id="nh${i}">${petunjuk(l)}</div><div class="grid g3" style="gap:10px"><div><label>Jumlah beli</label><input type="number" min="1" inputmode="numeric" data-i="${i}" data-f="qty" value="${l.qty}"></div><div><label>Harga satuan (Rp)</label><input type="number" min="0" inputmode="numeric" data-i="${i}" data-f="harga" value="${l.harga||''}" placeholder="0"></div><div><label>Subtotal</label><div class="sub" id="ns${i}">${rp((l.qty||0)*(l.harga||0))}</div></div></div><div class="row" style="justify-content:flex-end"><button data-rm="${i}">Hapus baris</button></div></div>`).join('')||'<div class="mu" style="margin-bottom:10px">Belum ada barang. Klik tombol di bawah untuk menambah.</div>';
  $('#nx2').innerHTML=nl.map((l,i)=>l.t!=='x'?'':`<div class="nline"><label>Keterangan</label><input data-i="${i}" data-f="ket" value="${esc(l.ket)}" placeholder="Contoh: Jilid laporan"><label>Jumlah biaya (Rp)</label><input type="number" min="0" inputmode="numeric" data-i="${i}" data-f="harga" value="${l.harga||''}" placeholder="0"><div class="row" style="justify-content:flex-end"><button data-rm="${i}">Hapus</button></div></div>`).join('')||'<div class="mu" style="margin-bottom:10px">Tidak ada biaya lain.</div>';
  nsum();
}
function nsum(){
  const b=nl.filter(l=>l.t==='b'&&l.id),x=nl.filter(l=>l.t==='x'&&l.harga>0);
  const tb=b.reduce((t,l)=>t+(l.qty||0)*(l.harga||0),0),tx=x.reduce((t,l)=>t+(l.harga||0),0);
  $('#nsum').innerHTML='<div class="row sp"><span>'+b.length+' jenis barang</span><b>'+rp(tb)+'</b></div>'+(x.length?'<div class="row sp"><span>'+x.length+' biaya lain</span><b>'+rp(tx)+'</b></div>':'')+'<div class="row sp" style="margin-top:8px;border-top:1px solid var(--ln);padding-top:10px"><span class="b">Total nota</span><b style="font-size:18px">'+rp(tb+tx)+'</b></div>';
}
function onNl(e){
  const t=e.target,i=t.dataset.i;if(i==null)return;const f=t.dataset.f,l=nl[i];
  if(f==='cari'){
    l.cari=t.value;const it=cariItem(t.value);l.id=it?it.id:'';
    if(it&&!l.harga){l.harga=it.harga||0;const hi=t.closest('.nline').querySelector('[data-f=harga]');if(hi)hi.value=l.harga||''}
    $('#nh'+i).innerHTML=petunjuk(l);
  }else if(f==='ket')l.ket=t.value;
  else l[f]=parseFloat(t.value)||0;
  const s=$('#ns'+i);if(s)s.textContent=rp((l.qty||0)*(l.harga||0));
  nsum();
}
['input','change'].forEach(ev=>{$('#nl').addEventListener(ev,onNl);$('#nx2').addEventListener(ev,onNl)});
[$('#nl'),$('#nx2')].forEach(c=>c.onclick=e=>{const b=e.target.closest('[data-rm]');if(b){nl.splice(+b.dataset.rm,1);rNl()}});
$('#na').onclick=()=>{nl.push({t:'b',id:'',cari:'',qty:1,harga:0});rNl();const q=$('#nl').querySelectorAll('[data-f=cari]');if(q.length)q[q.length-1].focus()};
$('#nx').onclick=()=>{nl.push({t:'x',ket:'',qty:1,harga:0});rNl();const q=$('#nx2').querySelectorAll('[data-f=ket]');if(q.length)q[q.length-1].focus()};
function resetNota(){
  notaEdit=null;nl=[{t:'b',id:'',cari:'',qty:1,harga:0}];fotos=[];renderFotos();
  $('#ntk').value='';$('#nt').value=ymd(Date.now());$('#nb').hidden=true;$('#nsv').textContent='Simpan nota dan tambah stok';rNl();
}
function initNota(){
  if(!initNota.d&&items.length){initNota.d=true;resetNota()}
  if(!$('#nt').value)$('#nt').value=ymd(Date.now());
  isiDatalist();
}
function bukaTrx(k){document.querySelector('#nv button[data-v=trx]').click();document.querySelector('#tm button[data-m='+k+']').click()}
function mulaiUbahNota(nid){
  const L=beli.filter(l=>l.nota===nid);if(!L.length)return toast('Nota tidak ditemukan');
  notaEdit={id:nid,foto:(L[0].foto||[]).slice()};
  $('#nt').value=L[0].tanggal;$('#ntk').value=L[0].toko||'';
  nl=L.map(l=>{if(l.jenis==='ATK'){const it=items.find(x=>x.kode===l.kode);return{t:'b',id:it?it.id:'',cari:it?lbl(it):l.ket,qty:l.qty,harga:l.harga,klaim:l.klaim}}return{t:'x',ket:l.ket,qty:1,harga:l.harga,klaim:l.klaim}});
  fotos=[];renderFotos();
  $('#nb').hidden=false;$('#nbi').textContent=(L[0].toko||'Tanpa nama toko')+', '+dm(L[0].tanggal)+'. Stok akan disesuaikan otomatis'+(notaEdit.foto.length?', '+notaEdit.foto.length+' foto lama tetap tersimpan':'')+'.';
  $('#nsv').textContent='Simpan perubahan nota';
  bukaTrx('masuk');rNl();scrollTo({top:0,behavior:'smooth'});
}
$('#nbatal').onclick=()=>{resetNota();toast('Perubahan dibatalkan')};
$('#nsv').onclick=async()=>{
  const tg=$('#nt').value,ln=nl.filter(l=>l.t==='b'?(l.id&&l.qty>0):(l.ket.trim()&&l.harga>0));
  if(!tg)return toast('Isi tanggal nota');
  if(nl.some(l=>l.t==='b'&&l.cari&&!l.id))return toast('Ada barang yang belum dipilih dari saran. Ketik nama, lalu pilih dari daftar yang muncul.');
  if(!ln.some(l=>l.t==='b'))return toast('Tambahkan minimal satu barang');
  $('#nsv').disabled=true;
  try{
    const meta=(notaEdit?notaEdit.foto:[]).slice();
    for(const f of fotos){const r=await call({action:'foto',data:f.data});meta.push({id:r.id,ts:f.ts,lat:f.lat,lng:f.lng})}
    const lines=ln.map(l=>l.t==='b'?{id:l.id,qty:l.qty,harga:l.harga,klaim:l.klaim}:{ket:l.ket.trim(),qty:1,harga:l.harga,klaim:l.klaim});
    const nota={tanggal:tg,toko:$('#ntk').value.trim(),foto:meta,lines};
    if(notaEdit){nota.id=notaEdit.id;await call({action:'notaedit',nota});toast('Perubahan nota tersimpan')}
    else{await call({action:'nota',nota});toast('Nota tersimpan. Stok bertambah, lanjut konfirmasi klaim di menu Klaim')}
    resetNota();await load();
  }catch(e){toast(e.message)}finally{$('#nsv').disabled=false}
};
$('#kb').onclick=()=>{
  const P=periode(),L=lst();
  const grp=a=>{const m={};a.forEach(l=>(m[l.nota]=m[l.nota]||[]).push(l));return Object.values(m).sort((x,y)=>x[0].tanggal.localeCompare(y[0].tanggal))};
  const row=(g,q)=>{const x=g.map(l=>({l,q:q(l)})).filter(o=>o.q>0);return x.length?{tanggal:g[0].tanggal,ket:x.map(o=>o.l.jenis==='ATK'?o.l.ket+' ( '+o.q+' '+o.l.satuan+' )':o.l.ket).join(', '),jumlah:x.reduce((t,o)=>t+o.q*o.l.harga,0)}:null};
  const at=L.filter(l=>l.jenis==='ATK'),bl=L.filter(l=>l.jenis!=='ATK');
  const A=grp(at).map(g=>row(g,l=>l.klaim)).filter(Boolean),B=bl.map(l=>row([l],x=>x.klaim)).filter(Boolean),k=A.concat(B);
  const rw=a=>a.map((b,i)=>`<tr><td>${i+1}</td><td>${dm(b.tanggal)}</td><td>${esc(b.ket)}</td><td style="text-align:right">${r2(b.jumlah)}</td></tr>`).join('')||'<tr><td colspan="4" style="text-align:center">-</td></tr>';
  const st=(l,a)=>`<tr><td colspan="3" style="text-align:right"><b>${l}</b></td><td style="text-align:right"><b>${r2(sum(a))}</b></td></tr>`;
  const ph=grp(L).map(g=>{const r=row(g,l=>l.klaim);return r&&(g[0].foto||[]).length?Object.assign(r,{foto:g[0].foto}):null}).filter(Boolean);
  $('#doc').innerHTML=`<h2>${esc(CFG.judulLaporan||'LAPORAN PENGELUARAN OPERASIONAL UNIT TRANSPORTASI')}</h2><h2>(ATK)</h2><h2 style="margin-bottom:10px">REALISASI PERIODE ${P.txt}</h2>
<table><tr><th style="width:36px">NO</th><th style="width:90px">TANGGAL</th><th>KETERANGAN</th><th style="width:120px">JUMLAH</th></tr>
<tr><td><b>A</b></td><td colspan="3"><b>ATK</b></td></tr>${rw(A)}${st('SUB TOTAL',A)}
<tr><td><b>B</b></td><td colspan="3"><b>BIAYA LAIN</b></td></tr>${rw(B)}${st('SUB TOTAL',B)}${st('TOTAL',k)}</table>
<table class="sg" style="margin-top:18px"><tr><td>Mengetahui,</td><td>Mengajukan,</td></tr><tr><td style="height:70px"></td><td></td></tr>
<tr><td><b><u>${esc($('#kn1').value)}</u></b><br>${esc(((CFG.penandatangan||{}).mengetahui||{}).jabatan||'Manajer Unit Transportasi')}</td><td><b><u>${esc($('#kn2').value)}</u></b><br>${esc(((CFG.penandatangan||{}).mengajukan||{}).jabatan||'Staff Keuangan')}</td></tr></table>
${ph.length?`<div class="pg"><h2 style="margin-bottom:10px">LAMPIRAN DOKUMENTASI PEMBELIAN<br>PERIODE ${P.txt}</h2>`+ph.map((b,n)=>`<div style="margin-bottom:8px"><b>Lampiran ${n+1}.</b> ${dm(b.tanggal)}, ${esc(b.ket)}, ${r2(b.jumlah)}<br>`+b.foto.map(f=>`<div class="ph"><img data-id="${esc(f.id)}" alt=""><br>${new Date(f.ts).toLocaleString('id-ID',{hour12:false})}, ${f.lat==null?'lokasi tidak tersedia':f.lat.toFixed(6)+', '+f.lng.toFixed(6)}</div>`).join('')+'</div>').join('')+'</div>':''}`;
  $('#doc').hidden=false;
  $('#doc').querySelectorAll('img[data-id]').forEach(im=>fetch(API+'?foto='+im.dataset.id).then(r=>r.json()).then(j=>{im.src=j.data}).catch(()=>{im.alt='Foto gagal dimuat'}));
  $('#kctl').hidden=true;$('#kl2').hidden=true;$('#dbar').hidden=false;scrollTo({top:0,behavior:'smooth'});
};
$('#kback').onclick=()=>{$('#doc').hidden=true;$('#dbar').hidden=true;$('#kctl').hidden=false;$('#kl2').hidden=false;scrollTo({top:0,behavior:'smooth'})};
$('#kprint').onclick=()=>print();
function refresh(){({dash,trx:()=>{initNota();renderTx()},brg,lap,klm})[view]();if(view!=='brg')brg()}
(async()=>{
  try{CFG=await (await fetch('data/config.json',{cache:'no-store'})).json()}catch(e){}
  API=CFG.apiUrl||'';
  const pn=CFG.penandatangan||{};
  if(pn.mengetahui)$('#kn1').value=pn.mengetahui.nama;
  if(pn.mengajukan)$('#kn2').value=pn.mengajukan.nama;
  if(CFG.namaAplikasi){document.title=CFG.namaAplikasi;$('#brand').textContent=CFG.namaAplikasi+(CFG.unit?', '+CFG.unit:'')}
  $('#sat').innerHTML=(CFG.satuan||[]).map(k=>'<option value="'+esc(k)+'">').join('');
  if(!API){$('#st').textContent='apiUrl belum diisi';toast('apiUrl belum diisi di data/config.json. Isi dengan URL Web app Apps Script (berakhiran /exec), upload ulang ke Vercel, lalu buka cek.html.');return}
  $('#st').textContent='Memuat…';load();setInterval(load,(CFG.refreshDetik||30)*1000);
})();
