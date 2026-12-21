(()=>{
'use strict'
const dlg=document.createElement('dialog')
dlg.id='pasteLedger'
dlg.className='ui'
dlg.setAttribute('aria-labelledby','pasteTitle')
document.body.append(dlg)
dlg.innerHTML=`
<style>
#pasteLedger{width:min(1240px,96vw);max-width:none;padding:0;border:none;border-radius:14px;color:#18374c;max-height:93vh;background:#fff}
#pasteLedger::backdrop{background:#0e2237a6}
#pasteLedger h2{margin:0}
#pasteLedger .pad{padding:18px 22px}
#pasteLedger .options{display:flex;flex-wrap:wrap;gap:14px;margin:14px 0}
#pasteLedger .options label{flex:1;min-width:160px}
#pasteLedger textarea{width:100%;font:inherit;border:1px dashed #6697a3;background:#f2f8fa;padding:12px;border-radius:8px;resize:vertical}
#pasteLedger .scroll{overflow:auto;max-height:39vh;border:1px solid #dbe5ed;border-radius:8px}
#pasteLedger table{border-collapse:collapse;width:100%;font-size:13px}
#pasteLedger th{position:sticky;top:0;background:#edf3f7;color:#355169;z-index:1}
#pasteLedger td,#pasteLedger th{padding:6px;white-space:nowrap}
#pasteLedger td input{padding:6px;width:108px;text-align:right}
#pasteLedger td input[data-k=u]{width:60px;text-align:center}
#pasteLedger td input[data-k=q]{width:70px}
#pasteLedger td input[data-k=n],#pasteLedger td input[data-k=s]{width:150px;text-align:left}
#pasteLedger .bad{background:#fff3ef;color:#a5391a}
#pasteLedger .dup{background:#fff7dc;color:#87590f}
#pasteLedger .columns{display:flex;overflow-x:auto;gap:8px;padding:4px 0 12px}
#pasteLedger .columns label{flex:1;min-width:120px}
#pasteLedger small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#486071}
#pasteLedger footer{position:sticky;bottom:0;background:#f3f8fa;z-index:2;border-top:1px solid #d9e5eb}
#pasteLedger button:disabled{opacity:.45;cursor:default}
#pasteLedger p{margin:8px 0;font-size:13px}
#pasteLedger td button{padding:5px 8px}
#pasteGuide{margin:12px 0 0;border:1px solid #cce1e5;border-radius:9px;background:#f6fafb;padding:10px 14px;line-height:1.65}
#pasteGuide summary{color:#00685e;cursor:pointer;font-weight:bold;font-size:14px}
#pasteGuide .actions{gap:6px;margin:12px 0 6px}
#pasteGuide button{padding:6px 10px}
#pasteGuide button[aria-pressed=true]{color:white;background:#086e64}
#pasteGuide .guideScroll{overflow-x:auto;padding:2px 0}
#pasteGuide td{border:1px solid #ced9de;text-align:center;color:#536374;background:#edf1f4}
#pasteGuide .take{background:white;color:#17384e}
#pasteGuide .dateCol{background:#fff4db;color:#784d0b;border-left:2px solid #007d6e}
#pasteGuide .edge{border-right:2px solid #007d6e}
#pasteGuide tr:first-child .take{font-weight:bold;border-top:2px solid #007d6e}
#pasteGuide tr:nth-child(3) .take{border-bottom:2px solid #007d6e}
#guideSheet b{color:#007367}
</style>
<div class="pad">
<div class="bar"><h2 id="pasteTitle">엑셀 일괄 붙여넣기</h2><b id="pasteMonth"></b></div>
<details id="pasteGuide">
 <summary>엑셀 복사 범위와 붙여넣기 도움말</summary>
 <p><b>1. 작성 월과 거래업체를 확인하세요.</b> 한 번에 한 업체씩 등록합니다. 개별 거래일은 저장되지 않으며, 모든 품목이 오른쪽 위 작성 월에 들어갑니다.</p>
 <p><b>2. 엑셀에서 초록색 테두리 안쪽처럼 선택하고 Ctrl+C를 누르세요.</b> 날짜 열의 제목부터 마지막 품목의 금액 또는 부가세까지 선택합니다. 상단 업체 정보와 하단 합계는 빼세요.</p>
 <div class="actions" id="guideFormats" role="group" aria-label="거래명세서 양식 예시">
  <button type="button" aria-pressed="true">날짜/품목/금액(SMMRO)</button>
  <button type="button" aria-pressed="false">Date/품목/부가세(형원)</button>
  <button type="button" aria-pressed="false">일자/품명/공급가액(체크안전)</button>
 </div>
 <div id="guideSheet" aria-live="polite"></div>
 <p><b>3. 아래 입력란에 Ctrl+V로 붙여넣으세요.</b> 노란 날짜 열은 함께 복사해도 자동 제외됩니다. 날짜가 빈 행도 품명이 있으면 확인하세요. 적요·비고는 제외되며, 열 제목과 빈 행·합계 행은 품목으로 등록하지 않습니다.</p>
 <p><b>4. 품목 수와 합계를 대조한 뒤 ‘일괄 등록’을 누르세요.</b> 열이 잘못 연결되면 열별 선택 상자에서 바꾸세요. 빨간 행은 수정하거나 제외하고, 노란 행은 중복 구매인지 확인하세요.</p>
 <button type="button" id="guideDone">도움말 접고 입력하기</button>
</details>
<div class="options">
<label>거래업체명<input id="pasteVendor" list="vendors" placeholder="한 업체씩 등록"></label>
<label>세액 계산<select id="pasteTax"><option value="auto">10% 자동</option><option value="manual">명세서 세액</option><option value="zero">0원</option></select></label>
</div>
<textarea id="pasteText" rows="3" aria-label="엑셀 복사 영역" placeholder="엑셀에서 열 제목과 품목을 함께 복사한 뒤 이곳에 Ctrl+V로 붙여넣으세요."></textarea>
<p id="pasteHint"></p><p id="taxNotice" style="color:#85501b"></p>
<div id="pasteColumns" class="columns"></div>
<div id="pasteReview" hidden>
<div class="scroll"><table><thead><tr><th>행</th><th>품명</th><th>규격</th><th>단위</th><th>수량</th><th>단가</th><th>공급가액</th><th>세액</th><th>확인 사항</th><th>관리</th></tr></thead><tbody id="pasteRows"></tbody></table></div>
<p>공급가액은 수량 × 단가로 계산합니다. 원본과 다르면 수량·단가를 수정하거나 해당 행을 제외하세요.</p>
<p id="pasteSkip"></p>
</div></div>
<footer class="bar pad"><strong id="pasteSum" role="status"></strong><div class="actions"><button id="pasteClear">초기화</button><button id="pasteCancel">취소</button><button class="primary" id="pasteApply" disabled>일괄 등록</button></div></footer>`
const vendor=$('pasteVendor'),tax=$('pasteTax'),source=$('pasteText'),body=$('pasteRows'),apply=$('pasteApply')
// Recreate only the column layouts with fictional items and prices.
const formats=[
 ['날짜','품목','금액','','*'],
 ['Date','품명','금액','적요','총계'],
 ['일자','품명','공급가액','비고','합계']
]
function showExample(index){
 const [date,name,amount,extra,total]=formats[index]
 const vat=index===1
 const rows=[
  [date,name,'규격','단위','수량','단가',amount],
  ['12/01','안전모','백색','EA','3','10,000','30,000'],
  ['','안전장갑','대','EA','5','2,000','10,000'],
  [total,'','','','','','40,000']
 ]
 if(vat)rows.forEach((row,i)=>row.push(['부가세','3,000','1,000','4,000'][i]))
 const last=rows[0].length-1
 if(extra)rows.forEach((row,i)=>row.push(i?'':extra))
 $('guideSheet').innerHTML=`<div class="guideScroll"><table aria-label="엑셀 복사 범위 예시"><tbody>${rows.map((row,i)=>
  '<tr>'+row.map((value,j)=>{
   const selected=i<3&&j<=last
   const classes=[selected?'take':'skip',selected&&j===0?'dateCol':'',selected&&j===last?'edge':'']
   return '<td class="'+classes.join(' ')+'">'+value+'</td>'
  }).join('')+'</tr>').join('')}</tbody></table></div>
  <p><b>예시 결과</b>　품목 2개 · 공급가액 40,000원　｜　${vat?'부가세 열을 포함하면 명세서 세액 4,000원을 사용합니다.':'세액 열이 없으면 10%가 자동으로 더해집니다. 부가세 포함 여부를 확인하세요.'}</p>`
 Array.from($('guideFormats').children).forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)))
}
Array.from($('guideFormats').children).forEach((button,i)=>button.onclick=()=>showExample(i))
showExample(0)
$('guideDone').onclick=()=>{
 $('pasteGuide').open=false
 ;(vendor.value.trim()?source:vendor).focus()
}
const labels={n:'품명',s:'규격',u:'단위',q:'수량',p:'단가',base:'공급가액',t:'세액'}
const fields=Object.keys(labels)
let rows=[],map=[],draft=[],origin='',dirty=false
const clean=s=>s.replace(/[\s·_()./]/g,'')
function identify(s){
 const name=clean(s).replace(/원$/,'')
 return Object.entries({n:/^(품명|품목명?|자재명|상품명|제품명|내역|물품명|품명규격|사용내역)$/,u:/^단위$/,s:/^(규격|사양|모델명)$/,q:/^(수량|납품수량|청구수량|거래수량)$/,p:/^(단가|공급단가|판매단가|청구단가)$/,base:/^(공급가액|공급가|금액|공급금액|공급액)$/,t:/^(세액|부가세|부가가치세|VAT)$/i}).find(([,re])=>re.test(name))?.[0]||''
}
function header(line){
 const keys=line.map(identify)
 return keys.includes('n')&&(keys.includes('q')||keys.includes('p'))
}
// Excel quotes cells containing line breaks, tabs or quotation marks.
function parse(text){
 const list=[]
 let line=[],field='',quoted=false
 text=text.replace(/\r\n?/g,'\n')
 for(let i=0;i<=text.length;i++){
  const c=text[i]
  if(c===undefined&&quoted)throw Error('따옴표가 닫히지 않았습니다. 복사 범위를 확인하세요.')
  if(quoted){
   if(c!=='"')field+=c
   else if(text[i+1]==='"'){field+='"';i++}
   else quoted=false
  }else if(c==='"'&&!field)quoted=true
  else if(c==='\t'||c==='\n'||c===undefined){
   line.push(field.trim().replace(/[\n\t]+/g,' '));field=''
   if(c!=='\t'){if(line.some(Boolean))list.push(line);line=[]}
  }else field+=c
 }
 return list
}
function number(raw,decimal=false){
 const s=raw.trim().replace(/^[₩￦] */,'').replace(/ *원$/,'')
 if(s==='-'&&!decimal)return 0
 if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(s))return NaN
 const n=Number(s.replaceAll(',',''))
 return decimal?n:Number.isSafeInteger(n)?n:NaN
}
function infer(){
 const width=rows.reduce((a,r)=>Math.max(a,r.length),0)
 const titles=rows.find(header)
 const prior=Object.values(state.books).flatMap(b=>Array.isArray(b.pasteMaps)?b.pasteMaps:[])
  .filter(m=>m?.vendor===vendor.value.trim()&&Array.isArray(m.keys)&&m.keys.length===width&&m.keys.every(k=>!k||fields.includes(k)))
  .sort((a,b)=>b.time-a.time)[0]
 const hasDate=rows.some(r=>/^\d{1,4}[.\/ -]\d{1,2}([.\/ -]\d{1,2})?$/.test(r[0]))
 const offset=hasDate?1:0
 const withUnit=rows.some(r=>/^(EA|ROLL|R\/L|개|장|봉|조|세트|BOX|SET)$/i.test(r[offset+2]))
 const guess=[...(hasDate?['']:[]),'n',...(width-offset===3?[]:['s']),...(withUnit?['u']:[]),'q','p','base','t']
 const recognized=titles?.map(identify)
 const useSaved=prior&&(!titles||prior.header===JSON.stringify(titles))
 map=Array.from({length:width},(_,i)=>(useSaved?prior.keys:recognized||guess)[i]||'')
 origin=useSaved?'업체 저장 양식':titles?'열 제목 자동 인식':'기본 순서 추정'
 tax.value=map.includes('t')?'manual':'auto'
 columns()
}
function columns(){
 const sample=rows.slice(rows.findIndex(header)+1).find(r=>!header(r))||[]
 const titles=rows.find(header)
 $('pasteColumns').innerHTML=map.map((key,i)=>`<label>${i+1}열<small>${esc(titles?.[i]||sample[i]||'빈칸')}</small><select data-col="${i}"><option value="">제외</option>${fields.map(k=>`<option value="${k}" ${k===key?'selected':''}>${labels[k]}</option>`).join('')}</select></label>`).join('')
 render()
}
function render(){
 dirty=false
 draft=[]
 const keys=map.filter(Boolean)
 let problem=''
 if(new Set(keys).size!==keys.length)problem='같은 항목이 두 열에 지정되어 있습니다.'
 else if(!['n','q','p'].every(k=>keys.includes(k)))problem='품명·수량·단가 열을 각각 지정하세요.'
 $('pasteHint').textContent=rows.length?origin+' · '+(problem||'열 지정과 세액을 확인하세요. 등록하면 이 업체의 열 순서를 기억합니다.'):'날짜부터 금액 또는 부가세까지 열 제목과 함께 복사하세요. 날짜와 비고는 제외됩니다.'
 $('pasteReview').hidden=!!problem||!rows.length
 const skipped=[]
 const firstHeader=rows.findIndex(header)
 if(!problem)rows.forEach((r,i)=>{
  const item={line:i+1}
  fields.forEach(k=>item[k]=r[map.indexOf(k)]||'')
  const marker=clean(r.find(Boolean)||'')
  const empty=r.every(s=>!s||/^[-–—₩￦ ]+$/.test(s))
  const star=!item.q&&!item.p&&(/^[*＊]+$/.test(marker)||(/^\d[\d,]*$/.test(item.n)&&!!item.base&&!item.s&&!item.u))
  if(i<firstHeader||empty||star||header(r)||[marker,item.n].some(s=>/^(소계|합계|총계|누계|계|합계금액|총합계|청구합계|총금액|이월액)[:：]?$/.test(clean(s)))){
   skipped.push(i+1);return
  }
  draft.push(item)
 })
 $('pasteSkip').textContent=skipped.length?'제목·빈칸·합계 등 제외 행 (빈 줄 제외) '+skipped.join(', '):''
 drawRows()
}
function drawRows(){
 body.innerHTML=draft.map((r,i)=>`<tr><td>${r.line}</td>${fields.map(k=>k==='base'||k==='t'&&tax.value!=='manual'?'<td class="num"></td>':`<td><input aria-label="${r.line}행 ${labels[k]}" data-k="${k}" value="${esc(r[k])}"></td>`).join('')}<td></td><td><button data-remove="${i}">제외</button></td></tr>`).join('')
 check()
}
const signature=r=>JSON.stringify([r.v,r.n,r.s,r.q,r.p])
function check(){
 const v=vendor.value.trim(),mode=tax.value
 $('taxNotice').textContent=!draft.length?'':mode==='auto'&&!map.includes('t')?'세액 열이 없어 공급가액에 10%를 더합니다. 부가세 포함 여부를 확인하세요.':map.includes('t')&&mode!=='manual'?'명세서의 세액 대신 선택한 세액 계산 방식을 적용합니다.':''
 const seen=new Set(book().rows.map(signature))
 let errors=0,duplicates=0,base=0,vat=0
 const items=draft.map((r,i)=>{
  const tr=body.rows[i],q=number(r.q,true),p=number(r.p),n=r.n.trim(),s=r.s.trim()
  const amount=supply({q,p}),t=mode==='manual'?number(r.t):mode==='zero'?0:Math.round(amount/10)
  const item={v,n,s,q,p,t,mode,u:r.u.trim()||'EA'}
  const issues=[]
  if(!n)issues.push('품명 누락')
  if(!(q>0&&Number.isFinite(q)&&/^\d+(?:\.\d{1,3}0*)?$/.test(r.q.trim().replaceAll(',',''))))issues.push('수량 확인')
  if(!Number.isFinite(p))issues.push('단가 확인')
  if(!Number.isFinite(t))issues.push('세액 확인')
  if(r.base&&number(r.base)!==amount)issues.push('원본 공급가액 '+r.base)
  if(!issues.length&&!Number.isSafeInteger(amount+t))issues.push('금액 범위 초과')
  tr.cells[6].textContent=Number.isSafeInteger(amount)?fmt(amount):'—'
  if(mode!=='manual')tr.cells[7].textContent=Number.isSafeInteger(t)?fmt(t):'—'
  const id=signature(item),dup=seen.has(id)
  if(issues.length)errors++
  else {if(dup)duplicates++;seen.add(id);base+=amount;vat+=t}
  tr.className=issues.length?'bad':dup?'dup':''
  tr.cells[8].textContent=issues.join(' · ')||(dup?'중복 의심':'정상')
  return item
 })
 const ok=items.length&&v&&!errors&&Number.isSafeInteger(base+vat)
 apply.disabled=!ok
 $('pasteSum').textContent=!items.length?'등록할 품목이 없습니다':errors?errors+'행 수정 필요':!v?'거래업체명을 입력하세요':!ok?'합계 범위 초과':items.length+'개 · 공급가액 '+fmt(base)+'원 + 세액 '+fmt(vat)+'원 = '+fmt(base+vat)+'원'+(duplicates?' · 중복 의심 '+duplicates+'건':'')
 return {items,duplicates}
}
source.oninput=()=>{
 try{rows=parse(source.value);infer()}
 catch(e){rows=[];infer();$('pasteHint').textContent=e.message}
}
vendor.oninput=()=>check()
vendor.onchange=()=>{if(rows.length&&!dirty&&origin!=='직접 지정')infer()}
$('pasteColumns').onchange=e=>{
 if(dirty&&!confirm('열 지정을 변경하면 미리보기 수정 내용이 초기화됩니다. 계속할까요?')){
  e.target.value=map[e.target.dataset.col];return
 }
 map[e.target.dataset.col]=e.target.value
 origin='직접 지정'
 tax.value=map.includes('t')?'manual':'auto'
 render()
}
tax.onchange=()=>{dirty=true;drawRows()}
body.oninput=e=>{
 draft[e.target.closest('tr').sectionRowIndex][e.target.dataset.k]=e.target.value
 dirty=true
 check()
}
body.onclick=e=>{
 if(!e.target.hasAttribute('data-remove'))return
 draft.splice(Number(e.target.dataset.remove),1)
 dirty=true
 drawRows()
}
function resetPaste(){
 source.value=''
 rows=[]
 infer()
 source.focus()
}
$('openPaste').onclick=()=>{
 vendor.value=f.v.value.trim()
 $('pasteMonth').textContent=state.month
 $('pasteGuide').open=false
 dlg.showModal()
 dlg.scrollTop=0
 resetPaste()
 if(!vendor.value)vendor.focus()
}
$('pasteClear').onclick=resetPaste
$('pasteCancel').onclick=()=>dlg.close()
apply.onclick=()=>{
 const {items,duplicates}=check()
 if(apply.disabled)return
 if(!confirm(state.month+' · '+items[0].v+'\n'+$('pasteSum').textContent+(duplicates?'\n중복 의심 품목도 함께 추가됩니다.':'')+'\n기존 장부에 추가할까요?'))return
 const b=book(),v=items[0].v
 const maps=(Array.isArray(b.pasteMaps)?b.pasteMaps:[]).filter(m=>m?.vendor!==v||m?.keys?.length!==map.length)
 maps.push({vendor:v,keys:map.slice(),header:JSON.stringify(rows.find(header)||[]),time:Date.now()})
 const next={...b,rows:b.rows.concat(items),pasteMaps:maps}
 // Write once before updating the visible ledger, including on quota failure.
 try{
  if(blocked)throw Error()
  localStorage.setItem(key,JSON.stringify({...state,books:{...state.books,[state.month]:next}}))
 }catch{return alert('등록하지 못했습니다. 브라우저 저장 공간과 장부 상태를 확인하세요.')}
 state.books[state.month]=next
 expenseVendor=v
 if(editing===null&&!f.n.value&&!f.p.value)f.v.value=v
 dlg.close()
 draw()
 $('saved').textContent=items.length+'개 품목 등록 완료'
 window.folderSave?.('ledger')
}
})()
