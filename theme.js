const root=document.documentElement
const system=matchMedia('(prefers-color-scheme: dark)')
const custom=document.getElementById('custom')
const mono=document.getElementById('mono')
const modes=document.querySelectorAll('[data-mode]')
const swatches=[]
// Aqua Splash (PANTONE 14-4812), Pantone's 2027 Color of the Year.
// Keep the default calm and bright, while still allowing saved preferences to win.
let mode='system',accent='#70d6d1'
try{
 const saved=JSON.parse(localStorage.getItem('ricink-theme'))
 if(['system','light','dark'].includes(saved?.mode))mode=saved.mode
 if(/^#[0-9a-f]{6}$/i.test(saved?.accent))accent=saved.accent
}catch{ /* Storage may be unavailable in private browsing. */ }

function luminance(rgb){
 return rgb.reduce((sum,value,i)=>{
  const c=value/255
  return sum+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4)
 },0)
}
function apply(){
 const dark=mode==='dark'||mode==='system'&&system.matches
 root.dataset.theme=dark?'dark':'light'
 for(const b of modes)b.setAttribute('aria-pressed',b.dataset.mode===mode)
 for(const b of swatches)b.setAttribute('aria-pressed',b.dataset.color===accent)
 mono.setAttribute('aria-pressed',!accent)
 custom.classList.toggle('selected',!!accent&&!swatches.some(b=>b.dataset.color===accent))
 for(const key of ['--link','--accent','--on','--crop'])root.style.removeProperty(key)
 if(!accent)return
 custom.value=accent
 const rgb=accent.slice(1).match(/../g).map(v=>parseInt(v,16))
 root.style.setProperty('--accent',accent)
 root.style.setProperty('--on',luminance(rgb)>.179?'#000':'#fff')
 // Keep text and icons legible even for very light or dark custom colors.
 function contrastColor(lighten){
  let result=rgb
  while(lighten?luminance(result)<.39:luminance(result)>.12){
   result=result.map(c=>lighten?Math.ceil(c+(255-c)*.1):Math.floor(c*.9))
  }
  return 'rgb('+result.join(',')+')'
 }
 root.style.setProperty('--link',contrastColor(dark))
 root.style.setProperty('--crop',contrastColor(false))
}
function save(){
 apply()
 try{localStorage.setItem('ricink-theme',JSON.stringify({mode,accent}))}catch{}
}
for(const b of modes)b.onclick=()=>{mode=b.dataset.mode;save()}
for(const [label,color] of Object.entries({Aqua:'#70d6d1',Blue:'#2264ce',Teal:'#08786b',Green:'#508332',Amber:'#eba928',Red:'#c34236'})){
 const b=document.createElement('button')
 b.title=label
 b.setAttribute('aria-label',label)
 b.dataset.color=color
 b.style.setProperty('--swatch',color)
 b.onclick=()=>{accent=color;save()}
 custom.parentElement.before(b)
 swatches.push(b)
}
custom.oninput=()=>{accent=custom.value;save()}
mono.onclick=()=>{accent='';save()}
system.onchange=apply
apply()
