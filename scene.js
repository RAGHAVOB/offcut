const woods=['#e8bb85','#dfaa70','#e2b077','#ecc394']
export const colors=['#cafa68','#a69aff','#ffac72','#7cd7df','#f1a9c6']
export const color=s=>colors[(s.id-1)%colors.length]
const mono="Consolas,monospace"
export const pad=n=>String(n).padStart(2,'0')
function texture(){
 const c=document.createElement('canvas');c.width=1024;c.height=700
 const t=c.getContext('2d'),p=t.createImageData(c.width,c.height)
 let seed=214,rand=()=>((seed=seed*16807%2147483647)/2147483647)
 const lines=Array.from({length:1500},()=>rand()-.5)
 for(let y=0;y<700;y++)for(let x=0;x<1024;x++){
 const X=x/1024,Y=y/700,dx=(X-.69),dy=(Y-.37)
 const field=y+5*Math.sin(x/130+y/37)+2*Math.sin(x/66-y/46)+Math.sin(x/36+y/11)-dy*540*Math.exp(-dx*dx*26-dy*dy*74)
 const vein=field*.54+1.4*Math.sin(field/6+X)+Math.sin(x/112)
 const noise=lines[Math.floor(field+300)]*13+(rand()-.5)*19
 const n=225+noise+6*Math.sin(field*.13)+4*Math.sin(vein*.3)-19*Math.pow(Math.max(0,Math.sin(vein)),12)-28*Math.exp(-dx*dx*200-dy*dy*2600)
 let i=(y*1024+x)*4;p.data.set([n,n-8,n-15,255],i)
 }
 t.putImageData(p,0,0);return c.toDataURL('image/jpeg',.92)
}
const grain=texture()
const label=(x,y,str,fill='#ccd0cf',anchor='start',size=13)=>'<text x="'+x+'" y="'+y+'" fill="'+fill+'" font-family="'+mono+'" font-size="'+size+'" text-anchor="'+anchor+'">'+str+'</text>'
export function scene(plan,index,flat,zoom,angle){
 if(!plan.sheets.length)return '<svg viewBox="0 0 800 360">'+label(400,180,'No pieces fit. Try a smaller size or add stock.','#ddd','middle',18)+'</svg>'
 const all=index===-1&&!flat,shown=all?plan.sheets.slice(0,4):[plan.sheets[Math.max(0,index)]]
 const N=shown.length,spread=N>1?Math.min(76,168/(N-1)):0
 const a=flat?1:Math.cos(angle),b=flat?0:-Math.sin(angle)*.55,c=flat?0:Math.sin(angle),d=flat?1:Math.cos(angle)*.55
 const X=s=>a*s.w+c*s.h,Y=s=>d*s.h-b*s.w
 const k=Math.min((flat?625:545)/Math.max(...shown.map(X)),(376-spread*(N-1))/Math.max(...shown.map(Y)))
 let out='<svg role="img" aria-label="Cut plan. Select a layer to inspect a sheet." viewBox="0 0 840 428"><defs><image id="oak" href="'+grain+'" width="1" height="1" preserveAspectRatio="none"/><pattern id="hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 0V10" stroke="#322419" stroke-opacity=".5" stroke-width="2"/></pattern></defs><g transform="translate(420 213) scale('+zoom+')">'
 for(let i=N-1;i>=0;i--){
 const s=shown[i],sid=plan.sheets.indexOf(s),w=s.w*k,h=s.h*k,dy=(i-(N-1)/2)*spread
 const x=-(X(s)*k)/2,y=dy-(b*w+d*h)/2
 const M='matrix('+[a,b,c,d,x,y].join(' ')+')',clr=color(s)
 out+='<g class="layer" data-i="'+sid+'"><title>Sheet '+pad(s.id)+' · '+s.w+' × '+s.h+' mm</title>'
 if(!flat){
 for(let v=9;v>0;v--)out+='<g transform="translate(0 '+v+')"><rect transform="'+M+'" width="'+w+'" height="'+h+'" fill="'+(v%3===0?'#67412a':'#b48250')+'"/></g>'
 out+='<path fill="#411f0d" opacity=".32" d="M'+x+' '+y+'l'+c*h+' '+d*h+'v9l'+(-c*h)+' '+(-d*h)+'Z"/>'
 }
 out+='<g transform="'+M+'"><rect class="edge" width="'+w+'" height="'+h+'" fill="'+woods[(s.id-1)%4]+'" stroke="#fde0a9"/><use href="#oak" transform="scale('+w+' '+h+')" style="mix-blend-mode:multiply"/><rect width="'+w+'" height="'+h+'" fill="url(#hatch)"/>'
 for(let [u,p] of s.parts.entries()){
 const xx=p.x*k,yy=p.y*k,ww=p.w*k,hh=p.h*k
 out+='<rect x="'+xx+'" y="'+yy+'" width="'+ww+'" height="'+hh+'" fill="#edc18b" stroke="#362314" stroke-width="1.25"/><svg x="'+xx+'" y="'+yy+'" width="'+ww+'" height="'+hh+'"><use href="#oak" transform="translate('+(-xx)+' '+(-yy)+') scale('+w+' '+h+')" style="mix-blend-mode:multiply"/></svg>'
 if(Math.min(ww,hh)>19)out+=label(xx+ww/2,yy+hh/2+5,pad(u+1),'#56381e','middle',Math.min(17,ww*.34,hh*.45))
 }
 out+='</g>'
 if(all){
 const right=i%2===0,px=right?-x:x,py=right?y+b*w+d*h:y,dir=right?1:-1
 const tx=dir*321,ty=py+(right?-20:20)
 out+='<path d="M'+px+' '+py+' L'+(px+dir*22)+' '+ty+' H'+tx+'" fill="none" stroke="'+clr+'" opacity=".8"/><circle cx="'+px+'" cy="'+py+'" r="4" fill="'+clr+'" stroke="#202322"/>'
 const anchor=right?'start':'end'
 out+=label(tx+dir*8,ty+4,'S–'+pad(s.id),clr,anchor,15)+label(tx+dir*8,ty+22,s.parts.length+' pcs','#b5b8bd',anchor,13)
 }else{
 out+=label(-385,-120,'S–'+pad(s.id),clr,'start',16)+label(-385,-97,s.w+' × '+s.h+' mm','#e0e0db')+label(-385,-76,s.parts.length+' pcs','#b5b8bd')
 }
 out+='</g>'
 }
 return out+'</g></svg>'
}
