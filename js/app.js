const D = window.EWCPD_DATA || {};
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[m]));
const fmt = n => Number(n || 0).toLocaleString("id-ID", { maximumFractionDigits: 1 });
const pct = n => `${Number(n || 0).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;
const ALL_REGIONS = [
  "Kabupaten Bombana","Kabupaten Buton","Kabupaten Buton Selatan","Kabupaten Buton Tengah","Kabupaten Buton Utara",
  "Kabupaten Kolaka","Kabupaten Kolaka Timur","Kabupaten Kolaka Utara","Kabupaten Konawe","Kabupaten Konawe Kepulauan",
  "Kabupaten Konawe Selatan","Kabupaten Konawe Utara","Kabupaten Muna","Kabupaten Muna Barat","Kabupaten Wakatobi",
  "Kota Bau-Bau","Kota Kendari"
];
const SVG_REGION_ORDER = [
  "Kabupaten Wakatobi", "Kabupaten Kolaka Utara", "Kota Kendari", "Kota Bau-Bau", "Kabupaten Muna",
  "Kabupaten Kolaka Timur", "Kabupaten Buton", "Kabupaten Kolaka", "Kabupaten Konawe Selatan", "Kabupaten Bombana",
  "Kabupaten Konawe Utara", "Kabupaten Buton Utara", "Kabupaten Muna Barat", "Kabupaten Buton Selatan", "Kabupaten Buton Tengah",
  "Kabupaten Konawe", "Kabupaten Konawe Kepulauan"
];
const SVG_REGION_LABEL_POS = [
  [110.1,185.0],[64.4,134.7],[86.35,151.57],[87.43,175.37],[81.59,163.92],
  [66.18,141.80],[86.39,173.34],[65.57,153.93],[83.16,152.59],[76.30,176.76],
  [81.17,144.30],[94.34,166.27],[76.44,178.33],[88.37,178.30],[89.88,171.46],
  [83.66,149.33],[93.24,152.11]
];
let filters = {year:"all", source:"all", region:"all", issue:"all"};
let RAW_APPK=[], RAW_WALKIN=[];

function levelClass(level){return String(level||"").toLowerCase();}
function parseCSV(text){
  const rows=[]; let row=[], cell="", quoted=false;
  for(let i=0;i<text.length;i++){
    const c=text[i], n=text[i+1];
    if(quoted){if(c==='"'&&n==='"'){cell+='"';i++;}else if(c==='"')quoted=false;else cell+=c;}
    else if(c==='"')quoted=true;
    else if(c===','){row.push(cell);cell="";}
    else if(c==='\n'){row.push(cell.replace(/\r$/,""));rows.push(row);row=[];cell="";}
    else cell+=c;
  }
  if(cell.length||row.length){row.push(cell.replace(/\r$/,""));rows.push(row);}
  if(!rows.length)return [];
  const headers=rows.shift().map(x=>x.trim().replace(/^\uFEFF/,""));
  return rows.filter(r=>r.some(x=>String(x).trim()!=="")).map(r=>Object.fromEntries(headers.map((h,i)=>[h,(r[i]??"").trim()])));
}
async function loadRawData(){
  const [a,w]=await Promise.all([
    fetch("data/appk_master_clean.csv").then(r=>{if(!r.ok)throw new Error("APPK CSV HTTP "+r.status);return r.text();}),
    fetch("data/walkin_clean.csv").then(r=>{if(!r.ok)throw new Error("Walk-in CSV HTTP "+r.status);return r.text();})
  ]);
  RAW_APPK=parseCSV(a).map(r=>({...r,tahun:Number(r.tahun),tanggalObj:new Date(r.tanggal)})).filter(r=>!Number.isNaN(r.tanggalObj.getTime()));
  RAW_WALKIN=parseCSV(w).map(r=>({...r,sumber:"Walk-in",tahun:new Date(r.tanggal).getFullYear(),tanggalObj:new Date(r.tanggal)})).filter(r=>!Number.isNaN(r.tanggalObj.getTime()));
}
function matchesGeneral(row){
  if(filters.year!=="all"&&Number(row.tahun)!==Number(filters.year))return false;
  if(filters.source!=="all"&&row.sumber!==filters.source)return false;
  if(filters.region!=="all"&&row.wilayah!==filters.region)return false;
  if(filters.issue!=="all"&&row.masalah!==filters.issue)return false;
  return true;
}
function getFilteredAppk(){return RAW_APPK.filter(matchesGeneral);}
function getFilteredWalkin(){return RAW_WALKIN.filter(matchesGeneral);}
function getAnalyticsRows(){return [...getFilteredAppk(),...getFilteredWalkin()];}
function groupCount(rows,key){const m=new Map();rows.forEach(r=>{const k=r[key]??"Tidak diketahui";m.set(k,(m.get(k)||0)+1);});return [...m.entries()].map(([key,total])=>({key,total})).sort((a,b)=>b.total-a.total);}
function monthKey(date){return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}`;}
function buildMonthly(rows){
  const m=new Map(); rows.forEach(r=>{const k=monthKey(r.tanggalObj);if(!m.has(k))m.set(k,{bulan:k,appk:0,walkin:0,total:0});if(r.sumber==="APPK")m.get(k).appk++;if(r.sumber==="Walk-in")m.get(k).walkin++;m.get(k).total++;});
  return [...m.values()].sort((a,b)=>a.bulan.localeCompare(b.bulan));
}
function buildYearly(rows){
  const m=new Map(); rows.forEach(r=>{const y=r.tahun;if(!m.has(y))m.set(y,{tahun:y,appk:0,walkin:0,total:0});if(r.sumber==="APPK")m.get(y).appk++;if(r.sumber==="Walk-in")m.get(y).walkin++;m.get(y).total++;});
  return [...m.values()].sort((a,b)=>a.tahun-b.tahun);
}
function buildIssues(rows){const appk=rows.filter(r=>r.sumber==="APPK"), counts=groupCount(appk,"masalah"), total=appk.length||1;return counts.map(x=>({masalah:x.key,total:x.total,share:x.total/total*100}));}
function buildPujk(rows){return groupCount(rows.filter(r=>r.sumber==="APPK"),"pujk").map(x=>({pujk:x.key,total:x.total}));}
function buildRegions(rows){
  const appk=rows.filter(r=>r.sumber==="APPK"&&r.wilayah), map=new Map();
  appk.forEach(r=>{if(!map.has(r.wilayah))map.set(r.wilayah,{wilayah:r.wilayah,2024:0,2025:0,2026:0,total:0});const x=map.get(r.wilayah);if(x[r.tahun]!==undefined)x[r.tahun]++;x.total++;});
  return [...map.values()].sort((a,b)=>b.total-a.total);
}
function minmax(series,fallback=50){
  if(!series.length)return new Map(); const vals=series.map(x=>x.value),min=Math.min(...vals),max=Math.max(...vals),out=new Map();
  series.forEach(x=>out.set(x.key,min===max?fallback:(x.value-min)/(max-min)*100)); return out;
}
function regression(xs,ys){
  const n=xs.length;if(n<2)return {slope:0,intercept:ys[0]??0};
  const mx=xs.reduce((a,b)=>a+b,0)/n,my=ys.reduce((a,b)=>a+b,0)/n;
  let num=0,den=0;for(let i=0;i<n;i++){num+=(xs[i]-mx)*(ys[i]-my);den+=(xs[i]-mx)**2;}
  const slope=den?num/den:0;return {slope,intercept:my-slope*mx};
}
function forecastForRegion(mm,allMonths){
  const months=allMonths.slice(-12); if(months.length<3)return {m1:null,m2:null,m3:null,delta:null,method:"Tidak cukup data",baseline:null};
  const vals=months.map(k=>mm.get(k)||0), recent3=vals.slice(-3), baseline=recent3.reduce((a,b)=>a+b,0)/3;
  const nonZero=vals.filter(v=>v>0).length;
  if(nonZero<4){
    const avg=baseline;
    const base3=vals.slice(-6,-3); const base=base3.length?base3.reduce((a,b)=>a+b,0)/base3.length:0;
    const delta=base>0?(avg-base)/base*100:null;
    return {m1:avg,m2:avg,m3:avg,delta,method:"Rata-rata 3 bulan",baseline:base};
  }
  const xs=vals.map((_,i)=>i), ys=vals.map(v=>Math.log1p(v)), reg=regression(xs,ys);
  const future=[months.length,months.length+1,months.length+2].map(x=>Math.max(0,Math.expm1(reg.intercept+reg.slope*x)));
  const avgFuture=future.reduce((a,b)=>a+b,0)/future.length; const delta=baseline>0?(avgFuture-baseline)/baseline*100:null;
  return {m1:future[0],m2:future[1],m3:future[2],delta,method:"Tren log-linear hingga 12 bulan",baseline};
}
function computeEWS(appkRows){
  const byRegion=new Map(); appkRows.forEach(r=>{if(!r.wilayah)return;const k=monthKey(r.tanggalObj);if(!byRegion.has(r.wilayah))byRegion.set(r.wilayah,new Map());const mm=byRegion.get(r.wilayah);mm.set(k,(mm.get(k)||0)+1);});
  if(!byRegion.size)return [];
  const allMonths=[...new Set(appkRows.map(r=>monthKey(r.tanggalObj)))].sort(); const six=allMonths.slice(-6); if(six.length<6)return [];
  const prev3=six.slice(0,3),latest3=six.slice(3),records=[];
  for(const [wilayah,mm] of byRegion.entries()){
    const val=k=>mm.get(k)||0,recent6=six.reduce((s,k)=>s+val(k),0),p3=prev3.reduce((s,k)=>s+val(k),0),l3=latest3.reduce((s,k)=>s+val(k),0);
    const growth=p3>0?(l3-p3)/p3*100:(l3>0?100:0),y=six.map(k=>val(k)),xs=y.map((_,i)=>i),reg=regression(xs,y),nz6=six.filter(k=>val(k)>0).length;
    records.push({wilayah,recent6,prev3:p3,latest3:l3,latest:val(six.at(-1)),growth,slope:reg.slope,nz6,forecast:forecastForRegion(mm,allMonths)});
  }
  const volumeScore=minmax(records.map(x=>({key:x.wilayah,value:x.recent6}))),growthScore=minmax(records.map(x=>({key:x.wilayah,value:x.growth}))),trendScore=minmax(records.map(x=>({key:x.wilayah,value:x.slope})));
  return records.map(x=>{
    const volume_score=volumeScore.get(x.wilayah)??50,growth_score=growthScore.get(x.wilayah)??50,persistence_score=x.nz6/6*100,trend_score=trendScore.get(x.wilayah)??50;
    const risk_score=+(0.4*volume_score+0.3*growth_score+0.2*persistence_score+0.1*trend_score).toFixed(1),level=risk_score>=60?"HIGH":risk_score>=30?"WATCH":"LOW";
    const issueRows=appkRows.filter(r=>r.wilayah===x.wilayah && six.includes(monthKey(r.tanggalObj))),issues=groupCount(issueRows,"masalah"),pujk=groupCount(issueRows,"pujk"),issue=issues[0]?.key||"Tidak tersedia",issue_n=issues[0]?.total||0,pujkName=pujk[0]?.key||"Tidak tersedia",pujk_n=pujk[0]?.total||0;
    const education=/SLIK|Layanan Informasi/i.test(issue)?"SLIK, hak konsumen, dan penyelesaian pengaduan":"Edukasi sesuai masalah dominan dan hak konsumen";
    const confirmation=level==="HIGH"?"ALERT":level==="WATCH"?"WATCH":"NORMAL",action=level==="HIGH"?"Validasi lebih lanjut; prioritaskan edukasi; koordinasi dengan unit terkait/pemangku kepentingan.":level==="WATCH"?"Monitoring lebih intensif; siapkan edukasi sesuai isu dominan.":"Monitoring rutin dan edukasi umum.";
    return {...x,growth_pct:+x.growth.toFixed(1),volume_score:+volume_score.toFixed(1),growth_score:+growth_score.toFixed(1),persistence_score:+persistence_score.toFixed(1),trend_score:+trend_score.toFixed(1),risk_score,level,confirmation,issue,issue_n,pujk:pujkName,pujk_n,education,action,forecast:x.forecast};
  }).sort((a,b)=>b.risk_score-a.risk_score).map((x,i)=>({...x,rank:i+1}));
}
function currentEws(){
  if(filters.source==="Walk-in")return [];
  let appk=RAW_APPK.filter(r=>filters.year==="all"||Number(r.tahun)===Number(filters.year));
  if(filters.issue!=="all")appk=appk.filter(r=>r.masalah===filters.issue);
  const rows=computeEWS(appk);
  return filters.region!=="all"?rows.filter(x=>x.wilayah===filters.region):rows;
}
function fillFilters(){
  const years=[...new Set([...RAW_APPK,...RAW_WALKIN].map(x=>x.tahun))].sort();
  $("yearFilter").innerHTML='<option value="all">Semua Tahun</option>'+years.map(y=>`<option value="${y}">${y}</option>`).join("");
  const regions=[...new Set(RAW_APPK.map(x=>x.wilayah).filter(Boolean))].sort();
  $("regionFilter").innerHTML='<option value="all">Semua Wilayah</option>'+regions.map(y=>`<option value="${esc(y)}">${esc(y)}</option>`).join("");
  const issues=[...new Set([...RAW_APPK,...RAW_WALKIN].map(x=>x.masalah).filter(Boolean))].sort();
  $("issueFilter").innerHTML='<option value="all">Semua Permasalahan</option>'+issues.map(y=>`<option value="${esc(y)}">${esc(y)}</option>`).join("");
}
function renderKpis(){
  const appk=getFilteredAppk(),walk=getFilteredWalkin(),ews=currentEws();
  $("kpis").innerHTML=[["TOTAL PENGADUAN",appk.length+walk.length,"sesuai filter aktif",""],["APPK",appk.length,"tiket unik pada filter",""],["WALK-IN",walk.length,"data layanan konsumen pada filter",""],["WILAYAH HIGH",ews.filter(x=>x.level==="HIGH").length,"berdasarkan EWS APPK","high"],["ALERT EWS",ews.filter(x=>x.confirmation==="ALERT").length,"perlu validasi/prioritas","high"]].map(k=>`<div class="kpi ${k[3]}"><div class="label">${k[0]}</div><div class="value">${fmt(k[1])}</div><div class="sub">${k[2]}</div></div>`).join("");
}
function renderTrend(){
  const rows=buildMonthly(getAnalyticsRows()),max=Math.max(...rows.map(x=>x.total),1),w=900,h=240,p=38,barW=Math.max(8,(w-2*p)/Math.max(rows.length,1)-4);let svg=`<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">`;
  [0,.25,.5,.75,1].forEach(t=>{const y=h-p-(h-2*p)*t;svg+=`<line x1="${p}" y1="${y}" x2="${w-p}" y2="${y}" stroke="#e6edf3"/><text x="4" y="${y+4}" font-size="10" fill="#7b8b99">${Math.round(max*t)}</text>`;});
  rows.forEach((r,i)=>{const x=p+i*((w-2*p)/Math.max(rows.length,1)),bh=(h-2*p)*(r.total/max),y=h-p-bh;svg+=`<rect x="${x+2}" y="${y}" width="${barW}" height="${bh}" rx="4" fill="#2f75b5"><title>${r.bulan}: ${r.total}</title></rect>`;if(i%3===0||i===rows.length-1)svg+=`<text x="${x}" y="${h-12}" font-size="9" fill="#7b8b99">${r.bulan.slice(2)}</text>`;});svg+='</svg>';$('trendChart').innerHTML=rows.length?svg:'<div class="muted">Tidak ada data sesuai filter.</div>';
}
function renderSnapshot(){const top=currentEws().slice(0,5);$("ewsSnapshot").innerHTML=top.length?top.map(x=>`<div class="snapshot-row" data-region="${esc(x.wilayah)}"><div class="snapshot-head"><span>${esc(x.wilayah)}</span><b>${x.risk_score} <span class="snapshot-level ${x.level}">${x.level}</span></b></div><div class="bar-bg"><div class="bar-fill ${levelClass(x.level)}" style="width:${Math.min(100,x.risk_score)}%"></div></div></div>`).join(""):'<div class="muted">Tidak ada wilayah EWS untuk filter yang dipilih.</div>';$("ewsSnapshot").querySelectorAll(".snapshot-row").forEach(el=>el.onclick=()=>openRisk(el.dataset.region));}
function renderRegionBars(){const rows=buildRegions(getFilteredAppk()).slice(0,8),max=Math.max(...rows.map(x=>x.total),1);$("regionBars").innerHTML=rows.length?rows.map((x,i)=>`<div class="bar-item"><div class="bar-top"><span>${i+1}. ${esc(x.wilayah)}</span><b>${fmt(x.total)}</b></div><div class="bar-bg"><div class="bar-fill" style="width:${x.total/max*100}%"></div></div></div>`).join(""):'<div class="muted">Tidak ada data APPK sesuai filter.</div>';}
function renderIssueBars(){const rows=buildIssues(getAnalyticsRows()).slice(0,8),max=Math.max(...rows.map(x=>x.total),1);$("issueBars").innerHTML=rows.length?rows.map(x=>`<div class="bar-item"><div class="bar-top"><span>${esc(x.masalah)}</span><b>${fmt(x.total)} (${x.share.toFixed(1)}%)</b></div><div class="bar-bg"><div class="bar-fill" style="width:${x.total/max*100}%"></div></div></div>`).join(""):'<div class="muted">Tidak ada data sesuai filter.</div>';}
function renderQuality(){const appk=getFilteredAppk(),walk=getFilteredWalkin();$("quality").innerHTML=`<div class="quality-grid"><div class="quality-item"><b>${fmt(appk.length)}</b><span>APPK sesuai filter</span></div><div class="quality-item"><b>${fmt(walk.length)}</b><span>Walk-in sesuai filter</span></div><div class="quality-item"><b>0</b><span>Missing field kunci APPK pada data bersih</span></div><div class="quality-item"><b>6 bulan</b><span>Window Risk Score</span></div></div>`;}
function renderYearBars(){
  const rows=buildYearly(getAnalyticsRows()),max=Math.max(...rows.flatMap(x=>[x.appk,x.walkin,x.total]),1);
  const legend='<div class="chart-legend"><span><i class="legend-box appk"></i> APPK</span><span><i class="legend-box walkin"></i> Walk-in</span><span><i class="legend-box total"></i> Total</span></div>';
  const chart=rows.map(x=>`<div class="year-group"><div class="year-bars"><div class="vbar appk" style="height:${x.appk/max*100}%"><span>${fmt(x.appk)}</span></div><div class="vbar walkin" style="height:${x.walkin/max*100}%"><span>${fmt(x.walkin)}</span></div><div class="vbar total" style="height:${x.total/max*100}%"><span>${fmt(x.total)}</span></div></div><b>${x.tahun}</b><small>APPK ${fmt(x.appk)} • Walk-in ${fmt(x.walkin)} • Total ${fmt(x.total)}</small></div>`).join("");
  $("yearBars").innerHTML=rows.length?legend+`<div class="year-axis"><span>0</span><span>${fmt(max/2)}</span><span>${fmt(max)}</span></div><div class="year-chart-inner">${chart}</div>`:'<div class="muted">Tidak ada data sesuai filter.</div>';
}
function renderIssueTable(){const rows=buildIssues(getAnalyticsRows());$("issueTable").innerHTML=`<div class="table-wrap"><table><thead><tr><th>#</th><th>Permasalahan</th><th>Total APPK</th><th>Share</th></tr></thead><tbody>${rows.slice(0,10).map((x,i)=>`<tr><td>${i+1}</td><td>${esc(x.masalah)}</td><td>${x.total}</td><td>${x.share.toFixed(1)}%</td></tr>`).join("")}</tbody></table></div>`;}
function renderPujkTable(){const rows=buildPujk(getAnalyticsRows());$("pujkTable").innerHTML=`<div class="table-wrap"><table><thead><tr><th>#</th><th>PUJK</th><th>Total APPK</th></tr></thead><tbody>${rows.slice(0,12).map((x,i)=>`<tr><td>${i+1}</td><td>${esc(x.pujk)}</td><td>${x.total}</td></tr>`).join("")}</tbody></table></div>`;}
function renderAnalyticsInsight(){const y=buildYearly(getAnalyticsRows()),appk=buildIssues(getAnalyticsRows()),last=y.at(-1);$("analyticsInsight").innerHTML=last?`<p><b>Temuan:</b> pada periode yang tersedia, tahun ${last.tahun} memiliki ${fmt(last.total)} pengaduan total, terdiri dari ${fmt(last.appk)} APPK dan ${fmt(last.walkin)} Walk-in.</p><p><b>Fokus analitik:</b> isu dominan APPK digunakan untuk mengarahkan tema edukasi, sedangkan tren volume digunakan sebagai konteks.</p><p><b>Catatan:</b> kenaikan volume tidak otomatis berarti pelanggaran meningkat; perubahan kanal, karakteristik kasus, dan konteks harus divalidasi.</p>`:'<p>Tidak ada data sesuai filter.</p>';}
function renderEwsSourceNote(){const el=$("ewsSourceNote"); if(filters.source==='Walk-in'){el.classList.remove('hidden');el.innerHTML='<b>EWS tidak dihitung dari Walk-in:</b> model Geographic Risk/EWS menggunakan APPK karena hanya APPK yang memiliki field wilayah/domisili konsumen yang diperlukan. Gunakan Sumber = APPK atau Semua Sumber untuk melihat EWS.';}else{el.classList.add('hidden');el.innerHTML='';}}
function renderRiskBars(){const rows=currentEws();$("riskBars").innerHTML=rows.length?rows.map(x=>`<div class="bar-item clickable" data-region="${esc(x.wilayah)}"><div class="bar-top"><span>${x.rank}. ${esc(x.wilayah)}</span><b>${x.risk_score} <span class="pill ${levelClass(x.level)}">${x.level}</span></b></div><div class="bar-bg"><div class="bar-fill ${levelClass(x.level)}" style="width:${x.risk_score}%"></div></div></div>`).join(""):'<div class="muted">EWS membutuhkan data APPK minimal 6 bulan pada periode yang dipilih.</div>';$('riskBars').querySelectorAll('.clickable').forEach(el=>el.onclick=()=>openRisk(el.dataset.region));}
function forecastCell(v){return v==null?'Tidak cukup data':fmt(v);}
function renderForecast(){const rows=currentEws().slice(0,8);$("forecastTable").innerHTML=rows.length?`<div class="table-wrap"><table><thead><tr><th>Wilayah</th><th>M+1</th><th>M+2</th><th>M+3</th><th>Δ vs baseline</th></tr></thead><tbody>${rows.map(x=>`<tr><td><b>${esc(x.wilayah)}</b><br><span class="muted">${esc(x.forecast.method)}</span></td><td>${forecastCell(x.forecast.m1)}</td><td>${forecastCell(x.forecast.m2)}</td><td>${forecastCell(x.forecast.m3)}</td><td>${x.forecast.delta==null?'Tidak cukup data':pct(x.forecast.delta)}</td></tr>`).join("")}</tbody></table></div>`:'<div class="muted">Forecast tidak ditampilkan karena EWS tidak aktif untuk sumber Walk-in atau data belum cukup.</div>';}
function renderEwsTable(){const rows=currentEws();$("ewsTable").innerHTML=rows.length?rows.map(x=>`<tr class="clickable" data-region="${esc(x.wilayah)}"><td>${x.rank}</td><td><b>${esc(x.wilayah)}</b></td><td>${x.risk_score}</td><td><span class="pill ${levelClass(x.level)}">${x.level}</span></td><td><span class="pill ${x.confirmation==='ALERT'?'high':x.confirmation==='WATCH'?'watch':'low'}">${x.confirmation}</span></td><td>${esc(x.issue)}</td><td>${x.forecast.delta==null?'—':pct(x.forecast.delta)}</td></tr>`).join(""):'<tr><td colspan="7" class="muted">Tidak ada data EWS sesuai filter.</td></tr>';$('ewsTable').querySelectorAll('.clickable').forEach(el=>el.onclick=()=>openRisk(el.dataset.region));}
function getRegionRecord(name){return currentEws().find(x=>x.wilayah===name)||null;}
async function renderGeo(){
  const rows=buildRegions(getFilteredAppk()),ews=currentEws(),byName=new Map(rows.map(x=>[x.wilayah,x])),riskBy=new Map(ews.map(x=>[x.wilayah,x]));
  const high=ews.filter(x=>x.level==='HIGH').length,watch=ews.filter(x=>x.level==='WATCH').length,low=ews.filter(x=>x.level==='LOW').length;
  $('geoSummary').innerHTML=`<div class="geo-summary-grid"><div><b>${high}</b><span>HIGH</span></div><div><b>${watch}</b><span>WATCH</span></div><div><b>${low}</b><span>LOW</span></div><div><b>${rows.length}</b><span>Wilayah dengan data APPK</span></div></div><p class="muted">Risk dihitung dari APPK sesuai filter aktif. Wilayah tanpa data ditampilkan abu-abu dan tidak diberi skor.</p>`;
  $('geoCards').innerHTML=ALL_REGIONS.map(name=>{const v=byName.get(name),r=riskBy.get(name),total=v?.total||0;return `<button class="region-card ${r?levelClass(r.level):'nodata'}" data-region="${esc(name)}"><div class="region-card-head"><b>${esc(name)}</b>${r?`<span class="pill ${levelClass(r.level)}">${r.level}</span>`:'<span class="pill">NO DATA</span>'}</div><div class="region-card-score">${r?`Risk Score <strong>${r.risk_score}</strong>`:`${fmt(total)} pengaduan APPK`}</div><div class="region-card-meta">${r?`Isu: ${esc(r.issue)} (${r.issue_n})`:'Belum terdapat data APPK pada dataset bersih.'}</div></button>`;}).join('');
  $('geoCards').querySelectorAll('.region-card').forEach(el=>el.onclick=()=>{if(getRegionRecord(el.dataset.region))openRisk(el.dataset.region);else openRegionNoData(el.dataset.region);});
  $('geoTable').innerHTML=rows.map((x,i)=>{const r=riskBy.get(x.wilayah);return `<tr class="clickable" data-region="${esc(x.wilayah)}"><td>${i+1}</td><td><b>${esc(x.wilayah)}</b></td><td>${x[2024]||0}</td><td>${x[2025]||0}</td><td>${x[2026]||0}</td><td>${x.total}</td><td>${((x.total/(getFilteredAppk().length||1))*100).toFixed(1)}%</td><td>${r?`<span class="pill ${levelClass(r.level)}">${r.risk_score} ${r.level}</span>`:'—'}</td></tr>`;}).join('');
  $('geoTable').querySelectorAll('.clickable').forEach(el=>el.onclick=()=>openRisk(el.dataset.region));
  await renderInteractiveMap(riskBy,byName);
}
async function renderInteractiveMap(riskBy,byName){
  const host=$('sultraMap'); if(!host)return;
  try{
    const res=await fetch('data/sultra.svg');
    const text=await res.text();
    host.innerHTML=text;
    const svg=host.querySelector('svg');
    if(!svg)throw new Error('SVG Sulawesi Tenggara tidak valid.');
    svg.setAttribute('role','img');svg.setAttribute('aria-label','Peta risiko wilayah Sulawesi Tenggara');
    const paths=[...svg.querySelectorAll('path')].slice(0,SVG_REGION_ORDER.length);
    const tooltip=$('mapTooltip'), selected=$('mapSelected');
    const showSelected=(name)=>{
      const r=riskBy.get(name),v=byName.get(name),total=v?.total||0;
      if(!r){selected.innerHTML=`<div class="map-selected-grid"><div class="item"><small>Wilayah</small><b>${esc(name)}</b></div><div class="item"><small>Status</small><b>NO DATA</b></div><div class="item"><small>Total APPK</small><b>${fmt(total)}</b></div><div class="item"><small>Keterangan</small><b>Belum ada data APPK yang dapat dihitung pada filter aktif.</b></div></div>`;return;}
      selected.innerHTML=`<div class="map-selected-grid"><div class="item"><small>Wilayah</small><b>${esc(name)}</b></div><div class="item"><small>Risk Score</small><b>${r.risk_score} • ${r.level}</b></div><div class="item"><small>Pengaduan APPK</small><b>${fmt(total)}</b></div><div class="item"><small>Isu dominan</small><b>${esc(r.issue)} (${r.issue_n})</b></div></div>`;
    };
    paths.forEach((path,i)=>{
      const name=SVG_REGION_ORDER[i],r=riskBy.get(name),level=r?levelClass(r.level):'nodata';
      path.classList.add('map-region',level);path.dataset.region=name;path.setAttribute('tabindex','0');path.setAttribute('aria-label',name+(r?` — Risk ${r.risk_score}, ${r.level}`:' — belum ada data APPK'));
      path.addEventListener('mouseenter',e=>{const rect=host.getBoundingClientRect();tooltip.innerHTML=`<b>${esc(name)}</b><div class="tooltip-risk">${r?`${r.risk_score} • ${r.level}`:'NO DATA'}</div><div class="tooltip-meta">${r?`APPK: ${fmt(byName.get(name)?.total||0)}<br>Isu: ${esc(r.issue)}`:'Belum ada data APPK pada filter aktif.'}</div>`;tooltip.classList.remove('hidden');tooltip.style.left=Math.min(e.offsetX+16,rect.width-240)+'px';tooltip.style.top=Math.max(e.offsetY-10,8)+'px';});
      path.addEventListener('mouseleave',()=>tooltip.classList.add('hidden'));
      path.addEventListener('click',()=>{paths.forEach(p=>p.classList.remove('selected'));path.classList.add('selected');showSelected(name);if(r)openRisk(name);else openRegionNoData(name);});
      path.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();path.click();}});
    });
    // Add compact numeric labels matching the supplied SVG's administrative shapes.
    const ns='http://www.w3.org/2000/svg';
    SVG_REGION_LABEL_POS.forEach((pos,i)=>{const g=document.createElementNS(ns,'g');g.setAttribute('class','map-label');const c=document.createElementNS(ns,'circle');c.setAttribute('cx',pos[0]);c.setAttribute('cy',pos[1]);c.setAttribute('r','0.85');c.setAttribute('fill','#fff');c.setAttribute('stroke','#173b63');c.setAttribute('stroke-width','.18');const t=document.createElementNS(ns,'text');t.setAttribute('x',pos[0]);t.setAttribute('y',pos[1]+.35);t.setAttribute('text-anchor','middle');t.setAttribute('font-size','1.05');t.setAttribute('font-weight','700');t.setAttribute('fill','#173b63');t.textContent=String(i+1);g.append(c,t);svg.querySelector('g')?.appendChild(g);});
  }catch(err){host.innerHTML='<div class="callout" style="color:#a00">Peta SVG gagal dimuat. Pastikan project dijalankan dengan Live Server.</div>';console.error(err);}
}
function renderEducation(){const rows=currentEws().filter(x=>x.level!=='LOW').slice(0,10);$('educationCards').innerHTML=rows.length?rows.map(x=>`<button class="education-card" data-region="${esc(x.wilayah)}"><div class="education-head"><h3>${esc(x.wilayah)}</h3><span class="pill ${levelClass(x.level)}">${x.level}</span></div><div class="meta">Risk Score ${x.risk_score} • Confirmation ${x.confirmation}</div><p><b>Isu dominan:</b> ${esc(x.issue)} (${x.issue_n})</p><div class="action"><b>Tema edukasi:</b> ${esc(x.education)}</div><span class="click-hint">Klik untuk melihat alasan prioritas →</span></button>`).join(''):'<div class="muted">Tidak ada wilayah HIGH/WATCH sesuai filter.</div>';$('educationCards').querySelectorAll('.education-card').forEach(el=>el.onclick=()=>openEducation(el.dataset.region));}
function renderDecision(){const rows=currentEws().filter(x=>x.confirmation==='ALERT'||x.level==='HIGH').slice(0,8);$('decisionCards').innerHTML=rows.length?rows.map(x=>`<button class="decision-card clickable" data-region="${esc(x.wilayah)}"><div class="decision-status"><span class="status-dot ${levelClass(x.level)}"></span><h3>${esc(x.wilayah)}</h3><span class="pill ${levelClass(x.level)}">${x.level}</span></div><div class="meta">Risk Score ${x.risk_score} • ${x.confirmation}</div><div class="decision-chain"><span>Risk ${x.risk_score}</span><b>→</b><span>${esc(x.issue)}</span><b>→</b><span>${esc(x.pujk)}</span></div><p><b>Mengapa perlu perhatian?</b> ${reasonSummary(x)}</p><div class="action"><b>Rekomendasi:</b> ${esc(x.action)}</div><span class="click-hint">Klik untuk melihat dasar rekomendasi →</span></button>`).join(''):'<div class="card"><p>Tidak ada wilayah yang memenuhi kriteria ALERT/HIGH.</p></div>';$('decisionCards').querySelectorAll('.clickable').forEach(el=>el.onclick=()=>openDecision(el.dataset.region));}
function reasonSummary(x){const a=[];if(x.volume_score>=60)a.push('volume relatif tinggi');if(x.growth_pct>0)a.push(`growth ${x.growth_pct}%`);if(x.persistence_score>=66)a.push('pengaduan berulang');if(x.trend_score>=60)a.push('tren relatif kuat');return a.length?a.join(', '):'sinyal risiko berasal dari kombinasi indikator model.';}
function openRisk(region){const x=currentEws().find(e=>e.wilayah===region);if(!x)return;const reasons=[x.volume_score>=60?'Volume pengaduan relatif tinggi pada window 6 bulan.':'Volume bukan faktor dominan.',x.growth_pct>20?`Pertumbuhan kuat: ${pct(x.growth_pct)} pada 3 bulan terbaru dibanding 3 bulan sebelumnya.`:x.growth_pct>0?`Terdapat pertumbuhan: ${pct(x.growth_pct)}.`:'Pertumbuhan tidak positif.',x.persistence_score>=100?'Pengaduan muncul pada seluruh 6 bulan terakhir.':`Pengaduan muncul pada ${Math.round(x.persistence_score/100*6)} dari 6 bulan terakhir.`,x.trend_score>=60?'Arah tren 6 bulan relatif kuat dibanding wilayah lain.':'Arah tren belum menjadi faktor dominan.'];
  $('modalBody').innerHTML=`<div class="detail-head"><div><h2>${esc(x.wilayah)}</h2><div class="muted">Detail Early Warning • APPK</div></div><div class="big-score">${x.risk_score}<div><span class="pill ${levelClass(x.level)}">${x.level}</span></div></div></div><div class="detail-grid">${component('VOLUME',x.volume_score,'40%')}${component('GROWTH',x.growth_score,'30%')}${component('PERSISTENCE',x.persistence_score,'20%')}${component('TREND',x.trend_score,'10%')}</div><div class="modal-section"><h3>🔎 MENGAPA ${x.level}?</h3>${reasons.map(r=>`<div class="reason">✓ ${esc(r)}</div>`).join('')}</div><div class="modal-section"><h3>⚠ EWS CONFIRMATION</h3><div class="recommend"><b>${esc(x.confirmation)}</b><br>Risk Score dihitung dari data APPK sesuai filter aktif. Status ini adalah sinyal analitik yang perlu divalidasi.</div></div><div class="modal-section"><h3>🎓 PRIORITAS EDUKASI</h3><div class="recommend"><b>Isu:</b> ${esc(x.issue)} (${x.issue_n})<br><b>Tema:</b> ${esc(x.education)}</div></div><div class="modal-section"><h3>🔮 OUTLOOK PENDUKUNG</h3><div class="recommend">Metode: ${esc(x.forecast.method)}<br>M+1: ${forecastCell(x.forecast.m1)} • M+2: ${forecastCell(x.forecast.m2)} • M+3: ${forecastCell(x.forecast.m3)}<br>Δ vs baseline: ${x.forecast.delta==null?'Tidak cukup data':pct(x.forecast.delta)}<br><span class="muted">Outlook bukan penentu Risk Score.</span></div></div><div class="modal-section"><h3>🤝 DECISION SUPPORT</h3><div class="recommend">${esc(x.action)}</div></div><div class="audit"><b>Audit Risk Score</b><div><span>40% × Volume</span><b>${(x.volume_score*.4).toFixed(1)}</b></div><div><span>30% × Growth</span><b>${(x.growth_score*.3).toFixed(1)}</b></div><div><span>20% × Persistence</span><b>${(x.persistence_score*.2).toFixed(1)}</b></div><div><span>10% × Trend</span><b>${(x.trend_score*.1).toFixed(1)}</b></div><div class="total"><span>Risk Score</span><b>${x.risk_score}</b></div></div><p class="muted" style="margin-top:12px">Model utama: Composite Risk Score. Walk-in tidak digunakan untuk Geographic Risk/EWS karena tidak memiliki field wilayah yang setara.</p>`;openModal();}
function openEducation(region){const x=currentEws().find(e=>e.wilayah===region);if(!x)return;const reasons=[];if(x.level==='HIGH')reasons.push('Wilayah berada pada level HIGH sehingga memerlukan perhatian lebih lanjut.');else reasons.push('Wilayah berada pada level WATCH sehingga perlu monitoring dan edukasi terarah.');reasons.push(`Isu dominan adalah ${x.issue} dengan ${x.issue_n} pengaduan pada data yang dianalisis.`);if(x.growth_pct>0)reasons.push(`Terdapat pertumbuhan ${pct(x.growth_pct)} pada perbandingan 3 bulan terbaru terhadap 3 bulan sebelumnya.`);if(x.persistence_score>=66)reasons.push(`Pengaduan muncul pada ${Math.round(x.persistence_score/100*6)} dari 6 bulan terakhir, menunjukkan keberulangan.`);$('modalBody').innerHTML=`<div class="detail-head"><div><h2>${esc(x.wilayah)}</h2><div class="muted">Education Priority</div></div><div class="big-score">${x.risk_score}<div><span class="pill ${levelClass(x.level)}">${x.level}</span></div></div></div><div class="modal-section"><h3>🎓 MENGAPA DIPRIORITASKAN?</h3>${reasons.map(r=>`<div class="reason">✓ ${esc(r)}</div>`).join('')}</div><div class="modal-section"><h3>📚 MASUKAN EDUKASI</h3><div class="recommend"><b>Isu:</b> ${esc(x.issue)} (${x.issue_n})<br><b>Tema:</b> ${esc(x.education)}<br><br>Tema dipilih dengan menerjemahkan masalah dominan menjadi materi edukasi yang relevan dengan kebutuhan konsumen.</div></div><div class="modal-section"><h3>➡ PRIORITAS TINDAKAN</h3><div class="recommend">${esc(x.action)}</div></div>`;openModal();}
function openDecision(region){const x=currentEws().find(e=>e.wilayah===region);if(!x)return;$('modalBody').innerHTML=`<div class="detail-head"><div><h2>${esc(x.wilayah)}</h2><div class="muted">Decision Support • rekomendasi berbasis data</div></div><div class="big-score">${x.risk_score}<div><span class="pill ${levelClass(x.level)}">${x.level}</span></div></div></div><div class="decision-detail-grid"><div><b>Risk</b><span>${x.risk_score}</span></div><div><b>Confirmation</b><span>${x.confirmation}</span></div><div><b>Isu dominan</b><span>${esc(x.issue)} (${x.issue_n})</span></div><div><b>PUJK dominan</b><span>${esc(x.pujk)} (${x.pujk_n})</span></div></div><div class="modal-section"><h3>🧭 ALUR KEPUTUSAN</h3><div class="flow-box"><span>Risk ${x.risk_score}</span><b>→</b><span>${esc(x.issue)}</span><b>→</b><span>${esc(x.pujk)}</span><b>→</b><span>Tindakan</span></div></div><div class="modal-section"><h3>💡 REKOMENDASI</h3><div class="recommend">${esc(x.action)}</div></div><div class="callout small"><b>Catatan:</b> Decision Support membantu menyusun prioritas. Keputusan akhir tetap memerlukan validasi manusia dan konteks pengawasan.</div>`;openModal();}
function openRegionNoData(region){$('modalBody').innerHTML=`<div class="detail-head"><div><h2>${esc(region)}</h2><div class="muted">Geographic Risk</div></div><div class="big-score">—</div></div><div class="recommend">Belum terdapat data APPK pada dataset bersih yang digunakan saat ini. Wilayah tetap ditampilkan di peta agar cakupan administratif lengkap. Ketika data pengaduan wilayah ini ditambahkan ke CSV, dashboard akan menghitung dan menampilkannya secara otomatis.</div>`;openModal();}
function component(name,value,weight){return `<div class="component"><div class="top"><span>${name}</span><span>Bobot ${weight}</span></div><div class="val">${Number(value).toFixed(1)}</div><div class="bar-bg"><div class="bar-fill" style="width:${Math.min(100,Math.max(0,value))}%"></div></div></div>`;}
function openModal(){$('modal').classList.remove('hidden');}
function renderAll(){renderKpis();renderTrend();renderSnapshot();renderRegionBars();renderIssueBars();renderQuality();renderYearBars();renderIssueTable();renderPujkTable();renderAnalyticsInsight();renderEwsSourceNote();renderRiskBars();renderForecast();renderEwsTable();renderGeo();renderEducation();renderDecision();}
function initNav(){document.querySelectorAll('.nav-btn').forEach(btn=>btn.onclick=()=>{document.querySelectorAll('.nav-btn').forEach(b=>b.classList.remove('active'));document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));btn.classList.add('active');$(btn.dataset.page).classList.add('active');});}
function resetFilters(){['yearFilter','sourceFilter','regionFilter','issueFilter'].forEach(id=>$(id).value='all');filters={year:'all',source:'all',region:'all',issue:'all'};$("regionFilter").disabled=false;renderAll();}
async function init(){
  try{
    await loadRawData();fillFilters();
    ['yearFilter','sourceFilter','regionFilter','issueFilter'].forEach(id=>$(id).addEventListener('change',e=>{filters[id.replace('Filter','')]=e.target.value;$("regionFilter").disabled=filters.source==='Walk-in';if(filters.source==='Walk-in'){$("regionFilter").value='all';filters.region='all';}renderAll();}));
    $('resetBtn').onclick=resetFilters;$('closeModal').onclick=()=>$('modal').classList.add('hidden');$('modalBackdrop').onclick=()=>$('modal').classList.add('hidden');document.addEventListener('keydown',e=>{if(e.key==='Escape')$('modal').classList.add('hidden')});
    initNav();renderAll();
  }catch(err){console.error(err);const msg=`Gagal membaca CSV. Jalankan project menggunakan VS Code Live Server, bukan double-click index.html. Detail: ${esc(err.message)}`;const host=$('kpis');if(host)host.innerHTML=`<div class="callout" style="grid-column:1/-1;color:#a00">${msg}</div>`;}
}
init();
