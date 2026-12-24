let posterFontPromise;
export function loadPosterFont(){if(!globalThis.FontFace||!globalThis.document?.fonts)return Promise.resolve();if(!posterFontPromise){const face=new FontFace('PosterSans',`url(${new URL('./vendor/oswald-bold.ttf',import.meta.url)})`,{weight:'700'});posterFontPromise=face.load().then(font=>{document.fonts.add(font);}).catch(error=>{posterFontPromise=null;throw error;});}return posterFontPromise;}
const C={red:'#ef563a',lime:'#c7fa44',black:'#17181b',white:'#f6f5ee'};
const num=(n,d=0)=>Number.isFinite(n)?n.toLocaleString('ru-RU',{maximumFractionDigits:d}):'—';
const unitRules=[new Intl.PluralRules('ru',{maximumFractionDigits:0}),new Intl.PluralRules('ru',{maximumFractionDigits:1})];
export function posterUnit(value,forms,digits=0){if(!Number.isFinite(value))return forms[2];const category=unitRules[digits].select(value);return forms[category==='one'?0:category==='many'?2:1];}
const monday=date=>{const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);return d.getTime();};
export function posterData(s,from,to){
 const rows=(s.a||[]).filter(a=>a.date>=from&&a.date<=to),weeks=new Map(),months=new Map();
 for(const a of rows){const key=monday(a.date);if(!Number.isFinite(key))continue;weeks.set(key,(weeks.get(key)||0)+1);const month=a.date.slice(0,7);if(!months.has(month))months.set(month,{key:month,seconds:0,known:0});if(Number.isFinite(a.moving)){months.get(month).seconds+=a.moving;months.get(month).known++;}}
 let streak=0,longest=0,previous=null;for(const w of [...weeks.keys()].sort((a,b)=>a-b)){streak=previous!==null&&w-previous===604800000?streak+1:1;longest=Math.max(longest,streak);previous=w;}
 const monthBars=[];let d=new Date(from.slice(0,7)+'-01T00:00:00Z');const last=to.slice(0,7);while(Number.isFinite(d.getTime())&&d.toISOString().slice(0,7)<=last&&monthBars.length<1200){const key=d.toISOString().slice(0,7),m=months.get(key);monthBars.push({key,value:m?.known?m.seconds/3600:null,label:d.toLocaleDateString('ru-RU',{month:'short',timeZone:'UTC'}).replace('.','').toUpperCase()});d.setUTCMonth(d.getUTCMonth()+1);}
 const weekly=[];const end=monday(to),start=Math.max(monday(from),end-25*604800000);for(let t=start;t<=end;t+=604800000)weekly.push({value:weeks.get(t)||0,key:new Date(t).toISOString().slice(0,10)});
 return {distance:s.withDistance?s.distance/1000:null,hours:s.withMoving?s.time/3600:null,elevation:s.withElevation?s.elevation:null,everests:s.withElevation?s.elevation/8848.86:null,count:s.count,longest,monthBars,weekly,from,to};
}
function polygon(ctx,points,color){ctx.fillStyle=color;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();}
function text(ctx,value,x,y,width,size,color,{echo=false,italic=true,align='left'}={}){const str=String(value);ctx.save();ctx.translate(x,y);ctx.font=`700 ${size}px PosterSans, "Arial Black", Arial, sans-serif`;ctx.textAlign=align;const measured=ctx.measureText?.(str)?.width||width;ctx.scale(echo?width/Math.max(1,measured):Math.min(1,width/Math.max(1,measured)),1);if(italic)ctx.transform(1,0,-.12,1,0,0);ctx.fillStyle=color;if(echo){ctx.strokeStyle=color;ctx.lineWidth=1.2;ctx.strokeText(str,18,-7);ctx.strokeText(str,34,-13);}ctx.fillText(str,0,0);ctx.restore();}
function strip(ctx,label,x,y,maxWidth,bg,fg,size=30){ctx.save();ctx.font=`900 ${size}px PosterSans, Arial, sans-serif`;const measured=ctx.measureText?.(label)?.width;const w=Math.min(maxWidth,(Number.isFinite(measured)?measured:maxWidth-24)+24);ctx.fillStyle=bg;ctx.fillRect(x,y-size-8,w,size+19);text(ctx,label,x+12,y,maxWidth-24,size,fg,{italic:false});ctx.restore();}
function sticker(ctx,label,x,y,width,bg,fg,size=24){ctx.save();ctx.translate(x,y);ctx.rotate(-.08);ctx.fillStyle=bg;ctx.fillRect(0,0,width,52);text(ctx,label,13,35,width-26,size,fg);ctx.restore();}
function bars(ctx,items,x,y,width,height,color,highlight,labels=false,highlightColor=C.red,labelColor=C.lime){const max=Math.max(1,...items.map(b=>b.value||0)),step=width/Math.max(1,items.length);for(let i=0;i<items.length;i++){const item=items[i],h=item.value===null?2:Math.max(2,height*(item.value||0)/max);ctx.fillStyle=highlight&&item.value===max?highlightColor:color;ctx.fillRect(x+i*step,y+height-h,Math.max(1,step-5),h);if(labels&&items.length<=18){ctx.save();ctx.translate(x+i*step+Math.max(8,step*.6),y+height-8);ctx.rotate(-Math.PI/2);ctx.font='bold 14px PosterSans, Arial, sans-serif';ctx.fillStyle=labelColor;ctx.fillText(item.label,0,0);ctx.restore();}}}
export function paintSeasonPoster(canvas,s,from,to,{demo=false,transparent=false}={}){
 const palette=transparent?{red:'#ff6b35',lime:'#ff6b35',black:C.black,white:'#ffffff'}:C;
 const p=posterData(s,from,to);canvas.width=1080;canvas.height=1920;const c=canvas.getContext('2d'),ink=transparent?palette.white:palette.black;if(!transparent){c.fillStyle=palette.black;c.fillRect(0,0,1080,1920);
 // Keep all meaningful content inside x=60..1020, y=150..1750; backgrounds bleed to edges.
 const topEdge=x=>700-70*x/1080,bottomEdge=x=>1460-25*x/1080;
 // Extend lime one pixel under red; shared slopes prevent gaps and stepped joins.
 polygon(c,[[0,topEdge(0)-1],[574,topEdge(574)-1],[535,bottomEdge(535)+1],[0,bottomEdge(0)+1]],palette.lime);polygon(c,[[0,0],[1080,0],[1080,topEdge(1080)],[0,topEdge(0)]],palette.red);polygon(c,[[0,bottomEdge(0)],[1080,bottomEdge(1080)],[1080,1920],[0,1920]],palette.red);
 }
 const year=from.slice(0,4)===to.slice(0,4)?from.slice(0,4):from.slice(0,4)+'–'+to.slice(0,4);
 text(c,'СЕЗОН '+year+(demo?' · ДЕМО':''),60,205,850,34,ink);
 text(c,num(p.distance),60,530,900,278,ink,{echo:true});strip(c,posterUnit(p.distance,['КИЛОМЕТР','КИЛОМЕТРА','КИЛОМЕТРОВ']),60,608,850,palette.black,palette.red,48);
 text(c,num(p.hours),60,1028,396,235,ink,{echo:true});strip(c,posterUnit(p.hours,['ЧАС','ЧАСА','ЧАСОВ'])+' В ДВИЖЕНИИ',60,1110,455,palette.black,palette.lime,28);bars(c,p.monthBars,60,1200,438,220,ink,true,true,palette.red,transparent?palette.black:palette.lime);
 text(c,p.longest,610,1038,350,240,palette.lime,{echo:true});sticker(c,'БЕЗ ПРОПУСКОВ',757,735,250,transparent?palette.black:palette.red,transparent?palette.red:palette.black,24);if(transparent)strip(c,posterUnit(p.longest,['НЕДЕЛЯ','НЕДЕЛИ','НЕДЕЛЬ'])+' ПОДРЯД',603,1110,417,palette.black,palette.white,34);else text(c,posterUnit(p.longest,['НЕДЕЛЯ','НЕДЕЛИ','НЕДЕЛЬ'])+' ПОДРЯД',603,1110,417,34,palette.white,{italic:false});bars(c,p.weekly,603,1200,417,220,palette.lime,false);
 text(c,num(p.elevation)+' м',60,1590,650,110,ink);if(transparent)strip(c,'НАБОР ВЫСОТЫ',60,1650,590,palette.black,palette.white,34);else text(c,'НАБОР ВЫСОТЫ',60,1650,590,34,ink,{italic:false});polygon(c,[[675,1920],[814,1667],[893,1741],[961,1686],[1080,1810],[1080,1920]],transparent?palette.red:palette.black);sticker(c,num(p.everests,1)+' '+posterUnit(p.everests,['ЭВЕРЕСТ','ЭВЕРЕСТА','ЭВЕРЕСТОВ'],1),765,1530,250,transparent?palette.black:palette.white,transparent?palette.white:palette.black,24);
 return p;
}
