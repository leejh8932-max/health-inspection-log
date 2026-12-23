'use strict'
const $=id=>document.getElementById(id)
const make=(tag,txt='',cls='')=>{let el=document.createElement(tag);el.className=cls;el.textContent=txt;return el}
const pictures=['explos.svg','image5.png','image6.png','image4.png','image1.gif','skull.svg','image2.gif','image3.gif','pollu.svg']
const names=['폭발성','인화성','산화성','고압가스','부식성','급성독성','느낌표','건강 유해성','환경 유해성']
const empty=()=>({product:'',supplier:'',signal:'',icons:[],H:[],P:[]})
const common={H:['피부에 심한 화상과 눈 손상을 일으킴','눈에 심한 손상을 일으킴','호흡기계 자극을 일으킬 수 있음','피부에 자극을 일으킴','흡입하면 유해함','암을 일으킬 것으로 의심됨','인화성 액체 및 증기','극인화성 에어로졸','고압가스 포함: 가열하면 폭발할 수 있음','삼켜서 기도로 유입되면 치명적일 수 있음','눈에 심한 자극을 일으킴','알레르기성 피부 반응을 일으킬 수 있음'],P:['취급 후에는 취급 부위를 철저히 씻으시오.','옥외 또는 환기가 잘 되는 곳에서만 취급하시오.','분진을 흡입하지 마시오.','불편함을 느끼면 의료기관의 진찰을 받으시오.','보호장갑·보호의·보안경·안면보호구를 착용하시오.','화기 또는 다른 점화원에 분사하지 마시오.','용기를 단단히 밀폐하시오.','환기가 잘 되는 곳에 보관하시오.','잠금장치를 하여 저장하시오.','환경으로 배출하지 마시오.','사용 전 취급 설명서를 확보하시오.','모든 안전 예방조치 문구를 읽고 이해하기 전에는 취급하지 마시오.']}
const sample=()=>({...empty(),product:'포틀랜드 시멘트(1종)',supplier:'예시 공급자',signal:'위험',icons:[4,6],H:common.H.slice(0,3),P:common.P.slice(0,4),example:true})
const storageKey='msds-formtec-draft-1'
let state={items:Array.from({length:4},empty),index:0,custom:{H:[],P:[]},fav:{H:[],P:[]},dx:0,dy:0}
try{state=JSON.parse(localStorage.getItem(storageKey))||state}catch{}
let full=false,errors=[]
const current=()=>state.items[state.index]
const used=r=>r.product.trim()||r.supplier.trim()||r.signal||r.icons.length||r.H.length||r.P.length
const persist=()=>{try{localStorage.setItem(storageKey,JSON.stringify(state));$('status').textContent='✓ 이 브라우저에 임시 저장됨'}catch{$('status').textContent='저장 공간 확인 필요'}}
function image(i){const img=make('img');img.src=pictures[i];img.alt=names[i];return img}
function toggle(arr,v){let i=arr.indexOf(v);if(i<0)arr.push(v);else arr.splice(i,1)}
function refresh(){persist();positions();preview()}
function positions(){
 $('positions').replaceChildren()
 state.items.forEach((r,i)=>{
  const b=make('button');b.append(make('b',(i+1)+'번'),r.product||'빈 칸');b.title=r.product;b.setAttribute('aria-pressed',i===state.index)
  b.onclick=()=>{state.index=i;render()};$('positions').append(b)
 })
}
function setIcons(){
 $('icons').replaceChildren()
 names.forEach((name,i)=>{
  const b=make('button');b.append(image(i),name);b.title='GHS0'+(i+1)+' '+name
  b.setAttribute('aria-pressed',current().icons.includes(i))
  b.onclick=()=>{toggle(current().icons,i);setIcons();refresh()};$('icons').append(b)
 })
 let clear=make('button','선택 해제');clear.onclick=()=>{current().icons=[];setIcons();refresh()};$('icons').append(clear)
 $('chosen').textContent=current().icons.length+'개 선택'
}
for(const k of ['H','P']){
 const section=$(k)
 section.innerHTML='<h2><span class=step>'+(k==='H'?'03</span>유해·위험문구':'04</span>예방조치문구')+' <small></small></h2><div class=row><input type=search style="flex:1" placeholder="문구 검색"><button>선택 해제</button></div><details class="pinPanel"><summary>고정 문구 관리</summary><div class=add><input placeholder="자주 쓰는 MSDS 문구 입력"><button class=chip>고정 추가</button></div><p class=hint>고정한 문구는 위에 표시됩니다. 인쇄하려면 체크하세요.</p><div class=pins></div></details><div class=list></div><div class=add><input placeholder="MSDS 원문 직접 입력"><button>추가 및 선택</button></div><p class=hint>☆를 누르면 상단에 고정되고 ★를 다시 누르면 해제됩니다. 인쇄 순서는 선택한 순서입니다.</p>'
 const search=section.querySelector('input'),input=section.querySelector('.list + .add input')
 const pin=section.querySelector('.pinPanel input'),savePin=section.querySelector('.pinPanel button')
 savePin.onclick=()=>{
  const s=pin.value.trim()
  if(!s)return pin.focus()
  if(!common[k].includes(s)&&!state.custom[k].includes(s))state.custom[k].push(s)
  if(!state.fav[k].includes(s))state.fav[k].push(s)
  search.value=pin.value='';phrases(k);persist();pin.focus()
 }
 pin.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)savePin.click()}
 search.oninput=()=>phrases(k)
 section.querySelector('button').onclick=()=>{current()[k]=[];phrases(k);refresh()}
 section.querySelector('.list + .add button').onclick=()=>{
  const s=input.value.trim();if(!s)return
  if(![...common[k],...state.custom[k]].includes(s))state.custom[k].push(s)
  if(!current()[k].includes(s))current()[k].push(s)
  search.value=input.value='';phrases(k);refresh()
 }
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)section.querySelector('.list + .add button').click()}
}
function removeCustom(k,s){
 if(!confirm('내 문구 목록에서 삭제할까요? 작성 중인 라벨과 보관함의 내용은 유지됩니다.'))return
 state.custom[k]=state.custom[k].filter(v=>v!==s)
 state.fav[k]=state.fav[k].filter(v=>v!==s)
 phrases(k);persist()
}
function pinList(k){
 const pane=$(k).querySelector('.pinPanel'),pins=pane.querySelector('.pins')
 pane.querySelector('summary').textContent='고정 문구 관리 · '+state.fav[k].length+'개'
 pins.replaceChildren()
 for(const s of new Set([...state.fav[k],...state.custom[k]])){
  const row=make('div','','pinRow'),active=state.fav[k].includes(s)
  const button=make('button',active?'★ 고정 해제':'☆ 고정')
  button.onclick=()=>{toggle(state.fav[k],s);phrases(k);persist()}
  row.append(make('span',s),button)
  if(state.custom[k].includes(s)){
   const del=make('button','삭제')
   del.onclick=()=>removeCustom(k,s);row.append(del)
  }
  pins.append(row)
 }
}
function phrases(k){
 pinList(k)
 const sec=$(k),list=sec.querySelector('.list'),q=sec.querySelector('input').value.trim().toLowerCase()
 list.replaceChildren()
 sec.querySelector('small').textContent=current()[k].length+'개 선택'
 const values=new Set([...state.fav[k],...state.custom[k],...common[k],...current()[k]])
 for(const s of values){
  if(!s.toLowerCase().includes(q))continue
  const line=make('div','','line'),label=make('label'),check=make('input'),starred=state.fav[k].includes(s),star=make('button',starred?'★':'☆',starred?'fav':'')
  star.title=starred?'고정 해제':'상단 고정';star.setAttribute('aria-label',star.title+' · '+s);star.onclick=()=>{toggle(state.fav[k],s);phrases(k);persist()}
  check.type='checkbox';check.checked=current()[k].includes(s)
  check.onchange=()=>{toggle(current()[k],s);if(!common[k].includes(s)&&!state.custom[k].includes(s))phrases(k);sec.querySelector('small').textContent=current()[k].length+'개 선택';refresh()}
  label.append(check,s);line.append(label,star)
  if(state.custom[k].includes(s)){
   const del=make('button','×');del.title='직접 등록한 문구 삭제'
   del.onclick=()=>removeCustom(k,s);line.append(del)
  }else if(!common[k].includes(s)){
   line.append(make('small','현재 라벨'))
  }
  list.append(line)
 }
 if(!list.children.length)list.append(make('small','일치하는 문구가 없습니다. 아래에 직접 입력할 수 있습니다.'))
}
function render(){
 const r=current()
 for(const k of ['product','supplier','signal']){
  $(k).value=r[k];$(k).oninput=()=>{r[k]=$(k).value;refresh()}
 }
 for(const k of ['H','P']){$(k).querySelector('input').value='';phrases(k)}
 setIcons();refresh()
}
$('all').onclick=()=>{
 if(!used(current()))return alert('복사할 라벨을 작성하세요.')
 if(state.items.some((r,j)=>j!==state.index&&used(r))&&!confirm('다른 세 칸의 내용을 현재 라벨로 교체할까요?'))return
 state.items=Array.from({length:4},()=>structuredClone(current()));full=true;render()
}
$('next').onclick=()=>{
 if(!used(current()))return alert('복사할 라벨을 작성하세요.')
 const i=(state.index+1)%4
 if(used(state.items[i])&&!confirm((i+1)+'번 칸의 내용을 교체할까요?'))return
 state.items[i]=structuredClone(current());state.index=i;render()
}
for(const id of ['clear','sample'])$(id).onclick=()=>{
 if(used(current())&&!confirm((poster?'현재 표지를 ':'선택한 칸을 ')+(id==='clear'?'비울까요?':'예시로 교체할까요?')))return
 state.items[state.index]=id==='clear'?empty():sample();full=false;render()
}
for(const k of ['dx','dy']){
 $(k).value=state[k]
 $(k).oninput=()=>{if($(k).validity.valid){state[k]=Number($(k).value);refresh()}}
 $(k).onchange=()=>$(k).value=state[k]
}
function label(r,i){
 const el=make('div','','label')
 el.style.left=4.95+101*(i%2)+state.dx+'mm'
 el.style.top=7+140*Math.floor(i/2)+state.dy+'mm'
 if(!used(r)){el.classList.add('blank');return el}
 const title=make('div',r.product,'title')
 const icons=make('div','','icons'+(r.icons.length>6?' more':r.icons.length>3?' many':''))
 r.icons.forEach(n=>icons.append(image(n)))
 const signal=make('div',r.signal==='해당 없음'?'':r.signal,'signal')
 const copy=make('div','','copy')
 for(const k of ['H','P']){
  if(!r[k].length)continue
  copy.append(make('b',k==='H'?'유해위험문구':'예방조치문구'))
  r[k].forEach(s=>copy.append(make('div','• '+s)))
 }
 const supplier=make('div','공급자 정보 : '+r.supplier,'supplier')
 el.append(title,icons,signal,copy,supplier)
 return el
}
let poster=false
$('posterClear').onclick=()=>$('clear').click()
function setFormat(large){
 poster=large
 $('posterMode').setAttribute('aria-pressed',large)
 $('labelsMode').setAttribute('aria-pressed',!large)
 for(const id of ['one','four','adjustments','slotPanel'])$(id).hidden=large
 $('dimensions').textContent=large?'210 × 297 mm':'99.1 × 140 mm'
 $('posterClear').hidden=!large
 preview()
}
$('posterMode').onclick=()=>setFormat(true)
$('labelsMode').onclick=()=>setFormat(false)
function fit(el){
 if(el.classList.contains('blank'))return true
 const end=el.lastChild
 const fits=()=>end.offsetTop+end.offsetHeight<=el.clientHeight-(poster?46:15)&&el.scrollWidth<=el.clientWidth+1
 for(let n=poster?22:10;!fits()&&n>=(poster?14:8);n-=.25){
  el.querySelector('.copy').style.fontSize=n+'pt'
  end.style.fontSize=Math.min(n,20)+'pt'
 }
 return fits()
}
function preview(){
 const zoom=document.querySelector('.zoom'),sheet=make('div','','sheet')
 $('printout').replaceChildren(sheet)
 sheet.classList.toggle('poster',poster)
 if(poster)sheet.append(label(current(),state.index))
 else state.items.forEach((r,i)=>sheet.append(label(r,i)))
 const stage=zoom.parentNode
 zoom.replaceChildren(sheet);errors=[]
 Array.from(sheet.children).forEach((el,index)=>{
  const i=poster?state.index:index
  const r=state.items[i]
  if(!fit(el))errors.push((poster?'':(i+1)+'번 ')+'내용이 인쇄 영역을 넘습니다. 문구와 인쇄 규격을 확인하세요.')
  if(used(r)&&(!r.product.trim()||!r.supplier.trim()||!r.signal||!r.icons.length||!r.H.length||!r.P.length))errors.push((poster?'':(i+1)+'번의 ')+'제품 정보, 신호어, 그림문자와 두 종류의 문구를 확인하세요.')
 })
 if(poster&&!used(current()))errors.push('제품 정보를 입력하거나 저장한 표지를 불러오세요.')
 const target=poster||full?sheet.cloneNode(true):sheet.children[state.index].cloneNode(true)
 $('printout').append(sheet)
 if(poster&&!used(current()))target.firstChild.textContent="제품 정보를 입력하세요"
 if(!poster&&!full){target.style.left=target.style.top='0';if(!used(current()))target.textContent='제품 정보를 입력하세요'}
 if(full&&!poster)Array.from(target.children).forEach((slot,i)=>{
  slot.tabIndex=0
  slot.setAttribute('role','button')
  slot.setAttribute('aria-label',(i+1)+'번 · '+(state.items[i].product||'빈 칸'))
  slot.setAttribute('aria-pressed',i===state.index)
  slot.onclick=()=>$('positions').children[i].click()
  slot.onkeydown=e=>{
   if(e.key!=='Enter'&&e.key!==' ')return
   e.preventDefault()
   slot.click()
   zoom.firstChild.children[i].focus({preventScroll:true})
  }
 })
 zoom.replaceChildren(target)
 const scale=Math.min((stage.clientWidth-34)/target.offsetWidth,Math.max(410,innerHeight-420)/target.offsetHeight)
 zoom.style.width=target.offsetWidth*scale+'px';zoom.style.height=target.offsetHeight*scale+'px';target.style.transform='scale('+scale+')'
 $('one').setAttribute('aria-pressed',!full);$('four').setAttribute('aria-pressed',full)
 $('which').textContent=poster?'A4 한 장 크게':(full?'A4 전체 · '+(state.index+1)+'번 선택':(state.index+1)+'번 라벨')+'　·　'+state.items.filter(used).length+' / 4칸'
 const msg=errors[0]||(!state.items.some(used)?'인쇄할 라벨이 없습니다.':current().example?'예시에서 시작한 라벨입니다. 실제 제품 정보와 대조하세요.':'')
 $('message').hidden=!msg;$('message').textContent=msg
}
$('one').onclick=()=>{full=false;preview()};$('four').onclick=()=>{full=true;preview()}
$('jump').onclick=()=>$('preview').scrollIntoView({behavior:'smooth'})
$('print').onclick=()=>{
 if(!poster)full=true
 preview()
 if(errors.length||!state.items.some(used))return alert(errors.join('\n')||'인쇄할 라벨이 없습니다.')
 $('summary').textContent=poster?'A4 한 장 크게 · '+current().product+'만 출력합니다.':'출력 위치　'+state.items.map((r,i)=>used(r)?(i+1)+'번 '+r.product:'').filter(Boolean).join(' / ')+' · 빈 칸은 출력하지 않습니다.'
 $('verify').checked=false;$('go').disabled=true;$('confirmPrint').showModal()
}
$('verify').onchange=()=>$('go').disabled=!$('verify').checked
$('go').onclick=async()=>{
 if(!$('verify').checked)return
 $('confirmPrint').close()
 try{
  await document.fonts.ready
  await Promise.all(Array.from($('printout').querySelectorAll('img'),img=>img.decode()))
 }catch{return alert('그림문자를 불러올 수 없습니다. 새로고침 후 다시 확인하세요.')}
 document.body.classList.add('ready');window.print()
}
window.onafterprint=()=>document.body.classList.remove('ready')
window.onresize=()=>{if(!document.body.classList.contains('ready'))preview()}
render()
