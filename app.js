const icons={shield:'M12 2L3 5v7q0 6 9 10 9-4 9-10V5Z M12 7v9 M8 11.5h8',clip:'M9 4H5v18h14V4h-4M9 2h6v5H9ZM8 13l3 3 5-6',pic:'M3 3h18v18H3ZM3 17l5-6 4 4 3-3 6 6M15 7h1v1h-1Z',save:'M3 3h14l4 4v14H3ZM8 3v6h8V3M8 21v-8h8v8',print:'M6 8V3h12v5M6 17H2V8h20v9h-4M6 14h12v8H6ZM17 11h1',down:'M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5',up:'M12 15V3M7 8l5-5 5 5M3 16v5h18v-5',set:'M3 7h6m4 0h8M3 17h10m4 0h4M9 5h4v4H9ZM13 15h4v4h-4Z',cal:'M3 5h18v16H3ZM7 3v4m10-4v4M3 10h18',people:'M12 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M1 21v-2q0-5 7-5t7 5v2M16 5q6 3 0 6m2 4q5 1 4 6',clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',copy:'M8 8h13v13H8ZM4 16H3V3h13v1',back:'M3 4v6h6M3 10a9 9 0 1 1 2 8M12 7v6l4 2'}
const icon=k=>'<svg viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>',esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),num=n=>n.toLocaleString('ko-KR'),days=()=>Object.keys(state.logs).sort().reverse(),dayName=k=>'일월화수목금토'[new Date(k+'T12:00').getDay()]+'요일'
document.querySelectorAll('i').forEach(i=>i.outerHTML=icon(i.dataset.i))
let state={logs:seed,base:['공사명을 설정하세요',0,0,0,0,10]},key,v,tab=0,db
const req=indexedDB.open('healthDiary',1)
req.onupgradeneeded=()=>req.result.createObjectStore('data')
req.onerror=()=>alert('브라우저 저장소를 열 수 없습니다.')
req.onsuccess=()=>{db=req.result;let r=db.transaction('data').objectStore('data').get('all');r.onsuccess=()=>{state=r.result||state;openDay(days()[0]||new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'}))}}
function save(explicit=false){
 const newRecord=!state.logs[key]
 state.logs[key]=v
 persist(explicit,newRecord)
}
function persist(explicit,updateHistory=true){
 let tx=db.transaction('data','readwrite');tx.objectStore('data').put(state,'all');tx.addEventListener('complete',()=>window.folderSave?.('health'))
 statusText.textContent='저장 중'
 tx.oncomplete=()=>statusText.textContent=explicit?'✓ 저장 완료':'✓ 자동 저장됨'
 tx.onabort=()=>alert('저장 실패. 데이터를 백업하고 저장 공간을 확인하세요.')
 if(updateHistory)historyList()
}
let calendarPage='',missingOnly=false
function showSelected(){calendarPage=key.slice(0,7);drawCalendar()}
function shiftPage(step){
 const d=new Date(calendarPage+'-01T00:00:00Z')
 d.setUTCMonth(d.getUTCMonth()+step)
 if(d.getUTCFullYear()<1||d.getUTCFullYear()>9999)return
 calendarPage=d.toISOString().slice(0,7)
 drawCalendar()
}
function drawCalendar(){
 const first=new Date(calendarPage+'-01T00:00:00Z')
 const start=first.getUTCDay()
 first.setUTCMonth(first.getUTCMonth()+1,0)
 monthLabel.textContent=first.getUTCFullYear()+'년 '+(first.getUTCMonth()+1)+'월'
 let html=Array.from('일월화수목금토',s=>'<span>'+s+'</span>').join('')
 for(let n=1;n<=first.getUTCDate();n++){
  const k=calendarPage+'-'+String(n).padStart(2,'0'),marked=!!state.logs[k]
  html+='<button style="grid-column:'+((start+n-1)%7+1)+'" aria-label="'+k+(marked?' 작성됨':'')+'" aria-pressed="'+(k===key)+'" class="'+(marked?'marked':'')+'" onclick="openDay(\''+k+'\')">'+n+'</button>'
 }
 calendar.innerHTML=html
}
function historyList(){
 if(!calendarPage)showSelected()
 else drawCalendar()
 list.innerHTML=days().map(k=>'<button class="'+(key===k?'active':'')+'" onclick="openDay(this.dataset.k)" data-k="'+esc(k)+'">'+icon('cal')+k.replaceAll('-','.')+'<span>'+dayName(k)[0]+'</span></button>').join('')}
function openDay(k){
 if(!k){date.value=key;return}
 calendarPage=k.slice(0,7);missingOnly=false
 date.value=key=k;weekday.textContent=dayName(k)
 v=state.logs[k]||{a:0,b:0,c:0,r:labels.map(()=>''),n:'',p:Array.from({length:4},()=>Array(6).fill(''))}
 statusText.textContent=state.logs[k]?'✓ 저장됨':'새 일지'
 site.textContent=state.base[0]
 for(let el of [a,b,c]){el.value=v[el.id];el.oninput=()=>{let old=v.a+v.b;v[el.id]=Math.max(0,Math.floor(+el.value));if(old!==v.a+v.b){v.r=v.r.map(s=>s.replace('근로자 '+old+'명','근로자 '+(v.a+v.b)+'명'));if(!tab)render(0)}stats();save()};el.onchange=()=>el.value=v[el.id]}
 historyList();stats();render(0)
}
function calculateTotals(logs){
 const totals=new Map()
 let [,total,d,h,acc,hours]=state.base
 for(let [k,l] of Object.entries(logs).sort(([x],[y])=>x.localeCompare(y))){
 let n=l.a+l.b;total+=n;d++;acc+=l.c;h=l.c?0:h+n*hours
 totals.set(k,[n,total,d,h,acc])
 }
 return totals
}
function stats(){
 const vals=calculateTotals({...state.logs,[key]:v}).get(key)
 const acc=vals[4]
 metrics.innerHTML=vals.slice(0,4).map((x,i)=>'<div class=metric><small>'+icon(['people','people','cal','clock'][i])+['금일 인원','누계 인원','작업 일수','무재해 달성'][i]+'</small><br><b>'+num(x)+'</b>'+['명','명','일','시간'][i]+'</div>').join('')
 weekday.title='누계 재해 '+acc+'건';return vals
}
const groups={0:['개인보호구',1],1:['건강관리',4],5:['유해화학 물질관리',5],10:['유해인자 작업관리',4],14:['위생관리 정리정돈',2],16:['비품관리',1],17:['보건표지판',1],18:['계절별 취약요인',2],20:['정리정돈',1],21:['추가위험사항',2]}
function render(t){
 tab=t;tab0.className=t?'':'on';tab1.className=t?'on':''
 if(t){for(const row of v.p)if(row[6]===undefined)row[6]=isGood(row)?"good":"pair";renderPhotos();return}
 content.innerHTML='<div class="row spread bar"><div><h2>점검 및 조치결과</h2> <b id=count></b> / 23 <progress max=23 id=completion></progress></div><div class=row><button id=missing onclick="missingOnly=!missingOnly;progress()">미작성만 보기</button><button onclick="previous()">'+icon('back')+' 이전 결과 불러오기</button><button onclick="copyAll()">'+icon('copy')+' 전체 복사</button><button style="color:#007c6a;background:#effbf8;border-color:#a5dfd4" onclick="bulk()">'+icon('clip')+' 일괄 붙여넣기</button></div></div><table><thead><tr><th style="width:15%;text-align:center">점검 항목</th><th style="width:34%">점검 내용</th><th>점검 및 조치결과</th></tr></thead><tbody>'+labels.map((s,i)=>'<tr>'+(groups[i]?'<td rowspan="'+groups[i][1]+'">'+groups[i][0]+'</td>':'')+'<td>'+s+'</td><td><textarea rows=2 aria-label="'+s+'" placeholder="결과 입력" onblur="if(missingOnly)setTimeout(()=>{if(!tab)progress()},100)" oninput="v.r['+i+']=this.value;save();progress()" onpaste="pasteRows(event,'+i+')">'+esc(v.r[i])+'</textarea></td></tr>').join('')+'</tbody></table><div class=bar><div class="row spread"><label for="notes">기타 사항</label><div class="row"><button onclick="toggleNote(this.textContent)">보건관리자 공석</button><button onclick="toggleNote(this.textContent)">현장 휴무</button></div></div><br><textarea id="notes" rows="3" oninput="v.n=this.value;syncHoliday();save()">'+esc(v.n)+'</textarea></div>'
 const notesBar=content.lastElementChild
 notesBar.classList.add('notesBar')
 content.querySelector('table').before(notesBar)
 progress();syncHoliday()
}
function hasResultDiagonal(v){
 return (v.n||'').split('\n').some(line=>['현장 휴무','보건관리자 공석'].includes(line.trim()))
}
function holidayLine(style){
 return `<svg aria-label="점검 및 조치결과 대각선" role="img" style="${style};stroke:black;stroke-width:1;stroke-linecap:butt"><line x1="0" y1="100%" x2="100%" y2="0"/></svg>`
}
function syncHoliday(){
 const notesSet=new Set((v.n||'').split('\n').map(line=>line.trim()))
 for(const button of content.querySelectorAll('.notesBar button')){
  button.setAttribute('aria-pressed',String(notesSet.has(button.textContent)))
 }
 const table=content.querySelector('table'),closed=hasResultDiagonal(v)
 if(table.classList.contains('holiday')===closed)return
 if(closed)missingOnly=false
 progress()
 table.classList.toggle('holiday',closed)
 const bar=content.querySelector('.bar')
 bar.querySelectorAll('button').forEach(button=>button.disabled=closed)
 bar.firstElementChild.hidden=closed
 if(closed){
  bar.insertAdjacentHTML('afterbegin','<strong>대각선 표시 중 · 입력한 결과는 보관되며 인쇄되지 않습니다.</strong>')
  table.rows[1].lastElementChild.insertAdjacentHTML('beforeend',holidayLine('position:absolute;inset:0 0 0 auto;width:51%;height:100%;pointer-events:none'))
 }else{
  bar.querySelector('strong').remove()
  bar.firstElementChild.hidden=false
  table.querySelector('svg').remove()
 }
}
function toggleNote(phrase){
 const field=document.getElementById('notes')
 const lines=field.value.split('\n')
 const remaining=lines.filter(line=>line.trim()!==phrase)
 field.value=remaining.length!==lines.length
  ?remaining.join('\n')
  :field.value+(field.value?'\n':'')+phrase
 field.scrollTop=field.scrollHeight
 v.n=field.value
 syncHoliday()
 save()
}
function progress(){
 const done=v.r.filter(s=>s.trim()).length
 count.textContent=done
 completion.value=done
 missing.textContent=missingOnly?'전체 보기':'미작성만 보기'
 missing.classList.toggle('selected',missingOnly)
 const table=content.querySelector('table')
 let group
 Array.from(table.tBodies[0].rows).forEach((row,i)=>{
  if(groups[i])group=groups[i][0]
  row.hidden=missingOnly&&!!v.r[i].trim()&&!row.contains(document.activeElement)
  if(missingOnly&&!row.querySelector('.category')){
   const cell=row.insertCell(0);cell.className='category';cell.textContent=group
  }
  if(!missingOnly)row.querySelector('.category')?.remove()
 })
 table.classList.toggle('filtered',missingOnly)
 const empty=content.querySelector('.allDone')
 const complete=missingOnly&&done===labels.length&&!table.contains(document.activeElement)
 if(complete&&!empty)table.insertAdjacentHTML('afterend','<div class="bar allDone">모든 항목을 작성했습니다.</div>')
 if(!complete)empty?.remove()
}
function isGood(row){
 return row[6]===undefined ? !!row[4]?.endsWith('상태 양호')&&!row[5]&&!row[1] : row[6]==='good'
}
const presetLabels=['업체명','공종명']
function presets(source=state){
 return presetLabels.map((_,k)=>{
  const list=source.presets?.[k]
  return Array.isArray(list)?list.filter(x=>typeof x==='string'&&x.trim()):[]
 })
}
function normalizePair(value){
 if(typeof value!=='string')return ''
 const parts=value.split('/').map(x=>x.trim())
 return parts.length>1&&parts.every(Boolean)?parts.join('/'):''
}
function savedPairs(){
 if(!Array.isArray(state.pairs)){
  const old=Object.values(state.logs).flatMap(log=>log.p.map(row=>row[3]))
  state.pairs=[...new Set([...old,...presets().flat()].map(normalizePair).filter(Boolean))]
 }
 return state.pairs
}
function nameFields(row,i){
 return `<div class="picker">
  <label for="pair-${i}">업체명/공종명</label>
  <div><input id="pair-${i}" placeholder="업체명/공종명" value="${esc(row[3])}" oninput="updatePair(${i},this.value)">
  <select aria-label="업체명/공종명 목록" onchange="chooseName(this,${i})">
   <option value="">목록</option>
   ${savedPairs().map((x,j)=>`<option value="${j}">${esc(x)}</option>`).join('')}
   <option value="manage">＋ 추가·삭제</option>
  </select></div></div>`
}
function updatePair(i,value){
 const row=v.p[i]
 row[3]=value
 const [company,...trade]=value.split('/')
 row[8]=company
 row[9]=trade.join('/')
 save()
}
function chooseName(select,i){
 const value=select.value
 select.value=''
 if(value==='manage')return manageNames()
 if(value==='')return
 const pair=savedPairs()[+value]
 document.getElementById('pair-'+i).value=pair
 updatePair(i,pair)
}
function manageNames(){
 const draft=[...savedPairs()]
 const old=presets()
 const suggestions=old.some(a=>a.length)?`<details><summary>기존 목록에서 조합하기</summary>
 ${old.map((a,k)=>`<div class="tags">${a.map((x,j)=>`<button type="button" data-kind="${k}" data-index="${j}">${esc(x)}</button>`).join('')}</div>`).join('')}</details>`:''
 show('업체·공종 목록 관리',`<small>업체명과 공종명을 / 로 구분해 한 항목으로 등록하세요. 목록에서 삭제해도 기존 일지는 유지됩니다.</small>
 <form class="names"><h3>업체명/공종명</h3>
 <div class="addName"><input aria-label="새 업체명/공종명" placeholder="업체명/공종명"><button>추가</button></div>
 <div class="tags" id="pairList"></div></form>${suggestions}`,()=>{
  if(input.value.trim()&&!add())return false
  state.pairs=draft
  persist(false)
  renderPhotos()
 })
 const form=modal.querySelector('form'),input=form.querySelector('input'),tags=form.querySelector('.tags')
 function draw(){
  tags.innerHTML=draft.map((x,j)=>`<button type="button" aria-label="${esc(x)} 삭제" data-index="${j}">${esc(x)} ×</button>`).join('')||'<small>등록된 항목이 없습니다.</small>'
 }
 function add(){
  const pair=normalizePair(input.value)
  if(!pair){
   input.setCustomValidity('업체명/공종명 형식으로 입력하세요.')
   input.reportValidity()
   return false
  }
  if(!draft.includes(pair))draft.push(pair)
  input.value='';draw();input.focus()
  return true
 }
 input.oninput=()=>input.setCustomValidity('')
 form.onsubmit=e=>{e.preventDefault();add()}
 tags.onclick=e=>{
  if(e.target.matches('button')){draft.splice(+e.target.dataset.index,1);draw()}
 }
 for(const btn of modal.querySelectorAll('[data-kind]'))btn.onclick=()=>{
  const k=+btn.dataset.kind,x=old[k][+btn.dataset.index]
  const [company,...trade]=input.value.split('/')
  input.value=normalizePair(x)||(k?company+'/'+x:x+'/'+trade.join('/'))
  input.setCustomValidity('');input.focus()
 }
 applyBtn.textContent='목록 저장'
 draw();input.focus()
}
function photoLayout(row,j){
 const a=row[10]?.[j]||{}
 const limit=(n,min,max,d)=>Number.isFinite(n)?Math.max(min,Math.min(max,n)):d
 return {x:limit(a.x,0,100,50),y:limit(a.y,0,100,50),zoom:limit(a.zoom,10,400,100),
  fill:typeof a.fill==='boolean'?a.fill:isGood(row)}
}
function frameStyle(a){
 return `--cx:${a.x}%;--cy:${a.y}%;--zoom:${a.zoom}%;`
}
function photoFrame(row,j,pos=''){
 const a=photoLayout(row,j)
 return `<span class="journalFrame" style="${pos}${frameStyle(a)}" data-fill="${a.fill}"><img draggable="false" alt="" onload="sizeJournalImage(this)" src="${esc(row[j])}"></span>`
}
function sizeJournalImage(img){
 if(!img.naturalWidth)return
 const wide=img.naturalWidth*135>img.naturalHeight*146
 const byHeight=wide===(img.parentElement.dataset.fill==='true')
 img.style.width=byHeight?'auto':'var(--zoom)'
 img.style.height=byHeight?'var(--zoom)':'auto'
}
function bindPhotoTools(tools){
 const j=Number(tools.dataset.photo),row=v.p[tools.dataset.row]
 const frame=tools.parentElement.querySelector('.journalFrame')
 const slider=tools.querySelector('input'),output=tools.querySelector('output')
 const a=photoLayout(row,j)
 function update(){
  frame.style.cssText=frameStyle(a)
  frame.dataset.fill=a.fill
  sizeJournalImage(frame.firstElementChild)
  slider.value=a.zoom
  output.value=a.zoom+'%'
  if(!row[10]||typeof row[10]!=='object')row[10]={}
  row[10][j]={...a}
 }
 slider.value=a.zoom
 output.value=a.zoom+'%'
 slider.oninput=()=>{a.zoom=Number(slider.value);update()}
 slider.onchange=()=>save()
 tools.onclick=e=>{
  const action=e.target.dataset.action
  if(!action)return
  a.x=a.y=50
  if(action!=='center'){
   a.zoom=100
   a.fill=action==='reset'?isGood(row):action==='fill'
  }
  update();save()
 }
 frame.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary)return
  frame.parentElement.focus({preventScroll:true})
  frame.setPointerCapture(e.pointerId)
  const {width,height}=frame.getBoundingClientRect(),{x,y}=a
  const clamp=n=>Math.max(0,Math.min(100,n))
  frame.onpointermove=m=>{
   if(m.pointerId!==e.pointerId)return
   a.x=clamp(x+100*(m.clientX-e.clientX)/width)
   a.y=clamp(y+100*(m.clientY-e.clientY)/height)
   update()
  }
  frame.onlostpointercapture=()=>{
   frame.onpointermove=null
   if(x!==a.x||y!==a.y)save()
  }
 }
}
function renderPhotos(){
 content.innerHTML='<div class="bar row spread"><button onclick="manageNames()">업체·공종 목록 관리</button><small>사진을 복사한 뒤 원하는 사진 칸을 클릭하고 Ctrl+V를 누르세요. Mac에서는 ⌘+V를 사용하세요.</small></div>'+v.p.map((row,i)=>{
  const good=isGood(row)
  return `<section class="entry">
   <div class="row spread"><b>사진 ${i+1}</b>
    <div class="row">${['조치 전·후','양호사진'].map((name,j)=>`<label><input type="radio" name="mode${i}" ${good===!!j?'checked':''} onchange="v.p[${i}][6]='${j?'good':'pair'}';save();renderPhotos()"> ${name}</label>`).join('')}</div>
   </div>
   <div class="photo">
    ${(good?['양호사진 1','양호사진 2']:['조치 전','조치 후']).map((name,col)=>{const j=good&&col===1?7:col; return `<div class="${good?'good-photo':''}">
     <button class="slot" aria-label="${i+1}번 ${name}" onpaste="pasteImage(event,${i},${j})" onclick="this.focus()">
     ${row[j]?photoFrame(row,j):icon('pic')}
     ${name} · Ctrl+V</button>
     ${row[j]?`<div class="photoTools" data-row="${i}" data-photo="${j}">
      <small>사진을 드래그해 위치 조절</small>
      <label>크기 <input type="range" min="10" max="400" aria-label="${i+1}번 ${name} 크기"><output></output></label>
      <button data-action="fit">전체 보기</button><button data-action="fill">칸 채우기</button>
      <button data-action="center">가운데</button><button data-action="reset">초기화</button>
     </div>`:''}
     <div class="row"><button onclick="this.nextElementSibling.click()">파일 선택</button>
     <input hidden type=file accept="image/*" onchange="putPhoto(this.files[0],${i},${j});this.value=''">
     ${row[j]?`<button onclick="v.p[${i}][${j}]='';delete v.p[${i}][10]?.[${j}];save();renderPhotos()">삭제</button>`:''}</div>
    </div>`}).join('')}
    <div>${['위치','업체/공종명',good?'양호사항':'조치 전','조치 후'].slice(0,good?3:4).map((label,j)=>j===1?nameFields(row,i):`<label>${label}<input value="${esc(row[j+2])}" oninput="v.p[${i}][${j+2}]=this.value;save()"></label>`).join('')}</div>
   </div></section>`
 }).join('')
 content.querySelectorAll(".photoTools").forEach(bindPhotoTools)
}
function pasteImage(event,i,j){
 event.preventDefault()
 const file=Array.from(event.clipboardData.files).find(f=>f.type.startsWith('image/'))
 if(file)putPhoto(file,i,j)
 else alert('이미지 파일이나 캡처한 사진을 복사해 주세요.')
}
async function putPhoto(file,i,j){
 if(!file)return
 const log=v
 try{
  const img=await createImageBitmap(file)
  const cv=document.createElement('canvas'),s=Math.min(1,950/Math.max(img.width,img.height))
  cv.width=Math.max(1,Math.round(img.width*s))
  cv.height=Math.max(1,Math.round(img.height*s))
  cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height)
  img.close()
  if(log!==v)return alert('날짜가 변경되어 사진을 등록하지 않았습니다.')
  delete log.p[i][10]?.[j]
  log.p[i][j]=cv.toDataURL('image/jpeg',.85)
  save()
  if(tab===1)renderPhotos()
 }catch{alert('사진을 등록하지 못했습니다. PNG 또는 JPG 파일로 다시 시도하세요.')}
}
function show(title,body,fn){modal.innerHTML='<h2>'+title+'</h2><br>'+body+'<br><div class="row spread"><button onclick="modal.close()">취소</button><button id=applyBtn class=green>확인</button></div>';modal.showModal();applyBtn.onclick=()=>{if(fn()!==false)modal.close()}}
function newDay(){show('일지 날짜 선택','<input type=date id=nextDate>',()=>{if(!nextDate.value)return false;openDay(nextDate.value)});nextDate.valueAsNumber=Date.parse(key)+86400000}
function previous(){let ks=days().filter(k=>k<key);if(!ks.length)return alert('이전 기록이 없습니다.');show('이전 결과 불러오기','현재 결과 23개를 선택한 날짜의 내용으로 교체합니다.<p><select id=prior>'+ks.map(k=>'<option>'+k+'</option>').join('')+'</select></p>',()=>{let l=state.logs[prior.value];v.r=l.r.map(s=>s.replace('근로자 '+(l.a+l.b)+'명','근로자 '+(v.a+v.b)+'명'));save();render(0)})}
function lines(s){return s.replace(/\r/g,'').replace(/\n$/,'').split('\n').map(x=>x.split('\t').pop())}
function pasteRows(e,i){let s=e.clipboardData.getData('text/plain');if(lines(s).length>1){e.preventDefault();bulk(s,i)}}
function bulk(s='',i=0){show('일괄 붙여넣기',(i+1)+'번부터 한 줄씩 순서대로 반영합니다. 여러 열은 마지막 열만 사용합니다. 빈 줄은 해당 칸을 비웁니다.<textarea rows=13 id=bulkResults>'+esc(s)+'</textarea>',()=>{let arr=lines(input.value);if(arr.length+i>23){alert('최대 '+(23-i)+'줄까지 가능합니다.');return false}v.r.splice(i,arr.length,...arr);save();render(0)});const input=modal.querySelector('#bulkResults');input.focus();return input}
async function copyAll(){let s=v.r.map(x=>x.replace(/\n/g,' ')).join('\n')+'\n';try{await navigator.clipboard.writeText(s);statusText.textContent='✓ 복사 완료'}catch{bulk(s).select()}}
function settings(){show('현장 설정','<small>첫 일지 직전 기준입니다. 모든 일지를 다시 계산합니다. 근로자가 0명이어도 일지 날짜마다 작업일을 하루씩 더하며 재해가 발생한 날 무재해 시간은 0으로 초기화됩니다.</small><p>'+['공사명','기초 누계 인원','기초 작업 일수','기초 무재해 시간','기초 재해 건수','1인당 하루 근로시간'].map((s,i)=>s+'<input '+(i?'type=number min=0':'')+' value="'+esc(state.base[i])+'">').join('')+'</p>',()=>{state.base=Array.from(modal.querySelectorAll('input'),(x,i)=>i?Math.max(0,+x.value):x.value);save();openDay(key)})}
function backup(){let link=document.createElement('a');link.href=URL.createObjectURL(new Blob([JSON.stringify(state)]));link.download='보건점검일지-'+key+'.json';link.click()}
restore.onchange=async()=>{try{let x=JSON.parse(await restore.files[0].text());if(x.base.length!==6||(!Object.keys(x.logs).length&&!presets(x).some(a=>a.length)&&!x.pairs?.length)||Object.entries(x.logs).some(([k,l])=>!/^\d{4}-\d\d-\d\d$/.test(k)||l.r.length!==23||l.p.length!==4))throw Error();if(confirm('현재 기록 전체를 백업으로 교체할까요?')){state=x;openDay(days()[0]||new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'}));persist(false)}}catch{alert('백업 파일을 확인하세요.')}restore.value=''}
function removeDay(){if(!state.logs[key])return openDay(days()[0]||new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'}));if(!confirm(key+' 기록을 삭제할까요?'))return;delete state.logs[key];let tx=db.transaction('data','readwrite');tx.objectStore('data').put(state,'all');tx.addEventListener('complete',()=>window.folderSave?.('health'));openDay(days()[0]||key)}
function selectPrintDays(){
 const dates=days()
 if(!dates.length)return alert('먼저 일지를 저장해 주세요.')
 const dlg=document.getElementById('batch')
 dlg.innerHTML=`<h2>여러 날짜 인쇄</h2>
 <p>기간 내 저장된 일지를 오래된 날짜부터 인쇄합니다.</p>
 <div class="row rangeFields"><label>시작일<input type="date" value="${dates.at(-1)}"></label>
 <label>종료일<input type="date" value="${dates[0]}"></label></div>
 <div class="row spread"><label><input type="checkbox" id="withPhotos" checked> 사진대지 포함</label>
 <output aria-live="polite"></output></div>
 <div class="row spread"><button onclick="batch.close()">취소</button><button class="green" id="seeDays">인쇄 미리보기</button></div>`
 const [start,end]=dlg.querySelectorAll('[type=date]')
 const photos=dlg.querySelector('#withPhotos'),see=dlg.querySelector('#seeDays')
 const selected=()=>dates.filter(k=>k>=start.value&&k<=end.value).reverse()
 function update(){
  const n=start.value&&end.value?selected().length:0
  see.disabled=!n
  dlg.querySelector('output').textContent=!start.value||!end.value?'기간을 입력하세요.':
   start.value>end.value?'시작일이 종료일보다 늦습니다.':
   n?n+'일 · '+n*(photos.checked?2:1)+'쪽':'기간 내 저장된 일지가 없습니다.'
 }
 dlg.oninput=update
 see.onclick=()=>{
  dlg.close()
  preview(selected(),photos.checked)
 }
 update()
 dlg.showModal()
}
function build(dates=[key],photos=true){
 const logs=dates.includes(key)?{...state.logs,[key]:v}:state.logs
 const totals=calculateTotals(logs)
 paper.innerHTML=`<header><b>A4 인쇄 · 실제 크기 100% · ${dates.length}일 / ${dates.length*(photos?2:1)}쪽</b><div class=row><label><input type=checkbox ${photos?'checked':''}>사진대지 포함</label><button onclick="closePaper()">닫기</button><button class=green onclick="window.print()">인쇄 / PDF 저장</button></div></header>`
 paper.querySelector('input').onchange=e=>preview(dates,e.target.checked)
 for(const k of dates)paper.insertAdjacentHTML('beforeend',dayPages(k,logs[k],totals.get(k),photos))
}
function dayPages(key,v,[n,total,d,h,acc],includePhotos){
 let html=''
 function box(x,y,w,height,s,size=10,align='flex-start',img=false,style=""){
 let pos='left:'+x/5.9532+'%;top:'+y/8.4192+'%;width:'+w/5.9532+'%;height:'+height/8.4192+'%;'
 html+=img?'<img style="'+pos+style+'" src="'+esc(s)+'">':'<div style="'+pos+style+';font-size:'+size+'pt;justify-content:'+align+'">'+esc(s)+'</div>'}
 function page(i){html+='<div class=page>';box(0,0,595.32,841.92,'form'+i+'.png',0,'',true)}
 page(0)
 // Match the original 1786 × 2526 form. Divide the signature area into three equal columns.
 html+=`<svg xmlns="http://www.w3.org/2000/svg" aria-label="결재란" viewBox="0 0 621 194" preserveAspectRatio="none"
   style="left:${1059.5/1786*100}%;top:${158/2526*100}%;width:${621/1786*100}%;height:${194/2526*100}%;stroke:none;overflow:visible">
   <rect width="621" height="194" fill="white"/>
   <rect width="621" height="60" fill="#d9d9d9"/>
   <path d="M0 0V194 M207 0V194 M414 0V194 M0 60H621 M0 194H621" stroke="#808080" stroke-width="3"/>
   <path d="M207 194L414 60" stroke="black" stroke-width="1.5" stroke-linecap="butt"/>
   <g fill="black" text-anchor="middle" font-size="27" font-family="Malgun Gothic, sans-serif">
     <text x="103.5" y="39">작　성</text>
     <text x="310.5" y="39">검　토</text>
     <text x="517.5" y="39">승　인</text>
   </g>
 </svg>`
 box(40,119,380,22,'공    사    명  :  '+state.base[0]);box(422,119,135,22,key.replace('-','년 ').replace('-','월 ')+'일  '+dayName(key),10,'flex-end')
 ;[v.a,v.b,n].forEach((s,i)=>box(87,167+i*20.2,45,18,s+'명',10,'flex-end'))
 ;[[138,87,num(total)+' 명'],[230,87,d+'일'],[322,90,num(h)+' 시간']].forEach(([x,w,s])=>box(x,167,w,58,s,10,'flex-end'))
 box(418,187,77,37,v.c,10,'center');box(499,187,60,37,acc,10,'center')
 if(hasResultDiagonal(v))html+=holidayLine(`left:${1059.5/1786*100}%;top:${746/2526*100}%;width:${621/1786*100}%;height:${1575/2526*100}%`)
 else v.r.forEach((s,i)=>box(355,Y[i]+1,202,Y[i+1]-Y[i]-2,s,7))
 box(139,776,418,39,v.n,9);html+='</div>'
 if(!includePhotos)return html
 page(1)
 v.p.forEach((r,i)=>{let y=126+i*140.2
 const good=isGood(r)
 // Keep the second satisfactory image separate from the after photo.
 const photos=[r[0],good?r[7]:r[1]]
 photos.forEach((src,col)=>{
  if(src)html+=photoFrame(r,good&&col===1?7:col,`left:${(53+col*151)/5.9532}%;top:${(y+1)/8.4192}%;width:${146/5.9532}%;height:${135/8.4192}%;`)
 })
 box(355,y,171,22,'■ 위치 : '+r[2],9);box(355,y+23,171,22,'■ 업체/공종명 : '+r[3],9)
 box(359,y+46,166,good?86:43,(good?'▷양호사항':'▷조치 前')+'\n - '+r[4],9)
 if(!good)box(359,y+90,166,43,'▷조치 後\n - '+r[5],9)
 })
 return html+'</div>'
}
function fit(){for(let e of paper.querySelectorAll('.page div')){let size=parseFloat(e.style.fontSize);while(size>2&&(e.scrollHeight>e.clientHeight||e.scrollWidth>e.clientWidth))e.style.fontSize=(size-=.25)+'pt'}}
function preview(dates,photos){build(dates,photos);paper.className='preview';paper.scrollTop=0;fit()}
function closePaper(){paper.className='';paper.replaceChildren()}
onbeforeprint=()=>{if(!paper.className)build();fit()}
onkeydown=e=>{if(e.key==='Escape')closePaper()}
for(let i of [0,1])new Image().src='form'+i+'.png'
