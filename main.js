import './theme.js'
import {createIcons,PenTool,ShieldCheck,CircleHelp,CloudUpload,ImagePlus,Lightbulb,Bookmark,Download,ScanLine,Layers,FolderOpen,Trash2,Eraser,Undo2,Hand,Pencil,Palette,Sun,Moon,Monitor} from 'lucide'
import {prepare,extract} from './extract.js'
const icons={PenTool,ShieldCheck,CircleHelp,CloudUpload,ImagePlus,Lightbulb,Bookmark,Download,ScanLine,Layers,FolderOpen,Trash2,Eraser,Undo2,Hand,Pencil,Palette,Sun,Moon,Monitor}
const $=id=>document.getElementById(id)
// Keep startup independent of any image extraction already in progress.
function finishStartup(){
 $('appLoader').classList.remove('startup')
}
// Leave the finished signature visible briefly after the underline.
const inkDuration=Math.max(0,...$('appLoader').getAnimations({subtree:true})
 .filter(animation=>animation.animationName==='write-ink')
 .map(animation=>animation.effect.getComputedTiming().endTime))
setTimeout(finishStartup,inkDuration+200)
document.addEventListener('keydown',finishStartup,{once:true})
const dialog=document.querySelector('dialog')
$('help').onclick=()=>dialog.showModal()
$('close').onclick=()=>dialog.close()
createIcons({icons})
let editing=null
let source,url,timer,db,base,strokes=[],offset=[0,0]
const warn=msg=>$('error').textContent=msg
function download(data,name){
 const a=document.createElement('a')
 a.href=data;a.download=(name.replace(/[^\p{L}\p{N} _-]/gu,'').trim()||'Signature')+'.png'
 a.click()
}
const name=()=>$('name').value.trim()||'Signature'
$('download').onclick=()=>download(url,name())
function render(){
 if(!source)return
 clearTimeout(timer)
 base=editing?{canvas:source,x:0,y:0}:extract(source,+$('level').value,$('color').value,$('auto').checked)
 url=null
 if(base){
  base.x+=offset[0];base.y+=offset[1]
  const out=document.createElement('canvas')
  redraw(out,strokes)
  url=out.toDataURL()
 }
 $('erase').hidden=!base
 $('result').hidden=!url
 if(url)$('result').src=url
 $('busy').textContent=url?'':'No ink detected. Increase sensitivity.'
 $('download').disabled=!url
 $('save').disabled=!url||!db
 $('save').lastChild.textContent=editing?'Save changes':'Save signature'
}
$('level').oninput=()=>{clearTimeout(timer);timer=setTimeout(render,80)}
$('color').onchange=render
$('name').oninput=()=>{$('save').disabled=!url||!db;$('save').lastChild.textContent=editing?'Save changes':'Save signature'}
function mode(edit){
 $('copy').hidden=$('editNote').hidden=!editing
 $('extraction').hidden=document.querySelector('.cleanup').hidden=!!editing
 $('reset').textContent=editing?'Cancel':'Start over'
 $('crop').textContent=editing?'Crop signature':'Crop original photo'
 $('cropDialog').querySelector('h2').textContent=$('crop').textContent
 $('controls').querySelector('h2').textContent=editing?'Edit saved signature':'Refine signature'
 $('upload').hidden=edit; document.getElementById('sample').toggleAttribute('hidden',edit)
 $('controls').hidden=!edit
 $('badge').textContent=edit?'Your signature':'Example'
}
$('reset').onclick=()=>{
 editing=null;clearTimeout(timer);strokes=[];offset=[0,0];base=null;$('erase').hidden=true
 original=source=url=null;mode(false);warn('')
 $('result').hidden=true;$('result').removeAttribute('src');$('busy').textContent=''
}
async function load(file){
 if(!file)return
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>20*1024**2)return warn('Choose a JPG, PNG or WebP file up to 20 MB.')
 warn('');$('busy').textContent='Extracting ink…';$('appLoader').classList.add('show');$('sample').toggleAttribute('hidden',true)
 try{
  const img=await createImageBitmap(file)
  const scale=Math.min(1,3000/Math.max(img.width,img.height))
  const canvas=document.createElement('canvas')
  const w=canvas.width=Math.max(1,Math.round(img.width*scale)),h=canvas.height=Math.max(1,Math.round(img.height*scale))
  const ctx=canvas.getContext('2d')
  ctx.drawImage(img,0,0,w,h);img.close()
  document.getElementById('auto').checked=true;original=canvas; source=prepare(ctx,w,h)
  $('name').value='Signature '+(Number($('count').textContent)+1)
  $('level').value=50;$('color').value='original'
  mode(true);render()
 }catch{
  $('reset').click();warn('Could not process this image. Try a smaller, cropped photo.')
 }finally{
  $('appLoader').classList.remove('show')
 }
}
document.querySelector('.choose').onclick=()=>$('file').click()
$('file').onchange=e=>{load(e.target.files[0]);e.target.value=''}
const drop=$('drop')
drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')}
drop.ondragleave=()=>drop.classList.remove('over')
drop.ondrop=e=>{e.preventDefault();drop.ondragleave();load(e.dataTransfer.files[0])}
function transaction(fn,done){
 try{
  const tx=db.transaction('images','readwrite')
  fn(tx.objectStore('images'))
  tx.oncomplete=done
  tx.onabort=failed
 }catch{failed()}
}
function failed(){
 $('copy').disabled=false
 warn('Browser storage unavailable or full. Download the PNG to keep a copy.')
 $('save').disabled=!url||!db
}
function refresh(){
 const request=db.transaction('images').objectStore('images').getAll()
 request.onerror=failed
 request.onsuccess=()=>{
  const entries=request.result.reverse()
  $('count').textContent=entries.length;$('empty').hidden=!!entries.length
  $('cards').replaceChildren()
  for(const item of entries){
   const card=document.createElement('article')
   card.innerHTML='<img alt="Saved signature"><div class="row"><h3></h3><button title="Edit signature"><i data-lucide="pencil"></i>Edit</button><button title="Download PNG"><i data-lucide="download"></i></button><button title="Delete signature"><i data-lucide="trash-2"></i></button></div>'
   card.querySelector('img').src=item.url
   card.querySelector('h3').textContent=item.name
   const [edit,get,del]=card.querySelectorAll('button')
   edit.onclick=async()=>{
    if(source&&!$('save').disabled&&!confirm('Leave the current signature and open this saved version?'))return
    const img=card.querySelector('img')
    try{await img.decode()}catch{return warn('This saved signature could not be opened.')}
    $('reset').click()
    editing=item
    original=document.createElement('canvas')
    original.width=img.naturalWidth;original.height=img.naturalHeight
    original.getContext('2d').drawImage(img,0,0)
    source=original
    $('name').value=item.name
    mode(true);render()
    $('controls').scrollIntoView({block:'center'})
   }
   get.onclick=()=>download(item.url,item.name)
   del.onclick=()=>{
    if(confirm('Delete “'+item.name+'” from this browser?'))transaction(s=>s.delete(item.id),()=>{if(editing?.id===item.id)$('reset').click();refresh()})
   }
   $('cards').append(card)
  }
  createIcons({icons})
 }
}
function saveImage(copy){
 const target=editing
 const data={name:name(),url}
 if(target&&copy&&data.name===target.name)data.name=data.name.slice(0,48)+' (copy)'
 $('save').disabled=$('copy').disabled=true
 transaction(store=>{
  if(target&&!copy)store.put({...data,id:target.id})
  else store.add(data)
 },()=>{
  $('copy').disabled=false
  if(target&&editing===target){
   $('reset').click()
   $('cards').scrollIntoView({block:'nearest'})
  }else if(!target&&data.url===url){
   warn('');$('save').lastChild.textContent='Saved'
  }
  refresh()
 })
}
$('save').onclick=()=>saveImage(false)
$('copy').onclick=()=>saveImage(true)
try{
 const request=indexedDB.open('inkkeep',1)
 request.onupgradeneeded=()=>request.result.createObjectStore('images',{keyPath:'id',autoIncrement:true})
 request.onsuccess=()=>{db=request.result;refresh();if(source)render()}
 request.onerror=failed
}catch{failed()}

let original,anchor,box
const cropDialog=$('cropDialog'),canvas=$('cropCanvas'),ctx=canvas.getContext('2d')
function paint(){
 ctx.clearRect(0,0,canvas.width,canvas.height)
 ctx.drawImage(original,0,0)
 if(!box)return
 const [x,y,w,h]=box
 ctx.fillStyle='rgba(0,0,0,.55)'
 ctx.beginPath()
 ctx.rect(0,0,canvas.width,canvas.height)
 ctx.rect(x,y,w,h)
 ctx.fill('evenodd')
 ctx.lineWidth=2*canvas.width/canvas.clientWidth
 ctx.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue('--crop')
 ctx.strokeRect(x,y,w,h)
}
$('crop').onclick=()=>{
 canvas.width=original.width;canvas.height=original.height
 box=anchor=null
 $('applyCrop').disabled=true
 cropDialog.showModal()
 paint()
}
function point(e){
 const r=canvas.getBoundingClientRect()
 return [Math.round(canvas.width*Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))),
 Math.round(canvas.height*Math.max(0,Math.min(1,(e.clientY-r.top)/r.height)))]
}
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId)
 anchor=point(e);box=null;$('applyCrop').disabled=true;paint()
}
canvas.onpointermove=e=>{
 if(!anchor)return
 const [x,y]=point(e),[a,b]=anchor
 box=[Math.min(x,a),Math.min(y,b),Math.abs(x-a),Math.abs(y-b)]
 $('applyCrop').disabled=box[2]<8||box[3]<8
 paint()
}
canvas.onlostpointercapture=()=>anchor=null
function useRegion(x,y,w,h){
 const cropped=document.createElement('canvas')
 cropped.width=w;cropped.height=h
 const context=cropped.getContext('2d')
 context.drawImage(original,-x,-y)
 offset=[x,y]
 source=editing?cropped:prepare(context,w,h)
 cropDialog.close();render()
}
$('applyCrop').onclick=()=>useRegion(...box)
$('full').onclick=()=>useRegion(0,0,original.width,original.height)
$('cancel').onclick=()=>cropDialog.close()
cropDialog.onclose=()=>{canvas.width=canvas.height=0}


$('auto').onchange=render



// Store brush paths in original image coordinates so crops and re-extraction
// keep the eraser aligned even if the detected ink bounds change.
const editor=$('eraserDialog'),ink=$('editInk'),ring=$('brushRing')
let draft=[],active=null
function eraseSegment(ctx,a,b,width){
 ctx.globalCompositeOperation='destination-out'
 ctx.lineCap='round'
 ctx.lineWidth=width
 ctx.beginPath()
 if(a===b){
  ctx.arc(a[0]-base.x,a[1]-base.y,width/2,0,Math.PI*2)
  ctx.fill()
 }else{
  ctx.moveTo(a[0]-base.x,a[1]-base.y)
  ctx.lineTo(b[0]-base.x,b[1]-base.y)
  ctx.stroke()
 }
}
function redraw(target,paths){
 target.width=base.canvas.width
 target.height=base.canvas.height
 const ctx=target.getContext('2d')
 ctx.drawImage(base.canvas,0,0)
 for(const {points,width} of paths){
  points.forEach((p,i)=>eraseSegment(ctx,points[i-1]||p,p,width))
 }
}
function refreshEditor(){
 active=null
 redraw(ink,draft)
 $('undo').disabled=$('restore').disabled=!draft.length

}
$('erase').onclick=()=>{
 clearTimeout(timer)
 render()
 if(!base)return
 draft=strokes.slice()
 refreshEditor()
 editor.showModal()
 resetView()
}
$('brush').oninput=()=>$('size').textContent=$('brush').value+' px'
function brushPoint(e){
 const r=ink.getBoundingClientRect(),parent=$('surface').getBoundingClientRect()
 const size=+$('brush').value
 ring.hidden=false
 ring.style.width=ring.style.height=size+'px'
 ring.style.left=(e.clientX-parent.left)+'px'
 ring.style.top=(e.clientY-parent.top)+'px'
 return [base.x+(e.clientX-r.left)*ink.width/r.width,base.y+(e.clientY-r.top)*ink.height/r.height]
}
ink.onpointerdown=e=>{
 if(panning||active||e.button!==0)return
 ink.setPointerCapture(e.pointerId)
 const p=brushPoint(e)
 active={id:e.pointerId,points:[p],width:+$('brush').value*ink.width/ink.getBoundingClientRect().width}
 draft.push(active)
 eraseSegment(ink.getContext('2d'),p,p,active.width)
 $('undo').disabled=$('restore').disabled=false
}
ink.onpointermove=e=>{
 if(panning||active&&active.id!==e.pointerId)return
 const p=brushPoint(e)
 if(!active)return
 eraseSegment(ink.getContext('2d'),active.points.at(-1),p,active.width)
 active.points.push(p)
}
ink.onpointerleave=()=>ring.hidden=true
ink.onlostpointercapture=e=>{if(active?.id===e.pointerId)active=null;ring.hidden=true}
$('undo').onclick=()=>{draft.pop();refreshEditor()}
$('restore').onclick=()=>{draft=[];refreshEditor()}
$('discard').onclick=()=>editor.close()
$('applyErase').onclick=()=>{
 strokes=draft
 editor.close()
 render()
}
editor.onclose=()=>{active=null;draft=[];ring.hidden=true;ink.width=ink.height=0}


const surface=$('surface')
const scales=[1,1.5,2,3,4,6,8,12,16]
let step=0,tx=0,ty=0,panning=false,drag=null
function updateView(){
 const scale=scales[step]
 const width=Math.min(surface.clientWidth,surface.clientHeight*ink.width/ink.height)
 ink.style.width=width+'px'
 const limitX=Math.max(0,(width*scale-surface.clientWidth)/2)
 const limitY=Math.max(0,(width*ink.height/ink.width*scale-surface.clientHeight)/2)
 tx=Math.max(-limitX,Math.min(limitX,tx))
 ty=Math.max(-limitY,Math.min(limitY,ty))
 ink.style.transform='translate('+tx+'px,'+ty+'px) scale('+scale+')'
 $('zoomValue').textContent=scale*100+'%'
 $('zoomOut').disabled=step===0
 $('zoomIn').disabled=step===scales.length-1
 ring.hidden=true
}
function setPan(value){
 if(active)return
 panning=value
 drag=null
 ring.hidden=true
 surface.classList.toggle('pan',value)
 $('panMode').setAttribute('aria-pressed',value)
 $('drawMode').setAttribute('aria-pressed',!value)
}
function resetView(){
 if(active)return
 step=tx=ty=0
 setPan(false)
 updateView()
}
function zoom(delta,x=0,y=0){
 if(active||drag)return
 const next=Math.max(0,Math.min(scales.length-1,step+delta))
 const ratio=scales[next]/scales[step]
 tx=x+(tx-x)*ratio
 ty=y+(ty-y)*ratio
 step=next
 updateView()
}
$('zoomIn').onclick=()=>zoom(1)
$('zoomOut').onclick=()=>zoom(-1)
$('fit').onclick=resetView
$('panMode').onclick=()=>setPan(true)
$('drawMode').onclick=()=>setPan(false)
surface.addEventListener('wheel',e=>{
 if(e.ctrlKey||!e.deltaY)return
 e.preventDefault()
 const r=surface.getBoundingClientRect()
 zoom(-Math.sign(e.deltaY),e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2)
},{passive:false})
surface.onpointerdown=e=>{
 if(!panning||drag||e.button!==0)return
 surface.setPointerCapture(e.pointerId)
 drag={id:e.pointerId,x:e.clientX-tx,y:e.clientY-ty}
}
surface.onpointermove=e=>{
 if(drag?.id!==e.pointerId)return
 tx=e.clientX-drag.x
 ty=e.clientY-drag.y
 updateView()
}
surface.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null}
new ResizeObserver(()=>{if(editor.open&&ink.height)updateView()}).observe(surface)
