(()=>{
'use strict'
const panel=document.createElement('section'),paperBudget=document.createElement('div')
panel.id='budget'
paperBudget.id='budgetPaper'
$('report').after(panel)
document.body.append(paperBudget)
const names=['안전·보건관리자 임금 등','안전시설비 등','보호구 등','안전보건진단비 등','안전보건교육비 등','근로자 건강장해예방비 등','건설재해예방전문지도기관 기술지도비','본사 전담조직 근로자 임금 등','위험성평가 등에 따른 소요비용','안전시설물','하도급 안전관리비']
const zeros=()=>names.map(()=>0)
const label=i=>(i+1)+'. '+names[i]
const sum=a=>a.reduce((x,y)=>x+y,0)
const pct=(a,b)=>b?(Math.sign(a/b)*Math.round(Math.abs(a/b)*100))+'%':'0%'
const money=n=>n?fmt(n):'-'
const safe=Number.isSafeInteger
let plan,locked=true,prev
function empty(){
 return {site:book().site||initReport().meta[1]||'',period:initReport().meta[5]||'',vendor:'',eight:false,
  rows:names.map(()=>({budget:0,opening:0,override:null,future:0,note:'',rule:'direct',contract:0}))}
}
function validPlan(p){
 return p&&['site','period','vendor'].every(k=>typeof p[k]==='string')&&Array.isArray(p.rows)&&p.rows.length===11&&p.rows.every(r=>r&&[r.budget,r.opening,r.future,r.contract].every(safe)&&(r.override===null||safe(r.override))&&typeof r.note==='string'&&['direct','remain','contract'].includes(r.rule))
}
function entries(b){
 return b.rows.map(r=>({...r,kind:'지출',cat:r.reportCat||0})).concat(b.report?.extra||[])
}
function aggregate(b,p){
 const month=zeros(),lines=[],pending=[]
 for(const item of entries(b)){
  const special=p.vendor&&item.v.trim()===p.vendor.trim()
  const base=special?9:item.kind==='협력사'?10:item.cat-1
  const target=item.budgetId&&p.moves?.[item.budgetId]
  const manual=item.kind==='협력사'&&Number.isInteger(target)&&target>=0&&target<9
  const i=manual?target:base
  if(!item.cat)pending.push(item)
  if(i<0||i>10)continue
  month[i]+=supply(item)
  lines.push({item,i,base,manual})
 }
 return {month,lines,pending}
}
function calculate(p,b){
 const {month,lines,pending}=aggregate(b,p)
 const rows=p.rows.map((r,i)=>{
  const auto=r.opening+month[i],a=r.override??auto
  const future=r.rule==='remain'?r.budget-a:r.rule==='contract'?r.contract-a:r.future
  const h=a+future
  return {budget:r.budget,a,future,h,diff:h-r.budget,auto,current:month[i]}
 })
 const total=Object.fromEntries(Object.keys(rows[0]).map(k=>[k,sum(rows.map(r=>r[k]))]))
 return {rows,total,lines,pending}
}
// Freeze legacy automatic forecasts before changing the opening balance.
function freezeForecasts(p,b){
 if(!p.rows.some(r=>r.rule!=='direct'))return false
 const values=calculate(p,b).rows
 p.rows.forEach((r,i)=>{
  if(r.rule==='direct')return
  r.future=values[i].future
  r.rule='direct'
  delete r.formula
 })
 return true
}
function roll(old){
 const p=clone(old),a=calculate(old,state.books[prev]).rows
 delete p.moves
 freezeForecasts(p,state.books[prev])
 p.rows.forEach((r,i)=>{r.opening=a[i].a;r.override=null})
 return p
}
function persist(){
 initReport().plan=plan
 save()
}
function refresh(){
 if(!document.body.classList.contains('budgetMode'))return
 locked=true
 prev=previousMonth(state.month)
 const existing=initReport().plan,old=state.books[prev]?.report?.plan
 if(existing&&!validPlan(existing)){toolsBar.append(monthTools);panel.textContent='실행예산 자료 형식을 확인하세요. 기존 자료는 보존됩니다.';return}
 plan=existing||(validPlan(old)?roll(old):empty())
 if(freezeForecasts(plan,book())||(!existing&&validPlan(old)))persist()
 render()
}
function numeric(i,k,n,ro=false){
 return `<input aria-label="${label(i)} ${({budget:'실행금액',opening:'전월 누계',override:'발생금액 A',future:'예상금액 B',contract:'계약금액'})[k]}" ${k==='future'&&!ro?'title="'+esc(plan.rows[i].formula||'')+'"':''} data-i="${i}" data-field="${k}" value="${fmt(n)}" ${ro?'readonly tabindex="-1"':''} class="${k==='override'&&plan.rows[i].override!==null?'manual':''}">`
}
function hasEight(c){return plan.eight||plan.rows[7].note.trim()||Object.values(c.rows[7]).some(Boolean)}
function showRows(c){return names.map((_,i)=>i).filter(i=>i!==7||hasEight(c))}
function allocationRow({item:r,i,base,manual},index){
 const options=names.slice(0,9).map((_,j)=>`<option value="${j}" ${manual&&i===j?'selected':''}>${label(j)}</option>`).join('')
 const picker=r.kind==='협력사'?`<select data-move="${index}" aria-label="${esc(r.v)} ${esc(r.n)} 원청사 배정"><option value="">자동 배정</option>${options}</select>${manual?` <button data-reset-move="${index}">자동 복귀</button>`:''}`:'—'
 return `<tr class="${manual?'reassigned':''}"><td>${esc(r.kind)}</td><td>${esc(r.v)}</td><td>${esc(r.date||'')}</td><td>${esc(r.n)}</td><td>${fmt(supply(r))}</td><td>${label(base)}</td><td>${picker}</td></tr>`
}
function moveItem(index,value){
 const {item,i,base,manual}=aggregate(book(),plan).lines[index]
 const dest=value===''?base:Number(value)
 if(item.kind!=='협력사'||dest===i)return
 const amount=supply(item)
 const fixed=[i,dest].filter(j=>plan.rows[j].override!==null)
 if(fixed.length&&!confirm(`${label(i)}에서 ${label(dest)}으로 ${fmt(amount)}원을 옮깁니다. 합계를 유지하기 위해 수동 고정된 ${fixed.map(j=>j+1).join(', ')}번의 누계 발생액 A도 조정합니다. 계속할까요?`)){
  panel.querySelector('[data-move="'+index+'"]').value=manual?String(i):''
  return
 }
 for(const j of fixed)plan.rows[j].override+=j===dest?amount:-amount
 if(value==='')delete plan.moves[item.budgetId]
 else{
  item.budgetId||=crypto.randomUUID()
  plan.moves||={}
  plan.moves[item.budgetId]=dest
 }
 const box=panel.querySelector('.breakdown')
 const {scrollTop,scrollLeft}=box
 persist();render()
 Object.assign(panel.querySelector('.breakdown'),{scrollTop,scrollLeft})
}
function render(target=panel){
 const c=calculate(plan,book()),t=c.total
 const old=state.books[prev]?.report?.plan
 const stale=validPlan(old)&&roll(old).rows.some((r,i)=>r.opening!==plan.rows[i].opening)
 const vendors=[...new Set(entries(book()).map(r=>r.v.trim()).filter(Boolean))]
 const html=showRows(c).map(i=>{
  const r=plan.rows[i],x=c.rows[i]
  return `<tr class="${i===9?'selected':''}"><td>${label(i)}</td>
  <td>${numeric(i,'budget',r.budget,locked)}<small>${pct(r.budget,t.budget)}</small></td>
  <td>${fmt(x.current)}<small>전월 ${fmt(r.opening)}</small></td>
  <td>${numeric(i,'override',x.a)}<small>${r.override===null?'자동':`<button data-auto="${i}">자동 복귀</button> ${fmt(x.auto)}`}</small></td>
  <td class="futureCell"><div>${numeric(i,'future',x.future)}<output aria-live="polite"></output></div><small>직접 입력 · 수식 가능</small></td>
  <td class="${x.diff>0?'warn':''}">${fmt(x.h)}<small>집행률 ${pct(x.h,x.budget)}</small></td><td class="${x.diff>0?'warn':''}">${fmt(x.diff)}<small>${pct(x.diff,x.budget)}</small></td>
  <td class="noteBox"><textarea aria-label="${label(i)} 비고" data-noteidx="${i}">${esc(r.note)}</textarea></td></tr>`
 }).join('')
 const keep=panel.querySelector('.mainGrid')?.scrollLeft||0
 const settings=panel.querySelector('#planSettings')?.open??false
 const detailOpen=panel.querySelector('#planCheck')?.open
 target.innerHTML=`<div class="bar"><h1>실행예산편성</h1><div class="actions"><button id="rollPlan">전월 불러오기</button><input hidden id="planX" type="file" accept=".xlsx"><button id="showPlan">양식 미리보기</button><button id="printPlan" class="primary">인쇄 / PDF 저장</button></div></div>
 <div class="stats">${[['실행예산',t.budget],['누계 발생액 A',t.a],['이후 예상액 B',t.future],['예상 집행액 A+B',t.h],['예산 대비 차액',t.diff]].map(([k,n])=>`<div><small>${k}</small><strong>${fmt(n)}</strong></div>`).join('')}</div>
 <section class="card"><div class="bar planTools"><h2>항목별 실행예산</h2><small>단위 원</small><div class="actions"><button data-toggle="planSettings">현장정보</button><button data-toggle="planCheck">금월 배정 내역 ⌄</button> <button id="useLock" aria-pressed="${locked}">실행금액 잠금 ${locked?'ON':'OFF'}</button></div></div>
 <details id="planSettings" ${settings?'open':''}><summary>현장정보 및 전월 이월　${esc(plan.site)}</summary>
 <div class="grid"><label>현장명<input data-prop="site" value="${esc(plan.site)}"></label><label>공사기간 (개월 수 포함)<input data-prop="period" value="${esc(plan.period)}"></label></div>
 <div class="actions"><button id="loadX">기존 엑셀 불러오기</button><button id="openBalances">기초 누계 입력</button>
 <label class="check"><input id="eightPlan" type="checkbox" ${plan.eight?'checked':''}>8번 항상 표시</label></div>
 <p>금액이나 비고가 있는 8번은 항상 출력합니다. 엑셀 불러오기는 기존 실행예산편성 양식(.xlsx)의 첫 시트 전용입니다.</p> <div class="bar"><label>10번 안전시설물 업체<input list="planVendors" id="planVendor" value="${esc(plan.vendor)}" placeholder="업체 선택 또는 정확한 이름 입력"></label><datalist id="planVendors">${vendors.map(v=>`<option value="${esc(v)}">`).join('')}</datalist>
</div> <p>기본 배정은 지정 업체 10번, 나머지 협력사 11번입니다. 원청 지출과 인건비는 별지 3호 분류별로 집계합니다. (공급가액 기준)</p>
 <p>발생금액 A = 전월 누계 + 금월 사용액. 직접 수정한 A는 자동 복귀 전까지 고정됩니다. 차액 = 합계 − 실행금액.</p>
</details>
 <div class="messages">${!plan.vendor?'<p class="warn">10번 업체 미지정 · 해당 업체가 있으면 현장정보에서 선택하세요.</p>':!vendors.includes(plan.vendor)?'<p class="warn">지정한 업체와 이름이 일치하는 당월 내역이 없습니다.</p>':''}
 ${stale?'<p class="warn">전월 누계와 기초 금액이 다릅니다. 현장정보에서 이월 내역을 확인하세요.</p>':''}
 ${!validPlan(old)?'<p>전월 실행예산이 없습니다. 처음 작성할 때 현장정보에서 기초 누계를 입력하거나 기존 엑셀을 불러오세요.</p>':''}
 ${c.pending.length?`<p class="warn">별지 3호 미분류 ${c.pending.length}건 · 미분류 원청 지출은 합계에서 빠집니다. 인쇄 전 분류를 확인하세요.</p>`:''}
 ${t.a!==t.auto?`<p class="warn">수동 보정 차이 ${fmt(t.a-t.auto)}원 · 자동 누계 ${fmt(t.auto)}원</p>`:''}
 </div><details id="planCheck" ${detailOpen?'open':''}><summary>금월 배정 내역 확인 · 원청사 변경 ${c.lines.filter(l=>l.manual).length}건 · ${c.lines.length}건 / ${fmt(t.current)}원</summary>
 <p>협력사 품목을 원청사 사용분으로 처리하려면 1~9번 중 하나를 선택하세요. 해당 월 실행예산에서만 품목 전액이 이동하며 사용총괄표는 유지됩니다.</p>
 <div class="wrap breakdown"><table><thead><tr><th>구분</th><th>업체</th><th>일자</th><th>내역</th><th>공급가액</th><th>기본 배정</th><th>원청사 배정</th></tr></thead><tbody>${c.lines.map(allocationRow).join('')}</tbody></table></div></details>
 <div class="wrap mainGrid"><table><thead><tr>${['사용항목','실행금액 / 비율','금월 사용액','누계 발생액 A','이후 예상액 B','합계 A+B','차액','비고 · 산출근거'].map(x=>'<th>'+x+'</th>').join('')}</tr></thead>
 <tbody>${html}<tr class="total"><td>합계</td>${['budget','current','a','future','h','diff'].map(k=>'<td>'+fmt(t[k])+'</td>').join('')}<td></td></tr></tbody></table></div><p class="fxHint"><b>ƒx　이후 예상액 B</b>　<code>=(120,000 + 30,000) × 4</code> 처럼 입력하세요. Enter로 적용하면 원 단위로 반올림됩니다. 다시 클릭하면 수식을 편집할 수 있습니다.</p></section>`
 if(target===panel)panel.querySelector('h1').after(monthTools)
 target.querySelector('.mainGrid').scrollLeft=keep
}
function amount(s){
 const text=s.trim()
 if(text&&!/^-?(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(text))return NaN
 return Number(text.replaceAll(',',''))
}
// Keep fractions exact until the final rounding to won.
function evaluateB(source){
 const s=source.trim().replace(/^=/,'').replace(/[×xX]/g,'*').replace(/÷/g,'/').replace(/−/g,'-')
 if(!source.trim())return 0
 if(s.length>512)throw Error('수식이 너무 깁니다')
 let i=0
 function peek(){while(/\s/.test(s.charAt(i)))i++;return s[i]}
 function factor(){
  const c=peek()
  if(c==='-'||c==='+'){i++;const [n,d]=factor();return [c==='-'?-n:n,d]}
  if(c==='('){
   i++
   const v=add()
   if(peek()!==')')throw Error('괄호를 닫아 주세요')
   i++;return v
  }
  const token=/^(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)/.exec(s.slice(i))?.[0]
  if(!token)throw Error('숫자를 입력하세요')
  i+=token.length
  return [BigInt(token.replace(/[,.]/g,'')),10n**BigInt(token.split('.')[1]?.length||0)]
 }
 function product(){
  let [a,b]=factor()
  while(peek()==='*'||peek()==='/'){
   const op=s[i++],[c,d]=factor()
   if(op==='/'&&!c)throw Error('0으로 나눌 수 없습니다')
   a*=op==='*'?c:d;b*=op==='*'?d:c
  }
  return [a,b]
 }
 function add(){
  let [a,b]=product()
  while(peek()==='+'||peek()==='-'){
   const op=s[i++],[c,d]=product()
   a=a*d+(op==='+'?c:-c)*b;b*=d
  }
  return [a,b]
 }
 const [a,b]=add()
 if(peek()!==undefined)throw Error('수식을 확인하세요')
 const abs=n=>n<0n?-n:n
 const result=Number((abs(a)*2n+abs(b))/(2n*abs(b)))*(a*b<0n?-1:1)
 if(!safe(result))throw Error('금액이 너무 큽니다')
 return result
}
const isB=x=>x.dataset.field==='future'&&!x.readOnly
panel.addEventListener("focusin",({target:x})=>{
 if(!isB(x))return
 const r=plan.rows[x.dataset.i]
 x.value=r.formula||String(r.future)
 x.nextElementSibling.textContent='= '+fmt(r.future)+'원'
 x.select()
})
panel.addEventListener("focusout",({target:x})=>{
 if(isB(x))x.value=fmt(plan.rows[x.dataset.i].future)
})
panel.oninput=e=>{
 const x=e.target
 if(isB(x)){
  const out=x.nextElementSibling
  try{out.textContent='= '+fmt(evaluateB(x.value))+'원';out.className=''}
  catch(err){out.textContent=err.message;out.className='warn'}
 }
 if(x.dataset.noteidx!==undefined){plan.rows[x.dataset.noteidx].note=x.value;persist()}
 if(x.dataset.prop){plan[x.dataset.prop]=x.value;persist()}
}
panel.onchange=e=>{
 const x=e.target,d=x.dataset
 if(d.move!==undefined)return moveItem(d.move,x.value)
 if(d.field||x.id==='planVendor'){
  if(d.field){
  let n
  if(isB(x)){
   const row=plan.rows[d.i]
   try{n=evaluateB(x.value)}
   catch(err){
    alert(err.message+'. 이전 금액을 유지합니다.')
    x.value=fmt(row.future)
    x.nextElementSibling.className=''
    x.nextElementSibling.textContent='= '+x.value+'원'
    return
   }
   row.formula=x.value.trim()
   x.title=row.formula
  }else n=amount(x.value)
  if(!safe(n)){alert('원 단위 정수로 입력하세요.');render();return}
  plan.rows[d.i][d.field]=n
  x.value=fmt(n)
  }else plan.vendor=x.value.trim()
  persist()
  // Retain the active editors while updating the derived figures.
  const grid=panel.querySelector('.mainGrid')
  const keep=grid.scrollLeft
  const values=calculate(plan,book())
  const oldRows=grid.querySelectorAll('tbody tr').length
  if(oldRows!==showRows(values).length+1){render();return}
  const staging=document.createElement('div')
  // Render to a detached section, then update only changed table cells.
  render(staging)
  const next=staging.querySelector('.mainGrid')
  const oldCells=grid.querySelectorAll('td')
  next.querySelectorAll('td').forEach((cell,i)=>{
   const old=oldCells[i]
   if(old.querySelector('textarea'))return
   if(!old.querySelector('input')){
    if(old.outerHTML!==cell.outerHTML)old.replaceWith(cell)
    return
   }
   cell.querySelectorAll('input').forEach(field=>{
    const editor=old.querySelector('[data-field="'+field.dataset.field+'"]')
    editor.value=field.value
    editor.title=field.title
    editor.className=field.className
   })
   const small=cell.querySelector('small')
   if(small)old.querySelector('small').innerHTML=small.innerHTML
  })
  if(x.id==='planVendor')panel.querySelector('#planCheck').replaceWith(staging.querySelector('#planCheck'))
  grid.scrollLeft=keep
  panel.querySelector('.stats').innerHTML=staging.querySelector('.stats').innerHTML
  panel.querySelector('.messages').innerHTML=staging.querySelector('.messages').innerHTML
  return
 }
 if(x.id==='eightPlan')plan.eight=x.checked
 else if(x.id==='planX'){importExcel(x.files[0]);x.value='';return}
 else return
 persist();render()
}
panel.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&e.target.matches('input[data-field]'))e.target.blur()}
panel.onclick=e=>{
 const x=e.target
 if(x.dataset.resetMove!==undefined)return moveItem(x.dataset.resetMove,'')
 if(x.dataset.toggle){const box=$(x.dataset.toggle);box.open=!box.open;return}
 if(x.id==='loadX')return $('planX').click()
 if(x.id==='useLock'){locked=!locked;render();return}
 if(x.id==='showPlan')return previewBudget()
 if(x.id==='printPlan')return printBudget()
 if(x.id==='openBalances')return balances()
 if(x.id==='rollPlan'){
  const old=state.books[prev]?.report?.plan
  if(!validPlan(old))return alert(prev+' 실행예산이 없습니다.')
  if(!confirm(prev+'의 현장정보, 지정 업체, 실행금액, 예상액 설정, 비고 및 누계를 다시 가져올까요? 이번 달 수동 보정은 유지됩니다.'))return
  const next=roll(old)
  next.moves=plan.moves
  next.rows.forEach((r,i)=>r.override=plan.rows[i].override)
  plan=next;locked=true
 }else if(x.dataset.auto!==undefined)plan.rows[x.dataset.auto].override=null
 else return
 persist();render()
}
function balances(){
 const dialog=document.createElement('dialog')
 dialog.className='ui'
 dialog.style='width:min(550px,95vw);border:none;border-radius:12px;padding:22px'
 dialog.innerHTML='<h2>전월 말 기준 누계 입력</h2><p>수동 고정한 A는 자동 복귀 후 반영됩니다.</p>'+plan.rows.map((r,i)=>`<label style="display:flex;justify-content:space-between;align-items:center;margin:5px 0">${label(i)}<input style="width:155px;text-align:right" value="${fmt(r.opening)}"></label>`).join('')+'<div class="bar"><button>취소</button><button class="primary">기초 누계 저장</button></div>'
 document.body.append(dialog)
 dialog.onclose=()=>dialog.remove()
 dialog.querySelector('button').onclick=()=>dialog.close()
 dialog.querySelector('.primary').onclick=()=>{
  const nums=[...dialog.querySelectorAll('input')].map(x=>amount(x.value))
  if(!nums.every(safe))return alert('금액을 확인하세요.')
  plan.rows.forEach((r,i)=>r.opening=nums[i])
  persist();dialog.close();render()
 }
 dialog.showModal()
}
// Only read the cached cell values in the supplied workbook format. Never evaluate formulas.
async function sheetCells(file){
 if(file.size>16000000)throw Error()
 const buf=await file.arrayBuffer(),view=new DataView(buf),decode=new TextDecoder()
 const short=i=>view.getUint16(i,true),long=i=>view.getUint32(i,true)
 let idx=buf.byteLength-22
 while(idx>=0&&long(idx)!==0x06054b50)idx--
 const parts={}
 for(let p=long(idx+16);long(p)===0x02014b50;){
  const name=decode.decode(buf.slice(p+46,p+46+short(p+28)))
  if(['xl/sharedStrings.xml','xl/worksheets/sheet1.xml'].includes(name)){
   const start=long(p+42),offset=start+30+short(start+26)+short(start+28)
   if(long(p+24)>8000000)throw Error()
   const bytes=buf.slice(offset,offset+long(p+20))
   const stream=new Blob([bytes]).stream()
   const xml=await new Response(short(p+10)===0?stream:stream.pipeThrough(new DecompressionStream('deflate-raw'))).text()
   parts[name]=new DOMParser().parseFromString(xml,'application/xml')
  }
  p+=46+short(p+28)+short(p+30)+short(p+32)
 }
 const strings=Array.from(parts['xl/sharedStrings.xml']?.querySelectorAll('si')||[],s=>s.textContent)
 const cells={}
 for(const c of parts['xl/worksheets/sheet1.xml'].querySelectorAll('c')){
  const raw=c.querySelector('v')?.textContent
  cells[c.getAttribute('r')]=c.getAttribute('t')==='s'?strings[raw]:raw??c.querySelector('is')?.textContent
 }
 return cells
}
async function importExcel(file){
 if(!file)return
 const m=state.month
 try{
  const cells=await sheetCells(file)
  if(m!==state.month||!document.body.classList.contains('budgetMode'))return
  if(!cells.A1.includes('산업안전보건관리비')||!cells.A1.includes('예상 투입금액'))throw Error()
  const next=empty()
  next.moves=plan.moves
  next.site=cells.A1.match(/\[(.*?)\]/)?.[1]||next.site
  next.period=cells.A2.replace(/^.*?[:：]/,'').replace(/\].*$/,'').trim()
  next.vendor=plan.vendor
  for(let row=6;row<=15;row++){
   const i=row<13?row-6:row-5
   if(parseInt(cells['A'+row])!==i+1)throw Error()
   const [budget,override,future]=['C','E','G'].map(k=>Number(cells[k+row]))
   if(![budget,override,future].every(safe))throw Error()
   Object.assign(next.rows[i],{budget,override,future,note:cells['L'+row]||''})
  }
  const c=calculate(next,book())
  if(c.total.a!==Number(cells.E16)||c.total.h!==Number(cells.H16))throw Error()
  if(!confirm(cells.A1+'\n'+cells.E5+'\n발생 누계 '+fmt(c.total.a)+'원\n'+m+' 실행예산을 이 파일로 교체할까요? 발생액은 수동 고정되며 다음 달부터 자동 누적합니다. 지출과 사용총괄표는 유지됩니다.'))return
  plan=next;locked=true;persist();render()
 }catch{alert('첨부하신 실행예산편성 형식의 .xlsx인지 확인하세요. 계산 후 엑셀에서 저장한 파일이 필요합니다.')}
}
// Coordinates follow the landscape reference sheet, including its asymmetric margins.
function makePage(){
 const c=calculate(plan,book()),ids=showRows(c)
 const year=state.month.slice(2,4),m=Number(state.month.slice(-2))
 const ctx=document.createElement('canvas').getContext('2d')
 let out='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 608" font-family="Arial, Malgun Gothic, sans-serif" fill="black">'
 const rect=(x,y,w,h,bg='white',edge='#777',weight=.6)=>out+=`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${bg}" stroke="${edge}" stroke-width="${weight}"/>`
 function text(x,y,w,h,s,size=8,pos='middle',bold=false,wrap=false){
  const weight=bold?'bold':'normal'
  const space=w-(pos==='end'?10:5)
  ctx.font=weight+' '+size+'px Arial, Malgun Gothic, sans-serif'
  const lines=[]
  for(const line of String(s).split('\n')){
   let part=''
   for(const char of line){
    if(wrap&&part&&ctx.measureText(part+char).width>space){lines.push(part);part=''}
    part+=char
   }
   lines.push(part)
  }
  size*=Math.min(1,(h-2)/(size*1.18*lines.length),space/Math.max(1,...lines.map(t=>ctx.measureText(t).width)))
  const left=pos==='end'?x+w-5:pos==='start'?x+3:x+w/2
  lines.forEach((line,i)=>out+=`<text x="${left}" y="${y+h/2+size*(.34+1.18*(i-(lines.length-1)/2))}" text-anchor="${pos}" font-size="${size}" font-weight="${weight}">${esc(line)}</text>`)
 }
 text(63,14,478,25,'['+plan.site+']산업안전보건관리비 ('+m+'월)예상 투입금액',14,'middle',true)
 rect(94,35,415,.8,'black','none')
 text(63,42,478,22,'[공사기간 : '+plan.period+' ]',11,'middle',true)
 const sign=(x,y,w,h,s)=>{rect(x,y,w,h,'white','black',.8);text(x,y,w,h,s,8)}
 sign(582,18,20,81,'결\n\n\n재')
 sign(602,18,48,13,'담 당');sign(650,18,96,13,'검 토');sign(746,18,48,13,'승 인')
 ;['보건관리자','안전관리자','공 무','소 장'].forEach((s,i)=>{
  const x=602+48*i
  sign(x,31,48,41,'');sign(x,72,48,14,s);sign(x,86,48,13,'/')
 })
 text(685,100,112,13,'[단위 : 원]',8,'end')
 const xx=[62,171,242,273,345,381,469,540,576,649,685,797]
 function head(i,j,y,h,s){rect(xx[i],y,xx[j]-xx[i],h,'#c5c5c5');text(xx[i],y,xx[j]-xx[i],h,s,7.4,'middle',true)}
 head(0,1,113,49,'사 용 항 목');head(1,3,113,21,'실 행 예 산');head(3,7,113,21,'집 행 금 액')
 head(7,8,113,49,'집 행 율');head(8,10,113,21,'차 액');head(10,11,113,49,'비 고\n(예상발생금액항목)')
 ;['실행금액','비율',year+'년'+m+'월\n발생금액(A)','집 행 율',m+'월 이후 발생\n예상금액 (B)','합 계(A+B)','','잔 액','%'].forEach((s,i)=>{if(s)head(i+1,i+2,134,28,s)})
 let y=163
 const heights=[71,34,34,63,38,40,26,26,21,28,34]
 for(const i of [...ids,-1]){
  const total=i===-1,r=total?c.total:c.rows[i]
  const h=total?34:heights[i]*388/sum(ids.map(j=>heights[j]))
  const values=[total?'합    계':label(i),money(r.budget),pct(r.budget,c.total.budget),money(r.a),pct(r.a,r.budget),money(r.future),money(r.h),pct(r.h,r.budget),money(r.diff),pct(r.diff,r.budget),total?'':plan.rows[i].note]
  values.forEach((v,j)=>{
   const w=xx[j+1]-xx[j]
   rect(xx[j],y,w,h,total?'#ffcc99':'white')
   const align=j===0&&!total?'start':[1,3,5,6,8].includes(j)?'end':'middle'
   text(xx[j],y,w,h,v,j===10?5.45:8,align,total,j===0||j===10)
  })
  y+=h
 }
 for(const x of [576,685])rect(x-.65,113,1.3,472,'black','none')
 rect(xx[0],113,xx[11]-xx[0],y-113,'none','black',1.6)
 return out+'</svg>'
}
function previewBudget(){
 paperBudget.innerHTML='<div class="tools"><button id="closeBudget">편집으로 돌아가기</button><button class="primary" id="runBudget">인쇄 / PDF 저장</button></div>'+makePage()
 paperBudget.className='open'
 $('closeBudget').onclick=()=>paperBudget.className=''
 $('runBudget').onclick=printBudget
}
function printBudget(){
 if(calculate(plan,book()).pending.length&&!confirm('별지 3호에 미분류 내역이 있습니다. 현재 금액으로 인쇄할까요?'))return
 window.print()
}
window.addEventListener('beforeprint',()=>{
 if(!document.body.classList.contains('budgetMode'))return
 if(!paperBudget.classList.contains('open'))paperBudget.innerHTML=makePage()
})
document.addEventListener('keydown',e=>{if(e.key==='Escape')paperBudget.className=''})
window.refreshBudget=refresh
nav.addEventListener('click',()=>{
 if(document.body.classList.contains('budgetMode')){
  pageRule.textContent='@page{size:A4 landscape;margin:0}'
  refresh()
 }
})
if(location.hash==='#budget')nav.querySelector('[data-main="2"]').click()
})()
