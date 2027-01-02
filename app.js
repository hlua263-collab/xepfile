'use strict';
const $=i=>document.getElementById(i),el=(t,p={},...c)=>{const e=Object.assign(document.createElement(t),p);e.append(...c);return e};
const NUM={gap_mm:'Khe giữa 2 nét cắt',print_gap_mm:'Khe giữa 2 vùng in',margin_mm:'Lề khổ',smooth_mm:'Làm mượt nét cắt',join_mm:'Nối mảnh rời cách nhau dưới',min_hole_mm:'Lỗ nhỏ nhất được cắt'};
const V='20',M={"ply_trang": {"name": "Plywood 3mm phủ trắng", "file": "ply phu trang", "w": 1180, "h": 790, "white": false, "mirror": false}, "ply_thuong": {"name": "Plywood 3mm thường", "file": "go thuong 3", "w": 1180, "h": 790, "white": true, "mirror": false}, "basswood": {"name": "Basswood", "file": "bw 3", "w": 890, "h": 890, "white": true, "mirror": false}, "mica": {"name": "Mica", "file": "mica 3", "w": 1180, "h": 790, "white": true, "mirror": true}},DEF={"gap_mm": 1.0, "print_gap_mm": 1.0, "margin_mm": 1.0, "smooth_mm": 0.4, "join_mm": 0.0, "min_hole_mm": 4.0, "rotate": true, "trim": true, "tif_lzw": false, "offsets": {"ply_trang": -2.0, "ply_thuong": -1.0, "basswood": -1.0, "mica": 1.0}, "nen": {"ply_trang": 1.0, "ply_thuong": 1.0, "basswood": 1.0, "mica": 0.0}, "download": false};
let S=structuredClone(DEF),L=null,cur=0,sel=-1,undo=[],busy=false,Z=1,ox=0,oy=0,seq=0;
const blankO=()=>({code:'',items:[],by:'sets',count:1});let U={mat:'ply_trang',kho:{},orders:[blankO()],act:0,split:false},moved='';
try{U={...U,...JSON.parse(localStorage.xepfile||'{}')};const s=JSON.parse(localStorage.xepfile_set||'{}');if(!s.khe1&&s.gap_mm==2)s.gap_mm=1;s.khe1=1;if(!s.le1&&s.margin_mm==5)s.margin_mm=1;s.le1=1;S={...S,...s,offsets:{...S.offsets,...s.offsets},nen:{...S.nen,...s.nen}}}catch{}
/* danh sách lưu từ bản còn 2 mục: hàng loạt thành đơn đầu tiên */
if(U.bulk){const o=U.orders.filter(o=>o.items.length);if(U.bulk.length&&o.length)moved='Danh sách của 2 mục cũ đã gộp lại. Hãy xoá đơn không cần nữa.';U.orders=[...(U.bulk.length?[{code:'',items:U.bulk,by:U.by,count:U.count}]:[]),...o];U.act=0;for(const k of['mode','bulk','by','count'])delete U[k]}
if(!U.orders.length)U.orders=[blankO()];U.orders=U.orders.map(o=>({...blankO(),...o}));
const keep=()=>{try{localStorage.xepfile=JSON.stringify(U)}catch{}};
/* ---- luồng xử lý nền ---- */
const wk=new Worker('may.js?v='+V),wait=new Map;let wn=0;
wk.onmessage=({data:d})=>{const w=wait.get(d.n);if(!w)return;if('p' in d)return w.tick?.(d.p,d.m);wait.delete(d.n);d.err?w.no(Error(d.err)):w.ok(d.ok)};
wk.onerror=()=>{for(const w of wait.values())w.no(Error('Trình duyệt hết bộ nhớ hoặc gặp lỗi. Hãy tải lại trang.'));wait.clear()};
const run=(cmd,arg,tick)=>new Promise((ok,no)=>{wait.set(++wn,{ok,no,tick});wk.postMessage({n:wn,cmd,arg})});
const job=(cmd,arg)=>run(cmd,arg,(p,m)=>{$('pg').hidden=false;$('pg').value=p;say(m+'…')});
const TH={},th=id=>TH[id]??=run('thumb',{id}).then(b=>URL.createObjectURL(b));
const timg=id=>{const i=el('img',{alt:''});th(id).then(u=>i.src=u,()=>{});return i};
const say=(t,e)=>{$('msg').textContent=t;$('msg').className='msg'+(e?' err':'')};
const fmt=n=>(+n).toLocaleString('vi-VN',{maximumFractionDigits:1});

function stale(){if(L){$('ex').disabled=true;say('Danh sách đã đổi. Bấm Xếp file để xếp lại.')}keep()}
function setBusy(b){busy=b;$('go').disabled=b;$('ex').disabled=b||!L;$('pg').hidden=!b}
function mats(){$('mats').replaceChildren(...Object.entries(M).map(([k,m])=>{const b=el('button',{className:'mat'+(k==U.mat?' on':'')},el('b',{},m.name),el('em',{},`${m.w} × ${m.h} mm`),el('span',{},(m.mirror?'Lật ngược, ':'')+(m.white?'đổ trắng':'không đổ trắng')),el('em',{},`cắt ${S.offsets[k]>0?'+':''}${fmt(S.offsets[k])} mm`));b.setAttribute('aria-pressed',k==U.mat);b.onclick=()=>{U.mat=k;mats();stale()};return b}));
 const m=M[U.mat],k=U.kho[U.mat],z=k||[m.w,m.h];$('sz').options[0].textContent=`Mặc định: ngang ${m.w} × dọc ${m.h} mm`;$('sz').value=k?'own':'std';$('own').hidden=!k;$('w').value=z[0];$('h').value=z[1]}
$('sz').onchange=()=>{if($('sz').value=='own')U.kho[U.mat]=[M[U.mat].w,M[U.mat].h];else delete U.kho[U.mat];mats();stale();if(U.kho[U.mat])$('w').select()};
const side=(i,d)=>{const e=$(i),v=+e.value;return v?Math.max(+e.min,Math.min(+e.max,v)):d};
for(const i of['w','h'])$(i).onchange=()=>{U.kho[U.mat]=[side('w',M[U.mat].w),side('h',M[U.mat].h)];mats();stale()};

/* free: người dùng tự nhập cả cao lẫn rộng; không thì rộng theo tỉ lệ hình */
const prop=(it,n)=>+(n*it.px[0]/it.px[1]).toFixed(2),setH=(it,n)=>{it.h_mm=+n.toFixed(2);if(!it.free)it.w_mm=prop(it,n);it.warn=(it.warn||[]).filter(w=>!w.startsWith('File không ghi DPI'))};
const shown=()=>U.orders.flatMap(o=>o.items);
$('ahb').onclick=()=>{const n=+$('ah').value,w=$('aw').value;if(!(n>=3&&n<=3000))return say('Chiều cao phải từ 3 đến 3000 mm.',1);if(w!==''&&!(+w>=3&&+w<=3000))return say('Chiều rộng phải từ 3 đến 3000 mm.',1);say('');shown().forEach(i=>{i.free=w!=='';setH(i,n);if(i.free)i.w_mm=+(+w).toFixed(2)});render();stale()};
for(const i of['ah','aw'])$(i).onkeydown=e=>{if(e.key=='Enter')$('ahb').click()};
/* vẽ lại danh sách sau khi con trỏ đã sang ô kế tiếp, rồi trả con trỏ về đúng ô đó */
const redraw=()=>setTimeout(()=>{const q=()=>[...$('list').querySelectorAll('input,select,button')],n=q().indexOf(document.activeElement);render();const e=n<0?null:q()[n];if(e){e.focus({preventScroll:true});if(e.type=='number')e.select()}});
function row(it,arr){const num=(v,f,t,min=1,step='any')=>{const i=el('input',{type:'number',value:v,min,step,title:t});i.setAttribute('aria-label',t+' '+it.name);i.onchange=()=>{const n=+i.value;if(n>=min&&(min<3||n<=3000))f(n);redraw();stale()};return i};
 const ho=el('button',{type:'button',style:'padding:2px 9px;white-space:nowrap',title:'Chọn vị trí, đường kính và số lượng lỗ',textContent:it.holes?.length?`${it.holes.length} lỗ Ø${fmt(it.hd)} mm`:'Đục lỗ'});ho.onclick=()=>openHoles(it);
 const wi=num(it.w_mm,n=>it.w_mm=+n.toFixed(2),'Chiều rộng mm',3),rc=el('input',{type:'checkbox',checked:!it.free});wi.disabled=!it.free;rc.onchange=()=>{it.free=!rc.checked;if(!it.free)it.w_mm=prop(it,it.h_mm);redraw();stale()};rc.setAttribute('aria-label','Rộng theo tỉ lệ '+it.name);const ra=el('label',{title:'Bỏ tích để tự nhập cả chiều cao lẫn chiều rộng'},rc,'Rộng theo tỉ lệ');
 const x=el('button',{className:'x',title:'Bỏ hình này',textContent:'×'});x.onclick=()=>{arr.splice(arr.indexOf(it),1);render();stale()};
 const d=el('div',{className:'it'},timg(it.id),el('div',{className:'n',title:it.name},it.name),x,
 el('div',{className:'f'},'SL',num(it.qty,n=>it.qty=Math.round(n),'Số lượng',1,1),'Cao',num(it.h_mm,n=>setH(it,n),'Chiều cao mm',3),'Rộng',wi,'mm',ra,ho,...nenBox(it)));if(it.free&&Math.abs(it.w_mm/prop(it,it.h_mm)-1)>.02)d.append(el('div',{className:'w'},`Hình đang bị kéo ${it.w_mm>prop(it,it.h_mm)?'bè ra':'hẹp lại'}. Đúng tỉ lệ thì rộng ${fmt(prop(it,it.h_mm))} mm.`));
 for(const w of[...(it.warn||[]),...(L?.items[`${it.id}|${it.w_mm}|${hk(it)}`]?.warn||L?.items[`${it.id}|${it.w_mm.toFixed(1)}|${hk(it)}`]?.warn||[])])d.append(el('div',{className:'w'},w));const cap=(L?.items[`${it.id}|${it.w_mm}|${hk(it)}`]||L?.items[`${it.id}|${it.w_mm.toFixed(1)}|${hk(it)}`])?.cap;if(cap)d.append(el('div',{className:'w',style:'color:var(--acc)'},`Riêng mẫu này: 1 tấm ${L.w} × ${L.h} xếp được ${cap} hình`));return d}
/* màu lớp nền: máy lấy theo viền ngoài cùng của hình (au), người dùng đổi được (bg) mà không phải xếp lại */
function nenBox(it){if(!(S.nen[U.mat]>0)||!(it.bg||it.au))return[];const c=el('input',{type:'color',value:it.bg||it.au,title:'Màu lớp nền tràn ra ngoài hình',style:'width:34px;height:24px;padding:1px'});c.setAttribute('aria-label','Màu nền '+it.name);c.oninput=()=>{it.bg=c.value;keep();draw()};c.onchange=()=>redraw();
 const r=[el('label',{style:'display:flex;align-items:center;gap:5px'},'Màu nền',c)];if(it.bg){const b=el('button',{type:'button',style:'padding:2px 9px',title:'Lấy lại màu viền ngoài cùng của hình',textContent:'Tự động'});b.onclick=()=>{delete it.bg;redraw();keep();draw()};r.push(b)}return r}
const nenMau=()=>{const m={};for(const i of shown())if(i.bg)m[i.id]=i.bg;return m};
function render(){$('allh').hidden=!shown().length;$('spl').hidden=U.orders.length<2;$('split').checked=U.split;U.act=Math.max(0,Math.min(U.act,U.orders.length-1));
 $('list').replaceChildren(...U.orders.map((o,n)=>{const c=el('input',{value:o.code,placeholder:'Mã đơn hoặc SĐT, để trống cũng được',title:'Trên tấm in ghi 4 số cuối và số lượng',maxLength:40});c.setAttribute('aria-label','Mã đơn '+(n+1));c.oninput=()=>{o.code=c.value;stale()};
  const x=el('button',{className:'x',textContent:'×',title:'Xoá đơn này'});x.onclick=e=>{e.stopPropagation();U.orders.splice(n,1);if(!U.orders.length)U.orders.push(blankO());render();stale()};
  const by=el('select',{},el('option',{value:'sets'},'Số bộ cần làm'),el('option',{value:'sheets'},'Số tấm, xếp đầy tấm'));by.value=o.by;by.setAttribute('aria-label','Tính theo');by.onchange=()=>{o.by=by.value;render();stale()};
  const q=el('input',{type:'number',min:1,step:1,value:o.count});q.setAttribute('aria-label','Số lượng của đơn '+(n+1));q.onchange=()=>{o.count=Math.max(1,Math.round(+q.value||1));render();stale()};
  const k=o.items.reduce((a,i)=>a+i.qty,0),d=el('div',{className:'ord'+(n==U.act?' on':'')},el('div',{className:'h'},c,x),el('div',{className:'s'},by,q,el('span',{className:'mut'},!k?'':o.by=='sheets'?`${fmt(k)} hình mỗi bộ`:o.count>1?`${fmt(k)} × ${fmt(o.count)} = ${fmt(k*o.count)} hình`:`${fmt(k)} hình`)),...(o.items.length?o.items.map(i=>row(i,o.items)):[el('div',{className:'mut'},'Chưa có hình.')]));d.addEventListener('focusin',()=>pick(n,d));d.addEventListener('pointerdown',()=>pick(n,d));return d}),
  Object.assign(el('button',{textContent:'+ Thêm đơn'}),{onclick(){U.orders.push(blankO());U.act=U.orders.length-1;render();keep()}}));keep()}
function pick(n,d){U.act=n;document.querySelectorAll('.ord').forEach(q=>q.classList.toggle('on',q==d))}
$('split').onchange=()=>{U.split=$('split').checked;stale()};

/* AI/PDF: vẽ trang đầu ở 300 DPI, nền trong suốt */
let pdfjs;
async function toImage(f){if(!/\.(ai|pdf)$/i.test(f.name))return{file:f};
 const buf=new Uint8Array(await f.arrayBuffer());let doc;
 try{pdfjs??=await import('./lib/pdf.min.mjs')}catch{throw Error('Không tải được bộ đọc PDF, hãy kiểm tra mạng rồi thử lại.')}
 const B=new URL('lib/',location.href).href;pdfjs.GlobalWorkerOptions.workerSrc=B+'pdf.worker.min.mjs';
 const task=pdfjs.getDocument({data:buf,standardFontDataUrl:B+'standard_fonts/',wasmUrl:B+'wasm/',iccUrl:B+'iccs/'});
 try{doc=await task.promise}catch{throw Error(/\.ai$/i.test(f.name)?'File AI này không kèm PDF. Trong Illustrator hãy lưu lại và bật "Create PDF Compatible File".':'Không đọc được file PDF.')}
 try{const p=await doc.getPage(1),a=p.getViewport({scale:1}),dpi=Math.min(300,72*12000/Math.max(a.width,a.height),72*Math.sqrt(9e7/(a.width*a.height))),v=p.getViewport({scale:dpi/72}),c=el('canvas',{width:Math.ceil(v.width),height:Math.ceil(v.height)});
  await p.render({canvas:c,viewport:v,background:'rgba(0,0,0,0)',intent:'print'}).promise;const b=await new Promise(r=>c.toBlob(r));c.width=0;if(!b)throw Error('Trang PDF quá lớn.');return{file:b,dpi}}finally{task.destroy()}}
const OK=/\.(png|jpe?g|webp|bmp|tiff?|ai|pdf)$/i;
async function addFiles(list){list=list.filter(f=>OK.test(f.f.name));if(!list.length){$('up').textContent='Không có file phù hợp (PNG, JPG, TIF, AI, PDF).';return}
 const errs=[],tgt=U.orders[U.act];let n=0;const made={};
 for(const {f,dir} of list){$('up').textContent=`Đang đọc ${++n}/${list.length}: ${f.name}`;
  try{const it=await run('addItem',{...await toImage(f),name:f.name,keepBg:$('keep').checked});if(dir){if(!made[dir]){made[dir]={...blankO(),code:dir.replace(/_SL\d+/i,'').trim().slice(0,40),count:Math.max(1,+(dir.match(/_SL(\d+)/i)?.[1]||1))};U.orders=U.orders.filter(o=>o.items.length||o.code);U.orders.push(made[dir]);U.act=U.orders.length-1}made[dir].items.push(it)}else{if(!U.orders.includes(tgt))U.orders.push(tgt);tgt.items.push(it)}render()}catch(e){errs.push(f.name+': '+e.message)}}
 $('up').textContent=errs.length?errs.join(' · '):`Đã thêm ${list.length} hình.`;$('up').style.color=errs.length?'var(--bad)':'';stale()}
$('pf').onclick=()=>$('ff').click();$('pd').onclick=()=>$('fd').click();
$('ff').onchange=e=>{addFiles([...e.target.files].map(f=>({f,dir:''})));e.target.value=''};
$('fd').onchange=e=>{addFiles([...e.target.files].map(f=>({f,dir:f.webkitRelativePath.split('/').at(-2)||''})));e.target.value=''};
const walk=async(en,dir)=>{if(en.isFile)return[{f:await new Promise((r,j)=>en.file(r,j)),dir}];const rd=en.createReader(),out=[];for(;;){const b=await new Promise((r,j)=>rd.readEntries(r,j));if(!b.length)break;for(const q of b)out.push(...await walk(q,en.name))}return out};
addEventListener('dragover',e=>{e.preventDefault();$('drop').classList.add('over')});addEventListener('dragleave',e=>{if(!e.relatedTarget)$('drop').classList.remove('over')});
addEventListener('drop',async e=>{e.preventDefault();$('drop').classList.remove('over');const on=e.target.closest?.('.ord');if(on){U.act=[...document.querySelectorAll('.ord')].indexOf(on);pick(U.act,on)}const en=[...e.dataTransfer.items].map(i=>i.webkitGetAsEntry?.()).filter(Boolean),out=[];for(const q of en)out.push(...await walk(q,''));addFiles(out)});

$('go').onclick=async()=>{if(busy)return;const cl=a=>a.map(i=>({id:i.id,name:i.name,px:i.px,qty:i.qty,w_mm:i.w_mm,h_mm:i.free?i.h_mm:0,holes:i.holes||[],hd:i.hd||0,hr:i.hr||0,hk:hk(i)}));setBusy(true);
 try{L=await job('build',{mat:M[U.mat],s:S,req:{material:U.mat,w:+$('w').value,h:+$('h').value,split:U.split&&U.orders.length>1,orders:U.orders.map(o=>({code:o.code,by:o.by,count:o.count,items:cl(o.items)}))}});
  for(const i of shown()){const q=Object.values(L.items).find(q=>q.id==i.id);if(q)i.au=q.mau}
  cur=0;sel=-1;undo=[];$('name').value=L.name;$('vm').checked=false;render();fit();info();setBusy(false);say([...L.notes,L.sets?`Tổng ${L.sets} bộ.`:'',`Xếp xong trong ${fmt(L.seconds)} giây.`].filter(Boolean).join(' '))}
 catch(e){setBusy(false);$('ex').disabled=true;say(e.message,1)}};
/* ---- nơi lưu ---- */
let DIR=null;const idb=(m,fn)=>new Promise((ok,no)=>{const r=indexedDB.open('xepfile',1);r.onerror=no;r.onsuccess=()=>{const t=r.result.transaction('khac',m),q=fn(t.objectStore('khac'));t.oncomplete=()=>{r.result.close();ok(q.result)};t.onerror=no}});
const canDir=()=>!!window.showDirectoryPicker&&!S.download;
async function pickDir(){DIR=await showDirectoryPicker({id:'xepfile',mode:'readwrite'});await idb('readwrite',s=>s.put(DIR,'dir')).catch(()=>{})}
async function outDir(){if(!canDir())return null;if(!DIR)await pickDir();if(await DIR.queryPermission({mode:'readwrite'})!='granted'&&await DIR.requestPermission({mode:'readwrite'})!='granted')throw Error('Trang chưa được phép ghi vào thư mục đã chọn.');return DIR}
$('ex').onclick=async()=>{if(busy||!L)return;setBusy(true);try{const dir=await outDir();await saving;const r=await job('exportAll',{id:L.id,name:$('name').value,mat:M[L.material],lzw:S.tif_lzw,dir,mau:nenMau()});
 for(const f of r.files)if(f.blob){const a=el('a',{href:URL.createObjectURL(f.blob),download:f.name});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),12e4);await new Promise(q=>setTimeout(q,400))}
 try{const H=JSON.parse(localStorage.xepfile_his||'[]');H.unshift({t:Date.now(),name:r.base,tif:r.tif,dir:r.folder||'Mục Tải xuống'});localStorage.xepfile_his=JSON.stringify(H.slice(0,200))}catch{}
 say('Đã xuất vào '+(r.folder||'mục Tải xuống')+': '+r.files.map(f=>`${f.name} (${fmt(f.mb)} MB)`).join(', ')+`, gồm file cắt và ${r.tif} file in`)}
 catch(e){say(e.name=='AbortError'?'Chưa chọn thư mục nên chưa xuất.':e.name=='NotFoundError'?(DIR=null,'Thư mục đã chọn không còn. Bấm Xuất lại để chọn thư mục khác.'):e.message,1)}setBusy(false)};

/* ---- bản xếp ---- */
const cv=$('cv'),cx=cv.getContext('2d'),im={};
const img=id=>{if(!im[id]){im[id]=new Image;im[id].onload=draw;const i=im[id];th(id).then(u=>i.src=u,()=>{})}return im[id]};
function info(){const s=L?.sheets[cur];$('empty').hidden=!!L;$('lm').hidden=!L||!M[L.material].mirror;if(!s)return;
 $('sheets').replaceChildren(...L.sheets.map((q,i)=>{const b=el('button',{className:(i==cur?'on ':'')+(q.bad.length?'bad':''),textContent:`Tấm ${i+1}`+(q.copies>1?` × ${q.copies}`:'')});b.onclick=()=>{cur=i;sel=-1;fit();info()};return b}));
 $('stat').textContent=`${s.items.length} hình · ${fmt(L.w)} × ${fmt(s.h)} mm · phủ ${fmt(s.cover)}%`+(s.gap!=null?` · khe nhỏ nhất ${fmt(s.gap)} mm`:'');if(s.bad.length)say('Có hình chạm nhau, đè ô góc hoặc ra ngoài khổ (viền đỏ). Kéo ra rồi mới xuất được.',1);else if(s.miss?.length)say(`Tấm ${cur+1} không còn chỗ ghi mã đơn ${s.miss.join(', ')}. Dời vài hình ra để có chỗ trống.`,1);else if(s.ke!=null&&s.ke<2.95)say(`Có hình chỉ cách vạch chia đơn ${fmt(s.ke)} mm, cần ít nhất 3 mm. Dời hình của hai đơn ra xa nhau hơn.`,1);else if(!s.tag)say(`Tấm ${cur+1} kín cả 4 góc nên chưa ghi được chữ góc. Dời hình cạnh một ô vuông góc ra là có chữ.`,1)}
function fit(){if(!L)return;const r=$('stage').getBoundingClientRect(),s=L.sheets[cur];Z=Math.min((r.width-50)/L.w,(r.height-50)/s.h);ox=(r.width-L.w*Z)/2;oy=(r.height-s.h*Z)/2;draw()}
const tn=p=>{const i=L.items[p.key],a=p.k*Math.PI/2,c=Math.cos(a),s=Math.sin(a),M=Math.max;return{a,c,s,tx:M(0,-c*i.w)+M(0,s*i.h),ty:M(0,-s*i.w)+M(0,-c*i.h),w:Math.abs(c)*i.w+Math.abs(s)*i.h,h:Math.abs(s)*i.w+Math.abs(c)*i.h}},bx=p=>{const t=tn(p);return[t.w,t.h]};
const hit=(p,x,y)=>{const t=tn(p),i=L.items[p.key],u=x-p.x-t.tx,v=y-p.y-t.ty;if(!i.O){i.O=new Path2D;for(const g of i.cuts){g.forEach((q,j)=>j?i.O.lineTo(...q):i.O.moveTo(...q));i.O.closePath()}}cx.save();cx.resetTransform();const r=cx.isPointInPath(i.O,u*t.c+v*t.s,v*t.c-u*t.s);cx.restore();return r};
function draw(){const r=$('stage').getBoundingClientRect(),d=devicePixelRatio||1;if(cv.width!=Math.round(r.width*d)||cv.height!=Math.round(r.height*d)){cv.width=Math.round(r.width*d);cv.height=Math.round(r.height*d);cv.style.width=r.width+'px';cv.style.height=r.height+'px'}
 cx.setTransform(d,0,0,d,0,0);cx.clearRect(0,0,r.width,r.height);if(!L)return;const s=L.sheets[cur],m=M[L.material],W=$('vw').checked,fl=m.mirror&&$('vm').checked;
 cx.translate(ox,oy);cx.scale(Z,Z);cx.fillStyle=W?'#6b6f6d':{ply_trang:'#fff',ply_thuong:'#ecd2a6',basswood:'#f2e0c2',mica:'#e9f1f3'}[L.material];cx.fillRect(0,0,L.w,s.h);
 cx.save();if(fl){cx.translate(L.w,0);cx.scale(-1,1)}
 const pa=R=>{const q=new Path2D;for(const g of R){g.forEach((v,j)=>j?q.lineTo(...v):q.moveTo(...v));q.closePath()}return q};
 if(L.nen&&(!W||m.white)){const B=nenMau();cx.save();cx.beginPath();cx.rect(0,0,L.w,s.h);cx.clip();cx.lineJoin='round';for(const e of[2,1,0])for(const p of s.items){const i=L.items[p.key],T=tn(p);i.C??=pa(i.cuts);i.P??=pa(i.print);i.A??=pa([...i.cuts,...i.print]);cx.save();cx.translate(p.x+T.tx,p.y+T.ty);cx.rotate(T.a);cx.fillStyle=cx.strokeStyle=W?'#fff':B[i.id]||i.mau;if(e){cx.lineWidth=L.nen*e;cx.stroke(i.A)}else{cx.fill(i.C,'evenodd');cx.fill(i.P,'evenodd')}cx.restore()}cx.restore()}
 s.items.forEach((p,n)=>{const i=L.items[p.key];cx.save();const T=tn(p);cx.translate(p.x+T.tx,p.y+T.ty);cx.rotate(T.a);
  i.C??=pa(i.cuts);i.P??=pa(i.print);
  if(W){if(m.white){cx.fillStyle='#fff';cx.fill(i.P,'evenodd')}}else{const g=img(i.id);if(g.complete&&g.naturalWidth)cx.drawImage(g,0,0,i.w,i.h)}
  const bad=s.bad.includes(n);if($('vc').checked||bad||n==sel){cx.lineWidth=(bad||n==sel?2.4:1.1)/Z;cx.strokeStyle=bad?'#d32020':n==sel?'#1273d6':'#e0148c';cx.stroke(i.C)}cx.restore()});
 cx.strokeStyle='#d32020';cx.lineWidth=1.2/Z;for(const l of s.lines){cx.beginPath();l.forEach((v,j)=>j?cx.lineTo(...v):cx.moveTo(...v));cx.stroke()}cx.restore();
 cx.fillStyle='#111';for(const x of[0,L.w-10])for(const y of[0,s.h-10])cx.fillRect(x,y,10,10);cx.font='7px Arial';cx.textBaseline='top';
 for(const t of [...s.labels,s.tag,s.tam].filter(Boolean)){const x=fl?L.w-t.x-t.w:t.x,z=t.size*.132;cx.save();cx.font=t.size+'px Arial';if(t.rot){cx.translate(x+z,t.y+t.h);cx.rotate(-Math.PI/2)}else cx.translate(x,t.y+z);cx.fillText(t.text,0,0);cx.restore()}}
const pos=e=>{const r=cv.getBoundingClientRect();let x=(e.clientX-r.left-ox)/Z;if(M[L.material].mirror&&$('vm').checked)x=L.w-x;return[x,(e.clientY-r.top-oy)/Z]};
const snap=()=>{undo.push(JSON.stringify(L.sheets.map(s=>s.items)));if(undo.length>60)undo.shift()};
let saving=Promise.resolve();
function sync(){const n=++seq,id=L.id,body={id,sheets:L.sheets.map(s=>s.items)};$('ex').disabled=true;saving=saving.then(()=>n==seq?run('update',body):null).then(r=>{if(!r||n!=seq||L.id!=id)return;L.sheets=r.sheets;say('');info();draw();$('ex').disabled=busy}).catch(e=>say(e.message,1))}
let g=null;
cv.onpointerdown=e=>{if(!L||busy)return;cv.focus();cv.setPointerCapture(e.pointerId);const [x,y]=pos(e),s=L.sheets[cur];let h=-1;for(let n=s.items.length-1;n>=0;n--){if(hit(s.items[n],x,y)){h=n;break}}
 if(e.button==1||e.button==2)h=-1;sel=h;g=h<0?{pan:[e.clientX-ox,e.clientY-oy]}:{n:h,dx:x-s.items[h].x,dy:y-s.items[h].y,mv:0};draw()};
cv.onpointermove=e=>{if(!g)return;if(g.pan){ox=e.clientX-g.pan[0];oy=e.clientY-g.pan[1]}else{if(!g.mv){if(Math.abs(e.movementX)+Math.abs(e.movementY)<1)return;snap();g.mv=1}const [x,y]=pos(e),p=L.sheets[cur].items[g.n];p.x=+(x-g.dx).toFixed(2);p.y=+(y-g.dy).toFixed(2)}draw()};
cv.onpointerup=cv.onpointercancel=()=>{if(g?.mv)sync();g=null};cv.oncontextmenu=e=>e.preventDefault();cv.ondblclick=()=>{if(sel<0)fit()};
cv.addEventListener('wheel',e=>{if(!L)return;e.preventDefault();const r=cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,k=Math.max(.1,Math.min(30,Z*Math.exp(-e.deltaY/600)))/Z;ox=x-(x-ox)*k;oy=y-(y-oy)*k;Z*=k;draw()},{passive:false});
cv.onkeydown=e=>{if(!L||busy)return;const A=L.sheets[cur].items,p=A[sel];if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()=='z'){const u=undo.pop();if(u){JSON.parse(u).forEach((q,i)=>L.sheets[i].items=q);sel=-1;draw();sync()}e.preventDefault();return}
 if(!p||e.ctrlKey)return;const st=e.shiftKey?5:.5,mv={ArrowLeft:[-st,0],ArrowRight:[st,0],ArrowUp:[0,-st],ArrowDown:[0,st]}[e.key];
 if(mv){snap();p.x=+(p.x+mv[0]*(M[L.material].mirror&&$('vm').checked?-1:1)).toFixed(2);p.y=+(p.y+mv[1]).toFixed(2)}else if(e.key.toLowerCase()=='r'){snap();const b=bx(p);p.k=(p.k+(e.shiftKey?1/6:1))%4;if(Math.abs(p.k-Math.round(p.k))<1e-6)p.k=Math.round(p.k)%4;const c=bx(p);p.x+=(b[0]-c[0])/2;p.y+=(b[1]-c[1])/2}else if(e.key=='Delete'){snap();A.splice(sel,1);sel=-1}else return;e.preventDefault();L.sheets[cur].bad=[];draw();sync()};
for(const i of['vw','vm','vc'])$(i).onchange=draw;new ResizeObserver(()=>{L?fit():draw()}).observe($('stage'));

/* ---- đục lỗ: vị trí lưu theo tỉ lệ hình (0..1), đường kính và vành theo mm ---- */
const hk=i=>(i.free?`h${i.h_mm}~`:'')+(i.holes?.length?`${i.hd}/${i.hr}:`+i.holes.map(p=>p.join(',')).join(';'):'0');
const HO={it:null,p:[],s:-1,hand:false,A:null,k:1,ox:0,oy:0,drag:false},hc=$('hcv'),hx=hc.getContext('2d');
const hnum=(id,a,b,d)=>{const v=$(id).value;return v!==''&&isFinite(v)?Math.max(a,Math.min(b,+v)):d},hd=()=>hnum('h_d',1,50,3),hr=()=>hnum('h_r',0,20,0);
const r4=v=>+v.toFixed(4),inset=()=>Math.max(0,-S.offsets[U.mat]);
function solid(x,y){const A=HO.A,i=Math.round(x/HO.it.w_mm*A.width-.5),j=Math.round(y/HO.it.h_mm*A.height-.5);return i>=0&&j>=0&&i<A.width&&j<A.height&&A.data[(j*A.width+i)*4+3]>110}
/* ước lượng nhanh trên ảnh; lúc xếp sẽ kiểm tra lại bằng nét cắt thật */
function holeBad(n){const{it,p}=HO,x=p[n][0]*it.w_mm,y=p[n][1]*it.h_mm,R=hd()/2,r=hr(),q=(rad,f)=>{for(let a=0;a<32;a++)if(f(x+rad*Math.cos(a*Math.PI/16),y+rad*Math.sin(a*Math.PI/16)))return true;return false};
 for(let m=0;m<p.length;m++)if(m!=n&&Math.hypot(x-p[m][0]*it.w_mm,y-p[m][1]*it.h_mm)<hd()+.5)return'chồng lên lỗ khác';
 if(r>0)return solid(x,y)||q(R+r-inset()-.5,solid)?'':'vành không chạm vào hình';
 return!solid(x,y)||q(R+inset()+.5,(a,b)=>!solid(a,b))?'sát mép hoặc nằm ngoài hình':''}
/* chỗ đặt sẵn: chia đều theo chiều ngang, sát mép trên của hình */
function slot(n,N){const{it}=HO,m=hd()/2+inset()+2,x=N==1?it.w_mm/2:Math.max(m,it.w_mm*.08)+n*(it.w_mm-2*Math.max(m,it.w_mm*.08))/(N-1);let y=0;while(y<it.h_mm&&!solid(x,y))y+=.5;if(y>=it.h_mm)y=0;
 for(let t=y+m;t<it.h_mm;t+=.5){HO.p.push([x/it.w_mm,t/it.h_mm]);const b=holeBad(HO.p.length-1);HO.p.pop();if(!b){y=t;return[r4(x/it.w_mm),r4(y/it.h_mm)]}}return[r4(x/it.w_mm),r4(Math.min(it.h_mm,y+m)/it.h_mm)]}
function hdraw(){const{it,p,k,ox,oy,s}=HO,d=devicePixelRatio||1;hx.setTransform(d,0,0,d,0,0);hx.clearRect(0,0,hc.width,hc.height);hx.drawImage(img(it.id),ox,oy,it.w_mm*k,it.h_mm*k);const er=[];
 p.forEach((q,n)=>{const x=ox+q[0]*it.w_mm*k,y=oy+q[1]*it.h_mm*k,b=holeBad(n),c=b?'#d32020':n==s?'#1273d6':'#e0148c';if(b)er.push(`Lỗ ${n+1} ${b}.`);if(hr()>0){hx.beginPath();hx.arc(x,y,(hd()/2+hr())*k,0,7);hx.fillStyle='#ffffff99';hx.fill();hx.lineWidth=1.5;hx.strokeStyle=c;hx.stroke()}
  hx.beginPath();hx.arc(x,y,hd()/2*k,0,7);hx.fillStyle='#fff';hx.fill();hx.lineWidth=n==s?3:2;hx.strokeStyle=c;hx.stroke();hx.font='bold 13px "Segoe UI",sans-serif';hx.textBaseline='middle';const tx=x+hd()/2*k+hr()*k+5;hx.lineWidth=3;hx.strokeStyle='#fff';hx.strokeText(n+1,tx,y);hx.fillStyle=c;hx.fillText(n+1,tx,y)});
 $('h_n').value=p.length;$('h_sel').hidden=s<0;if(s>=0){$('h_i').textContent=`Lỗ ${s+1}`;for(const[i,v]of[['h_x',p[s][0]*it.w_mm],['h_y',p[s][1]*it.h_mm]])if(document.activeElement!=$(i))$(i).value=+v.toFixed(1)}
 $('h_msg').textContent=er.length?er.join(' ')+' Kéo lỗ vào trong hình, hoặc tăng vành quanh lỗ.':'';}
async function openHoles(it){const g=img(it.id);if(!g.complete||!g.naturalWidth)await new Promise(r=>{g.addEventListener('load',r,{once:true});g.addEventListener('error',r,{once:true})});if(!g.naturalWidth)return say('Không mở được hình này.',1);
 const c=el('canvas',{width:g.naturalWidth,height:g.naturalHeight}),x=c.getContext('2d');x.drawImage(g,0,0);Object.assign(HO,{it,p:(it.holes||[]).map(q=>[...q]),s:-1,hand:!!it.holes?.length,A:x.getImageData(0,0,c.width,c.height)});
 $('h_name').textContent=`${it.name} · cao ${fmt(it.h_mm)} × rộng ${fmt(it.w_mm)} mm`;$('h_d').value=it.hd||U.hd||3;$('h_r').value=it.hr??0;$('dho').showModal();
 const W=hc.parentElement.clientWidth,H=Math.min(420,innerHeight*.45),d=devicePixelRatio||1,pad=34;hc.width=W*d;hc.height=H*d;hc.style.width=W+'px';hc.style.height=H+'px';HO.k=Math.min((W-2*pad)/it.w_mm,(H-2*pad)/it.h_mm);HO.ox=(W-it.w_mm*HO.k)/2;HO.oy=(H-it.h_mm*HO.k)/2;hdraw()}
const hset=(n,x,y)=>{const{it}=HO,R=hr()>0?hd()/2+hr():0,c=(v,L)=>r4(Math.max(-R,Math.min(L+R,v))/L);HO.p[n]=[c(x,it.w_mm),c(y,it.h_mm)];HO.hand=true};
const hpos=e=>{const r=hc.getBoundingClientRect();return[(e.clientX-r.left-HO.ox)/HO.k,(e.clientY-r.top-HO.oy)/HO.k]};
hc.onpointerdown=e=>{if(e.button)return;e.preventDefault();hc.focus();const[x,y]=hpos(e),{it,p}=HO,n=p.findIndex(q=>Math.hypot(x-q[0]*it.w_mm,y-q[1]*it.h_mm)<=Math.max(hd()/2,10/HO.k));if(n<0){if(p.length>=50)return;p.push([0,0]);hset(p.length-1,x,y);HO.s=p.length-1}else HO.s=n;HO.drag=true;try{hc.setPointerCapture(e.pointerId)}catch{}hdraw()};
hc.onpointermove=e=>{if(!HO.drag||HO.s<0)return;if(!(e.buttons&1)&&e.isTrusted){HO.drag=false;return}hset(HO.s,...hpos(e));hdraw()};hc.onpointerup=hc.onpointercancel=()=>{HO.drag=false};
const hdel=()=>{if(HO.s<0)return;HO.p.splice(HO.s,1);HO.s=-1;hdraw()};$('h_del').onclick=hdel;$('h_clr').onclick=()=>{HO.p=[];HO.s=-1;HO.hand=false;hdraw()};
hc.onkeydown=e=>{const s=HO.s,m={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(s<0)return;if(e.key=='Delete')hdel();else if(m){const t=e.shiftKey?5:.5;hset(s,HO.p[s][0]*HO.it.w_mm+m[0]*t,HO.p[s][1]*HO.it.h_mm+m[1]*t);hdraw()}else return;e.preventDefault()};
$('h_n').onchange=()=>{const n=Math.round(hnum('h_n',0,50,HO.p.length));if(!HO.hand){HO.p=[];for(let i=0;i<n;i++)HO.p.push(slot(i,n))}else{HO.p.length=Math.min(HO.p.length,n);while(HO.p.length<n)HO.p.push(slot(HO.p.length,n))}HO.s=-1;hdraw()};
const reslot=()=>{if(!HO.hand&&HO.p.length){const n=HO.p.length;HO.p=[];for(let i=0;i<n;i++)HO.p.push(slot(i,n))}hdraw()};
for(const i of['h_d','h_r']){$(i).oninput=reslot;$(i).onchange=()=>{$(i).value=i=='h_d'?hd():hr();reslot()}}
for(const i of['h_x','h_y'])$(i).oninput=()=>{if(HO.s<0||$(i).value==='')return;const q=HO.p[HO.s];hset(HO.s,i=='h_x'?+$(i).value:q[0]*HO.it.w_mm,i=='h_y'?+$(i).value:q[1]*HO.it.h_mm);hdraw()};
$('h_ok').onclick=()=>{const{it,p}=HO;if(p.length){it.holes=p;it.hd=U.hd=hd();it.hr=hr()}else{delete it.holes;delete it.hd;delete it.hr}delete it.loop;$('dho').close();render();stale()};

/* ---- hộp thoại ---- */
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
const FL=['rotate','trim','tif_lzw','download'],dirRow=()=>{$('dirrow').hidden=!window.showDirectoryPicker||$('s_download').checked;$('dirname').textContent=DIR?.name||'chưa chọn, sẽ hỏi khi xuất'};$('s_download').onchange=dirRow;$('bdir').onclick=()=>pickDir().then(dirRow,e=>{if(e.name!='AbortError')alert(e.message)});
$('bset').onclick=()=>{const f=(l,id,v)=>el('label',{className:'f'},l,el('input',{type:'number',step:'any',id,value:v}));$('offs').replaceChildren(...Object.entries(M).map(([k,m])=>f(m.name,'o_'+k,S.offsets[k])));$('nens').replaceChildren(...Object.entries(M).map(([k,m])=>f(m.name,'n_'+k,S.nen[k])));$('nums').replaceChildren(...Object.entries(NUM).map(([k,l])=>f(l+' (mm)','s_'+k,S[k])));for(const k of FL)$('s_'+k).checked=S[k];dirRow();$('dset').showModal()};
const LIM={gap_mm:[0,50],print_gap_mm:[0,50],margin_mm:[0,50],smooth_mm:[0,5],join_mm:[0,30],min_hole_mm:[0,200]},cap=(v,a,b,d)=>v!==''&&isFinite(v)?Math.max(a,Math.min(b,+v)):d;
$('sok').onclick=()=>{const n={offsets:{},nen:{}};for(const k in M){n.offsets[k]=cap($('o_'+k).value,-10,10,S.offsets[k]);n.nen[k]=cap($('n_'+k).value,0,5,S.nen[k])}for(const k in NUM)n[k]=cap($('s_'+k).value,...LIM[k],S[k]);for(const k of FL)n[k]=$('s_'+k).checked;const old=JSON.stringify({...S,download:0,tif_lzw:0});S={...S,...n};try{localStorage.xepfile_set=JSON.stringify(S)}catch{}$('dset').close();mats();render();if(JSON.stringify({...S,download:0,tif_lzw:0})!=old)stale()};
$('bhis').onclick=()=>{let h=[];try{h=JSON.parse(localStorage.xepfile_his||'[]')}catch{}$('his').replaceChildren(...(h.length?h.map(x=>el('div',{className:'hi'},el('span',{className:'mut'},new Date(x.t).toLocaleDateString('vi-VN')),el('span',{},el('b',{},x.name),el('br'),el('span',{className:'mut'},x.dir)),el('span',{className:'mut'},x.tif+' file in'))):[el('p',{className:'mut'},'Chưa xuất file nào.')]));$('dhis').showModal()};
addEventListener('beforeunload',e=>{if(busy)e.preventDefault()});
(async()=>{if(!M[U.mat])U.mat='ply_trang';mats();render();draw();if(moved)say(moved);
 if(!window.OffscreenCanvas||!window.indexedDB)return say('Trình duyệt này không hỗ trợ. Hãy dùng Chrome hoặc Edge bản mới.',1);
 const free=!navigator.locks||await new Promise(r=>navigator.locks.request('xepfile',{ifAvailable:true},l=>{r(!!l);return l?new Promise(()=>{}):null}));
 if(!free)return say('Trang đang mở ở một tab khác. Hãy chỉ dùng một tab để danh sách hình không bị ghi đè.',1);
 try{const all=shown(),n=all.length,have=new Set(await run('prune',{keep:all.map(i=>i.id)})),ok=i=>have.has(i.id);for(const o of U.orders)o.items=o.items.filter(ok);if(have.size<new Set(all.map(i=>i.id)).size)say('Một số hình cũ không còn trong trình duyệt, hãy thêm lại.',1);render();DIR=await idb('readonly',s=>s.get('dir'))||null;navigator.storage?.persist?.()}catch(e){say(e.message||'Trình duyệt chặn lưu trữ.',1)}})();
