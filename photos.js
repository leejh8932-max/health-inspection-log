'use strict'
const $=id=>document.getElementById(id)
const ledger=JSON.parse(localStorage.getItem('safety-expense-ledger-v1')||'{"books":{}}')
const target=JSON.parse(sessionStorage.getItem('photoTarget')||'{}')

const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'})
const fields=['site','kind','place','purchase','caption','corner']
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const dateText=d=>d?"'"+d.slice(2).replaceAll('-','.'):''
const caption=r=>r.n+(r.s?'('+r.s+')':'')+' '+r.q+(r.u||'EA')
let db,album,index=0,version=0,drag=null
const current=()=>album.items[index]
const book=()=>ledger.books[$('month').value]||{}
const purchases=()=> (book().rows||[]).filter(r=>r.v===$('vendor').value)
const defaults=()=>({x:50,y:50,zoom:100})
function card(r,i){
 return {...defaults(),site:book().site||'',kind:'안전용품 반입',place:'현장 내',purchase:'',caption:r?caption(r):'',source:r?caption(r):'',corner:['tl','tr','br','br','br','br'][i%6]}
}
const signal=s=>$('status').textContent=s
function read(method,...args){
 return new Promise((ok,fail)=>{
  const req=db.transaction('albums').objectStore('albums')[method](...args)
  req.onsuccess=()=>ok(req.result)
  req.onerror=()=>fail(req.error)
 })
}
function save(){
 if(!album)return
 const data=album
 signal('저장 중…')
 const tx=db.transaction('albums','readwrite')
 tx.objectStore('albums').put(data,[data.month,data.vendor])
 tx.oncomplete=()=>{window.folderSave?.('photo',[data.month,data.vendor]);if(data===album)signal('✓ 자동 저장됨')}
 tx.onabort=()=>{signal('저장 실패 · 백업 필요');alert('사진대지를 저장하지 못했습니다. 백업 후 저장 공간을 확인하세요.')}
}
async function selectMonth(name=''){
 const m=$('month').value
 if(!m){$('month').value=album?.month||today.slice(0,7);return}
 const keys=await read('getAllKeys')
 if(m!==$('month').value)return
 const names=new Set([...(book().rows||[]).map(r=>r.v),...keys.filter(k=>k[0]===m).map(k=>k[1])])
 if(name)names.add(name)
 $('vendor').replaceChildren(...Array.from(names,x=>new Option(x,x)))
 if(name)$('vendor').value=name
 await selectVendor()
}
async function selectVendor(){
 const serial=++version,month=$('month').value,vendor=$('vendor').value
 album=null
 $('layout').style.display='none'
 $('blank').hidden=!!vendor
 for(const id of ['date','printBtn','backup','sync'])$(id).disabled=!vendor
 if(!vendor){sessionStorage.setItem('photoTarget',JSON.stringify({month,vendor})); signal('');$('sheets').replaceChildren();return}
 sessionStorage.setItem('photoTarget',JSON.stringify({month,vendor}))
 const saved=await read('get',[month,vendor])
 if(serial!==version)return
 album=saved||{month,vendor,date:book().date||(today.startsWith(month)?today:month+'-01'),items:purchases().map(card)}
 if(!album.items.length)album.items.push(card(null,0))
 $('layout').style.display=''
 $('date').value=album.date
 index=0
 signal(saved?'✓ 저장됨':'새 사진대지')
 render()
}
function line(label,text){
 return '<div class="line"><span>'+label+'</span><span>'+esc(text)+'</span></div>'
}
function content(el,item,i){
 const data=item&&!!(item.src||item.caption||item.purchase)
 const date=dateText(item?.purchase)
 const info=data&&item.corner!=='none'?'<div class="info '+item.corner+'">'+line('현 장 명',item.site)+line('구 분',item.kind)+line('위 치',item.place)+line('내 용',item.caption)+line('일 자',date)+'</div>':''
 el.innerHTML='<div class="frame">'+(item?.src?'<img draggable="false" alt="">':'<span class="hint">＋ 사진 '+(i+1)+'</span>')+info+'</div>'+line('구입일자',date)+line('사진내용',item?.caption)
 if(item?.src){el.querySelector('img').src=item.src;position(el,item)}
 fit(el)
}
function fit(el){
 el.querySelectorAll('.line span:nth-child(2)').forEach(s=>{
  s.style.fontSize=''
  if(!s.clientHeight)return
  let size=parseFloat(getComputedStyle(s).fontSize)
  for(let i=0;i<24&&(s.scrollHeight>s.clientHeight||s.scrollWidth>s.clientWidth);i++)s.style.fontSize=((size*=.93)*100/el.closest('.sheet').getBoundingClientRect().width)+'cqw'
 })
}
function position(el,item){
 const img=el.querySelector('img')
 if(!img)return
 const frame=img.parentElement.getBoundingClientRect(),ratio=frame.width/frame.height
 if(!ratio)return
 const scale=item.zoom
 img.style.width=Math.max(1,item.ratio/ratio)*scale+'%'
 img.style.height=Math.max(1,ratio/item.ratio)*scale+'%'
 img.style.left=item.x+'%'
 img.style.top=item.y+'%'
}
const cells=()=>Array.from(document.querySelectorAll('.cell'))
function render(){
 const count=Math.ceil(album.items.length/6)
 $('sheets').innerHTML=Array.from({length:count},(_,p)=>`<section class="sheet ${p?'later':''}">
 ${p?'':'<div class="title">('+Number(album.month.slice(-2))+'월)안전관리비 사용품목 사진대지</div><div class="date"></div>'}
 <div class="number">▣ 사진대지 ${p+1}</div><div class="grid">${Array.from({length:6},(_,j)=>'<div class="cell" tabindex="0" role="button" aria-label="사진 '+(6*p+j+1)+'"></div>').join('')}</div></section>`).join('')
 showDate()
 cells().forEach((el,i)=>{
  content(el,album.items[i],i)
  el.onpointerdown=e=>{
   if(e.button!==0)return
   select(i)
   el.focus({preventScroll:true})
   if(!current().src||!e.target.closest('.frame'))return
   const box=el.querySelector('.frame').getBoundingClientRect()
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,box,startX:current().x,startY:current().y}
   el.setPointerCapture(e.pointerId)
  }
  el.onpointermove=e=>{
   if(!drag||drag.id!==e.pointerId||index!==i)return
   const clamp=x=>Math.max(0,Math.min(100,x))
   current().x=clamp(drag.startX+(e.clientX-drag.x)*100/drag.box.width)
   current().y=clamp(drag.startY+(e.clientY-drag.y)*100/drag.box.height)
   position(el,current())
  }
  el.onlostpointercapture=()=>{if(drag){drag=null;save()}}
  el.ondblclick=()=>{select(i);$('file').click()}
  el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(i);$('file').click()}}
  el.ondragover=e=>e.preventDefault()
  el.ondrop=e=>{e.preventDefault();select(i);upload(e.dataTransfer.files[0])}
 })
 select(index)
}
function showDate(){
 document.querySelector('.date').textContent=album.date?'( '+album.date.slice(2).replaceAll('-','. ')+' )':''
}
function select(i){
 while(album.items.length<=i)album.items.push(card(null,album.items.length))
 index=i
 const page=Math.floor(i/6),pages=document.querySelectorAll('.sheet')
 pages.forEach((s,p)=>s.classList.toggle('shown',p===page))
 $('page').textContent=(page+1)+' / '+pages.length+' 페이지'
 $('prev').disabled=!page
 $('next').disabled=page===pages.length-1
 const item=current()
 cells().forEach((el,j)=>{
  el.classList.toggle('active',j===i)
  if(Math.floor(j/6)===page&&album.items[j]){position(el,album.items[j]);fit(el)}
 })
 $('heading').textContent='사진 '+(i+1)
 for(const id of fields)$(id).value=item[id]
 $('item').replaceChildren(new Option('직접 입력',''),...purchases().map(r=>new Option(caption(r),caption(r))))
 $('item').value=item.source||''
 controls()
}
function controls(){
 const item=current()
 $('zoom').value=item.zoom
 $('pct').textContent=item.zoom+'%'
 for(const id of ['zoom','center','contain','reset','clear'])$(id).disabled=!item.src
}
function refresh(){content(cells()[index],current(),index);controls();save()}
function adjust(values){
 Object.assign(current(),values)
 position(cells()[index],current());controls();save()
}
async function upload(file){
 if(!file||!album)return
 const item=current(),owner=album
 try{
  const bitmap=await createImageBitmap(file)
  const cv=document.createElement('canvas'),factor=Math.min(1,1800/Math.max(bitmap.width,bitmap.height))
  cv.width=Math.max(1,Math.round(bitmap.width*factor));cv.height=Math.max(1,Math.round(bitmap.height*factor))
  cv.getContext('2d').drawImage(bitmap,0,0,cv.width,cv.height);bitmap.close()
  if(owner!==album||!album.items.includes(item))return
  Object.assign(item,defaults(),{src:cv.toDataURL('image/jpeg',.91),ratio:cv.width/cv.height})
  content(cells()[album.items.indexOf(item)],item,album.items.indexOf(item));controls();save()
 }catch{alert('이미지를 읽지 못했습니다. JPG나 PNG 파일을 선택하세요.')}
}
$('month').onchange=()=>selectMonth()
$('vendor').onchange=selectVendor
$('create').onclick=async()=>{
 const name=prompt('거래업체명')?.trim()
 if(name){await selectMonth(name);save()}
}
$('date').onchange=()=>{album.date=$('date').value;showDate();save()}
$('prev').onclick=()=>select(index-6)
$('next').onclick=()=>select((Math.floor(index/6)+1)*6)
$('upload').onclick=()=>$('file').click()
$('file').onchange=e=>{upload(e.target.files[0]);e.target.value=''}
document.onpaste=e=>{
 const file=Array.from(e.clipboardData.files).find(x=>x.type.startsWith('image/'))
 if(file&&album){e.preventDefault();const i=cells().indexOf(e.target);if(i>=0)select(i);upload(file)}
}
$('zoom').oninput=e=>{current().zoom=+e.target.value;controls();position(cells()[index],current())}
$('zoom').onchange=save
$('reset').onclick=()=>adjust(defaults())
$('center').onclick=()=>adjust({x:50,y:50})
$('contain').onclick=()=>{
 const f=cells()[index].querySelector('.frame'),r=f.clientWidth/f.clientHeight/current().ratio
 adjust({x:50,y:50,zoom:Math.max(1,Math.floor(100*Math.min(r,1/r)))})
}
$('clear').onclick=()=>{if(confirm('사진만 삭제할까요?')){delete current().src;refresh()}}
$('save').onclick=save
$('remove').onclick=()=>{
 if(!confirm('이 칸의 사진과 내용을 삭제하고 다음 칸을 앞으로 옮길까요?'))return
 album.items.splice(index,1)
 if(!album.items.length)album.items.push(card(null,0))
 index=Math.min(index,album.items.length-1);render();save()
}
$('add').onclick=()=>{index=album.items.length;album.items.push(card(null,index));render();save()}
$('sync').onclick=()=>{
 const existing=album.items.map(x=>x.source)
 const added=[]
 for(const r of purchases()){
  const k=existing.indexOf(caption(r))
  if(k>=0)existing.splice(k,1)
  else added.push(r)
 }
 if(!added.length)return alert('새로 추가할 지출 품목이 없습니다.')
 if(!confirm(added.length+'개 품목을 뒤에 추가할까요?'))return
 index=album.items.length
 for(const r of added)album.items.push(card(r,album.items.length))
 render();save()
}
$('item').onchange=e=>{
 current().source=e.target.value
 if(current().source)$('caption').value=current().caption=current().source
 refresh()
}
for(const id of fields)$(id).oninput=e=>{
 current()[id]=e.target.value
 const el=cells()[index]
 content(el,current(),index);save()
}
function reflow(){if(album)cells().forEach((el,i)=>{if(album.items[i])position(el,album.items[i]);fit(el)})}
window.onresize=window.onbeforeprint=window.onafterprint=reflow
$('printBtn').onclick=async()=>{
 document.title=album.vendor+'_'+album.month+'_사진대지'
 await Promise.all(Array.from(document.images,img=>img.decode().catch(()=>{})))
 window.print()
}
$('backup').onclick=()=>{
 const a=document.createElement('a')
 a.download='사진대지_'+album.month+'_'+album.vendor+'.json'
 a.href=URL.createObjectURL(new Blob([JSON.stringify(album)],{type:'application/json'}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
$('restore').onclick=()=>$('json').click()
$('json').onchange=async e=>{
 try{
  const data=JSON.parse(await e.target.files[0].text())
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(data.month)||typeof data.vendor!=='string'||!data.vendor||typeof data.date!=='string'||!Array.isArray(data.items)||!data.items.length||
   !data.items.every(x=>fields.every(k=>typeof x[k]==='string')&&['tl','tr','bl','br','none'].includes(x.corner)&&[x.x,x.y,x.zoom].every(Number.isFinite)&&(!x.src||(/^data:image\/jpeg;base64,/.test(x.src)&&Number.isFinite(x.ratio)))))throw Error()
  if(!confirm(data.month+' '+data.vendor+' 사진대지를 복원할까요? 같은 달의 해당 업체 사진대지는 교체됩니다.'))return
  const tx=db.transaction('albums','readwrite')
  tx.objectStore('albums').put(data,[data.month,data.vendor])
  tx.oncomplete=()=>{window.folderSave?.('photo',[data.month,data.vendor]);$('month').value=data.month;selectMonth(data.vendor)}
  tx.onabort=()=>alert('복원 실패. 저장 공간을 확인하세요.')
 }catch{alert('사진대지 백업 파일을 확인하세요.')}
 e.target.value=''
}
$('month').value=target.month||ledger.month||today.slice(0,7)
$('layout').style.display='none'
const request=indexedDB.open('expense-photo-albums',1)
request.onupgradeneeded=()=>request.result.createObjectStore('albums')
request.onerror=()=>alert('이 브라우저에서 사진 저장소를 열 수 없습니다.')
request.onsuccess=()=>{db=request.result;selectMonth(target.vendor)}
