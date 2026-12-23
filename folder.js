(()=>{
 'use strict'
 const rootName='안전보건관리업무_자료',ledgerKey='safety-expense-ledger-v1'
 const msdsKey='msds-label-library-v1',msdsFile='MSDS_경고표지.json'
 const validRecord=window.validMsdsRecord=r=>r&&typeof r.name==='string'&&r.name.trim()&&typeof r.saved==='string'&&r.label&&['product','supplier','signal'].every(k=>typeof r.label[k]==='string')&&r.label.product.trim()&&['','위험','경고','해당 없음'].includes(r.label.signal)&&['H','P'].every(k=>Array.isArray(r.label[k])&&r.label[k].every(x=>typeof x==='string'))&&Array.isArray(r.label.icons)&&r.label.icons.every(n=>Number.isInteger(n)&&n>=0&&n<9)
 const validMsds=data=>data?.format===msdsKey&&Array.isArray(data.records)&&data.records.every(validRecord)&&new Set(data.records.map(r=>r.name)).size===data.records.length
 const home=!document.querySelector('main.ui,#metrics,#sheets,#msds')
 const box=document.createElement('div')
 box.id='folderPanel'
 const style=document.createElement('style')
 style.textContent=`
 #folderPanel{box-sizing:border-box;font:14px/1.6 system-ui,sans-serif;background:white;color:#163d35;border:1px solid #cddeda;border-radius:10px;padding:12px 16px;margin:12px 0;letter-spacing:normal}
 #folderPanel.home{max-width:1040px;width:90%;margin:0 auto 30px}
 #folderPanel .diskrow{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
 #folderPanel .diskPath{margin-top:10px;padding:8px 12px;background:#eef7f5;color:#126654;border-radius:7px;overflow-wrap:anywhere;font-size:13px}
 #folderPanel output{flex:1;min-width:145px;font-size:13px;overflow-wrap:anywhere}
 #folderPanel button{padding:7px 11px;border-radius:7px;font:600 13px system-ui,sans-serif;cursor:pointer;background:#eef7f5;color:#126654;border:1px solid #b9d9d2}
 #folderPanel button:disabled{opacity:.55}
 #folderPanel details{margin:10px 0 0;font-size:13px;color:#415c59}
 #folderPanel summary{cursor:pointer}
 #folderPanel [hidden],body.preview #folderPanel{display:none!important}
 @media print{#folderPanel{display:none!important}}`
 document.head.append(style)
 box.innerHTML=`<div class="diskrow"><strong>폴더 저장</strong><output role="status">확인 중…</output><button id="diskAuth" hidden>다시 연결</button><button id="diskCopy" hidden>지금 저장</button><button id="diskPick">폴더 선택</button><button id="diskOff" hidden>연결 해제</button></div>
 <div class="diskPath" hidden><strong>저장 폴더</strong>　<bdi></bdi></div>
 <details><summary>처음 설정하거나 자료를 복구할 때</summary>
 <p>업무 담당자만 읽고 쓸 수 있는 폴더를 선택하세요. 선택한 위치의 ‘안전보건관리업무_자료’에 일지, 장부, 업체별 사진대지, MSDS 경고표지 보관함이 암호화되지 않은 JSON으로 저장됩니다. 기존 브라우저 저장도 유지됩니다. MSDS 작성 중인 칸은 브라우저에만 저장되므로 폴더에 보관할 표지는 ‘현재 표지 저장’을 눌러 주세요.</p>
 <p>사이트 데이터가 지워졌다면 새 내용을 작성하기 전에 같은 폴더를 선택하세요. 브라우저에 자료가 없으면 복구할 수 있습니다. 이미 자료가 있으면 홈 화면의 백업 일괄 불러오기를 이용하세요. 한 번에 한 탭에서 작업하고, 폴더 저장 완료를 확인한 후 종료하세요.</p></details>`
 const el=id=>box.querySelector('#disk'+id),out=box.querySelector('output')
 const display=(msg,error=false)=>{out.textContent=msg;out.style.color=error?'#ae351b':'#276456'}
 const mount=document.querySelector('main')
 if(home){box.className='home';mount.after(box)}
 else if(document.querySelector('#metrics'))mount.querySelector('header').after(box)
 else mount.prepend(box)
 if(!window.showDirectoryPicker){display('폴더 선택을 지원하는 PC용 Edge에서 열어 주세요.',true);el('Pick').disabled=true;return}
 const connectDB=(name,store)=>new Promise((ok,fail)=>{
  const req=indexedDB.open(name)
  req.onupgradeneeded=()=>req.result.createObjectStore(store)
  req.onsuccess=()=>ok(req.result)
  req.onerror=()=>fail(req.error)
 })
 const config=connectDB('safetyFolderSettings','config')
 async function access(db,store,method,...args){
  const conn=await db
  return new Promise((ok,fail)=>{
   const tx=conn.transaction(store,method.startsWith('get')?'readonly':'readwrite')
   const req=tx.objectStore(store)[method](...args)
   tx.oncomplete=()=>ok(req.result)
   tx.onabort=()=>fail(tx.error)
  })
 }
 const conf=(method,...args)=>access(config,'config',method,...args)
 let healthDB,photoDB
 const diary=(...args)=>access(healthDB??=connectDB('healthDiary','data'),'data',...args)
 const albums=(...args)=>access(photoDB??=connectDB('expense-photo-albums','albums'),'albums',...args)
 const mode={mode:'readwrite'}
 const stamp=()=>new Date().toLocaleString('ko-KR')
 let busy=false,timer,queue=new Map(),failed=false
 const refreshButtons=name=>{
  const linked=!!name
  if(home){
   const path=box.querySelector('.diskPath')
   path.hidden=!linked
   path.querySelector('bdi').textContent=!linked?'':name===rootName?name:name+'  ›  '+rootName
  }
  el('Copy').hidden=el('Off').hidden=!linked
  el('Pick').hidden=linked
  el('Auth').hidden=true
 }
 async function ready(){
  const c=await conf('get','active')
  refreshButtons(c?.name)
  if(!c){display('브라우저에만 저장 중');return}
  if(await c.dir.queryPermission(mode)!=='granted'){
   el('Auth').hidden=false;display('폴더 권한 필요 · 브라우저에만 저장 중',true);return
  }
  display(c.pending?'저장 대기 중인 자료가 있습니다. 지금 저장을 눌러 주세요.':(home?'':c.name+' · ')+'마지막 저장 '+c.last,c.pending)
 }
 async function write(dir,name,value){
  const file=await dir.getFileHandle(name,{create:true})
  const data=new Blob([JSON.stringify(value)],{type:'application/json'})
  const stream=await file.createWritable()
  try{await stream.write(data);await stream.close()}catch(e){await stream.abort().catch(()=>{});throw e}
  if((await file.getFile()).size!==data.size)throw Error('저장 크기 불일치')
 }
 const photoName=k=>'사진대지_'+k[0]+'_'+encodeURIComponent(k[1]).replace(/(?:%[A-F0-9]{2})+/g,x=>decodeURIComponent(x).replace(/[\\/:*?"<>|%\x00-\x1f]/g,encodeURIComponent))+'.json'
 async function snapshot(dir,kind='all',key){
  if(kind==='all'||kind==='health'){
   const data=await diary('get','all')
   if(data)await write(dir,'보건점검일지.json',data)
  }
  if(kind==='all'||kind==='ledger'){
   const raw=localStorage.getItem(ledgerKey)
   if(raw)await write(dir,'관리비장부.json',JSON.parse(raw))
  }
  if(kind==='all'||kind==='msds'){
   const raw=localStorage.getItem(msdsKey)
   if(raw){
    const data={format:msdsKey,records:JSON.parse(raw)}
    if(!validMsds(data))throw Error('보관함 형식 오류')
    await write(dir,msdsFile,data)
   }
  }
  if(kind==='all'||kind==='photo'){
   for(const k of key?[key]:await albums('getAllKeys')){
    const data=await albums('get',k)
    if(data)await write(dir,photoName(k),data)
   }
  }
 }
 async function marker(dir){
  try{
   const file=await (await dir.getFileHandle('저장정보.json')).getFile()
   const m=JSON.parse(await file.text())
   if(m.format!=='safety-folder-1'||!m.id)throw Error()
   return m
  }catch(e){if(e.name==='NotFoundError')return null;throw e}
 }
 async function flush(){
  if(busy||!queue.size)return
  busy=true
  try{
   await navigator.locks.request('safety-folder-write',async()=>{
    const c=await conf('get','active')
    if(!c){queue.clear();return}
    const tasks=Array.from(queue.values());queue.clear()
    const all=tasks.some(([type])=>type==='all')
    const incomplete=c.pending
    c.pending=true;await conf('put',c,'active')
    if(await c.dir.queryPermission(mode)!=='granted'){el('Auth').hidden=false;throw Error('권한 필요')}
    if((await marker(c.dir))?.id!==c.id)throw Error('폴더 확인 필요')
    display('폴더에 저장 중…')
    if(all||incomplete)await snapshot(c.dir)
    else for(const args of tasks)await snapshot(c.dir,...args)
    c.pending=false;c.last=stamp()
    await write(c.dir,'저장정보.json',{format:'safety-folder-1',id:c.id,last:c.last})
    await conf('put',c,'active')
    failed=false;display('✓ 폴더 저장 완료 · '+c.last)
   })
  }catch(e){failed=true;display('폴더 저장 실패 · 연결과 권한 확인 후 지금 저장을 눌러 주세요.',true)}
  finally{busy=false;if(queue.size)flush()}
 }
 function schedule(type,key){
  queue.set(JSON.stringify([type,key]),[type,key])
  clearTimeout(timer)
  if(!el('Off').hidden)display('폴더 저장 대기 중…')
  timer=setTimeout(flush,type==='all'?0:600)
 }
 window.folderSave=schedule
 window.afterFolderSave=async go=>{
  if(!el('Off').hidden&&(busy||queue.size)){
   clearTimeout(timer)
   await flush()
   while(busy)await new Promise(resolve=>setTimeout(resolve,80))
   if(failed)return
  }
  go()
 }
 document.addEventListener('click',event=>{
  const link=event.target.closest('a[href]')
  if(!link||link.download||link.target||event.ctrlKey||event.metaKey||event.defaultPrevented||el('Off').hidden||(!queue.size&&!busy))return
  event.preventDefault()
  window.afterFolderSave(()=>location.assign(link.href))
 })
 window.addEventListener('beforeunload',e=>{
  if(busy||(!el('Off').hidden&&(queue.size||failed))){e.preventDefault();e.returnValue=''}
 })
 async function readJSON(dir,name){
  return JSON.parse(await (await (await dir.getFileHandle(name)).getFile()).text())
 }
 async function recover(dir,files){
  const h=files.includes('보건점검일지.json')?await readJSON(dir,'보건점검일지.json'):null
  const l=files.includes('관리비장부.json')?await readJSON(dir,'관리비장부.json'):null
  const photos=files.filter(n=>n.startsWith('사진대지_')&&n.endsWith('.json'))
  const msds=files.includes(msdsFile)?await readJSON(dir,msdsFile):null
  if(files.includes(msdsFile)&&!validMsds(msds))throw Error()
  const oldMsds=localStorage.getItem(msdsKey)
  if(msds&&oldMsds&&JSON.stringify(msds.records)!==oldMsds){
   alert('경고표지 보관함이 서로 다릅니다. 연결을 중단했습니다. 보관함을 먼저 내보낸 뒤 홈에서 복원하거나 새 폴더를 선택하세요.');return false
  }
  if(!h&&!l&&!photos.length&&!msds)return
  if(h&&(!Array.isArray(h.base)||h.base.length!==6||!h.logs||Object.entries(h.logs).some(([k,v])=>!/^\d{4}-\d\d-\d\d$/.test(k)||v.r.length!==23||v.p.length!==4)))throw Error()
  if(l&&(!l.books||!l.books[l.month]||Object.values(l.books).some(b=>!Array.isArray(b.rows))))throw Error()
  const oldH=await diary('get','all'),oldL=localStorage.getItem(ledgerKey)
  if((oldH&&h&&JSON.stringify(oldH)!==JSON.stringify(h))||(oldL&&l&&JSON.stringify(JSON.parse(oldL))!==JSON.stringify(l))){
   alert('브라우저와 폴더의 자료가 달라 연결을 중단했습니다. 홈 화면에서 필요한 파일을 일괄 복원하거나 새 폴더를 선택하세요.');return false
  }
  const missing=[]
  for(const file of photos){
   const a=await readJSON(dir,file)
   if(!/^\d{4}-\d{2}$/.test(a.month)||typeof a.vendor!=='string'||!Array.isArray(a.items)||!a.items.length||!a.vendor||!a.month||a.items.some(x=>(x.src&&!/^data:image\/jpeg;base64,/.test(x.src))||!['tl','tr','bl','br','none'].includes(x.corner)))throw Error()
   const old=await albums('get',[a.month,a.vendor])
   if(old&&JSON.stringify(old)!==JSON.stringify(a)){alert('업체 사진대지가 다릅니다. 덮어쓰지 않고 연결을 중단합니다.');return false}
   if(!old)missing.push(file)
  }
  if((msds&&!oldMsds)||(h&&!oldH)||(l&&!oldL)||missing.length){
   if(!confirm('선택한 폴더에서 브라우저에 없는 업무 자료를 복구할까요? 신뢰하는 본인의 폴더인지 확인하세요.'))return false
   if(msds&&!oldMsds)localStorage.setItem(msdsKey,JSON.stringify(msds.records))
   if(l&&!oldL)localStorage.setItem(ledgerKey,JSON.stringify(l))
   if(h&&!oldH)await diary('put',h,'all')
   for(const file of missing){const a=await readJSON(dir,file);await albums('put',a,[a.month,a.vendor])}
   return true
  }
 }
 el('Pick').onclick=async()=>{
  let reload=false
  try{
   const parent=await showDirectoryPicker(mode)
   if(!confirm('선택한 폴더에 일지·장부·사진·경고표지 보관함을 저장합니다. 이 폴더에 접근 가능한 사람도 자료를 볼 수 있습니다. 진행할까요?'))return
   busy=true;el('Pick').disabled=true
   display('폴더 확인 중…')
   const dir=parent.name===rootName?parent:await parent.getDirectoryHandle(rootName,{create:true})
   const files=[]
   for await(const name of dir.keys())files.push(name)
   const m=await marker(dir)
   if(!m&&files.length){alert('기존 파일 보호를 위해 비어 있는 다른 폴더를 선택해 주세요.');await ready();return}
   if(m){reload=await recover(dir,files);if(reload===false){await ready();return}}
   const id=m?.id||crypto.randomUUID()
   await write(dir,'저장정보.json',{format:'safety-folder-1',id,last:m?.last||''})
   if((await marker(dir)).id!==id)throw Error()
   await conf('put',{dir,id,name:parent.name,last:'',pending:true},'active')
   refreshButtons(parent.name);queue.set('all',['all'])
  }catch(e){if(e.name!=='AbortError')display('폴더 연결 실패 · 읽기·쓰기 권한과 파일을 확인하세요.',true)}
  finally{busy=false;el('Pick').disabled=false;if(queue.size)await flush()}
  if(reload&&!failed)location.reload()
 }
 el('Copy').onclick=()=>schedule('all')
 el('Auth').onclick=async()=>{
  try{
   const c=await conf('get','active')
   if(await c.dir.requestPermission(mode)==='granted'){el('Auth').hidden=true;schedule('all')}
   else display('권한이 거부되었습니다. 브라우저에만 저장됩니다.',true)
  }catch{display('권한 요청 실패 · Edge 사이트 권한을 확인하세요.',true)}
 }
 el('Off').onclick=async()=>{
  if(busy||queue.size)return alert('저장이 끝난 후 연결을 해제하세요.')
  if(confirm('폴더 자동 저장을 중단할까요? 기존 파일은 유지됩니다.')){
   await conf('delete','active');failed=false;await ready()
  }
 }
 if(home){
  const panel=document.createElement('div')
  panel.innerHTML=`<div class="diskrow" style="border-top:1px solid #dce8e6;margin-top:12px;padding-top:12px">
   <button id="diskImport">백업 일괄 불러오기</button>
   <input hidden type="file" multiple accept=".json" id="diskFiles">
   <output role="status">일지·관리비장부·업체별 사진대지·MSDS 보관함 JSON 파일을 Ctrl 또는 Shift로 여러 개 선택하세요.</output>
  </div>`
  box.querySelector('details').before(panel)
  const status=panel.querySelector('output')
  const files=el('Files')
  el('Import').onclick=()=>files.click()
  files.onchange=async()=>{
   const selected=Array.from(files.files)
   files.value=''
   if(!selected.length)return
   if(busy||queue.size)return alert('폴더 저장이 끝난 후 다시 시도하세요.')
   busy=true
   box.querySelectorAll('button').forEach(b=>b.disabled=true)
   try{
    await navigator.locks.request('safety-folder-write',async()=>{
     const linked=await conf('get','active')
     const photos=new Map(),books={}
     let h,month,msds
     for(const file of selected){
      status.textContent=file.name+' 확인 중…'
      let data
      try{data=JSON.parse((await file.text()).replace(/^\uFEFF/,''))}catch{}
      if(data?.format==='safety-folder-1')continue
      if(validMsds(data)){
       if(msds)throw Error('경고표지 보관함은 한 파일만 선택하세요.')
       msds=data.records
      }else if(validDiary(data)){
       if(h)throw Error('일지 백업은 최신 파일 한 개만 선택하세요.')
       h=data
      }else if(valid(data)){
       for(const [m,book] of Object.entries(data.books)){
        if(books[m])throw Error(m+' 장부가 중복됩니다. 한 버전만 선택하세요.')
        books[m]=book
       }
       month=data.month
      }else if(validPhoto(data)){
       const k=JSON.stringify([data.month,data.vendor])
       if(photos.has(k))throw Error(data.month+' '+data.vendor+' 사진대지가 중복됩니다.')
       photos.set(k,data)
      }else throw Error(file.name+' 파일의 형식을 확인하세요.')
     }
     if(!h&&!month&&!photos.size&&!msds)throw Error('복원할 업무 파일이 없습니다.')
     const oldMsds=msds&&localStorage.getItem(msdsKey)
     const oldH=h&&await diary('get','all')
     const raw=month&&localStorage.getItem(ledgerKey)
     const oldBooks=raw?JSON.parse(raw).books:{}
     const keys=new Set(photos.size?(await albums('getAllKeys')).map(k=>JSON.stringify(k)):[])
     const lines=['다른 업무 탭을 닫고 본인의 백업인지 확인하세요.']
     if(msds)lines.push('MSDS 경고표지 '+msds.length+'건 · '+(oldMsds?'기존 보관함 전체 교체 (추가만 하려면 내 경고표지에서 가져오기)':'보관함 복원'))
     if(h)lines.push('보건점검일지 '+Object.keys(h.logs).length+'일 · '+(oldH?'기존 일지와 설정 전체 교체':'설정 포함'))
     if(month)lines.push('관리비장부 '+Object.keys(books).length+'개월 · 같은 달 '+Object.keys(books).filter(m=>oldBooks[m]).length+'개월 교체')
     if(photos.size)lines.push('업체별 사진대지 '+photos.size+'건 · 같은 월·업체 '+[...photos.keys()].filter(k=>keys.has(k)).length+'건 교체')
     const summary=lines.slice(1).map(x=>x.split(" · ")[0]).join(" / ")
     if(linked)lines.push('연결된 폴더에도 변경 사항이 저장됩니다.')
     if(!confirm(lines.join('\n')+'\n\n불러올까요?')){status.textContent='불러오기를 취소했습니다.';return}
     status.textContent='자료를 저장하고 있습니다. 창을 닫지 마세요.'
     let wroteMsds=false,wroteDiary=false,wroteBooks=false
     try{
      if(msds){localStorage.setItem(msdsKey,JSON.stringify(msds));wroteMsds=true}
      if(month){
       localStorage.setItem(ledgerKey,JSON.stringify({month,books:{...oldBooks,...books}}))
       wroteBooks=true
      }
      if(h){await diary('put',h,'all');wroteDiary=true}
      if(photos.size)await writePhotos(await photoDB,photos)
     }catch{
      if(wroteMsds)oldMsds?localStorage.setItem(msdsKey,oldMsds):localStorage.removeItem(msdsKey)
      if(wroteBooks)raw?localStorage.setItem(ledgerKey,raw):localStorage.removeItem(ledgerKey)
      if(wroteDiary)await (oldH?diary('put',oldH,'all'):diary('delete','all'))
      throw Error('저장하지 못했습니다. 브라우저 저장 공간을 확인하세요.')
     }
     status.textContent='✓ 브라우저에 복원 완료 · '+summary
     if(linked){
      if(msds)schedule('msds')
      if(h)schedule('health')
      if(month)schedule('ledger')
      for(const a of photos.values())schedule('photo',[a.month,a.vendor])
     }
    })
   }catch(e){status.textContent='불러오기 중단 · '+e.message}
   finally{
    busy=false
    box.querySelectorAll('button').forEach(b=>b.disabled=false)
    if(queue.size)await flush()
   }
  }
 }
 function writePhotos(db,photos){
  return new Promise((resolve,reject)=>{
   const tx=db.transaction('albums','readwrite')
   tx.oncomplete=()=>resolve()
   tx.onabort=()=>reject(tx.error)
   try{for(const a of photos.values())tx.objectStore('albums').put(a,[a.month,a.vendor])}
   catch{tx.abort()}
  })
 }
 function validDiary(d){
  return Array.isArray(d?.base)&&d.base.length===6&&d.logs&&typeof d.logs==='object'&&!Array.isArray(d.logs)&&
   Object.entries(d.logs).every(([k,v])=>/^\d{4}-\d\d-\d\d$/.test(k)&&Array.isArray(v?.r)&&v.r.length===23&&Array.isArray(v.p)&&v.p.length===4&&v.p.every(Array.isArray))
 }
 function validPhoto(a){
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(a?.month)&&typeof a.vendor==='string'&&a.vendor&&typeof a.date==='string'&&
   Array.isArray(a.items)&&a.items.length&&a.items.every(x=>['site','kind','place','purchase','caption','corner'].every(k=>typeof x?.[k]==='string')&&
   ['tl','tr','bl','br','none'].includes(x.corner)&&[x.x,x.y,x.zoom].every(Number.isFinite)&&(!x.src||(/^data:image\/jpeg;base64,/.test(x.src)&&Number.isFinite(x.ratio))))
 }
 const supply=r=>Math.round(r.q*r.p)
function validReport(d){
 if(d===undefined)return true;
 return d&&['one','two'].every(k=>Array.isArray(d[k])&&d[k].length===9&&d[k].every(r=>Array.isArray(r)&&r.length===3&&r.every(Number.isSafeInteger)))&&[['meta',10],['notes',9]].every(([k,n])=>Array.isArray(d[k])&&d[k].length===n&&d[k].every(v=>typeof v==='string'))&&Array.isArray(d.extra)&&d.extra.every(r=>r&&['kind','date','n','u','v'].every(k=>typeof r[k]==='string')&&Number.isInteger(r.cat)&&r.cat>=0&&r.cat<=9&&Number.isFinite(r.q)&&r.q>0&&Number.isSafeInteger(r.p)&&r.p>=0&&Number.isSafeInteger(supply(r)));
}
function valid(a){return a&&a.books&&Object.hasOwn(a.books,a.month)&&Object.entries(a.books).every(([m,b])=>/^\d{4}-(0[1-9]|1[0-2])$/.test(m)&&b&&['site','company','signature','date'].every(k=>typeof b[k]==='string')&&validReport(b.report)&&Array.isArray(b.rows)&&b.rows.every(r=>r&&['v','n','s'].every(k=>typeof r[k]==='string')&&Number.isFinite(r.q)&&r.q>0&&Number.isSafeInteger(r.p)&&r.p>=0&&Number.isSafeInteger(r.t)&&r.t>=0&&Number.isSafeInteger(supply(r)+r.t)))}
 ready().catch(()=>display('폴더 설정을 확인할 수 없습니다.',true))
})()
