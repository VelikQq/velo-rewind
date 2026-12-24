import {paintSeasonPoster,loadPosterFont} from './season-poster.js';
import {buildRewind,rewindMonths,paintRewind} from './rewind.js';
import {initSectionNav} from './section-nav.js';
import {activityUrl,activityValue} from './activity-links.js';
import {suggestedWeight} from './fitness.js';
import {fitnessMarkup} from './fitness-ui.js';
import {cardFields,defaultCardFields} from './card-fields.js';
import {createSharePreview} from './share-preview.js';
import {paintShareCard} from './share-card.js';
import {buildMediaCatalog,seasonMedia,mediaType} from './media.js';
import {comparisonRows,displayValue} from './compare.js';
import {icon} from './icons.js';
import {combos,comboEquivalent,foodCountLabel} from './food.js';
import {funComparisons} from './fun.js';
import {renderRouteMap,clearRouteMap,exportRouteMap} from './map.js';
import {csvActivities,fitActivity,xmlActivity,mergeActivities,isCycling,fileKey} from './data.js';
import {summarize} from './stats.js';
const $=id=>document.getElementById(id),fmt=(n,d=0)=>Number.isFinite(n)?n.toLocaleString('ru-RU',{maximumFractionDigits:d}):'—',esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const months=['Янв','Фев','Мар','Апр','Май','Июн','Июл','Авг','Сен','Окт','Ноя','Дек'],monthNames=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'],days=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
let mediaCatalog=buildMediaCatalog([],[]),mediaItems=[],mediaLimit=24,mediaURLs=[],mediaRendered=0,mediaIndex=0;
let chosenCardFields=[...defaultCardFields],cardMapJobs=new Map();
function cardMap(input,onProgress){if(input.style==='poster')return loadPosterFont().then(()=>null);if(!input.showMap)return Promise.resolve(null);const jobs=cardMapJobs,key=input.transparent?'transparent':'card';if(!jobs.has(key))jobs.set(key,exportRouteMap(960,600,{onProgress,transparent:input.transparent}).catch(error=>{jobs.delete(key);throw error;}));return jobs.get(key);}
function cardInput(){return {s:stats,from:$('from').value,to:$('to').value,demo:isDemo,style:$('share-style').value||'card',transparent:$('share-style').value==='transparent',fields:[...chosenCardFields],showMap:$('share-style').value!=='poster'&&$('card-map').checked};}
const sharePreview=createSharePreview({
 paint:({s,from,to,demo,style,transparent,fields,showMap},mapCanvas)=>style==='poster'?paintSeasonPoster($('share-canvas'),s,from,to,{demo}):paintShareCard($('share-canvas'),s,from,to,{demo,mapCanvas,transparent,fields,showMap}),
 renderMap:(onProgress,input)=>cardMap(input,onProgress),
 onState:({phase,done,total,message,input})=>{if(input){$('share-canvas').classList.toggle('transparent',input.transparent);$('card-constructor').hidden=input.style==='poster';$('poster-note').hidden=input.style!=='poster';}const button=$('download');$('share-preview').hidden=phase==='empty';button.disabled=phase==='empty'||phase==='loading';button.textContent=phase==='loading'?'Готовлю карточку…':phase==='error'?'Повторить подготовку PNG ↻':'Скачать карточку PNG ↓';$('share-status').textContent=phase==='loading'?(total?`Карта: ${done} / ${total}`:'Готовлю карту…'):phase==='ready'?'Карточка готова':phase==='error'?message:'';}
});
let activities=[],stats=null,isDemo=false,busy=false,storyIndex=0,storyCards=[],funCards=[],comboOverrides={},compareBaseline=null,ftpContext=null,fitnessContext=null,fitnessWeightManual=false;
function status(message,error=false){$('import-progress').hidden=true;$('import-status').hidden=false;$('import-status').textContent=message;$('import-status').classList.toggle('error',error);}
function importProgress(done,total){$('import-status').hidden=true;$('import-progress').hidden=false;$('import-progress-bar').max=total;$('import-progress-bar').value=done;$('import-progress-count').textContent=`${done} / ${total}`;}
const importPaint=()=>new Promise(resolve=>setTimeout(resolve,0));

function time(s){return Number.isFinite(s)?`${fmt(s/3600,1)} ч`:'—';}
function date(s){return s?new Date(s+'T12:00:00Z').toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}):'—';}
function metric(label,value,unit,note){return `<div class="stat"><div class="stat-label">${label}</div><div class="stat-value">${value}<small>${unit}</small></div><div class="stat-note">${note}</div></div>`;}
function mini(value,label){return `<div><div class="mini-number">${value}</div><div class="mini-label">${label}</div></div>`;}
function maximum(a){return a.reduce((m,x)=>Math.max(m,x),0);}
function noData(message){return `<div class="no-data">${message}</div>`;}
function datasetLoaded(data,demo=false,files=[]){fitnessContext=null;fitnessWeightManual=false;$('fitness-weight').value='';$('fitness-scale').value='';$('fitness-ftp').value='';clearMedia();$('media-panel').open=false;mediaCatalog=buildMediaCatalog(files,data);ftpContext=null;activities=data;isDemo=demo;const years=[...new Set(data.map(x=>x.date?.slice(0,4)).filter(Boolean))].sort().reverse();$('year').innerHTML=years.map(y=>`<option>${esc(y)}</option>`).join('');$('workspace').hidden=false;$('unknown').checked=false;$('kind').value='all';setYear();$('dataset-label').textContent=demo?'ДЕМО · Вымышленные тренировки для знакомства с приложением':`Загружено ${fmt(data.length)} тренировок · данные только в этой вкладке`;render();$('workspace').scrollIntoView({behavior:'smooth',block:'start'});}
function setYear(){const year=$('year').value,now=new Date(),today=String(now.getFullYear())+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');$('from').value=year+'-01-01';$('to').value=year===String(now.getFullYear())?today:year+'-12-31';}
function render(){if(!activities.length)return;if($('story-dialog').open){stopStory();$('story-dialog').close();}sharePreview.reset();cardMapJobs=new Map();const from=$('from').value,to=$('to').value;if(!from||!to||from>to){status('Укажите корректный период: дата начала должна быть не позже даты окончания.',true);return;}
 const kind=$('kind').value;const data=activities.filter(a=>a.date>=from&&a.date<=to&&(isCycling(a.type)||$('unknown').checked&&a.type==='Unknown')).filter(a=>kind==='all'||(kind==='indoor')===/virtual|indoor|тренаж|виртуал/i.test(a.type));
 stats=summarize(data);const s=stats;$('empty').hidden=s.count>0;$('results').hidden=!s.count;$('story').disabled=!s.count;$('season-title').textContent=`Сезон ${from.slice(0,4)===to.slice(0,4)?from.slice(0,4):from.slice(0,4)+'—'+to.slice(0,4)}`;if(!s.count){clearRouteMap();clearMedia();sectionNav.refresh();return;}
 renderRouteMap(data);renderMedia(data);const linked=data.filter(a=>activityUrl(a)).length;$('activity-link-status').textContent=isDemo?'Демо: ссылки на реальные тренировки отсутствуют.':`Ссылки на Strava доступны у ${linked} из ${data.length} тренировок. `+(linked?'':'Загрузи activities.csv из экспорта Strava вместе с исходными файлами тренировок.');
 $('summary').innerHTML=metric('ОБЩАЯ ДИСТАНЦИЯ',s.withDistance?fmt(s.distance/1000):'—','км',`${s.withDistance} из ${s.count} тренировок с дистанцией`)+metric('ВРЕМЯ В ДВИЖЕНИИ',s.withMoving?fmt(s.time/3600,1):'—','ч',`${s.withMoving} из ${s.count} тренировок со временем`)+metric('НАБОР ВЫСОТЫ',s.withElevation?fmt(s.elevation):'—','м',`${s.withElevation} из ${s.count} тренировок с набором`)+metric('ВЫЕЗДОВ ЗА СЕЗОН',fmt(s.count),'',`${fmt(s.days)} дней с тренировками`);
 renderMonths(s);
 heatmap(s,from,to);$('consistency').innerHTML=mini(fmt(s.longestStreak),'дней подряд — лучшая серия')+mini(fmt(s.days),'дней с поездками');
 const record=(icon,title,a,key,unit,div=1)=>`<article class="record"><div class="record-icon">${icon}</div><h3>${title}</h3><div class="record-value">${activityValue(a,a?fmt(a[key]/div,1):'—')} <small>${unit}</small></div><div class="record-title">${esc(a?.name||'Нет данных')}</div><div class="record-date">${date(a?.date)}</div></article>`;
 $('records').innerHTML=record('↗','САМАЯ ДЛИННАЯ',s.longest,'distance','км',1000)+record('◷','ДОЛЬШЕ ВСЕГО В ДВИЖЕНИИ',s.longestTime,'moving','ч',3600)+record('△','БОЛЬШЕ ВСЕГО ПОДЪЁМОВ',s.climbing,'elevation','м');
 $('power-stats').innerHTML=`<div class="big-pair"><div><strong>${fmt(s.avgPower)}</strong><small>Вт · средняя из сводок</small></div><div><strong>${activityValue(s.maxPower,fmt(s.maxPower?.maxPower))}</strong><small>Вт · максимум в файлах</small></div></div>`;
 $('power-curve').innerHTML=s.intervalResults.map(x=>`<div class="interval" title="${esc(x.activity?.name||'Нет временного ряда')}"><small>${x.seconds===5?'5 сек':x.seconds/60+' мин'}</small><b>${activityValue(x.activity,fmt(x.power))}</b><small>${x.power===null?'нет данных':'Вт · лучший интервал'}</small></div>`).join('');
 $('power-bins').innerHTML=distribution(s.powerBins,['<100','100–149','150–199','200–249','250–299','300+'],'power');
 $('hr-stats').innerHTML=`<div class="big-pair"><div><strong>${fmt(s.avgHr)}</strong><small>уд/мин · средний из сводок</small></div><div><strong>${activityValue(s.maxHr,fmt(s.maxHr?.maxHr))}</strong><small>уд/мин · максимум в файлах</small></div></div>`;
 $('hr-bins').innerHTML=distribution(s.hrBins,['<100','100–119','120–139','140–159','160–179','180+'],'hr');
 const favourite=s.weekdays.indexOf(maximum(s.weekdays)),hour=s.hours.indexOf(maximum(s.hours));
 $('habits').innerHTML=`<div class="habit-line"><span>Чаще всего катаешь</span><b>${days[favourite]}</b></div><div class="habit-line"><span>Частый час старта</span><b>${hour}:00–${hour}:59</b></div><div class="habit-line"><span>Средняя скорость</span><b>${fmt(s.avgSpeed,1)} км/ч</b></div><div class="habit-line"><span>Средний каденс из сводок</span><b>${fmt(s.avgCadence)} об/мин</b></div><div class="habit-line"><span>Виртуальные / остальные</span><b>${s.indoor} / ${s.outdoor}</b></div>`;
 $('weekdays').innerHTML=s.weekdays.map((n,i)=>`<div class="weekday"><b>${n}</b>${days[i]}</div>`).join('');
 $('milestones').innerHTML=s.milestones.map(x=>`<div class="milestone"><span>Поездки ${x.km}+ км</span><b>${x.count}</b></div>`).join('');
 const coverage=(title,n)=>`<div class="coverage"><label>${title}</label><b>${n} / ${s.count}</b><div class="dist-track"><div class="dist-fill" style="width:${n/s.count*100}%"></div></div></div>`;
 $('quality').innerHTML=`<div class="quality-grid">${coverage('Сводка мощности',s.withPower)}${coverage('Сводка пульса',s.withHr)}${coverage('Ряд мощности',s.withPowerStream)}${coverage('Ряд пульса',s.withHrStream)}</div>`;
 renderFun(s,from,to,kind);renderFitness();
 sharePreview.prepare(cardInput());sectionNav.refresh();
}
function clearMedia(){
 closeMediaGallery();
 const grid=$('media-grid');if(grid){grid.querySelectorAll?.('video').forEach(video=>video.pause());grid.innerHTML='';}
 for(const url of mediaURLs)if(url)URL.revokeObjectURL(url);mediaURLs=[];mediaItems=[];mediaLimit=24;mediaRendered=0;
}
function renderMedia(data){
 clearMedia();const result=seasonMedia(mediaCatalog,data);mediaItems=result.items;
 $('media-count').textContent=`${result.photos} фото · ${result.videos} видео · ${result.rides} тренировок`;
 $('media-note').textContent=(isDemo?'В деморежиме личных медиа нет. ':mediaItems.length?'Связано с тренировками через поле «Медиафайл» в CSV. ':'Для галереи выберите всю распакованную папку экспорта с activities.csv и папкой media. ')+(result.missing?`Не найдено или неоднозначно: ${result.missing} ссылок на медиа в выбранных поездках. `:'')+(result.unlinked?`${result.unlinked} файлов без связи с тренировками не отнесены к сезону. `:'')+'Фото и видео открываются локально. Если видео не воспроизводится, скачайте оригинал: формат или кодек может не поддерживаться браузером.';
 if($('media-panel').open)appendMedia();else{$('media-more').hidden=true;$('media-empty').hidden=mediaItems.length>0;}
}
function mediaUrl(i){if(!mediaURLs[i]){const item=mediaItems[i];mediaURLs[i]=URL.createObjectURL(new Blob([item.file],{type:item.mime}));}return mediaURLs[i];}
function appendMedia(){
 const start=mediaRendered,end=Math.min(mediaLimit,mediaItems.length);let html='';
 for(let i=start;i<end;i++){
  const item=mediaItems[i],url=mediaUrl(i);
  html+=`<figure class="media-card"><button type="button" class="media-open" data-media-index="${i}" aria-label="Открыть ${item.kind==='photo'?'фото':'видео'} ${esc(item.file.name)}">${item.kind==='photo'?`<img src="${url}" loading="lazy" decoding="async" alt="${esc(item.activity.name)} · ${esc(date(item.activity.date))}">`:`<video src="${url}" muted preload="metadata" playsinline aria-hidden="true"></video><span class="media-play" aria-hidden="true">▶</span>`}</button><figcaption><span class="media-kind">${item.kind==='photo'?'Фото':'Видео'} · ${esc(date(item.activity.date))}</span><strong>${esc(item.activity.name)}</strong><a href="${url}" download="${esc(item.file.name)}">Скачать оригинал ↗</a></figcaption></figure>`;
 }
 mediaRendered=end;$('media-grid').insertAdjacentHTML('beforeend',html);
 $('media-more').hidden=end>=mediaItems.length;$('media-empty').hidden=mediaItems.length>0;
 $('media-more').textContent=`Показать ещё · осталось ${mediaItems.length-end}`;
}
function pauseGallery(){const content=$('media-viewer-content');content.querySelectorAll?.('video').forEach(video=>video.pause());content.innerHTML='';}
function closeMediaGallery(){pauseGallery();if($('media-dialog').open)$('media-dialog').close();}
function showMediaGallery(index){if(!Number.isInteger(index)||index<0||index>=mediaItems.length)return;pauseGallery();mediaIndex=index;const item=mediaItems[index],url=mediaUrl(index);$('media-viewer-content').innerHTML=item.kind==='photo'?`<img src="${url}" alt="${esc(item.activity.name)}">`:`<video src="${url}" controls preload="metadata" playsinline></video>`;$('media-viewer-caption').textContent=item.activity.name+' · '+date(item.activity.date);$('media-counter').textContent=`${index+1} / ${mediaItems.length}`;$('media-prev').disabled=index===0;$('media-next').disabled=index===mediaItems.length-1;$('media-original').href=url;$('media-original').download=item.file.name;if(!$('media-dialog').open)$('media-dialog').showModal();}
function renderMonths(s,selected=null){
 const peak=maximum(s.months);if(selected===null)selected=s.months.indexOf(peak);
 $('months').innerHTML=s.months.map((x,i)=>`<button type="button" class="month" data-month="${i}" aria-pressed="${i===selected}" aria-controls="month-selection" aria-label="${monthNames[i]}: ${fmt(x,1)} км"><span class="bar ${x===peak&&x>0?'peak':''}" aria-hidden="true" style="height:${peak?Math.max(2,x/peak*140):2}px"></span><span>${months[i]}</span></button>`).join('');
 const rides=s.a.filter(a=>Number(a.date.slice(5,7))-1===selected),known=rides.filter(a=>Number.isFinite(a.distance));
 $('month-name').textContent=monthNames[selected];$('month-km').textContent=known.length?`${fmt(s.months[selected],1)} км`:rides.length?'— км':'Нет поездок';
 $('month-note').textContent=rides.length?`${rides.length} тренировок за выбранные даты. Дистанция есть у ${known.length} из ${rides.length}.`:'В выбранном периоде нет тренировок за этот месяц.';
 $('peak-month').textContent=peak?`${monthNames[s.months.indexOf(peak)]} — самый километровый месяц: ${fmt(peak,1)} км.`:'Нет данных о дистанции.';
}
function previousDate(value){const year=Number(value.slice(0,4))-1,month=Number(value.slice(5,7)),day=Number(value.slice(8,10));const last=new Date(Date.UTC(year,month,0)).getUTCDate();return `${year}-${String(month).padStart(2,'0')}-${String(Math.min(day,last)).padStart(2,'0')}`;}
function renderFun(s,from,to,kind){const previous=activities.filter(a=>a.date>=previousDate(from)&&a.date<=previousDate(to)&&(isCycling(a.type)||$('unknown').checked&&a.type==='Unknown')).filter(a=>kind==='all'||(kind==='indoor')===/virtual|indoor|тренаж|виртуал/i.test(a.type));const baseline=summarize(previous);compareBaseline=baseline;const context=from+'|'+to+'|'+kind+'|'+$('unknown').checked;if(ftpContext!==context){$('ftp-current').value='';$('ftp-previous').value='';ftpContext=context;}renderComparison(s,baseline,from,to);funCards=funComparisons(s,baseline);$('fun-cards').innerHTML=funCards.map((c,i)=>`<article class="fun-card fun-color-${i%4}"><div class="fun-card-top"><div class="eyebrow">${esc(c.category)}</div><span class="fun-icon">${icon(c.icon)}</span></div><h3>${esc(c.title)}</h3><div class="fun-value${c.city?' city-name':''}">${esc(c.value)}</div><div class="fun-unit">${esc(c.unit)}</div>${Number.isFinite(c.progress)?`<div class="fun-progress" role="img" aria-label="Прогресс: ${c.progress}%"><i style="width:${Math.min(100,Math.max(0,c.progress))}%"></i></div>`:''}<p>${esc(c.text)}</p><details><summary>Как посчитано</summary><p>${esc(c.formula)}</p>${c.sources.map((url,i)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Источник ${i+1} ↗</a>`).join(' · ')}</details></article>`).join('');renderFood(s);}
function getComparisonRows(){return comparisonRows(stats,compareBaseline,{method:$('ftp-method').value||'estimate',currentFTP:$('ftp-current').value,previousFTP:$('ftp-previous').value});}
function renderComparison(s,baseline,from,to){const rows=getComparisonRows();$('compare-periods').textContent=`${from} — ${to} против ${previousDate(from)} — ${previousDate(to)}. Одинаковые даты и фильтры.`;$('compare-note').hidden=baseline.count>0;$('compare-note').textContent='За прошлогодний период тренировок в экспорте не найдено. Показаны текущие значения; изменения и сравнения не выдумываются.';
 const highlights=rows.filter(x=>['Дистанция','Время движения','Набор высоты','Средняя мощность из сводок'].includes(x.label));$('compare-highlights').innerHTML=highlights.map(r=>`<div class="compare-highlight"><span>${esc(r.label)}</span><strong>${esc(displayValue(r.current,r.kind,r.unit))}</strong><small class="change-${r.delta.direction}">${esc(r.delta.text)}</small></div>`).join('');let group='';$('compare-rows').innerHTML=rows.map(r=>{let header='';if(group!==r.group){group=r.group;header=`<tr class="compare-group"><th colspan="4" scope="rowgroup">${icon(r.group==='Мощность'?'chart':r.group==='FTP'?'chart':r.group==='Пульс и каденс'?'fire':'calendar')}${esc(r.group)}</th></tr>`;}return header+`<tr><th scope="row">${esc(r.label)}</th><td>${activityValue(r.previousActivity,displayValue(r.previous,r.kind,r.unit))}</td><td>${activityValue(r.currentActivity,displayValue(r.current,r.kind,r.unit))}</td><td class="change-${r.delta.direction}">${r.delta.direction==='up'?'↗ ':r.delta.direction==='down'?'↘ ':''}${esc(r.delta.text)}</td></tr>`;}).join('');const estimate=$('ftp-method').value==='estimate';$('ftp-previous-label').hidden=estimate;$('ftp-current-label').hidden=estimate;$('ftp-explanation').textContent=estimate?'Ориентир = 0,95 × лучший непрерывный 20-минутный интервал в каждом периоде. Это не подтверждённый FTP. Если нет временного ряда мощности, будет «—». В таблице — округлённые Вт; разница считается до округления.':'Введи известные FTP в ваттах для каждого периода. Они сохраняются только до перезагрузки вкладки; приложение не выводит их из средней мощности.';
 $('compare-coverage').textContent=`Сейчас: ${s.count} тренировок, дистанция ${s.withDistance}/${s.count}, время ${s.withMoving}/${s.count}, набор ${s.withElevation}/${s.count}, сводки мощности ${s.withPower}/${s.count}, ряды мощности ${s.withPowerStream}/${s.count}. Годом раньше: ${baseline.count} тренировок, дистанция ${baseline.withDistance}/${baseline.count}, время ${baseline.withMoving}/${baseline.count}, набор ${baseline.withElevation}/${baseline.count}, сводки мощности ${baseline.withPower}/${baseline.count}, ряды мощности ${baseline.withPowerStream}/${baseline.count}. Полнота исходного экспорта не подтверждается приложением.`;}
function comboRows(calories,editable=false){return combos.map(c=>{const kcal=comboOverrides[c.id]??c.kcal,result=comboEquivalent(calories,kcal);return `<article class="combo-row"><div class="combo-icon" style="color:${c.color}">${icon(c.icon)}</div><div class="combo-description"><h4>${esc(c.name)}</h4><p>${c.items.map(x=>esc(x[0])).join(' + ')}</p><details><summary>Как посчитано</summary><p>${c.items.map(x=>`${esc(x[0])}: ${x[1]} ккал`).join('<br>')}<br>Справочно: ${c.kcal} ккал / ${c.unit}.${c.calculation?' '+esc(c.calculation):''}</p><a href="${c.url}" target="_blank" rel="noopener noreferrer">Сторонний источник: MyFoodMate ↗</a>${editable?`<label>Ккал за ${esc(c.unit)}<input type="number" min="1" max="50000" step="1" data-combo-id="${c.id}" aria-label="Калорийность за ${esc(c.unit)}: ${esc(c.name)}" value="${kcal}"></label>`:''}</details></div><div class="combo-count"><strong>${result?fmt(result.count):'—'}</strong><span>${result?foodCountLabel(c,result.count):c.units[2]}</span><small>${comboOverrides[c.id]?'Ваше значение:':'Ориентир:'} ${fmt(kcal)} ккал / ${esc(c.unit)}</small>${result?`<small>Остаток ≈ ${fmt(result.remainder)} ккал</small>`:''}</div></article>`;}).join('');}
function renderFood(s){$('food-panel').hidden=false;$('food-total').textContent=s.withCalories?fmt(s.calories):'—';$('food-coverage').textContent=s.withCalories?`Калории есть у ${s.withCalories} из ${s.count} тренировок. Оценка из экспорта или устройства.`:'В файлах нет калорий для расчёта эквивалентов.';$('food-combos').innerHTML=s.withCalories?comboRows(s.calories,true):'';}

function heatmap(s,from,to){const start=Date.parse(from+'T00:00:00Z'),end=Date.parse(to+'T00:00:00Z');let html='';const offset=(new Date(start).getUTCDay()+6)%7;for(let i=0;i<offset;i++)html+='<i style="visibility:hidden"></i>';const max=maximum([...s.daily.values()]);for(let t=start;t<=end;t+=86400000){const key=new Date(t).toISOString().slice(0,10),v=s.daily.get(key),color=v===undefined?'#2a2e38':v===0?'#76513e':['#69432f','#a25f37','#d57f46','#ff9955'][Math.min(3,Math.floor(v/(max||1)*3))];html+=`<i style="background:${color}" title="${key}: ${v===undefined?'нет поездок':fmt(v/1000,1)+' км'}"></i>`;} $('heatmap').innerHTML=html;}
function distribution(bins,labels,type){const total=bins.reduce((a,b)=>a+b,0);if(!total)return noData('Нет временного ряда. Загрузите исходные FIT/TCX/GPX с показателями, чтобы увидеть распределение по времени.');return `<div class="${type}">${bins.map((x,i)=>`<div class="dist-row"><span>${labels[i]}</span><div class="dist-track"><div class="dist-fill" style="width:${x/total*100}%"></div></div><span class="dist-time">${fmt(x/60)} мин</span></div>`).join('')}</div>`;}
async function readFile(file){if(file.size>50*1024*1024)throw Error('Файл больше 50 МБ: '+file.name);if(!/\.gz$/i.test(file.name))return file.arrayBuffer();if(!globalThis.DecompressionStream)throw Error('Этот браузер не поддерживает распаковку GZ. Распакуйте файл вручную.');const reader=file.stream().pipeThrough(new DecompressionStream('gzip')).getReader();const chunks=[];let length=0;while(true){const {value,done}=await reader.read();if(done)break;length+=value.length;if(length>50*1024*1024){await reader.cancel();throw Error('Распакованный файл больше 50 МБ');}chunks.push(value);}const result=new Uint8Array(length);let p=0;for(const c of chunks){result.set(c,p);p+=c.length;}return result.buffer;}
async function importFiles(list){if(busy)return;const allFiles=[...list],mediaFiles=allFiles.filter(f=>mediaType(f.name));const selected=allFiles.filter(f=>/\.(csv|(?:fit|tcx|gpx)(?:\.gz)?)$/i.test(f.name));if(!selected.length){status('Не найдены CSV, FIT, TCX или GPX (включая сжатые .GZ). ZIP сначала нужно распаковать.',true);return;}if(selected.length>2500||selected.reduce((s,f)=>s+f.size,0)>500*1024*1024){status('Слишком большой импорт. Выберите до 2500 файлов общим размером до 500 МБ.',true);return;}
 busy=true;let summaries=[],details=[],notes=[],failures=[],processed=0,recordCount=0,completed=0;
 const csvs=selected.filter(f=>/\.csv$/i.test(f.name)).sort((a,b)=>(a.name.toLowerCase()==='activities.csv'?-1:0)-(b.name.toLowerCase()==='activities.csv'?-1:0)),seen=new Set(),detailFiles=selected.filter(f=>{if(/\.csv$/i.test(f.name)||seen.has(fileKey(f.name)))return false;seen.add(fileKey(f.name));return true;}),total=detailFiles.length+(csvs.length?1:0);
 for(const id of ['demo','files','folder','apply','clear'])$(id).disabled=true;
 try{importProgress(0,total);await importPaint();
 if(csvs.length){importProgress(completed,total);const parsed=csvActivities(new TextDecoder().decode(await readFile(csvs[0])),$('csv-units').value);summaries=parsed.activities;completed++;importProgress(completed,total);notes.push(parsed.unitNote);if(parsed.skipped)notes.push(`Пропущено строк без распознанной даты: ${parsed.skipped}.`);if(csvs.length>1)notes.push('Использован один CSV: '+csvs[0].name);}
 for(const file of detailFiles){importProgress(completed,total);try{const buf=await readFile(file);const a=/\.fit(\.gz)?$/i.test(file.name)?fitActivity(buf,file.name):xmlActivity(new TextDecoder().decode(buf),file.name);recordCount+=a.records.length;if(recordCount>1500000)throw Error('Превышен лимит 1,5 млн точек. Выберите файлы за один сезон.');if(a.date)details.push(a);else failures.push(file.name+': не найдена дата');}catch(e){failures.push(file.name+': '+e.message);}processed++;completed++;importProgress(completed,total);if(recordCount>1500000)break;if(processed%5===0)await importPaint();}
 importProgress(completed,total);await importPaint();
 const merged=mergeActivities(summaries,details).filter(a=>a.date&&Number.isFinite(Date.parse(a.date+'T00:00:00Z')));if(!merged.length)throw Error('Не удалось найти тренировки. Проверьте формат CSV и файлы.');
 const unknown=merged.filter(a=>!isCycling(a.type)).length;notes.push(`Загружено: ${merged.length}. Подробные записи: ${details.length}.`);if(unknown)notes.push(`Не велосипедные или неизвестные типы: ${unknown}; они исключены из итогов по умолчанию.`);if(processed<detailFiles.length)notes.push(`Не обработано файлов после остановки: ${detailFiles.length-processed}.`);if(failures.length)notes.push(`Ошибок файлов: ${failures.length}.\n`+failures.slice(0,6).join('\n'));
 importProgress(completed,total);await importPaint();datasetLoaded(merged,false,mediaFiles);status(notes.join('\n'),failures.length>0);
 }catch(e){status(e.message,true);}finally{busy=false;for(const id of ['demo','files','folder','apply','clear'])$(id).disabled=false;$('files').value='';$('folder').value='';}}

function demoData(){let seed=56;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};const out=[];for(let i=0;i<91;i++){const d=new Date(Date.UTC(2026,2,2+Math.floor(i*2.5),6+Math.floor(rand()*12))),secs=Math.round((1800+rand()*9000)/5)*5,indoor=i%7===0,base=120+rand()*85,records=[];for(let t=0;t<=secs;t+=5){const power=Math.max(0,Math.round(base+(rand()-.5)*110+(t%900<90?80:0)));records.push({t:d.getTime()/1000+t,power,hr:Math.round(105+power*.15+rand()*15)});}const distance=secs*(6+rand()*3);out.push({id:'demo-'+i,file:'demo-'+i,date:d.toISOString().slice(0,10),hour:d.getUTCHours(),name:['Кофейный круг','Вдоль реки','После работы','Длинная воскресная','Ещё один подъём','Утренний выезд'][i%6],type:indoor?'VirtualRide':'Ride',distance,moving:secs,elapsed:secs+300,elevation:indoor?0:Math.round(distance/1000*(3+rand()*12)),power:Math.round(base+8),maxPower:Math.max(...records.map(r=>r.power)),hr:Math.round(112+base*.15),maxHr:Math.max(...records.map(r=>r.hr)),cadence:Math.round(75+rand()*15),calories:Math.round(secs/3600*500),records,source:'DEMO'});}return out;}
let storyAnimation=0,storySelection='season';
function buildStory(){storyCards=buildRewind(stats.a,storySelection,isDemo).cards;}
function showStory(){
 if(storyAnimation&&globalThis.cancelAnimationFrame)cancelAnimationFrame(storyAnimation);
 const c=storyCards[storyIndex];$('story-progress').innerHTML=storyCards.map((_,i)=>`<i class="${i<=storyIndex?'active':''}"></i>`).join('');
 $('story-content').innerHTML=`<h2>${esc(c.title)}</h2><p>${esc(c.note)}</p>${c.formula?`<details><summary>Как посчитано</summary><p>${esc(c.formula)}</p>${(c.sources||[]).map((url,i)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Источник ${i+1} ↗</a>`).join(' · ')}</details>`:''}${activityUrl(c.activity)?`<a class="story-activity" target="_blank" rel="noopener noreferrer" href="${esc(activityUrl(c.activity))}">Открыть тренировку в Strava ↗</a>`:''}`;
 const canvas=$('story-canvas');canvas.setAttribute?.('aria-label',`${c.period}. ${c.title}. ${c.value??'Нет данных'} ${c.unit}. ${c.note}`);
 if(canvas.getContext){const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;if(reduced||!globalThis.requestAnimationFrame||c.type==='map')paintRewind(canvas,c);else{const start=performance.now();const tick=now=>{const p=Math.min(1,(now-start)/850);paintRewind(canvas,c,1-(1-p)**3);if(p<1)storyAnimation=requestAnimationFrame(tick);};storyAnimation=requestAnimationFrame(tick);}}
 $('story-counter').textContent=`${storyIndex+1} / ${storyCards.length}`;$('prev-story').disabled=storyIndex===0;$('next-story').textContent=storyIndex===storyCards.length-1?'Готово ✓':'Дальше →';
}
function stopStory(){if(storyAnimation&&globalThis.cancelAnimationFrame)cancelAnimationFrame(storyAnimation);storyAnimation=0;}
async function downloadStory(){const button=$('story-save');button.disabled=true;try{const canvas=document.createElement('canvas');paintRewind(canvas,storyCards[storyIndex]);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error('Не удалось сохранить PNG');const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`cifrodroch-${storySelection}-${storyIndex+1}.png`;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);$('story-save-status').textContent='PNG готов';}catch(e){$('story-save-status').textContent=e.message;}finally{button.disabled=false;}}
function nextStory(){if(storyIndex===storyCards.length-1){stopStory();$('story-dialog').close();return;}storyIndex++;showStory();}
async function downloadCard(){
 const button=$('download');if(!stats?.count||button.disabled)return;
 if(!sharePreview.ready&&!await sharePreview.prepare(cardInput()))return;
 const ticket=sharePreview.revision,c=$('share-canvas'),from=$('from').value,transparent=$('share-style').value==='transparent';button.disabled=true;
 try{const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));if(ticket!==sharePreview.revision)return;if(!blob)throw Error('Браузер не смог сохранить PNG.');
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='cifrodroch-'+from.slice(0,4)+(transparent?'-overlay':$('share-style').value==='poster'?'-poster':'')+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);$('share-status').textContent='PNG готов';
 }catch(error){if(ticket===sharePreview.revision)$('share-status').textContent=error.message;}
 finally{if(ticket===sharePreview.revision)button.disabled=false;}
}

$('files').addEventListener('change',e=>importFiles(e.target.files));$('folder').addEventListener('change',e=>importFiles(e.target.files));$('demo').addEventListener('click',()=>{if(busy)return;status('ДЕМО: все тренировки и показатели вымышлены. Загрузите свой экспорт, чтобы увидеть собственный сезон.');datasetLoaded(demoData(),true);});$('year').addEventListener('change',()=>{setYear();render();});$('apply').addEventListener('click',render);$('kind').addEventListener('change',render);$('unknown').addEventListener('change',render);$('clear').addEventListener('click',()=>{activities=[];stats=null;sharePreview.reset();cardMapJobs=new Map();clearRouteMap();clearMedia();mediaCatalog=buildMediaCatalog([],[]);$('workspace').hidden=true;$('import-status').hidden=true;$('import-progress').hidden=true;sectionNav.refresh();window.scrollTo({top:0,behavior:'smooth'});});$('help').addEventListener('click',()=>$('guide').scrollIntoView({behavior:'smooth'}));$('story').addEventListener('click',()=>{if(!stats?.count)return;storySelection='season';$('story-period').innerHTML='<option value="season">Сезон · выбранные даты</option>'+rewindMonths(stats.a).map(m=>`<option value="${m}">${new Date(m+'-01T12:00:00Z').toLocaleDateString('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'})}</option>`).join('');$('story-period').value='season';buildStory();storyIndex=0;showStory();$('story-dialog').showModal();});$('close-story').addEventListener('click',()=>{stopStory();$('story-dialog').close();});$('prev-story').addEventListener('click',()=>{if(storyIndex>0){storyIndex--;showStory();}});$('next-story').addEventListener('click',nextStory);$('story-dialog').addEventListener('keydown',e=>{if(e.key==='ArrowRight'){e.preventDefault();nextStory();}if(e.key==='ArrowLeft'&&storyIndex>0){e.preventDefault();storyIndex--;showStory();}});$('download').addEventListener('click',downloadCard);

$('food-combos').addEventListener('change',e=>{const id=e.target?.dataset?.comboId;if(!combos.some(c=>c.id===id))return;const value=Number(e.target.value);if(!Number.isInteger(value)||value<1||value>50000){status('Введите целое число от 1 до 50 000 ккал за единицу продукта.',true);return;}comboOverrides[id]=value;if(stats)renderFood(stats);});

for(const id of ['ftp-method','ftp-current','ftp-previous'])$(id).addEventListener('change',()=>{if(stats?.count&&compareBaseline)renderComparison(stats,compareBaseline,$('from').value,$('to').value);});

$('media-more').addEventListener('click',()=>{mediaLimit+=24;appendMedia();});

$('months').addEventListener('click',e=>{const button=e.target.closest?.('[data-month]');if(!button||!stats)return;const month=Number(button.dataset.month);if(Number.isInteger(month)&&month>=0&&month<12)renderMonths(stats,month);});


$('share-style').addEventListener('change',()=>{if(stats?.count)sharePreview.prepare(cardInput());});

$('card-map').checked=true;
$('card-fields').innerHTML=cardFields.map(field=>`<label><input type="checkbox" data-card-field="${field.id}" ${defaultCardFields.includes(field.id)?'checked':''}>${field.label}</label>`).join('');
$('card-fields').addEventListener('change',e=>{const id=e.target?.dataset?.cardField;if(!cardFields.some(f=>f.id===id))return;chosenCardFields=e.target.checked?[...new Set([...chosenCardFields,id])]:chosenCardFields.filter(x=>x!==id);if(stats?.count)sharePreview.prepare(cardInput());});
$('card-map').addEventListener('change',()=>{if(stats?.count)sharePreview.prepare(cardInput());});

$('media-panel').addEventListener('toggle',()=>{if($('media-panel').open)appendMedia();else closeMediaGallery();});
$('media-grid').addEventListener('click',e=>{const target=e.target.closest?.('[data-media-index]');if(target)showMediaGallery(Number(target.dataset.mediaIndex));});
$('media-close').addEventListener('click',closeMediaGallery);
$('media-dialog').addEventListener('close',pauseGallery);
$('media-dialog').addEventListener('keydown',e=>{if(e.key==='ArrowRight'){e.preventDefault();showMediaGallery(mediaIndex+1);}else if(e.key==='ArrowLeft'){e.preventDefault();showMediaGallery(mediaIndex-1);}});
$('media-prev').addEventListener('click',()=>showMediaGallery(mediaIndex-1));
$('media-next').addEventListener('click',()=>showMediaGallery(mediaIndex+1));

function renderFitness(){if(!stats?.count)return;const context=$('from').value+'|'+$('to').value+'|'+$('kind').value+'|'+$('unknown').checked;if(fitnessContext!==context){$('fitness-ftp').value='';fitnessWeightManual=false;fitnessContext=context;}const method=$('fitness-method').value||'estimate',suggestion=suggestedWeight(stats,method);if(!fitnessWeightManual)$('fitness-weight').value=suggestion?String(suggestion.value):'';$('fitness-weight-note').textContent=fitnessWeightManual?'Используется введённый вес для этого периода.':suggestion?`${suggestion.exact?'Вес из тренировки с лучшими 20 минутами':'Последний доступный вес периода'}: ${fmt(suggestion.value,1)} кг · ${suggestion.date} · ${suggestion.source}. Проверь актуальность; значение можно изменить.`:'В подходящей тренировке вес спортсмена не найден. Укажи его вручную; вес велосипеда не используется.';$('fitness-manual-label').hidden=method!=='manual';$('fitness-content').innerHTML=fitnessMarkup(stats,$('from').value,$('to').value,{weight:$('fitness-weight').value,scale:$('fitness-scale').value,method,manualFTP:$('fitness-ftp').value,demo:isDemo});}
for(const id of ['fitness-scale','fitness-method','fitness-ftp'])$(id).addEventListener('change',renderFitness);
$('fitness-weight').addEventListener('change',()=>{fitnessWeightManual=$('fitness-weight').value!=='';renderFitness();});

const sectionNav=initSectionNav();

$('story-period').addEventListener('change',()=>{storySelection=$('story-period').value;buildStory();storyIndex=0;showStory();$('story-save-status').textContent='';});
$('story-save').addEventListener('click',downloadStory);
$('story-dialog').addEventListener('close',stopStory);
$('story-dialog').addEventListener('cancel',stopStory);
$('story-canvas').addEventListener('click',e=>{const rect=$('story-canvas').getBoundingClientRect();if(e.clientX-rect.left<rect.width*.35){if(storyIndex>0){storyIndex--;showStory();}}else nextStory();});
let storyTouch=null;
$('story-canvas').addEventListener('touchstart',e=>{storyTouch=e.touches[0].clientX;},{passive:true});
$('story-canvas').addEventListener('touchend',e=>{if(storyTouch===null)return;const dx=e.changedTouches[0].clientX-storyTouch;storyTouch=null;if(Math.abs(dx)<50)return;e.preventDefault();if(dx<0)nextStory();else if(storyIndex>0){storyIndex--;showStory();}},{passive:false});

