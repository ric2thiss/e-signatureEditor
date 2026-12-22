// Estimate paper brightness from the lighter pixels in each tile.
export function prepare(ctx,w,h){
 const pixels=ctx.getImageData(0,0,w,h).data
 const size=Math.max(24,Math.ceil(Math.max(w,h)/18))
 const cols=Math.ceil(w/size),rows=Math.ceil(h/size)
 const grid=[]
 const light=new Uint8Array(w*h)
 for(let i=0;i<light.length;i++){
  const j=i*4
  light[i]=255-(255-Math.min(pixels[j],pixels[j+1],pixels[j+2]))*pixels[j+3]/255
 }
 for(let y=0;y<h;y+=size)for(let x=0;x<w;x+=size){
  const hist=new Uint32Array(256)
  let n=0
  for(let v=y;v<Math.min(h,y+size);v+=2)for(let u=x;u<Math.min(w,x+size);u+=2){
   hist[light[v*w+u]]++;n++
  }
  let k=255,total=0
  while(k>0 && (total+=hist[k])<n*.16)k--
  grid.push(k)
 }
 const diff=new Uint8Array(w*h)
 for(let y=0;y<h;y++){
  const v=Math.max(0,y/size-.5),a=Math.floor(v)*cols,b=Math.min(a+cols,(rows-1)*cols),f=v%1
  for(let x=0;x<w;x++){
   const u=Math.max(0,x/size-.5),l=Math.floor(u),r=Math.min(cols-1,l+1),t=u%1
   const paper=(grid[a+l]*(1-t)+grid[a+r]*t)*(1-f)+(grid[b+l]*(1-t)+grid[b+r]*t)*f
   const i=y*w+x
   diff[i]=Math.max(0,paper-light[i])
  }
 }
 return {pixels,diff,w,h}
}
export function extract({pixels,diff,w,h},level,color,auto=true){
 const threshold=5+112*(1-level/100)**2
 const alpha=new Uint8ClampedArray(w*h)
 for(let i=0;i<alpha.length;i++)alpha[i]=(diff[i]-threshold)*255/(threshold+28)
 // Keep component pixels together in one buffer so we can filter entire marks.
 const seen=new Uint8Array(w*h),queue=new Int32Array(w*h)
 const marks=[]
 let end=0
 for(let i=0;i<alpha.length;i++){
  if(!alpha[i]||seen[i])continue
  const start=end
  queue[end++]=i;seen[i]=1
  let peak=0,l=w,r=0,t=h,b=0,sx=0,sy=0,xx=0,xy=0,yy=0
  for(let k=start;k<end;k++){
   const p=queue[k],x=p%w,y=Math.floor(p/w)
   peak=Math.max(peak,alpha[p])
   l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
   sx+=x;sy+=y;xx+=x*x;xy+=x*y;yy+=y*y
   for(let dy=-w;dy<=w;dy+=w)for(let dx=x?-1:0;dx<=(x<w-1?1:0);dx++){
    const q=p+dx+dy
    if(alpha[q]&&!seen[q]){queue[end++]=q;seen[q]=1}
   }
  }
  const n=end-start
  if(n<Math.max(4,w*h/350000)||peak<=48){
   for(let k=start;k<end;k++)alpha[queue[k]]=0
   continue
  }
  // Fit a straight line through the pixels, allowing for camera tilt.
  const vx=xx-sx*sx/n,vy=yy-sy*sy/n,cov=xy-sx*sy/n
  const horizontal=vx>=vy
  const span=horizontal?r-l+1:b-t+1
  const slope=cov/Math.max(1,vx,vy)
  const spread=Math.sqrt(Math.max(0,(Math.min(vx,vy)-slope*cov)/n))
  const line=span>=Math.max(24,(horizontal?w:h)*.15)&&Math.abs(slope)<.32&&spread<span*.022
  marks.push({start,end,l,r,t,b,n,line,span,score:Math.sqrt(n)*span})
 }
 let left=w,right=-1,top=h,bottom=-1,largest=0
 const main=auto&&marks.reduce((best,m)=>!m.line&&m.n>=14&&(!best||m.score>best.score)?m:best,null)
 for(const m of marks){
  if(main){
   const dx=Math.max(0,m.l-main.r,main.l-m.r)
   const dy=Math.max(0,m.t-main.b,main.t-m.b)
   // Allow nearby dots, initials and underlines. Reject distant rules and debris.
   const close=m.span<=main.span*1.2&&dy<=Math.max(4,main.span*.045)&&dx<=main.span*.13
   const distant=dy>Math.max(10,main.span*.24)||dx>Math.max(12,main.span*.65)
   if(m.line&&!close||distant){
    for(let k=m.start;k<m.end;k++)alpha[queue[k]]=0
    continue
   }
  }
  largest=Math.max(largest,m.n)
  left=Math.min(left,m.l);right=Math.max(right,m.r)
  top=Math.min(top,m.t);bottom=Math.max(bottom,m.b)
 }
 if(largest<14)return null
 const pad=Math.max(4,Math.round(Math.max(right-left,bottom-top)*.025))
 const out=document.createElement('canvas')
 out.width=right-left+1+2*pad;out.height=bottom-top+1+2*pad
 const c=out.getContext('2d'),im=c.createImageData(out.width,out.height)
 for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
  const p=y*w+x,j=((y-top+pad)*out.width+x-left+pad)*4
  if(!alpha[p])continue
  for(let k=0;k<3;k++)im.data[j+k]=color==='blue'?[22,56,157][k]:color==='black'?0:Math.max(0,255-(255-pixels[p*4+k])*Math.min(2,255/alpha[p]))
  im.data[j+3]=alpha[p]
 }
 c.putImageData(im,0,0)
 return {canvas:out,x:left-pad,y:top-pad}
}



