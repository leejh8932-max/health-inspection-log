
const $=s=>document.querySelector(s),main=$('main'),dlg=$('dialog'),key='safety-worker-exams-v1',tabs=['검진 현황','원청사','협력사','기초정보 설정','제외 명단'],types=['배치전','최초 특수','정기 특수','구분 미확인'],states=['전체','기한 경과','30일 이내','확인 필요','일정 여유','퇴사'],colors=['#214a77','#ba4040','#a75f00','#6850af','#00796d','#536577']
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll('>','&gt;')
const date=d=>d.toISOString().slice(0,10),today=date(new Date(Date.now()+32400000)),day=n=>date(new Date(Date.parse(today)+86400000*n))
const addedRisks=['야간작업','망간과그화합물','산화철','적외선','목분진']
function seed(){
 const firms=['우미건설','협력사'],jobs=['품질관리','장비기사','용접공','형틀공'],risks=['소음','진동','자외선','기타광물성분진','용접흄',...addedRisks]
 const defaults=[[0,2,3],[0,1],[0,2,4],[0,3]].map(a=>a.map(j=>risks[j]))
 const people=[]
 return {riskListVersion:1,firms,jobs,defaults,risks,people,months:[6,12],clinics:[]}
}
let db,tab=0,filter=0,firm='',query=''
try{db=JSON.parse(localStorage.getItem(key))}catch{}
db??=seed()
if(!db.riskListVersion){
 const known=new Set(db.risks.map(x=>x.replace(/\s/g,'')))
 db.risks.push(...addedRisks.filter(x=>!known.has(x)))
 db.riskListVersion=1
}
db.excluded??=[]
function groupFor(name){
 const clean=String(name||'').normalize('NFKC').replace(/\s+/g,'').replace(/^(?:주식회사|\(주\))|(?:주식회사|\(주\))$/g,'')
 return clean==='우미건설'||clean==='원청사'?1:2
}
function syncGroups(){
 db.firms=[...new Set(['우미건설',...db.firms.filter(x=>x!=='원청사')])]
 for(const p of [...db.people,...db.excluded]){
  if(p.firm==='원청사')p.firm='우미건설'
  if(p.firm)p.group=groupFor(p.firm)
 }
}
syncGroups()
function save(){syncGroups();try{localStorage.setItem(key,JSON.stringify(db))}catch{$('#storage').textContent='저장 실패 · 현재 화면에서만 유지됩니다'}dlg.close();render()}
const last=p=>p.history.filter(e=>e.type!==proof).at(-1)||{},active=p=>!p.end||p.end>today
const proof='이전 검진 · 면제 검토'
const rules=[
 ['N,N-디메틸아세트아미드|디메틸아세트아미드|디메틸포름아미드|N,N-디메틸포름아미드',1,6,6],
 ['벤젠',2,6,6],
 ['1,1,2,2-테트라클로로에탄|사염화탄소|아크릴로니트릴|염화비닐',3,6,6],
 ['석면|면 분진',12,12,12],
 ['광물성 분진|기타광물성분진|목재 분진|목분진|나무분진|소음|충격소음|소음 및 충격소음',12,24,12],
 ['진동|자외선|적외선|용접흄|망간과그화합물|망간 및 그 무기화합물|산화철|산화철 분진과 흄|야간작업|톨루엔|크실렌',6,12,12]
]
const normRisk=r=>r.normalize('NFKC').replace(/\s/g,'').toLowerCase()
const riskMap=new Map(rules.flatMap(row=>row[0].split('|').map(r=>[normRisk(r),row])))
function shiftMonths(d,m){
 const x=new Date(d),n=x.getUTCDate()
 x.setUTCDate(1);x.setUTCMonth(x.getUTCMonth()+m)
 x.setUTCDate(Math.min(n,new Date(Date.UTC(x.getUTCFullYear(),x.getUTCMonth()+1,0)).getUTCDate()))
 return date(x)
}
function hasRisk(e,r){return e.risks.some(x=>normRisk(x)===normRisk(r))}
function review(e,r,start){
 if(!hasRisk(e,r))return '인자 누락'
 const rule=riskMap.get(normRisk(r))
 if(!rule||!e.when)return '직접 확인'
 const limit=shiftMonths(e.when,rule[3])
 let status=!start?'배치일 필요':e.when>start?'배치 후 검진':start>=limit?'기간 경과':e.when===start?'당일 순서 확인':
 e.source==='다른 사업장'&&(!e.received||e.received>start||e.paper!=='확보')?'개인표 확인':
 e.source==='다른 사업장'&&e.received===start?'당일 제출 순서 확인':
 !e.kind||e.kind==='미확인'||e.verified!=='확인 완료'?'항목 확인 필요':'면제 검토 가능'
 return status+' · '+limit+' 전까지'
}
let schedules=new WeakMap()
function schedule(p){
 if(schedules.has(p))return schedules.get(p)
 const rows=p.risks.map(r=>{
  const rule=riskMap.get(normRisk(r))
  const exam=p.history.filter(e=>[types[1],types[2]].includes(e.type)&&e.when&&e.when>=p.start&&hasRisk(e,r)).at(-1)
  const base=exam?.when||p.start
  const months=rule?.[exam?2:1]
  const due=p.start&&months?shiftMonths(base,months):''
  return {r,due,label:!months?'주기 확인':!p.start?'배치일 필요':(exam?'정기':'최초')+' · '+base+' + '+months+'개월'}
 })
 const manual=last(p).next
 const next=[manual,...rows.map(x=>x.due)].filter(Boolean).sort()[0]
 const result={rows,next,manual}
 schedules.set(p,result)
 return result
}
function plan(p){
 const {rows,manual,next}=schedule(p)
 const evidence=p.history.filter(e=>e.type===proof)
 return `<div class="history plan"><b>특수검진 일정 · ${next||'확인 필요'}</b>
 <p>입사일 ${p.hire||'미입력'} · 실제 작업 배치일 ${p.start||'미입력'} · 최근 현장 기록의 입력 예정일 ${manual||'없음'}</p>
 ${(p.autoStart&&p.autoStart===p.start)||(p.autoHire&&p.autoHire===p.hire)?`<p style="color:#995407">${[p.autoHire&&p.autoHire===p.hire?'입사일':'',p.autoStart&&p.autoStart===p.start?'배치일':''].filter(Boolean).join(' · ')}은 배치전 검진일로 자동 입력됩니다. 실제 날짜와 다르면 수정하세요.</p>`:''}
 ${rows.map(({r,label,due})=>`<div class=row><b>${esc(r)}</b><small>${label}</small><i></i><b>${due||'–'}</b></div>`).join('')||'현재 작업 유해인자를 선택하세요.'}
 <p>대장에는 입력일과 계산일 중 빠른 날짜가 표시됩니다. 달력상 개월을 더한 참고일로, 해당 일자가 없으면 말일로 표시합니다. 현재 작업 인자별 배치일이 다르거나 주기 단축 대상이면 별도 확인하세요.</p>
 ${evidence.map(e=>`<hr><b>배치전 면제 검토 · ${e.when}</b><p>${esc(e.source)} · ${esc(e.kind)} · 접수 ${e.received||'–'} · 개인표 ${esc(e.paper)} · 본인 및 검사항목 ${esc(e.verified)}</p>${rows.map(({r})=>`<div class=row>${esc(r)}<i></i>${review(e,r,p.start)}</div>`).join('')}`).join('')}
 <small>면제 확정이나 법정 기한 판정용이 아닙니다. 업무 적합성과 사후관리 소견을 확인하세요.</small></div>`
}
function examStatus(p){
 if(!active(p))return 5
 const {next,rows}=schedule(p)
 if(next&&next<today)return 1
 if(next&&next<=day(30))return 2
 if(!next||!rows.length||rows.some(x=>!x.due)||last(p).type===types[3])return 3
 const covered=p.risks.every(r=>p.history.some(e=>{
  if(e.type===proof)return review(e,r,p.start).startsWith('면제 검토 가능')
  return hasRisk(e,r)&&(e.type===types[0]||([types[1],types[2]].includes(e.type)&&e.when>=p.start))
 }))
 return covered?4:3
}
const opt=(a,v)=>a.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('')
const button=(text,fn,c='')=>`<button type=button class="${c}" onclick="${fn}">${text}</button>`
function go(t,f=0,u=''){tab=t;filter=f;firm=u;query='';render()}
const paths=['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M16 3q7 4 0 8M18 15q5 1 4 6','M12 3 2 21h20ZM12 9v5m0 3v1','M3 5h18v16H3zM7 2v6m10-6v6M3 11h18M7 15h4','M12 2a10 10 0 1 0 .01 0M9 9a3 3 0 1 1 4 3q-1 0-1 2m0 3v1']
function table(head,rows){return `<div class=scroll><table><thead><tr>${head.split('|').map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows||'<tr><td colspan=10>해당하는 근로자가 없습니다.</td></tr>'}</tbody></table></div>`}
function render(){
 schedules=new WeakMap()
 $('nav').innerHTML=tabs.map((x,i)=>button(x,`go(${i})`,tab===i?'active':'')).join('')
 if(tab===4)return excludedPage()
 const all=db.people.filter(active),num=(a,n)=>a.filter(p=>examStatus(p)===n).length
 main.innerHTML=`<div class=row><h1>${['근로자건강검진(미완성)','원청사 관리대장 · 우미건설','협력사 관리대장','기초정보 설정'][tab]}</h1><i></i>${tab===3?button('테스트 데이터 초기화','resetDemo()'):button('MyKosha 엑셀','roster()')+(tab!==1?button('협력사 일괄 등록','bulk()'):'')+button('＋ 근로자 등록','edit()','primary')}</div>`
 if(tab===3)return settings()
 if(!tab)main.innerHTML+=`<p>${today.replaceAll('-','. ')} 기준　·　재직자만 집계</p><div class=grid>${['관리 대상',...states.slice(1,4)].map((x,i)=>`<button class=card style="--c:${colors[i]}" onclick="choose(${i})"><div class=row>${x}<svg viewBox="0 0 24 24" fill=none stroke=currentColor stroke-width=2 stroke-linejoin=round stroke-linecap=round><path d="${paths[i]}"/></svg></div><strong>${i?num(all,i):all.length}</strong> 명</button>`).join('')}</div>
 <article><section><h2>업체별 검진 현황</h2><i></i><small>업체를 선택하면 아래 명단에 표시됩니다</small></section>${table('업체명|구분|재직자|일정 여유|30일 이내|기한 경과|확인 필요|현장 검진일 등록률',db.firms.map((x,i)=>{const a=all.filter(p=>p.firm===x),rate=Math.round(a.filter(p=>last(p).when).length*100/a.length);return !a.length?'':`<tr onclick="choose(0,${i})"><td>${button(esc(x),'')}</td><td>${[...new Set(a.map(p=>tabs[p.group]))].join(' · ')}</td><td>${a.length}명</td>${[4,2,1,3].map(n=>`<td style="color:${colors[n]}">${num(a,n)||'–'}</td>`).join('')}<td><div class=row><div class=meter><b style="width:${rate}%"></b></div>${rate}%</div></td></tr>`}).join(''))}</article>`
 main.innerHTML+=`<article id=list><section><h2>근로자 명단 <small id=count></small></h2><small class="editHint">행 클릭 · 기본정보와 인자별 일정 확인　｜　검진 추가 → 이전 검진 · 면제 검토</small><i></i>${button('명단 인쇄','print()')}</section><section class=filters style="padding-top:0"><input id=q placeholder="성명 · 직종 · 전화번호 검색" value="${esc(query)}" oninput="query=this.value;rows()"><select aria-label="업체" onchange="firm=this.selectedIndex?this.value:'';rows()">${opt(['전체 업체',...db.firms.filter(x=>!tab||groupFor(x)===tab)],firm)}</select><select aria-label="상태" onchange="filter=this.selectedIndex;rows()">${opt(['재직자 전체',...states.slice(1)],filter?states[filter]:'')}</select>${button('필터 초기화','go(tab)')}</section><div id=rows></div></article><footer>가상 자료로만 테스트하세요. 차기 관리일은 인자별 계산일과 최근 입력 예정일 중 빠른 날짜이며 법정 기한 판정용이 아닙니다.</footer>`
 rows()
}
function choose(n,i){go(0,n,db.firms[i]);$('#list').scrollIntoView({behavior:'smooth'})}
function rows(){
 schedules=new WeakMap()
 const a=db.people.filter(p=>(!tab||p.group===tab)&&(!firm||p.firm===firm)&&(filter?examStatus(p)===filter:active(p))&&[p.name,p.job,p.phone||'',...p.risks].join(' ').includes(query.trim())).sort((a,b)=>examStatus(a)-examStatus(b)||(schedule(a).next||'').localeCompare(schedule(b).next||''))
 $('#count').textContent=a.length+'명'
 $('#rows').innerHTML=table('성명|소속|직종|유해인자|최근 현장 검진|검진일|차기 관리일|상태',a.map(p=>`<tr id="worker-${p.id}" class="workerRow" onclick="edit(${p.id})"><td><button class="workerName" type="button" title="기본정보 수정">${esc(p.name)}</button></td><td>${esc(p.firm)}</td><td>${esc(p.job)}</td><td title="${esc(p.risks.join(', '))}">${esc(p.risks[0]||'–')}${p.risks.length>1?' 외 '+(p.risks.length-1):''}</td><td>${esc(last(p).type||'–')}${button('＋ 검진 추가',`event.stopPropagation();exam(${p.id})`,'addExam')}</td><td>${last(p).when||'–'}</td><td>${schedule(p).next||'–'}${p.history.some(e=>e.type===proof)?'<br><small>면제 검토 자료</small>':''}</td><td><em style="--c:${colors[examStatus(p)]}">${states[examStatus(p)]}</em></td></tr>`).join(''))
}


function form(title,html,fn,submit='저장'){
 dlg.innerHTML=`<form><div class=row><h2>${esc(title)}</h2><i></i>${button('닫기','dlg.close()')}</div>${html}${fn?`<div class=actions><button class=primary>${submit}</button></div>`:''}</form>`
 dlg.querySelector('form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);fn?.(Object.fromEntries(f),f.getAll('risk'))}
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
}
const field=(n,l,v='',type='text',attrs='')=>`<label>${l}<input name="${n}" type="${type}" value="${esc(v)}" ${attrs}></label>`
const select=(n,l,a,v,attrs='')=>`<label>${l}<select name="${n}" ${attrs}>${opt(a,v)}</select></label>`
const checks=a=>`<div class=wide><label>유해인자 · 복수 선택</label><div class="checks row">${db.risks.map(x=>`<label><input type=checkbox name=risk value="${esc(x)}" ${a.includes(x)?'checked':''}>${esc(x)}</label>`).join('')}</div></div>`
const get=id=>db.people.find(p=>p.id===id)
function detail(id){
 const p=get(id)
 form(p.name,`<p>${esc([tabs[p.group],p.firm,p.job].join(' · '))}</p><div class=history>${esc(p.risks.join(', ')||'유해인자 미등록')}<p>본인 전화번호 ${esc(p.phone||"–")}　명단일 ${esc(p.listed||"–")}</p><p>입사 ${p.hire||'–'}　배치 ${p.start||'–'}　퇴사 ${p.end||'–'}</p></div><div class=row>${button('기본정보 수정',`edit(${id})`)}${button('명단에서 제외',`archivePerson(${id})`,'danger')}<i></i>${button('＋ 검진 추가',`exam(${id})`,'primary')}</div>${plan(p)}<hr><b>검진 이력 · ${p.history.length}회</b>${p.history.map((e,i)=>`<div class=history><div class=row><b>${e.when}　${e.type}</b><i></i>${button('수정',`exam(${id},${i})`)}${button('삭제',`deleteExam(${id},${i})`,'danger')}</div><p>${esc([e.clinic,e.risks.join(', '),e.grade,e.note].filter(Boolean).join(' · '))}</p>${e.type===proof?'면제 검토 자료':'입력 예정일　'+(e.next||'없음')}</div>`).reverse().join('')||'<p>등록된 검진이 없습니다.</p>'}`)
}
function common(p,bulkOnly=false){
 return select('firm','소속 업체',bulkOnly?db.firms.filter(x=>groupFor(x)===2):db.firms,p.firm,"onchange=\"if(this.form.elements.group)this.form.elements.group.value=tabs[groupFor(this.value)]\"")+select('job','직종',db.jobs,p.job,`onchange="setRisks(this.selectedIndex,this.form)"`)+checks(p.risks)
}
function setRisks(j,scope=dlg){scope.querySelectorAll('[name=risk]').forEach(x=>x.checked=db.defaults[j].includes(x.value))}
function fresh(){return {group:tab||1,firm:firm||db.firms.find(x=>groupFor(x)===(tab===2?2:1)),job:db.jobs[0],risks:db.defaults[0],history:[]}}
document.head.insertAdjacentHTML('beforeend',`<style>
.plan{white-space:normal;line-height:1.6}.plan .row{border-top:1px solid #d4e3e6;padding:6px 0}.plan p{margin:8px 0;font-size:13px}.plan small{color:#455a70}#evidence{background:#eff8f6;padding:14px;border-radius:10px}.listToggle{display:flex;align-items:center;gap:10px;flex:1;border:none;padding:8px 0;font-weight:700;font-size:18px}
.listToggle::before{content:'';width:7px;height:7px;border:solid #00776c;border-width:0 2px 2px 0;transform:rotate(-45deg);margin:0 6px 0 3px}
.listToggle[aria-expanded=true]::before{transform:rotate(45deg)}
.listToggle span{background:#e6f4f2;color:#006b61;font-size:13px;border-radius:16px;padding:3px 10px}
#rows .workerRow{cursor:pointer}
#rows .workerRow:hover,#rows .workerRow:has(+ #inlineWorker){background:#edf8f6}
#rows .examHistory{margin-left:8px;text-decoration:underline;text-underline-offset:3px;font-size:13px}
#rows .addExam{margin-left:9px;padding:4px 9px;font-size:12px;border:1px solid #b6d6d1;background:#eff9f7;border-radius:6px}
#rows .addExam:hover{background:#d9efeb}
#inlineWorker td{padding:0;background:#f2f8f8;white-space:normal;border-block:1px solid #9bcfc6}
#inlineWorker form{position:sticky;left:0;padding:18px 22px;max-width:100%;box-sizing:border-box}
#inlineWorker .fields{grid-template-columns:repeat(3,minmax(0,1fr))}
#inlineWorker .wide{grid-row:4}
#inlineWorker button{padding:9px 19px;border:1px solid #bcced8;background:white}
#inlineWorker button.primary{background:#00776c;color:white;border-color:#00776c}
#inlineWorker p{font-size:13px;color:#51697c}
@media(max-width:700px){#inlineWorker .fields{grid-template-columns:repeat(2,minmax(0,1fr))}#inlineWorker .wide{grid-row:auto}}
@media print{#inlineWorker,.addExam,.editHint{display:none!important}}
</style>`)
function guardWorkerEdit(e){
 const row=$('#inlineWorker')
 if(!row?.dataset.dirty||row.contains(e.target)||(e.target.closest('.workerRow')&&!e.target.closest('.addExam'))||e.type==='click'&&e.target.closest('.filters input,.filters select'))return
 if(!e.target.closest('button,nav a,header a,.filters input,.filters select,tr[onclick]'))return
 if(confirm('저장하지 않은 근로자 정보 수정을 취소하고 이동할까요?'))row.remove()
 else{
  e.preventDefault();e.stopPropagation()
  if(e.target.id==='q')e.target.value=query
  if(e.target.matches('[aria-label="업체"]')){if(firm)e.target.value=firm;else e.target.selectedIndex=0}
  if(e.target.matches('[aria-label="상태"]'))e.target.selectedIndex=filter
 }
}
document.addEventListener('click',guardWorkerEdit,true)
document.addEventListener('change',e=>{if(e.target.matches('#list .filters select'))guardWorkerEdit(e)},true)
document.addEventListener('input',e=>{if(e.target.id==='q')guardWorkerEdit(e)},true)
window.addEventListener('beforeunload',e=>{
 if($('#inlineWorker')?.dataset.dirty){e.preventDefault();e.returnValue=true}
})
function workerEditor(id,title,html,submit){
 if(id==null)return form(title,html,submit)
 dlg.close()
 const anchor=$('#worker-'+id),box=$('#rows .scroll')
 if(!anchor)return
 const old=$('#inlineWorker')
 if(old?.previousElementSibling===anchor)return
 if(old?.dataset.dirty&&!confirm('작성 중인 변경사항을 취소하고 다른 근로자를 수정할까요?'))return
 old?.remove()
 const row=anchor.parentNode.insertRow(anchor.sectionRowIndex+1)
 row.id='inlineWorker'
 const cell=row.insertCell()
 cell.colSpan=anchor.cells.length
 cell.innerHTML=`<form aria-label="근로자 정보 수정"><b>${esc(get(id).name)} · 기본정보 수정</b>${html}<div id=editPlan>${plan(get(id))}</div><div class=actions><button type=button class=examHistory>검진 이력</button><i></i><button type=button class=cancelEdit>취소</button><button class=primary>저장</button></div></form>`
 const f=cell.firstElementChild
 f.style.width=box.clientWidth+'px'
 const cancel=()=>{row.remove();anchor.querySelector('.workerName').focus({preventScroll:true})}
 function preview(){
  const data=new FormData(f)
  $('#editPlan').innerHTML=plan({...get(id),hire:data.get('hire'),start:data.get('start'),risks:data.getAll('risk')})
 }
 f.oninput=()=>{row.dataset.dirty='1';preview()}
 f.onchange=preview
 f.querySelector('.cancelEdit').onclick=cancel
 f.querySelector('.examHistory').onclick=()=>{
  if(row.dataset.dirty&&!confirm('작성 중인 변경사항을 취소하고 검진 이력을 열까요?'))return
  row.remove()
  detail(id)
 }
 f.onkeydown=e=>{if(e.key==='Escape'&&!e.isComposing)cancel()}
 f.onsubmit=e=>{
  e.preventDefault()
  const data=new FormData(f),top=anchor.getBoundingClientRect().top,left=box.scrollLeft
  submit(Object.fromEntries(data),data.getAll('risk'))
  if(row.isConnected)return
  $('#rows .scroll').scrollLeft=left
  const current=$('#worker-'+id)
  if(current){
   window.scrollBy(0,current.getBoundingClientRect().top-top)
   current.querySelector('.workerName').focus({preventScroll:true})
  }
 }
 f.elements.name.focus({preventScroll:true})
 f.scrollIntoView({block:'nearest',inline:'nearest'})
}
function edit(id){
 if(id==null&&tab===2&&!db.firms.some(x=>groupFor(x)===2))return alert('기초정보 설정에서 협력사를 추가하세요.')
 const p=get(id)||fresh()
 workerEditor(id,id==null?'근로자 등록':'근로자 정보 수정',`<div class=fields>${field('name','성명',p.name,'text','required maxlength=40')}${select('group','관리 구분',tabs.slice(1,3),tabs[groupFor(p.firm)],'disabled')}${field('phone','본인 전화번호',p.phone,'tel','maxlength=20')}${field('listed','명단일',p.listed,'date')}${common(p)}${field('hire','입사일',p.hire,'date')}${field('start','실제 작업 배치일',p.start,'date')}${field('end','퇴사일',p.end,'date')}</div><p>명단에 없는 업체와 직종은 기초정보 설정에서 추가하세요. 가명으로 등록하세요. 직종을 바꾸면 기본 유해인자가 선택됩니다.</p>`,(v,risks)=>{
  if(!v.name.trim()||v.end&&v.hire>v.end)return alert('성명과 입퇴사일을 확인하세요.')
  if(id==null && db.excluded.some(x=>matches(x,v)))return alert('제외 명단에서 먼저 해제하거나 복원하세요.')
  if(id==null && db.people.some(x=>matches(x,v)))return alert('성명과 전화번호가 같은 근로자가 이미 등록되어 있습니다.')
  if(id==null){p.id=Date.now();db.people.push(p)}
  if(id!=null&&p.firm!==v.firm)p.manualFirm=true
  if(v.start!==p.start)delete p.autoStart
  if(v.hire!==p.hire)delete p.autoHire
  Object.assign(p,v,{group:groupFor(v.firm),risks,name:v.name.trim()});save();if(id==null)detail(p.id)
 })
}
function dates(e,required='required'){
 const opts=required?[...types,proof]:types
 return select('type','검진 구분',opts,e.type)+field('when','검진 실시일',e.when,'date',required+' max='+today)+(required?field('workStart','실제 작업 배치일 · 기본정보 연동','','date'):'')+field('next','직접 지정 예정일 (선택)',e.next,'date')+`<small class=wide>유해인자별 자동 산정 · 첫 배치전 검진을 저장하면 비어 있는 입사일과 배치일에 검진일이 입력됩니다. 타 사업장 서류는 ‘이전 검진 · 면제 검토’로 별도 등록하세요.</small>`
}
function evidenceFields(e){
 return `<div id=evidence class=wide hidden><b>배치전건강진단 면제 검토</b><p>위 실시일에는 이전 검진일을 입력하고 아래에는 결과표에서 확인한 인자만 체크하세요. 인자마다 검사항목 충족 여부가 다르면 별도 기록으로 등록하세요.</p><div class=fields>
 ${select('source','검진 사업장',['다른 사업장','해당 사업장'],e.source)}
 ${select('kind','이전 검진 종류',['미확인','배치전','특수','수시','임시','기타 건강진단'],e.kind)}
 ${field('received','개인표 접수일',e.received,'date','max='+today)}
 ${select('paper','건강진단개인표 원본 또는 사본',['미확인','확보'],e.paper)}
 ${select('verified','본인 · 동일 인자 · 필수 항목',['미확인','확인 완료'],e.verified)}
 </div><small>특수·수시·임시는 배치전 1차 항목, 기타 건강진단은 1·2차 항목을 확인하세요. 해당 사업장은 개인표 제출 확인을 생략합니다.</small></div>`
}
function initialDates(p,v){
 if(v.type!==types[0]||!v.when||p.preDatesSet||p.history.some(e=>e.type===types[0]))return {}
 const dates={preDatesSet:true}
 if(!p.hire)dates.hire=dates.autoHire=v.when
 if(!p.start)dates.start=dates.autoStart=v.when
 return dates
}
function examDates(p,v){
 const dates=initialDates(p,v)
 if(dlg.querySelector('[name=workStart]').dataset.manual){
  dates.start=v.workStart
  dates.autoStart=null
 }
 return dates
}
function setupPlan(p,index){
 const f=dlg.querySelector('form'),c=f.elements,section=$('#evidence')
 c.workStart.oninput=c.workStart.onchange=()=>{c.workStart.dataset.manual='1'}
 function refresh(){
  const isProof=c.type.value===proof
  section.hidden=!isProof
  section.querySelectorAll('input,select').forEach(x=>x.disabled=!isProof)
  c.next.disabled=isProof
  c.next.parentElement.hidden=isProof
  const data=new FormData(f),v={...Object.fromEntries(data),risks:data.getAll('risk')}
  const dates=examDates(p,v)
  if(!c.workStart.dataset.manual)c.workStart.value=dates.start||p.start||''
  const history=p.history.filter((_,i)=>i!==index)
  if(v.when)history.push(v)
  history.sort((a,b)=>a.when.localeCompare(b.when))
  $('#previewPlan').innerHTML=plan({...p,...dates,history})
 }
 c.type.onchange=()=>{
  if(c.type.value===proof){
   if(index==null)c.when.value=''
   f.querySelectorAll('[name=risk]').forEach(x=>x.checked=false)
  }
 }
 f.oninput=refresh
 f.onchange=refresh
 refresh()
}
function deleteExam(id,index){
 const person=get(id),record=person?.history[index]
 if(!record)return
 const label=[record.when,record.type,record.clinic].filter(Boolean).join(' · ')
 if(!confirm(`${person.name} 님의 검진 기록 한 건을 삭제할까요?\n${label}\n\n삭제하면 되돌릴 수 없습니다.`))return
 person.history.splice(index,1)
 try{localStorage.setItem(key,JSON.stringify(db))}
 catch{
  person.history.splice(index,0,record)
  alert('저장에 실패해 검진 기록을 삭제하지 않았습니다.')
  return
 }
 dlg.close()
 render()
 detail(id)
}
function exam(id,index){
 const p=get(id),e=p.history[index]||{type:p.history.some(x=>[types[1],types[2]].includes(x.type)&&x.when>=(p.start||""))?types[2]:p.history.length?types[1]:types[0],when:today,risks:p.risks}
 form(p.name+' · 검진 기록',`<div class=fields>${dates(e)}${evidenceFields(e)}${checks(e.risks)}<div class=wide id=previewPlan></div>${select('clinic','검진기관',['',...db.clinics],e.clinic)}${field('grade','건강관리구분 (선택)',e.grade,'text','placeholder="예시 A, C1"')}${field('note','비고',e.note)}</div>`,(v,risks)=>{
 if(v.type===proof&&!risks.length)return alert('결과표의 유해인자를 선택하세요.')
 if(v.received&&v.received<v.when)return alert('접수일은 검진 실시일보다 빠를 수 없습니다.')
 if(v.next&&v.next<=v.when)return alert('차기일은 검진일 이후로 설정하세요.')
 const dates=examDates(p,v)
 delete v.workStart
 if(p.end&&dates.start>p.end)return alert('배치일이 퇴사일보다 늦습니다. 날짜를 확인하세요.')
 if(p.end&&v.when>p.end&&dates.hire)return alert('검진일이 퇴사일보다 늦습니다. 날짜를 확인하세요.')
 Object.assign(p,dates)
 p.history[index??p.history.length]={...v,risks};p.history.sort((a,b)=>a.when.localeCompare(b.when));save();detail(id)
 })
 setupPlan(p,index)
}
function bulk(){
 if(!db.firms.some(x=>groupFor(x)===2))return alert('기초정보 설정에서 협력사를 추가하세요.')
 form('협력사 일괄 등록',`<div class=fields>${common({...fresh(),firm:firm&&groupFor(firm)===2?firm:db.firms.find(x=>groupFor(x)===2)},true)}${dates({type:types[3]},'')}<label class=wide>엑셀에서 성명 한 열 또는 성명 · 직종 두 열 복사<textarea name=names required rows=5 placeholder="가상 A&#10;가상 B"></textarea></label></div><p>같은 업체의 신규 근로자만 등록합니다. 직종을 생략하면 위의 공통 설정을 사용합니다. 다른 직종은 해당 직종의 기본 유해인자가 적용됩니다.</p>`,(v,risks)=>{
 let seen=new Set(),add=[]
 for(const line of v.names.split(/\r?\n/)){
 if(!line.trim())continue
 let [name,job,extra]=line.split('\t').map(x=>x.trim())
 if(name==='성명')continue
 job||=v.job
 if(!name||extra!==undefined||!db.jobs.includes(job))return alert('열 개수와 직종을 확인하세요. 기초정보에 등록된 직종만 사용할 수 있습니다.')
 if(db.excluded.some(p=>p.name===name&&p.firm===v.firm))return alert('같은 이름과 업체가 제외 명단에 있습니다. 제외 명단을 확인하세요.')
 if(seen.has(name)||db.people.some(p=>p.firm===v.firm&&p.name===name))return alert(name+' · 같은 업체에 중복된 이름이 있습니다. 동명이인은 개별 등록하세요.')
 seen.add(name)
 const r=job===v.job?risks:db.defaults[db.jobs.indexOf(job)]
 add.push({...initialDates({history:[]},v),name,firm:v.firm,group:2,job,risks:r,history:v.when?[{when:v.when,type:v.type,next:v.next,risks:r}]:[]})
 }
 if(!add.length||v.next&&(!v.when||v.next<=v.when))return alert('명단과 검진 날짜를 확인하세요.')
 if(confirm(v.firm+' · '+add.length+'명 등록할까요?\\n'.replace('\\n','\n')+add.map(p=>p.name+' / '+p.job).join('\n'))){
 const start=Date.now();add.forEach((p,i)=>db.people.push({...p,id:start+i}));tab=2;query='';firm=v.firm;filter=0;save()
 }
 },'명단 확인 후 등록')
}
const openLists=new Set()
function toggleList(btn,k){
 const expanded=!openLists.has(k)
 if(expanded)openLists.add(k)
 else openLists.delete(k)
 btn.setAttribute('aria-expanded',String(expanded))
 document.getElementById('list-'+k).hidden=!expanded
}
function settings(){
 main.innerHTML+=`<article class=pad><h2>유해인자별 검진 일정</h2><p>배치 후 최초는 실제 배치일, 정기는 해당 인자의 현장 특수검진일, 면제 검토는 이전 검진 실시일 기준입니다. 단위는 개월입니다.</p>${table('인자 예시|최초|정기|면제 검토',rules.map(([names,a,b,c])=>`<tr><td style="white-space:normal">${names.split('|').join(' · ')}</td><td>${a}</td><td>${b}</td><td>${c} 미만</td></tr>`).join(''))}<p>미등록 명칭은 직접 확인하세요. <a href="https://www.law.go.kr/LSW/lsLinkCommonInfo.do?lspttninfSeq=154555&chrClsCd=010202" target="_blank" rel="noopener">제203조</a> · <a href="https://www.law.go.kr/LSW/flDownload.do?bylClsCd=110201&flSeq=172368349" target="_blank" rel="noopener">별표 23</a></p><details><summary>기존 공통 주기 보관값 · 자동 산정에 미사용</summary><form class=fields id=cycles>${db.months.map((x,i)=>field('m'+i,i?'정기 검진 간격 (개월)':'최초 검진까지 (개월)',x,'number','required min=1 max=120')).join('')}<button class=primary>주기 저장</button></form></details></article>`
 $('#cycles').onsubmit=e=>{e.preventDefault();db.months=[...new FormData(e.target).values()].map(Number);save();alert('주기를 저장했습니다.')}
 ;['firms','jobs','risks','clinics'].forEach((k,i)=>{
 const title=['업체','직종','유해인자','검진기관'][i]
 main.insertAdjacentHTML('beforeend',`<article class=pad><div class=row><button class=listToggle type=button aria-expanded="${openLists.has(k)}" aria-controls="list-${k}" onclick="toggleList(this,'${k}')">${title}<span>${db[k].length}개</span></button>${button('＋ 추가',`addItem('${k}','${title}')`)}</div><div id="list-${k}" ${openLists.has(k)?'':'hidden'}>${db[k].map((x,j)=>`<hr><div class=row><b>${esc(x)}</b>${i===1?`<small>${esc(db.defaults[j].join(', '))}</small><i></i>${button('기본 인자',`defaultsFor(${j})`)}`:'<i></i>'}${button('삭제',`removeItem('${k}',${j})`)}</div>`).join('')}</div></article>`)
 })
}
function defaultsFor(j){form(db.jobs[j],checks(db.defaults[j]),(_,r)=>{db.defaults[j]=r;save()})}
function addItem(k,title){form(title+' 추가',field('x',title+'명','','text','required maxlength=40'),v=>{let x=v.x.trim();if(!x||db[k].includes(x))return alert('이름을 확인하세요.');openLists.add(k);db[k].push(x);if(k==='jobs')db.defaults.push([]);save()})}
function removeItem(k,j){
 const x=db[k][j]
 if(k==='firms'&&x==='우미건설')return alert('우미건설은 고정 원청사입니다.')
 if(db[k].length===1||[...db.people,...db.excluded.filter(x=>x.archived)].some(p=>[p.firm,p.job,...p.risks,...p.history.flatMap(e=>[e.clinic,...e.risks])].includes(x))||db.defaults.flat().includes(x))return alert('사용 중이거나 마지막 항목은 유지됩니다.')
 if(confirm(x+' 삭제할까요?')){db[k].splice(j,1);if(k==='jobs')db.defaults.splice(j,1);save()}
}
function resetDemo(){if(confirm('이 검진 대장의 제외 명단과 입력한 내용을 모두 지우고 가상 자료로 되돌릴까요?')){db=seed();db.excluded=[];save()}}
render()


function readRoster(bytes){
 const invalid=()=>{throw Error('양식을 확인하세요. MyKoshaData 엑셀 원본의 첫 시트와 열 제목이 필요합니다.')}
 let size=0
 const files=fflate.unzipSync(bytes,{filter:f=>{
 if(!/^xl\/(worksheets\/sheet1|sharedStrings|workbook)\.xml$/.test(f.name))return false
 if((size+=f.originalSize)>16000000)invalid()
 return true
 }})
 function xml(path){
 const file=files['xl/'+path+'.xml']
 if(!file)invalid()
 const doc=new DOMParser().parseFromString(fflate.strFromU8(file),'application/xml')
 if(doc.querySelector('parsererror'))invalid()
 return doc
 }
 const strings=files['xl/sharedStrings.xml']?[...xml('sharedStrings').querySelectorAll('si')]:[]
 let header=false
 const list=[]
 for(const row of xml('worksheets/sheet1').querySelectorAll('sheetData row')){
 const read=k=>{
 const cell=row.querySelector('c[r="'+k+row.getAttribute('r')+'"]')
 if(!cell)return ''
 const v=cell.querySelector('v')?.textContent||''
 return (cell.getAttribute('t')==='s'?strings[Number(v)]?.textContent||'':cell.querySelector('is')?.textContent||v).trim()
 }
 if(row.getAttribute('r')==='1'){
 header=['휴대전화번호','성명','아이디','작업근무지'].every((h,i)=>read('BDEF'[i]).replace(/\s/g,'')===h)
 if(!header)invalid()
 continue
 }
 if(+row.getAttribute('r')<3)continue
 const name=read('D'),uid=read('E').replace(/^-$/,''),phone=read('B'),firm=read('F')||'소속 미확인'
 if(!name&&!uid)continue
 if(!name||(!uid&&digits(phone).length<8)||name.length>100)invalid()
 list.push({name,uid,phone,firm})
 }
 if(!header||!list.length||list.length>5000)invalid()
 return list
}

const digits=x=>String(x||'').replace(/\D/g,'')
const cleanName=name=>name.normalize('NFKC').replace(/\s/g,'').toLowerCase()
function identity(p){
 const name=cleanName(p.name),phone=digits(p.phone)
 return name&&phone.length>=8?JSON.stringify([name,phone]):null
}
function matches(a,b){
 const pair=identity(a)
 return Boolean((pair&&pair===identity(b))||(a.uid&&a.uid===b.uid))
}
function archivePerson(id){
 const p=get(id)
 if(!p.uid&&!(p.phone||'').replace(/\D/g,'').match(/^\d{8,}$/))return alert('재등록을 막으려면 먼저 기본정보에 본인 전화번호를 입력하세요.')
 if(!confirm(`${p.name} 님을 명단에서 제외할까요? 검진 이력은 보관하며 제외 명단에서 복원할 수 있습니다.`))return
 db.excluded.push({...p,archived:true,reason:'',removed:today})
 db.people=db.people.filter(x=>x.id!==id)
 save()
}
function excludedPage(){
 main.innerHTML=`<div class=row><h1>제외 명단</h1><i></i>${button('MyKosha 엑셀','roster()')}</div><p>성명과 본인 전화번호가 모두 같으면 제외합니다. 두 정보가 달라도 MyKosha 아이디가 같으면 제외합니다.</p><article><section><h2>제외 중 · ${db.excluded.length}명</h2><i></i><input id=findEx placeholder="성명 · 업체 검색"></section><div id=exRows></div></article><footer>등록 전 제외를 해제하면 다음 엑셀에서 다시 선택할 수 있습니다. 대장에서 제외한 사람은 복원 즉시 기존 검진 이력과 함께 돌아옵니다.</footer>`
 function draw(){
 const q=$('#findEx').value.trim()
 $('#exRows').innerHTML=table('성명|업체|전화번호 끝자리|제외일|제외 사유|관리',db.excluded.map((p,i)=>[p.name,p.firm].join(' ').includes(q)?`<tr><td>${esc(p.name)}</td><td>${esc(p.firm)}</td><td>${esc(p.phone?.slice(-4))}</td><td>${p.removed}</td><td>${esc(p.reason||'–')}</td><td>${button('수정',`changeEx(${i})`)}　${button(p.archived?'대장 복원':'제외 해제',`releaseEx(${i})`)}</td></tr>`:'').join(''))
 }
 $('#findEx').oninput=draw;draw()
}
function changeEx(i){
 const p=db.excluded[i]
 form('제외 정보 수정',`<p>${esc(p.name)} · ${esc(p.firm)}</p><div class=fields>${field('reason','제외 사유',p.reason,'text','maxlength=80')}${field('name','성명',p.name,'text','required')}${field('phone','본인 전화번호',p.phone,'tel')}${p.uid?field('uid','보조 기준 · MyKosha 아이디',p.uid,'text','required'):''}</div><p>성명과 전화번호의 조합 또는 아이디가 일치하면 계속 제외됩니다.</p>`,v=>{
 const next={...p,name:v.name.trim(),phone:v.phone.trim(),reason:v.reason.trim()}
 if(p.uid)next.uid=v.uid.trim()
 if(!next.name||(p.uid?!next.uid:!identity(next)))return alert('기준을 확인하세요.')
 if((identity(p)!==identity(next)||p.uid!==next.uid)&&[...db.people,...db.excluded].some(x=>x!==p&&matches(x,next)))return alert('이미 등록 또는 제외된 사람입니다.')
 db.excluded[i]=next;save()
 })
}
function releaseEx(i){
 const p=db.excluded[i]
 if(!confirm(p.archived?`${p.name} 님을 대장에 복원할까요?`:`${p.name} 님을 다음 불러오기부터 허용할까요?`))return
 if(p.archived){
 if(db.people.some(x=>matches(x,p)))return alert('같은 사람이 이미 대장에 있습니다. 기본정보를 확인하세요.')
 const {removed,archived,reason,...person}=p
 db.people.push(person)
 }
 db.excluded.splice(i,1);save()
}
function roster(){
 form('MyKosha 신규근로자 등록',`<p>MyKoshaData 엑셀에서 성명, 아이디, 휴대전화번호, 작업근무지만 읽습니다. 검진 결과는 가져오지 않습니다.</p>
 <label class=upload>MyKosha 엑셀 선택 · .xlsx<input type=file accept=".xlsx" id=sourceFile></label><div id=reviewArea></div>`)
 const input=$('#sourceFile'),area=$('#reviewArea')
 input.onchange=async()=>{
 const file=input.files[0];area.replaceChildren()
 if(!file)return
 input.disabled=true;area.textContent='명단 확인 중…'
 try{
 if(file.size>5000000||!file.name.toLowerCase().endsWith('.xlsx'))throw Error('5MB 이하의 .xlsx 파일을 선택하세요.')
 const data=readRoster(new Uint8Array(await file.arrayBuffer()))
 showRoster(data,area)
 }catch(e){area.textContent=e.message.startsWith('양식')||e.message.startsWith('5MB')?e.message:'엑셀을 읽을 수 없습니다. 암호 설정과 파일 형식을 확인하세요.'}
 finally{input.disabled=false;input.value=''}
 }
}
function showRoster(data,area){
 const pairs=new Map(),ids=new Map(),groups=new Set()
 function remember(p,x){
  const pair=identity(p)
  if(pair&&!pairs.has(pair))pairs.set(pair,x)
  if(p.uid&&!ids.has(p.uid))ids.set(p.uid,x)
 }
 function entry(p,existing){
  const x={p,existing,choices:new Map(),selected:!existing,block:false,choice:''}
  remember(p,x)
  return x
 }
 db.excluded.forEach(p=>remember(p,'excluded'))
 db.people.forEach(p=>entry(p,true))
 let skipped=0
 for(const p of [...data].sort((a,b)=>Number(!!b.uid)-Number(!!a.uid))){
  const x=pairs.get(identity(p))||ids.get(p.uid)||entry(p,false)
  if(x==='excluded'){skipped++;continue}
  remember(p,x)
  groups.add(x)
  if(!x.choices.has(p.firm))x.choices.set(p.firm,p)
 }
 const items=[]
 for(const x of groups){
  const mixed=[...x.choices.keys()].some(f=>groupFor(f)===1)
  if(x.existing)x.choices.delete(x.p.firm)
  if(x.choices.size>1)x.choices.delete('소속 미확인')
  if(x.existing&&x.p.firm!=='소속 미확인')x.choices.delete('소속 미확인')
  if(!x.choices.size)continue
  x.conflict=x.existing||x.choices.size>1
  if(!x.conflict)x.choice=x.choices.keys().next().value
  const partners=[...x.choices.keys()].filter(f=>groupFor(f)===2&&f!=='소속 미확인')
  if(mixed&&partners.length===1&&(!x.existing||groupFor(x.p.firm)===1&&!x.p.manualFirm))x.choice=partners[0]
  items.push(x)
 }
 items.sort((a,b)=>Number(b.conflict)-Number(a.conflict))
 const firms=[...new Set(items.flatMap(x=>[...x.choices.keys()]))]
 const conflicts=items.filter(x=>x.conflict).length
 area.innerHTML=`<div class=row><b>신규 ${items.filter(x=>!x.existing).length}명 · 소속 확인 ${conflicts}명</b><small>전체 ${data.length}행 · 기등록 및 중복 ${data.length-skipped-items.length}행 · 자동 제외 ${skipped}행</small></div>
 <p>우미건설은 원청사로, 그 외 업체는 협력사로 자동 분류됩니다.</p>
 <p>같은 사람의 소속이 다르면 목록 위에 표시합니다. 우미건설과 협력사 한 곳이 함께 나오면 협력사를 먼저 선택합니다. 직접 지정한 소속은 유지됩니다. 적용 전 목록에서 변경할 수 있습니다.</p><p>신규 등록 체크 해제는 이번만 건너뜁니다. ‘계속 제외’는 아래 적용 버튼을 눌러야 저장됩니다.</p>
 <div class="row filters"><input id=searchPeople placeholder="성명 · 업체 · 전화번호 검색"><select id=byFirm>${opt(['전체 업체',...firms])}</select>${button('검색 결과 선택','')}${button('검색 결과 해제','')}</div>
 <div id=review></div><p>직종과 배치일은 등록 후 기본정보에서 입력하세요.</p>
 <div class=actions><b id=totals></b><button type=button class=primary>선택 내용 적용</button></div>`
 const search=area.querySelector('#searchPeople'),by=area.querySelector('#byFirm'),grid=area.querySelector('#review'),commit=area.querySelector('.primary')
 function visible(x){
  const names=[x.p.firm,...x.choices.keys()]
  return (!by.selectedIndex||names.includes(by.value))&&[x.p.name,x.p.phone,...names].join(' ').includes(search.value.trim())
 }
 const pending=x=>x.selected&&!x.choice
 const keeps=()=>items.filter(x=>x.existing&&x.manual&&!x.choice)
 function counts(){
  const n=items.filter(x=>x.selected).length,b=items.filter(x=>x.block).length
  const changes=items.filter(x=>x.existing&&x.choice).length,missing=items.filter(pending).length
  area.querySelector('#totals').textContent=`신규 ${n}명 · 소속 변경 ${changes}명 · 유지 확인 ${keeps().length}명 · 계속 제외 ${b}명${missing?' · 업체 선택 필요 '+missing+'명':''}`
  commit.disabled=(!n&&!b&&!changes&&!keeps().length)||!!missing
 }
 function draw(){
  const top=grid.scrollTop
  grid.innerHTML=table('등록|성명|소속 업체|휴대전화번호|다음 불러오기',items.map((x,i)=>{
   if(!visible(x))return ''
   const {p,existing,selected,block,choice}=x
   const pick=existing?'기등록':`<input data-i="${i}" type=checkbox aria-label="${esc(p.name)} 등록" ${selected?'checked':''} ${block?'disabled':''}>`
   const menu=x.conflict?`<select aria-label="${esc(p.name)} 소속 선택" data-i="${i}" ${block?'disabled':''} class="${pending(x)?'pending':''}">
    <option value="">${existing?'기존 유지 · '+esc(p.firm):'업체 선택'}</option>
    ${[...x.choices.keys()].map(f=>`<option value="${esc(f)}" ${choice===f?'selected':''}>${esc(f)}</option>`).join('')}</select>`:esc(choice)
   return `<tr><td>${pick}</td><td>${esc(p.name)}${x.conflict?'<br><small>소속 확인</small>':''}</td><td>${existing?'<small>현재 · '+esc(p.firm)+'</small><br>':''}${menu}</td><td>${esc(p.phone)}</td><td>${existing?'–':`<button type=button data-i="${i}" class="${block?'blocked':''}">${block?'제외 취소':'계속 제외'}</button>`}</td></tr>`
  }).join(''))
  grid.scrollTop=top;counts()
 }
 grid.onchange=e=>{
  const x=items[e.target.dataset.i]
  if(e.target.tagName==='SELECT'){x.choice=e.target.value;x.manual=true}
  else x.selected=e.target.checked
  draw()
 }
 grid.onclick=e=>{
 if(e.target.tagName!=='BUTTON')return
 const x=items[e.target.dataset.i]
 if(!x.block)x.before=x.selected
 x.block=!x.block;x.selected=!x.block&&x.before;draw()
 }
 search.oninput=by.onchange=draw
 area.querySelectorAll('.filters button').forEach((b,i)=>b.onclick=()=>{items.filter(x=>!x.existing&&visible(x)).forEach(x=>x.selected=!i&&!x.block);draw()})
 area.closest('form').onsubmit=e=>e.preventDefault()
 commit.onclick=()=>{
 if(items.some(pending))return
 const picked=items.filter(x=>x.selected).map(x=>({...x.choices.get(x.choice),manualFirm:!!x.manual})),blocked=items.filter(x=>x.block)
 const changes=items.filter(x=>x.existing&&x.choice)
 if(!confirm(`검색으로 숨겨진 행을 포함해 ${picked.length}명을 등록하고 ${changes.length}명의 소속을 변경하고 ${keeps().length}명의 기존 소속을 유지하며 ${blocked.length}명을 계속 제외할까요?`))return
 const start=Date.now()
 blocked.forEach(({p})=>db.excluded.push({...p,removed:today,reason:''}))
 if(picked.length&&!db.jobs.includes('미지정')){
 db.jobs.push('미지정');db.defaults.push(['소음','진동','자외선','기타광물성분진'].filter(x=>db.risks.includes(x)))
 }

 keeps().forEach(x=>x.p.manualFirm=true)
 changes.forEach(({p,choice,manual})=>{
  p.manualFirm=!!manual
  if(!db.firms.includes(choice))db.firms.push(choice)
  p.firm=choice
  p.group=groupFor(choice)
 })
 picked.forEach((p,i)=>{
 if(!db.firms.includes(p.firm))db.firms.push(p.firm)
 db.people.push({...p,id:start+i,group:groupFor(p.firm),job:'미지정',risks:[...db.defaults[db.jobs.indexOf('미지정')]],history:[]})
 })
 tab=picked.length||changes.length||keeps().length?0:4;filter=picked.length?3:0;firm=query='';save()
 if(changes.length)main.insertAdjacentHTML('afterbegin',`<p class=history>기존 근로자 ${changes.length}명의 소속을 변경했습니다.</p>`)
 if(picked.length)$('#list').scrollIntoView()
 }
 draw()
}
