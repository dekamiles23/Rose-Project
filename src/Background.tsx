import {useEffect,useRef} from 'react';
const waves=[
 [.72,.13,.18,0,'#3B0A2A','#1A0414',80],[.62,.10,.14,1.1,'#4A0D35','#200818',65],
 [.58,.09,.22,2.3,'#7B1255','#3A0828',55],[.50,.08,.19,.7,'#6A0E4A','#2E0620',50],
 [.44,.07,.28,3.5,'#C42070','#5C0E3C',40],[.38,.06,.25,1.8,'#A81860','#480A30',35],
 [.32,.04,.35,4.2,'#E03080','#7A1248',22]
] as const;
function rgba(hex:string,a:number) { return 'rgba('+parseInt(hex.slice(1,3),16)+','+parseInt(hex.slice(3,5),16)+','+parseInt(hex.slice(5,7),16)+','+a/255+')'; }
export function Background() {
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const canvas=ref.current!, ctx=canvas.getContext('2d')!; let frame=0,t=0,last=0;
  const draw=(ms:number)=>{
   frame=requestAnimationFrame(draw); if(ms-last<33) return; last=ms; t+=.033;
   const w=canvas.clientWidth,h=canvas.clientHeight,d=window.devicePixelRatio||1;
   if(!w||!h)return;
   if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);}
   ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
   for(const [base,amp,speed,phase,c1,c2,alpha] of waves) {
    const y=(x:number)=>h*base+h*amp*(.65*Math.sin(x/w*2*Math.PI+t*speed+phase)+.35*Math.sin(x/w*2*Math.PI*2.1+t*speed*.7+phase+1));
    ctx.beginPath();ctx.moveTo(0,h);ctx.lineTo(0,y(0));
    for(let i=0;i<6;i++){const x0=i*w/6,x1=(i+1)*w/6,step=w/6;ctx.bezierCurveTo(x0+step/3,y(x0+step/3),x1-step/3,y(x1-step/3),x1,y(x1));}
    ctx.lineTo(w,h);ctx.closePath();const g=ctx.createLinearGradient(0,h*base-h*amp,0,h*base+h*amp*.5);g.addColorStop(0,rgba(c1,alpha));g.addColorStop(1,rgba(c2,alpha));ctx.fillStyle=g;ctx.fill();
   }
   for(const [yr,xr,th,p] of [[.28,.30,.012,0],[.45,.22,.009,1.4],[.60,.18,.007,2.8]]) {
    const a=28*(.5+.5*Math.sin(t*.4+p)),y=h*yr+h*.04*Math.sin(t*.3+p),g=ctx.createLinearGradient(0,0,w,0);
    g.addColorStop(0,'transparent');g.addColorStop(xr-.15,'transparent');g.addColorStop(xr,'rgba(255,200,230,'+a/255+')');g.addColorStop(xr+.15,'transparent');g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(0,y,w,Math.max(1,h*th));
   }
   const v=ctx.createLinearGradient(0,0,0,h);v.addColorStop(0,'rgba(8,1,5,.627)');v.addColorStop(.25,'transparent');v.addColorStop(.75,'transparent');v.addColorStop(1,'rgba(8,1,5,.549)');ctx.fillStyle=v;ctx.fillRect(0,0,w,h);
  };frame=requestAnimationFrame(draw);return()=>cancelAnimationFrame(frame);
 },[]);
 return <div className="background"><canvas ref={ref}/></div>;
}