(()=>{
const key='msds-label-library-v1'
let records=[]
const valid=window.validMsdsRecord
function read(){
 try{
  const data=JSON.parse(localStorage.getItem(key)||'[]')
  if(!Array.isArray(data)||!data.every(valid))throw Error()
  records=data
  $('libraryBtn').textContent='내 경고표지 · '+records.length
  return true
 }catch{alert('보관함을 읽을 수 없습니다. 브라우저 저장 설정을 확인하세요.');return false}
}
function write(rows){
 try{localStorage.setItem(key,JSON.stringify(rows));window.folderSave?.('msds')}
 catch{alert('저장에 실패했습니다. 브라우저 저장 공간을 확인하세요.');return false}
 return read()
}
const notice=s=>{$('libStatus').textContent=s}
$('saveLabel').onclick=()=>{
 if(!current().product.trim())return alert('먼저 제품명을 입력하세요.')
 $('saveName').value=current().product.trim()
 $('naming').showModal();$('saveName').select()
}
$('naming').querySelector('form').onsubmit=e=>{
 e.preventDefault()
 const name=$('saveName').value.trim()
 if(!name)return alert('저장 이름을 입력하세요.')
 if(!read())return
 if(records.some(r=>r.name===name)&&!confirm('“'+name+'” 표지를 현재 내용으로 덮어쓸까요? 다른 이름으로 저장하려면 취소하세요.'))return
 if(write([{name,saved:new Date().toLocaleDateString('ko-KR'),label:structuredClone(current())},...records.filter(r=>r.name!==name)])){
  $('naming').close();$('status').textContent='✓ 내 경고표지에 저장됨'
 }
}
function show(){
 const list=$('savedList'),q=$('lookup').value.trim().toLowerCase()
 list.replaceChildren()
 $('downloadLabels').disabled=!records.length
 for(const r of records){
  const x=r.label
  if(![r.name,x.product,x.supplier].join(' ').toLowerCase().includes(q))continue
  const card=make('div','','savedCard'),row=make('div','','row'),load=make('button','불러오기','primary'),del=make('button','삭제')
  row.append(make('b',r.name),make('i'),load,del)
  const detail=make('div','','row')
  x.icons.forEach(n=>detail.append(image(n)))
  detail.append(make('small',(x.signal||'신호어 미선택')+' · 유해위험 '+x.H.length+'개 · 예방조치 '+x.P.length+'개'))
  card.append(row,make('small',x.product+' / '+(x.supplier||'공급자 미입력')+' · '+r.saved),detail)
  load.onclick=()=>{
   if(used(current())&&!confirm((poster?'현재 표지를 “':(state.index+1)+'번 칸을 “')+r.name+'” 표지로 교체할까요?'))return
   state.items[state.index]=structuredClone(x);full=false;render();$('library').close()
   $('product').scrollIntoView({block:'center'})
  }
  del.onclick=()=>{
   if(!confirm('보관함에서 “'+r.name+'” 표지를 삭제할까요? 작성 중인 표지는 유지됩니다.'))return
   if(read()&&write(records.filter(v=>v.name!==r.name)))show()
  }
  list.append(card)
 }
 if(!list.children.length)list.append(make('p',q?'일치하는 표지가 없습니다.':'자주 쓰는 라벨을 선택한 뒤 ‘현재 표지 저장’을 눌러 보세요.','hint'))
}
$('libraryBtn').onclick=()=>{
 if(!read())return
 $('lookup').value='';notice('');$('dest').textContent=poster?'현재 표지로 불러오기':(state.index+1)+'번 칸에 불러오기';show();$('library').showModal()
}
$('lookup').oninput=show
$('downloadLabels').onclick=()=>{
 if(!read())return
 const a=make('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify({format:key,records})],{type:'application/json'}))
 a.download='MSDS_경고표지_보관함_'+new Date().toISOString().slice(0,10)+'.json'
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
$('uploadLabels').onchange=async e=>{
 const file=e.target.files[0];e.target.value=''
 if(!file)return
 try{
  const data=JSON.parse(await file.text())
  if(data.format!==key||!Array.isArray(data.records)||!data.records.every(valid))throw Error()
  if(!read())return
  const merged=records.slice()
  for(const r of data.records){
   if(merged.some(v=>JSON.stringify(v.label)===JSON.stringify(r.label)&&v.name===r.name))continue
   let name=r.name,n=2
   while(merged.some(v=>v.name===name))name=r.name+' ('+(n++)+')'
   merged.push({...r,name})
  }
  const count=merged.length-records.length
  if(count&&!confirm(count+'개를 보관함에 추가할까요? 같은 이름은 번호를 붙여 보존합니다.'))return
  if(write(merged)){$('lookup').value='';show();notice(count+'개 추가 완료')}
 }catch{notice('MSDS 경고표지 보관함에서 내보낸 JSON 파일을 선택하세요.')}
}
read()
})()
