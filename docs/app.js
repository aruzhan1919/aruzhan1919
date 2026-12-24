const $=id=>document.getElementById(id), val=id=>+$(id).value, fmt=n=>n.toFixed(2);
const range=(id,name,min,max,value,step=1)=>`<label><output id="${id}Value"></output>${name}<input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}"></label>`;
const choices=(id,label,options)=>`<label>${label}<select id="${id}">${options.map(x=>`<option>${x}</option>`).join('')}</select></label>`;
const stats=items=>'<div class="stats">'+items.map(([l,v])=>`<div><small>${l}</small>${v}</div>`).join('')+'</div>';
function layout(repo,title,intro,controls,about){
 $('repo').href='https://github.com/aruzhan1919/'+repo;
 $('stage').innerHTML=`<h1>${title}</h1><p>${intro}</p><div class="grid"><aside id="inputs">${controls}</aside><article id="result"></article></div><details id="details"><summary>How it works &amp; limitations</summary><p>${about}</p></details>`;
}
function listen(fn){
 const update=()=>{
 document.querySelectorAll('input[type=range]').forEach(x=>$(x.id+'Value').textContent=Number(x.value).toLocaleString('en-US'));
 fn();
 };
 $('inputs').oninput=update;
 update();
}
function delivery(){
 layout('delivery-time-prediction','When will the order arrive?','Change a delivery route to estimate the total time from order to arrival.',
 range('km','Distance · km',1,20,5.8,.1)+range('exp','Courier experience · years',0,10,2)
 +choices('weather','Weather',['Clear','Rainy','Snowy','Windy','Foggy'])+choices('traffic','Traffic',['Low','Medium','High'])
 +'<label><input id="known" type="checkbox"> Actual prep time is known</label>'+range('prep','Preparation · minutes',5,30,15)
 +'<small>Afternoon delivery by bicycle</small>',
 'The browser evaluates the exported Ridge coefficients and calibration radii from the two fitted pipelines. The second model uses recorded kitchen time. Do not treat it as available at checkout. The interval targets 90% coverage across similar orders, with no guarantee for one order. Evaluation used 200 held-out orders and a random split.');
 listen(()=>{
 const k=$('known').checked;
 $('prep').disabled=!k;
 const [r,b,d,e,...rest]=models.eta[+k],w=rest.at(-1);
 const y=b+d*val('km')+e*val('exp')+(k?rest[0]*val('prep'):0)+w['Weather_'+$('weather').value]+w['Traffic_Level_'+$('traffic').value]+w.Time_of_Day_Afternoon+w.Vehicle_Type_Bike;
 const max=Math.ceil((y+r)/20)*20;
 $('result').innerHTML=`<h2>Estimated delivery time</h2><div class="big">${fmt(y)} <span>min</span></div>
 <div class="line"><span>90% prediction interval</span><b>${fmt(y-r)} – ${fmt(y+r)} min</b></div>
 <div class="bar"><div style="margin-left:${(y-r)*100/max}%;width:${2*r*100/max}%"></div><i style="left:${y*100/max}%"></i></div>
 <small>${k?'Includes actual preparation time.':'Uses only information available before preparation finishes.'}</small><hr>
 <h2>Test error · lower is better</h2>${stats([['Ridge MAE',k?'6.02 min':'8.54 min'],['Median baseline','17.47 min']])}`;
 });
}
function satisfaction(){
 layout('customer-satisfaction-prediction','How much do ratings tell us?','Compare two predictions for the same customer before and after quality ratings are available.',
 range('age','Age',18,69,38)+range('income','Income',31000,119000,72000,1000)+range('freq','Purchase frequency',1,20,9)+range('product','Product quality · /10',1,10,4)+range('service','Service quality · /10',1,10,3)+'<button id="compare">Try high ratings</button>',
 'Ridge uses age, income and purchase frequency. The second model evaluates 100 exported gradient boosting trees on those features plus two ratings. Display scores are bounded to 0–100. The difference is predictive, not causal. The richer model requires actual ratings.');
 const clip=x=>Math.max(0,Math.min(100,x));
 listen(()=>{
 const x=['age','income','freq','product','service'].map(val);
 const a=clip(models.profile.reduce((s,c,i)=>i?s+c*x[i-1]:c,0));
 let b=models.bias;
 for(const tree of models.trees){
 let n=tree[0];
 while(Array.isArray(n))n=tree[x[n[0]]<=n[1]?n[2]:n[3]];
 b+=n;
 }
 b=clip(b);
 const row=(name,y,color)=>`<div class="line">${name}<b>${y.toFixed(1)}</b></div><div class="bar"><div style="width:${y}%;background:${color}"></div></div>`;
 $('result').innerHTML=`<h2>Predicted satisfaction</h2><div class="big">${b.toFixed(1)} <span>/ 100</span></div>${row('Profile only',a,'#acbdbc')}${row('Profile + ratings',b,'#ddfa98')}<hr><small>Mean absolute error on 7,689 held-out customers</small>${stats([['Profile only','13.03 pts'],['With ratings','5.52 pts']])}`;
 $('compare').textContent=x[3]===8&&x[4]===9?'Try low ratings':'Try high ratings';
 });
 $('compare').onclick=()=>{const high=val('product')===8&&val('service')===9;$('product').value=high?4:8;$('service').value=high?3:9;$('inputs').oninput()};
}
function retail(){
 const dates=Object.keys(sales).reverse();
 layout('retail-demand-forecasting','What will sell next week?','Explore seven daily predictions for Favorita item 115892. Each forecast uses information available by Tuesday evening.',
 choices('date','Forecast cutoff · Tuesday',dates)+choices('store','Store number',Object.keys(sales[dates[0]]))+'<label><input id="actual" type="checkbox" checked> Reveal actual sales</label><hr><small>Across eight backtests and 53 stores</small><h3>8.1% lower MAE</h3><small>Boosting averaged 5.26 units of error versus 5.72 for the trailing seven-day mean. Try store 45 to see a missed spike.</small>',
 'Explore saved out-of-time predictions from the Python benchmark. The baseline repeats the mean of the prior seven days or the last observation when needed. Errors use days with recorded sales only. A gap means the observation is missing. Results cover one item and exclude cold starts.');
 $('store').value='44';
 listen(()=>{
 const day=$('date').value,data=sales[day],store=$('store'),show=$('actual').checked;
 if(!data[store.value]||store.options.length!==Object.keys(data).length||Array.from(store.options).some(o=>!data[o.value])){
 const prev=store.value;store.replaceChildren(...Object.keys(data).map(k=>new Option(k,k)));if(data[prev])store.value=prev;
 }
 const [base,a,p]=data[store.value],idx=p.map((_,i)=>i).filter(i=>a[i]!=null);
 const err=f=>idx.length?fmt(idx.reduce((s,i)=>s+Math.abs(a[i]-f(i)),0)/idx.length):'—';
 const labels=p.map((_,i)=>new Date(Date.parse(day)+(i+1)*86400000).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'}));
 const all=[0,base,...p,...(show?a.filter(v=>v!=null):[])],lo=Math.floor(Math.min(...all)),hi=Math.max(1,Math.ceil(Math.max(...all)*1.06));
 const X=i=>40+81*i,Y=v=>215-192*(v-lo)/(hi-lo);
 let chart='';
 for(let i=0;i<=4;i++){
 const v=lo+(hi-lo)*i/4;
 chart+=`<path d="M40 ${Y(v)}H526" stroke="#ffffff26"/><text x="32" y="${Y(v)+4}" text-anchor="end">${+v.toFixed(1)}</text>`;
 }
 chart+=`<path d="M40 ${Y(base)}H526" stroke="#a7bbbe" stroke-dasharray="6 5" stroke-width="2"/>`;
 for(const [values,color] of [[p,'#ddfa98'],...(show?[[a,'#84caff']]:[])]){
 values.forEach((v,i)=>{
 if(v==null)return;
 if(i&&values[i-1]!=null)chart+=`<path d="M${X(i-1)} ${Y(values[i-1])}L${X(i)} ${Y(v)}" stroke="${color}" stroke-width="3"/>`;
 chart+=`<circle cx="${X(i)}" cy="${Y(v)}" r="5" fill="${color}"><title>${labels[i]} · ${fmt(v)} units</title></circle>`;
 });
 }
 $('result').innerHTML=`<h2>Daily sales · units</h2><div class="legend"><b class="lime">● Forecast</b>${show?'<b style="color:#84caff">● Actual</b>':''}<span>┄ Baseline</span></div>
 <svg viewBox="0 0 565 255" fill="#c3d8ce" font-size="14" role="img" aria-label="Weekly sales. Daily values available below.">${chart}${labels.map((d,i)=>`<text text-anchor="middle" x="${X(i)}" y="243">${d}</text>`).join('')}</svg>
 ${stats(show?[['Forecast MAE',err(i=>p[i])],['Baseline MAE',err(()=>base)],['Observed days',idx.length+' / 7']]:[['Weekly forecast',fmt(p.reduce((a,b)=>a+b))],['Daily baseline',fmt(base)]])}
 <details><summary>Daily values</summary><table><tr><th>Date</th><th>Forecast</th><th>Baseline</th>${show?'<th>Actual</th>':''}</tr>${labels.map((d,i)=>`<tr><td>${d}</td><td>${fmt(p[i])}</td><td>${fmt(base)}</td>${show?'<td>'+(a[i]??'—')+'</td>':''}</tr>`).join('')}</table></details>`;
 });
}
let imageURL,ocrLib;
function loadOCR(){
 if(!ocrLib)ocrLib=new Promise((resolve,reject)=>{
 const s=document.createElement('script');
 s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
 s.onload=()=>resolve(window.Tesseract);s.onerror=()=>{ocrLib=null;reject(Error('OCR unavailable'))};document.head.append(s);
 });
 return ocrLib;
}
function ocr(){
 layout('license-plate-recognition-api','Read an identifier','Explore saved OCR examples or run text recognition on a photo in your browser.',
 choices('image','Example',['Vehicle 1 · low resolution','Vehicle 2 · angled plate','Container'])+'<label>Or choose a JPEG or PNG · up to 5 MiB<input id="upload" type="file" accept="image/png,image/jpeg"></label>'+choices('kind','Identifier',['License plate','Container ID'])+'<button id="run">Read image</button><p style="margin-top:12px;font-size:13px" id="status" role="status" class="note"></p><small>Browser engine · Tesseract.js<br>For best results use a close crop. Your photo stays in this tab. The first run downloads OCR files from a CDN.</small>',
 'The Python API uses YOLO and EasyOCR. This browser version uses Tesseract.js without a detector. The examples start with selected text from an offline Tesseract run. Running recognition again can give different text. The plate heuristic picks a long line with digits. It can miss small characters or confuse similar digits. Correct the text directly if needed. Container matching checks four letters and seven digits only, without checksum validation.');
 const samples=[['car_license_plate_1.jpeg','12HHS76'],['car_license_plate_2.jpg','BT 43119'],['container_1.jpg','KBRU 152036 7']];
 $('result').innerHTML='<img id="preview" alt="Selected example"><label>OCR text · editable<input id="raw" type="text" maxlength="250"></label><small>Normalized identifier</small><div id="recognized" aria-live="polite"></div><small id="verification"></small>';
 const img=$('preview'),raw=$('raw'),kind=$('kind'),file=$('upload'),pick=$('image'),status=$('status'),run=$('run');
 function clean(){
 const text=raw.value.toUpperCase().replace(/[^A-Z0-9]/g,'');
 const code=kind.selectedIndex?text.match(/[A-Z]{4}[0-9]{7}/)?.[0]:text;
 if(!run.isConnected)return;
 $('recognized').textContent=code||'No match';
 const reference=[null,'BT43110','KBRU1520367'][pick.selectedIndex];
 $('verification').textContent=reference ? (code===reference?'Matches the example identifier.':'Check against the image · expected '+reference) : 'Check the result against the image.';
 }
 function sample(){
 const i=pick.selectedIndex;
 if(i<0)return;
 if(imageURL)URL.revokeObjectURL(imageURL);
 file.value='';img.src=samples[i][0];img.alt=pick.value;raw.value=samples[i][1];kind.selectedIndex=+(i===2);status.textContent=i===2?'Saved example · press Read image to run again.':'Challenging example · saved OCR contains errors. Check the photo and edit the text.';clean();
 }
 pick.selectedIndex=2;
 raw.oninput=kind.onchange=clean;pick.onchange=sample;sample();
 file.onchange=()=>{
 const f=file.files[0];if(!f)return;
 if(f.size>5242880||!['image/jpeg','image/png'].includes(f.type)){file.value='';status.textContent='Choose a JPEG or PNG under 5 MiB. Previous image retained.';return}
 if(imageURL)URL.revokeObjectURL(imageURL);
 img.src=imageURL=URL.createObjectURL(f);img.alt='User image';pick.selectedIndex=-1;raw.value='';clean();status.textContent='Ready. Press Read image.';
 };
 run.onclick=async()=>{
 const controls=[file,pick,kind,raw,run];controls.forEach(c=>c.disabled=true);
 let worker;
 try{
 await img.decode();
 if(img.naturalWidth*img.naturalHeight>12000000){status.textContent='Choose a photo under 12 megapixels.';return}
 status.textContent='Loading recognition engine…';
 const lib=await loadOCR();
 worker=await lib.createWorker('eng',1,{logger:m=>{if(m.status==='recognizing text')status.textContent='Reading '+Math.round(m.progress*100)+'%'}});
 await worker.setParameters({tessedit_pageseg_mode:'11'});
 const start=performance.now(),{data}=await worker.recognize(img);
 const lines=data.text.split('\n').map(x=>x.trim()).filter(Boolean);
 const best=lines.filter(l=>/\d/.test(l)).sort((a,b)=>b.replace(/\W/g,'').length-a.replace(/\W/g,'').length)[0];
 raw.value=kind.selectedIndex?lines.join(' '):best||'';
 clean();status.textContent='Browser OCR · '+Math.round(performance.now()-start)+' ms. Verify the text below.';
 }catch(e){status.textContent='Could not read the image. Check your connection or try a different photo. Text unchanged.'}
 finally{controls.forEach(c=>c.disabled=false);if(worker)worker.terminate()}
 };
}
function render(){
 if(imageURL){URL.revokeObjectURL(imageURL);imageURL=null}
 const routes={retail,delivery,ocr,satisfaction},key=location.hash.slice(1);
 const page=Object.hasOwn(routes,key)?key:'retail';
 document.querySelectorAll('nav a').forEach(a=>a.toggleAttribute('aria-current',a.hash==='#'+page));
 routes[page]();
 document.title=document.querySelector('h1').textContent+' · Aruzhan Tuletbekova';
}
window.onhashchange=render;$('reset').onclick=render;render();
