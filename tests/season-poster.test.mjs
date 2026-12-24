import {test} from 'node:test';import assert from 'node:assert/strict';
import {posterData,paintSeasonPoster,posterUnit} from '../site/season-poster.js';
const ride=(date,moving=3600)=>({date,moving});
test('poster counts contiguous Monday weeks once per week, across New Year, and resets at gaps',()=>{
 const s={a:[ride('2025-12-29'),ride('2026-01-04'),ride('2026-01-05'),ride('2026-01-19'),ride('2026-01-20'),ride('2026-01-26')],count:6,withDistance:6,distance:2852000,withMoving:6,time:21600,withElevation:6,elevation:14660};const p=posterData(s,'2025-12-01','2026-02-28');assert.equal(p.longest,2);assert.equal(p.monthBars.find(m=>m.key==='2026-01').value,5);assert.equal(p.monthBars.find(m=>m.key==='2026-02').value,null);assert.equal(p.weekly.reduce((n,w)=>n+w.value,0),6);assert.equal(p.everests,14660/8848.86);
 const empty=posterData({a:[],count:0},'2026-01-01','2026-12-31');assert.equal(empty.longest,0);assert.equal(empty.hours,null);assert.equal(empty.elevation,null);assert.equal(empty.distance,null);
});
test('monthly hours respect date boundaries, missing time and recorded zero',()=>{const p=posterData({a:[ride('2026-01-01',7200),ride('2026-01-15',0),ride('2026-02-01',null),ride('2026-03-01',999)],count:2},'2026-01-10','2026-02-28');assert.deepEqual(p.monthBars.map(b=>b.value),[0,null]);assert.equal(p.weekly.reduce((n,w)=>n+w.value,0),2);});
test('poster export is one 1080 by 1920 canvas and never invents missing metrics',()=>{const texts=[],ctx=new Proxy({measureText:s=>({width:String(s).length*20})},{get:(o,k)=>o[k]||((...a)=>{if(k==='fillText')texts.push(a[0]);}),set:(o,k,v)=>(o[k]=v,true)}),canvas={getContext:()=>ctx};paintSeasonPoster(canvas,{a:[],count:0},'2026-01-01','2026-12-31');assert.equal(canvas.width,1080);assert.equal(canvas.height,1920);assert.ok(texts.includes('СЕЗОН 2026'));assert.ok(texts.includes('—'));assert.ok(!texts.some(x=>/2852|101|14660/.test(x)));});

test('Russian units follow displayed rounding and handle teens and fractional Everest equivalents',()=>{
 const forms=['километр','километра','километров'];for(const [value,index] of [[0,2],[1,0],[2,1],[5,2],[11,2],[12,2],[14,2],[21,0],[22,1],[25,2],[101,0],[111,2],[4411,2],[1.49,0],[1.5,1]])assert.equal(posterUnit(value,forms),forms[index],String(value));
 assert.equal(posterUnit(1.7,['Эверест','Эвереста','Эверестов'],1),'Эвереста');assert.equal(posterUnit(1.01,['Эверест','Эвереста','Эверестов'],1),'Эверест');assert.equal(posterUnit(null,forms),'километров');
});
