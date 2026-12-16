// Displacement Atlas. One file, no build step. Loads its data from data/*.json.
(async()=>{
const get=u=>fetch(u).then(r=>{if(!r.ok)throw new Error(u+' '+r.status);return r.json()});
let WORLD,U,S,EV,RT,IR;
try{[WORLD,U,S,EV,RT,IR]=await Promise.all(['world-110m','unhcr','sites','events','routes','irc'].map(n=>get('data/'+n+'.json')))}
catch(e){document.getElementById('load').textContent='The map data could not load. Refresh to try again.';return}
document.getElementById('load').remove();
const DATA={c:U.countries,f:U.routes,s:S.sites};
const IRC=IR.programs,WATCH=IR.watchlist_2027,OFFICES=IR.us_offices.map(o=>[o.city,o.lonlat[0],o.lonlat[1]]),SHORT=IR.short_names;
const C={};DATA.c.forEach(c=>{c.n=SHORT[c.i]||c.n.replace(/ \(.*\)$/,'');C[c.i]=c});
const byId={};DATA.c.forEach(c=>{if(c.id)byId[c.id]=c});
const nm=i=>(C[i]&&C[i].n)||i;
const esc=s=>String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const fm=v=>v>=1e6?(v/1e6).toFixed(v>=1e7?0:1)+'M':v>=1e3?Math.round(v/1e3)+'K':String(v);
const fmL=v=>v>=1e6?(v/1e6).toFixed(1)+' million':v.toLocaleString('en-US');
const M=i=>(C[i].f/1e6).toFixed(1)+' million',D=i=>(C[i].d/1e6).toFixed(1)+' million';
const sum=(a,k)=>a.reduce((s,c)=>s+c[k],0);
const all=DATA.c;
const T={h:sum(all,'h'),d:sum(all,'d'),u:sum(all,'u'),p:sum(all,'p'),rr:sum(all,'rr')};
const sites=DATA.s.map(s=>({n:s[0],c:s[1],t:s[2],x:s[3],y:s[4]}));
const ircSet=new Set(IRC),watchSet=new Set(WATCH);
const routeV=k=>{const r=DATA.f.find(f=>f[0]+'>'+f[1]===k);return r?r[2]:0};
const fillText=s=>s.replace(/\{(fled|idp|hosted|route):([A-Z>]+)\}/g,(m,k,v)=>k==='fled'?M(v):k==='idp'?D(v):k==='hosted'?fmL(C[v].h):fmL(routeV(v)));
const TYPES={conflict:'w',disease:'d',disaster:'x',exodus:'m'};
const EVENTS=EV.events.map(e=>({id:e.id,y:e.year,d:e.date,t:e.title,p:e.lonlat,c:e.country,x:fillText(e.text),s:e.source,k:TYPES[e.type],im:e.image||null}));
const ROUTES=RT.routes.map(r=>({id:r.id,t:r.title,pts:r.points,x:r.text,s:r.source,sea:r.mode==='sea'}));
const ETYPE=Object.fromEntries(EVENTS.map(e=>[e.id,e.k]));
const SEA=Object.fromEntries(ROUTES.map(r=>[r.id,r.sea?1:0]));

const svg=d3.select('#map'),tip=document.getElementById('tip'),card=document.getElementById('card');
const cv=document.getElementById('fx'),cx2=cv.getContext('2d');
const feats=topojson.feature(WORLD,WORLD.objects.countries).features.filter(f=>f.id!=='010');
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
let W=innerWidth,H=innerHeight,DPR=Math.min(2,devicePixelRatio||1),mode='globe',K=1,rot=[-22,-14],view='overall',sel=null,year=2026,R=300,CX=0,CY=0,cardOpen=innerWidth>760;
if(cardOpen)document.body.classList.add('card');
const ortho=d3.geoOrthographic().clipAngle(90),flat=d3.geoEqualEarth();
let proj=ortho;const path=d3.geoPath(proj);
const OVR={USA:[-98,39],RUS:[40,56],FRA:[2.5,46.6],NOR:[9,61],CAN:[-100,56],GBR:[-1.5,52.8],NLD:[5.4,52.2]};
const cen={};
feats.forEach(f=>{const c=byId[f.id];if(!c)return;let g=f.geometry;
 if(g.type==='MultiPolygon'){let best=null,ba=-1;g.coordinates.forEach(p=>{const a=d3.geoArea({type:'Polygon',coordinates:p});if(a>ba){ba=a;best=p}});g={type:'Polygon',coordinates:best}}
 cen[c.i]=OVR[c.i]||d3.geoCentroid(g)});
const css=v=>getComputedStyle(document.documentElement).getPropertyValue(v).trim();

// layers, back to front
svg.append('defs').html(`<radialGradient id="oc" cx="42%" cy="36%" r="72%"><stop offset="0" stop-color="#3f7487"/><stop offset=".6" stop-color="#24505f"/><stop offset="1" stop-color="#142f3a"/></radialGradient>
<radialGradient id="sh" cx="36%" cy="30%" r="70%"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#061820" stop-opacity=".35"/></radialGradient>
<radialGradient id="glow" r="50%"><stop offset=".86" stop-color="#9cc8d6" stop-opacity=".0"/><stop offset=".9" stop-color="#9cc8d6" stop-opacity=".45"/><stop offset="1" stop-color="#9cc8d6" stop-opacity="0"/></radialGradient>`);
const halo=svg.append('circle').attr('fill','url(#glow)').attr('pointer-events','none');
const root=svg.append('g');
const sphere=root.append('path').datum({type:'Sphere'}).attr('fill','url(#oc)');
const grat=root.append('path').datum(d3.geoGraticule10()).attr('class','grat');
const cty=root.append('g').selectAll('path').data(feats).join('path').attr('class','cty');
const lakes=root.append('g').attr('class','water'),rivers=root.append('g').attr('class','river');
const shade=root.append('path').datum({type:'Sphere'}).attr('fill','url(#sh)').attr('pointer-events','none');
const flowG=root.append('g'),migG=root.append('g'),siteG=root.append('g'),offG=root.append('g'),lblG=root.append('g'),evG=root.append('g');

const LAND=['#ece6da','#e7e0d2','#efeadf','#e4ddcd'];
const land=f=>LAND[(parseInt(f.id||'7',10)*7)%LAND.length];
const idpCol=d3.scaleSqrt().domain([0,d3.max(all,c=>c.d)]).range([0,.85]);
const wMax=DATA.f[0][2];
const MINR=100000;
const flows=DATA.f.filter(f=>f[2]>=MINR&&cen[f[0]]&&cen[f[1]]).map(f=>{const a=cen[f[0]],b=cen[f[1]];return{o:f[0],a:f[1],v:f[2],ip:d3.geoInterpolate(a,b),g:{type:'LineString',coordinates:[a,b]}}}).sort((x,y)=>x.v-y.v);
const fl=flowG.selectAll('path.flow').data(flows).join('path').attr('class','flow');
const flhit=flowG.selectAll('path.hit').data(flows).join('path').attr('class','hit');
const migs=ROUTES.map(r=>{const seg=[];let tot=0;for(let i=1;i<r.pts.length;i++){const len=d3.geoDistance(r.pts[i-1],r.pts[i]);seg.push({ip:d3.geoInterpolate(r.pts[i-1],r.pts[i]),len});tot+=len}return{...r,seg,tot,g:{type:'LineString',coordinates:r.pts},mid:r.pts[Math.floor(r.pts.length/2)]}});
const mg=migG.selectAll('path.mig').data(migs).join('path').attr('class','mig');
const mhit=migG.selectAll('path.hit').data(migs).join('path').attr('class','hit');
const st=siteG.selectAll('circle').data(sites).join('circle').attr('class',d=>'site'+(d.t===54?' i':''));
const CL=[];{const g=d3.group(sites,s=>s.c);for(const [k,a] of g){CL.push({c:k,n:a.length,ni:a.filter(s=>s.t===54).length,p:[d3.mean(a,s=>s.x),d3.mean(a,s=>s.y)]})}}
const clG=siteG.selectAll('g.cl').data(CL).join('g').attr('class','cl');
clG.append('circle');clG.append('text').attr('text-anchor','middle').attr('dy','.35em');
const ZOOMIN=2.2;
const of=offG.selectAll('rect').data(OFFICES).join('rect').attr('class','office');
const GLY={w:'M-2.5-2.5L2.5 2.5M2.5-2.5L-2.5 2.5',d:'M0-3V3M-3 0H3',x:'M0-3.2V.6M0 2.8V3',m:'M-3 0H2.6M.4-2.2L2.8 0L.4 2.2'};
const COL={w:'--war',d:'--dis',x:'--dsr',m:'--mig2'};
const evs=evG.selectAll('g').data(EVENTS).join('g').attr('class','mk');
evs.append('circle').attr('class','pulse').attr('r',7).attr('fill','none').attr('stroke',d=>css(COL[ETYPE[d.id]])).attr('stroke-width',2);
evs.append('circle').attr('r',7).attr('fill',d=>css(COL[ETYPE[d.id]])).attr('stroke','#fff').attr('stroke-width',2);
evs.append('path').attr('d',d=>GLY[ETYPE[d.id]]).attr('stroke','#fff').attr('stroke-width',2).attr('stroke-linecap','round').attr('fill','none');
const BIG=['SDN','UKR','COL','SYR','AFG','DEU','TUR','COD','MMR','USA','VEN','IRN','CHN','RUS','BRA','IND','AUS','CAN','ETH','PAK','SSD','TCD','UGA','YEM','NGA','SOM','BGD','PER','EGY','POL'];
const lb=lblG.selectAll('text').data(BIG.filter(i=>cen[i])).join('text').attr('class','lbl').attr('text-anchor','middle').text(i=>nm(i));

// people: each dot is a share of the people on a route, moving from origin to host
const PER=50000;
const dots=[];flows.forEach((f,k)=>{const n=Math.max(2,Math.round(f.v/PER));for(let j=0;j<n;j++)dots.push({f,ph:(j/n+((k*.137)%1))%1,sp:.035+.02*((j*7)%5)/5})});
const mdots=[];migs.forEach(m=>{for(let j=0;j<10;j++)mdots.push({m,ph:j/10})});
const at=(m,t)=>{let d=t*m.tot;for(const s of m.seg){if(d<=s.len)return s.ip(s.len?d/s.len:0);d-=s.len}return m.pts[m.pts.length-1]};

const L={flow:1,idp:1,camp:1,ids:1,war:1,dis:1,dsr:1,mig:1,off:1,lab:1};
const sw={flow:`<svg width="26" height="12"><circle cx="4" cy="6" r="2.4" fill="#e8613c"/><circle cx="13" cy="6" r="2.4" fill="#e8613c" opacity=".7"/><circle cx="22" cy="6" r="2.4" fill="#e8613c" opacity=".4"/></svg>`,
 idp:`<svg width="22" height="14"><rect x="2" y="1" width="18" height="12" rx="3" fill="#e9a184"/></svg>`,
 camp:`<svg width="16" height="16"><circle cx="8" cy="8" r="4.5" fill="#fff" stroke="#24505f" stroke-width="2"/></svg>`,
 ids:`<svg width="16" height="16"><circle cx="8" cy="8" r="4" fill="none" stroke="#3f8f9c" stroke-width="2"/></svg>`,
 mig:`<svg width="26" height="12"><circle cx="4" cy="6" r="2.2" fill="#2a9d8f"/><circle cx="13" cy="6" r="2.2" fill="#2a9d8f"/><circle cx="22" cy="6" r="2.2" fill="#2a9d8f"/></svg>`,
 war:`<svg width="18" height="18"><circle cx="9" cy="9" r="7" fill="#d1495b"/><path d="M6.5 6.5l5 5M11.5 6.5l-5 5" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>`,
 dis:`<svg width="18" height="18"><circle cx="9" cy="9" r="7" fill="#7b5ea7"/><path d="M9 5.6v6.8M5.6 9h6.8" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>`,
 dsr:`<svg width="18" height="18"><circle cx="9" cy="9" r="7" fill="#e09f3e"/><path d="M9 5.4v4.4M9 12.2v.2" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>`,
 off:`<svg width="16" height="16"><rect x="4" y="4" width="8" height="8" rx="1.5" fill="#f2b705" stroke="#5a4300" transform="rotate(45 8 8)"/></svg>`,
 lab:`<svg width="18" height="14"><text x="3" y="12" style="font:600 13px 'DM Sans',sans-serif;fill:#333">A</text></svg>`};
const cnt=t=>EVENTS.filter(e=>ETYPE[e.id]===t).length;
const LAYS=[['flow','People on refugee routes',flows.length+' routes'],['idp','Displaced at home',fm(T.d)],['camp','Camps and settlements',sites.filter(s=>s.t!==54).length],['ids','IDP sites',sites.filter(s=>s.t===54).length],['mig','Migration routes',new Set(ROUTES.map(r=>r.t)).size],['war','Conflict',cnt('w')+cnt('m')],['dis','Disease',cnt('d')],['dsr','Disaster',cnt('x')],['off','IRC US client offices',OFFICES.length],['lab','Labels','']];
document.getElementById('lays').innerHTML=LAYS.map(l=>`<button class="opt" role="menuitemcheckbox" aria-checked="true" data-k="${l[0]}"><span class="sq"></span><i>${sw[l[0]]}</i>${l[1]}<small>${l[2]}</small></button>`).join('');
document.querySelectorAll('#lays .opt').forEach(b=>b.onclick=()=>{const k=b.dataset.k;L[k]=L[k]?0:1;b.setAttribute('aria-checked',!!L[k]);fill();render();legend()});
const LG={camp:`<svg width="26" height="18"><circle cx="13" cy="9" r="8" class="lgcl"/><text x="13" y="12.5" text-anchor="middle" style="font:600 9px 'DM Sans',sans-serif;fill:#24505f">12</text></svg>`,war:`<svg width="40" height="14"><circle cx="7" cy="7" r="5.5" fill="#d1495b"/><circle cx="20" cy="7" r="5.5" fill="#7b5ea7"/><circle cx="33" cy="7" r="5.5" fill="#e09f3e"/></svg>`};
function legend(){const rows=[['flow','People moving, 1 dot = '+fm(PER)],['idp','Displaced at home'],['camp','Camps and sites'],['mig','Migration route'],['war','Conflict, disease, disaster']];
 if(view==='irc'){rows.splice(1,1);rows.push(['off','IRC US client office'])}
 document.getElementById('legend').innerHTML=rows.filter(r=>r[0]==='war'?L.war||L.dis||L.dsr:r[0]==='camp'?L.camp||L.ids:L[r[0]]).map(r=>`<div>${LG[r[0]]||sw[r[0]]}<span>${r[1]}</span></div>`).join('')+(view==='irc'?`<div><svg width="22" height="14"><rect x="2" y="1" width="18" height="12" rx="3" fill="#f3d27a" stroke="#c2410c" stroke-width="1.6"/></svg><span>IRC program, outline on the 2027 Watchlist</span></div>`:'')}

function fit(){W=innerWidth;H=innerHeight;svg.attr('viewBox',`0 0 ${W} ${H}`);
 cv.width=W*DPR;cv.height=H*DPR;cv.style.width=W+'px';cv.style.height=H+'px';
 const wide=W>760,avail=W-(wide&&cardOpen?360:0);
 CX=wide?avail/2+(cardOpen?0:0):W/2;CY=wide?H/2+12:H*.42;
 if(mode==='globe'){R=Math.max(140,Math.min(avail/2-24,H/2-(wide?34:60)))*K;ortho.scale(R).translate([CX,CY]).rotate(rot)}
 else{flat.rotate([rot[0],0]).fitExtent([[0,0],[avail-60,H-120]],{type:'Sphere'});flat.scale(flat.scale()*K).translate([CX,CY]);R=0}}
const vis=p=>mode!=='globe'||d3.geoDistance(p,[-rot[0],-rot[1]])<1.54;
// coarse outlines while the globe moves, Natural Earth 1:50m once it settles
let fine=false,settleT=0;
function settle(){clearTimeout(settleT);settleT=setTimeout(()=>{fine=true;render();fine=false},140)}
function render(){fit();path.projection(proj);if(!fine)settle();
 halo.attr('cx',CX).attr('cy',CY).attr('r',mode==='globe'?R*1.16:0);
 sphere.attr('d',path);grat.attr('d',path);cty.attr('d',f=>path(fine&&f.hi?f.hi:f));lakes.style('display',fine?null:'none');rivers.style('display',fine?null:'none');if(fine){lakes.selectAll('path').attr('d',path);rivers.selectAll('path').attr('d',path)}shade.attr('d',path).style('display',mode==='globe'?null:'none');
 const sk=Math.sqrt(K);
 fl.attr('d',d=>path(d.g)).attr('stroke-width',d=>(.6+2.4*Math.sqrt(d.v/wMax))*Math.min(1.5,sk));flhit.attr('d',d=>path(d.g));flowG.style('display',L.flow?null:'none');
 mg.attr('d',d=>path(d.g));mhit.attr('d',d=>path(d.g));migG.style('display',L.mig?null:'none');
 const r=Math.min(4.6,2.3*Math.pow(K,.4));
 const zin=K>=ZOOMIN;
 const obs=[];if(!zin)evs.each(d=>{const t=ETYPE[d.id];if((t==='d'?L.dis:t==='x'?L.dsr:L.war)&&d.y<=year&&vis(d.p)){const q=proj(d.p);obs.push([q[0],q[1],d.y>=year-3?9:5])}});
 const placed=[];
 CL.forEach(d=>{d.v=(L.camp?d.n-d.ni:0)+(L.ids?d.ni:0);d.m=[d.c];d.q=null;if(!zin&&d.v&&vis(d.p))d.q=proj(d.p)});
 CL.filter(d=>d.q).sort((a,b)=>b.v-a.v).forEach(d=>{const rad=8+Math.sqrt(d.v)*.9;
  const hit=placed.find(o=>Math.hypot(o.q[0]-d.q[0],o.q[1]-d.q[1])<o.rad+rad+2);
  if(hit){hit.tv+=d.v;hit.m.push(d.c);d.q=null;return}
  d.rad=rad;d.tv=d.v;placed.push(d)});
 placed.forEach(d=>{for(const o of obs){const dx=d.q[0]-o[0],dy=d.q[1]-o[1],dist=Math.hypot(dx,dy)||1,need=d.rad+o[2]+3;if(dist<need){d.q=[o[0]+dx/dist*need,o[1]+dy/dist*need]}}});
 clG.each(function(d){if(!d.q){this.style.display='none';return}const rr=8+Math.sqrt(d.tv)*.9;this.style.display='';this.setAttribute('transform',`translate(${d.q[0]},${d.q[1]})`);this.firstChild.setAttribute('r',rr);this.lastChild.textContent=d.tv;this.lastChild.style.fontSize=(d.tv>99?9.5:10.5)+'px'});
 st.each(function(d){const p=[d.x,d.y],on=zin&&(d.t===54?L.ids:L.camp)&&vis(p);if(!on){this.style.display='none';return}const q=proj(p);this.style.display='';this.setAttribute('cx',q[0]);this.setAttribute('cy',q[1]);this.setAttribute('r',r)});
 const os=6*Math.min(1.6,sk);
 of.each(function(d){const p=[d[1],d[2]],on=view==='irc'&&L.off&&vis(p);if(!on){this.style.display='none';return}const q=proj(p);this.style.display='';this.setAttribute('x',q[0]-os/2);this.setAttribute('y',q[1]-os/2);this.setAttribute('width',os);this.setAttribute('height',os);this.setAttribute('rx',1.5);this.setAttribute('transform',`rotate(45 ${q[0]} ${q[1]})`)});
 evs.each(function(d){const t=ETYPE[d.id],on=(t==='d'?L.dis:t==='x'?L.dsr:L.war)&&d.y<=year&&vis(d.p);if(!on){this.style.display='none';return}const q=proj(d.p);this.style.display='';const rec=d.y>=year-3;this.setAttribute('transform',`translate(${q[0]},${q[1]}) scale(${(rec?1:.6)*Math.min(1.25,.85*Math.pow(K,.2))})`);this.firstChild.style.display=d.y>=year-1&&!still?'':'none';this.lastChild.style.display=rec||K>=1.8?'':'none';this.style.opacity=rec?1:.8});
 const fs=Math.min(15,11*Math.pow(K,.25)),EVC=new Set(EVENTS.filter(e=>e.y<=year).map(e=>e.c));
 lb.each(function(i){const p=cen[i],top=BIG.indexOf(i)<16;if(!L.lab||!vis(p)||(K<1.6&&(!top||EVC.has(i)&&K<1.2))){this.style.display='none';return}const q=proj(p);this.style.display='';this.setAttribute('x',q[0]);this.setAttribute('y',q[1]+14);this.style.fontSize=fs+'px'});
 people(performance.now())}
function people(now){cx2.setTransform(DPR,0,0,DPR,0,0);cx2.clearRect(0,0,W,H);const s=now/1000,sk=Math.min(1.6,Math.sqrt(K));
 if(L.flow){for(const d of dots){const f=d.f;let a=1;if(sel)a=(f.o===sel||f.a===sel)?1:.08;else if(view==='irc'&&!(ircSet.has(f.o)||ircSet.has(f.a)))a=.12;
  const t=still?d.ph:(d.ph+s*d.sp)%1,p=f.ip(t);if(!vis(p))continue;const q=proj(p);if(!q)continue;
  cx2.globalAlpha=a*(.35+.65*Math.sin(Math.PI*t));cx2.fillStyle='#ff7a50';cx2.beginPath();cx2.arc(q[0],q[1],1.9*sk,0,6.283);cx2.fill()}}
 if(L.mig){cx2.fillStyle='#5fd3c2';for(const d of mdots){const t=still?d.ph:(d.ph+s*.06)%1,p=at(d.m,t);if(!vis(p))continue;const q=proj(p);cx2.globalAlpha=.4+.6*Math.sin(Math.PI*t);cx2.beginPath();cx2.arc(q[0],q[1],1.8*sk,0,6.283);cx2.fill()}}
 cx2.globalAlpha=1}
function fill(){cty.style('fill',f=>{const c=byId[f.id],base=land(f);if(!c)return base;
 if(view==='irc'){if(ircSet.has(c.i))return d3.interpolateRgb(base,'#f2b705')(.55);if(c.i==='USA')return d3.interpolateRgb(base,'#f2b705')(.25);return base}
 return L.idp&&c.d?d3.interpolateRgb(base,'#e07a5f')(idpCol(c.d)):base})
 .style('stroke',f=>{const c=byId[f.id];return view==='irc'&&c&&watchSet.has(c.i)?'#c2410c':null}).style('stroke-width',f=>{const c=byId[f.id];return view==='irc'&&c&&watchSet.has(c.i)?'1.4px':null})
 .classed('sel',f=>byId[f.id]&&byId[f.id].i===sel);
 fl.classed('dim',d=>sel?!(d.o===sel||d.a===sel):view==='irc'&&!(ircSet.has(d.o)||ircSet.has(d.a)));
 document.getElementById('cap').textContent=(view==='irc'?'IRC view. ':'')+capOf(year)}

Promise.all(['world-50m','water'].map(n=>get('data/'+n+'.json'))).then(([w50,wat])=>{const hi={};topojson.feature(w50,w50.objects.countries).features.forEach(f=>hi[f.id]=f);feats.forEach(f=>{if(hi[f.id])f.hi=hi[f.id]});
 lakes.selectAll('path').data(wat.lakes.features).join('path');rivers.selectAll('path').data(wat.rivers.features).join('path');settle()}).catch(()=>{});

// motion: one loop draws the moving people and the opening spin
let dragging=false,spinUntil=still?0:performance.now()+9000;
d3.timer(()=>{const n=performance.now();if(n<spinUntil&&!dragging){rot[0]+=.05;render()}else if(!still)people(n)});
const stopSpin=()=>{spinUntil=0};
svg.call(d3.drag().on('start',()=>{dragging=true;svg.classed('drag',true);stopSpin();hide()}).on('drag',e=>{if(e.sourceEvent&&e.sourceEvent.touches&&e.sourceEvent.touches.length>1)return;const s=(mode==='globe'?.26:.2)/K;rot=[rot[0]+e.dx*s,mode==='globe'?Math.max(-85,Math.min(85,rot[1]-e.dy*s)):0];render()}).on('end',()=>{dragging=false;svg.classed('drag',false)}));
svg.on('wheel',e=>{e.preventDefault();stopSpin();K=Math.max(.7,Math.min(10,K*Math.exp(-e.deltaY*.0015)));render()},{passive:false});
const zoomTo=k=>{stopSpin();const k0=K;d3.transition().duration(350).tween('z',()=>t=>{K=k0+(k-k0)*t;render()})};
document.getElementById('zin').onclick=()=>zoomTo(Math.min(10,K*1.6));
document.getElementById('zout').onclick=()=>zoomTo(Math.max(.7,K/1.6));
document.getElementById('zre').onclick=()=>{sel=null;fill();summary();flyTo([22,14],1)};
function flyTo(p,k){stopSpin();const r0=rot.slice(),r1=[-p[0],mode==='globe'?-p[1]:0],k0=K,k1=k||Math.max(K,1.8);const dl=((r1[0]-r0[0]+540)%360)-180;
 d3.transition().duration(1000).ease(d3.easeCubicInOut).tween('f',()=>t=>{rot=[r0[0]+dl*t,r0[1]+(r1[1]-r0[1])*t];K=k0+(k1-k0)*t;render()})}
document.getElementById('zproj').onclick=e=>{mode=mode==='globe'?'flat':'globe';proj=mode==='globe'?ortho:flat;if(mode!=='globe')rot[1]=0;K=1;e.currentTarget.setAttribute('aria-label',mode==='globe'?'Switch to flat map':'Switch to globe');render()};

function showTip(ev,html){if(dragging)return;tip.innerHTML=html;tip.style.opacity=1;let x=ev.clientX+14,y=ev.clientY+14;const tw=tip.offsetWidth,th=tip.offsetHeight;if(x+tw>innerWidth-8)x=ev.clientX-tw-14;if(y+th>innerHeight-8)y=ev.clientY-th-14;tip.style.left=Math.max(8,x)+'px';tip.style.top=Math.max(8,y)+'px'}
function hide(){tip.style.opacity=0}
function ctyLines(c){let h='';
 if(c.h)h+=view==='irc'?`${fmL(c.h)} people sheltering here from abroad<br>`:`Hosts ${fmL(c.h)} refugees and asylum-seekers<br>`;
 if(c.u)h+=`Palestine refugees (UNRWA): ${fmL(c.u)}<br>`;
 if(c.f)h+=`${fmL(c.f)} have fled abroad from here<br>`;
 if(c.d)h+=`${fmL(c.d)} displaced inside the country<br>`;
 const n=sites.filter(s=>s.c===c.i).length;if(n)h+=`${n} mapped camps or sites<br>`;return h}
const ircTxt=c=>(ircSet.has(c.i)||c.i==='USA')?(c.i==='USA'?'IRC offices serving resettled clients':'IRC serves clients here')+(watchSet.has(c.i)?' · Watchlist 2027 #'+(WATCH.indexOf(c.i)+1):''):'';
cty.on('mousemove',(e,f)=>{const c=byId[f.id];c?showTip(e,`<b>${esc(c.n)}</b><br>${ctyLines(c)}${ircTxt(c)?`<span class="t">${ircTxt(c)}</span>`:''}`):hide()}).on('mouseleave',hide).on('click',(e,f)=>{const c=byId[f.id];if(c)openCountry(sel===c.i?null:c.i)});
flhit.on('mousemove',(e,d)=>showTip(e,`<b>${esc(nm(d.o))} → ${esc(nm(d.a))}</b><br>${fmL(d.v)} people`)).on('mouseleave',hide).on('click',(e,d)=>openCountry(d.o));
mhit.on('mousemove',(e,d)=>showTip(e,`<b>${esc(d.t)}</b><br>Irregular migration route`)).on('mouseleave',hide).on('click',(e,d)=>openRoute(d));
st.on('mousemove',(e,d)=>showTip(e,`<b>${esc(d.n)}</b><br>${esc(nm(d.c))} · ${d.t===54?'IDP site':d.t===55?'Asylum-seeker site':'Refugee camp or settlement'}`)).on('mouseleave',hide);
of.on('mousemove',(e,d)=>showTip(e,`<b>IRC office</b><br>${esc(d[0])}<br>Serves resettled clients`)).on('mouseleave',hide);
evs.on('mousemove',(e,d)=>showTip(e,`<b>${esc(d.t)}</b><br>${esc(d.d)}`)).on('mouseleave',hide).on('click',(e,d)=>openEvent(d));

// clusters open by zooming in
clG.on('mousemove',(e,d)=>showTip(e,`<b>${d.m.map(c=>esc(nm(c))).join(', ')}</b><br>${d.tv} mapped camps and sites. Zoom in to see each one.`)).on('mouseleave',hide).on('click',(e,d)=>{hide();flyTo(d.p,Math.max(K,3))});

// story card
const bars=(rows,max,col)=>`<div class="bars">${rows.map(r=>`<div class="bar"><span class="n${r.w?' w':''}" title="${esc(r.l)}">${esc(r.l)}</span><span class="t"><div style="width:${(100*r.v/max).toFixed(1)}%;background:${col}"></div></span><span class="v">${fm(r.v)}</span></div>`).join('')}</div>`;
const xb='<button class="x" id="cx" aria-label="Close"><svg class="lu" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18" /> <path d="m6 6 12 12" /></svg></button>';
function wire(back){const b=document.getElementById('cx');if(b)b.onclick=back?back_:closeCard}
function back_(){stopStory();cur=null;sel=null;fill();summary()}
function closeCard(){cardOpen=false;document.body.classList.remove('card');card.style.display='none';document.getElementById('reopen').style.display='flex';render()}
function openCard(){cardOpen=true;document.body.classList.add('card');card.style.display='';document.getElementById('reopen').style.display='none';render()}
document.getElementById('reopen').onclick=()=>{openCard();summary()};
const ircC=IRC.map(i=>C[i]).filter(Boolean);
const ircDisp=sum(ircC,'f')+sum(ircC,'d'),allDisp=T.h+T.d,ircHost=sum(ircC,'h');
const pct=v=>Math.round(100*v)+'%';
const topR=flows.slice().sort((a,b)=>b.v-a.v).slice(0,6),topI=all.filter(c=>c.d).sort((a,b)=>b.d-a.d).slice(0,6);
// Key facts quoted from the IRC Watchlist report (data/irc.json watchlist_facts). Global figures in the report's own words, with its source.
const KF=IR.watchlist_facts;
const dmy=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
function keyFacts(){if(!KF)return'';const ps=KF.population_share;
 return `<h3>Key facts from the ${esc(KF.title)}</h3>
 <p class="kfl"><b>${ps}%</b> ${esc(KF.shares_lead)}:</p>
 <div class="kf">${KF.shares.map(f=>`<div class="kfr"><div class="kft" aria-hidden="true"><div style="width:${f.v}%"></div><i style="left:${ps}%"></i></div><p><b>${f.v}%</b> ${esc(f.t)}${f.n?`<span>${esc(f.n)}</span>`:''}</p></div>`).join('')}</div>
 <div class="figs">${KF.headline.map(h=>`<div class="fig"><b>${esc(h.v)}</b><span>${esc(h.t)}</span></div>`).join('')}</div>
 <details class="kfm"><summary>More from the Watchlist</summary><ul>${KF.more.map(m=>`<li>${esc(m)}</li>`).join('')}</ul></details>
 <p class="src">Global figures quoted from the <a href="${esc(KF.source)}">IRC ${esc(KF.title)}</a>, read ${dmy(KF.read)}. The dark mark on each bar is the Watchlist countries' ${ps}% share of the world's people.</p>`}
function summary(){if(!cardOpen)return;
 if(view==='irc'){const ir=ircC.map(c=>({l:c.n,v:c.f+c.d+c.h,w:watchSet.has(c.i)})).sort((a,b)=>b.v-a.v).slice(0,8);
 card.innerHTML=`${xb}<h2>The IRC serves clients in the countries <em>${pct(ircDisp/allDisp)}</em> of displaced people come from</h2>
 <p>Its ${IRC.length} country programs reach clients where ${pct(ircHost/T.h)} of people sheltering across borders and ${pct(sum(ircC,'d')/T.d)} of people displaced at home are living. Counts are UNHCR country totals, not IRC client numbers.</p>
 <div class="figs"><div class="fig"><b>${IRC.length}</b><span>country programs</span></div><div class="fig"><b>${WATCH.filter(i=>ircSet.has(i)).length} of ${WATCH.length}</b><span>Watchlist countries with IRC programs</span></div></div>
 <h3>2027 Emergency Watchlist</h3><div class="chips">${WATCH.map((i,k)=>`<span class="chip${k<10?' w':''}">${k<10?(k+1)+'. ':''}${esc(nm(i))}</span>`).join('')}</div>
 ${keyFacts()}
 <h3>Program countries by displaced people</h3>${bars(ir,ir[0].v,'#e0a800')}`}
 else{card.innerHTML=`${xb}<h2><em>${Math.round(T.h/1e6)} million</em> people were living outside their own country at mid-2026</h2>
 <p>${Math.round(T.d/1e6)} million more were displaced inside it. Each moving dot stands for ${fm(PER)} people on a route. Drag the globe, tap a country or marker, or open the timeline.</p>
 <div class="figs"><div class="fig"><b>${(T.h/1e6).toFixed(1)}M</b><span>fled abroad</span></div><div class="fig"><b>${(T.d/1e6).toFixed(1)}M</b><span>displaced at home</span></div><div class="fig"><b>${(T.u/1e6).toFixed(1)}M</b><span>Palestine refugees under UNRWA</span></div><div class="fig"><b>${((T.h-T.p)/1e6).toFixed(1)}M</b><span>change abroad since end-2025</span></div></div>
 <h3>Busiest routes</h3>${bars(topR.map(f=>({l:nm(f.o)+' → '+nm(f.a),v:f.v})),topR[0].v,'#ff7a50')}
 <h3>Most displaced at home</h3>${bars(topI.map(c=>({l:c.n,v:c.d})),topI[0].d,'#e07a5f')}`}
 wire(false)}
const ensure=()=>{if(!cardOpen)openCard()};
function openCountry(i){sel=i;fill();if(!i){summary();return}ensure();const c=C[i];if(cen[i])flyTo(cen[i]);
 const out=flows.filter(f=>f.o===i).sort((a,b)=>b.v-a.v).slice(0,6),inn=flows.filter(f=>f.a===i).sort((a,b)=>b.v-a.v).slice(0,6);
 const evh=EVENTS.filter(e=>e.c===i).map(e=>`<span class="chip">${esc(e.d)}: ${esc(e.t)}</span>`).join('');
 card.innerHTML=`${xb}<h2>${esc(c.n)}</h2><p>${ctyLines(c)}</p>${ircTxt(c)?`<div class="chips"><span class="chip w">${esc(ircTxt(c))}</span></div>`:''}
 ${out.length?`<h3>Largest routes out</h3>${bars(out.map(f=>({l:nm(f.a),v:f.v})),out[0].v,'#ff7a50')}`:''}
 ${inn.length?`<h3>Largest routes in</h3>${bars(inn.map(f=>({l:nm(f.o),v:f.v})),inn[0].v,'#ff7a50')}`:''}
 ${!out.length&&!inn.length?'<p class="src">No single route of 50,000 people or more starts or ends here.</p>':''}
 ${evh?`<h3>Events</h3><div class="chips">${evh}</div>`:''}<p class="src" style="margin-top:10px">UNHCR, mid-2026.</p>`;wire(true)}
const TN={w:'Conflict',d:'Disease',x:'Disaster',m:'Exodus'};
const ICO={p:'<svg class="lu" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" /></svg>',pa:'<svg class="lu" viewBox="0 0 24 24" aria-hidden="true"><rect x="14" y="3" width="5" height="18" rx="1" /> <rect x="5" y="3" width="5" height="18" rx="1" /></svg>',l:'<svg class="lu" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>',r:'<svg class="lu" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>'};
// stories: every event in date order, filterable by type
let sf='all',cur=null,storyT=null;
const SL=()=>EVENTS.filter(e=>sf==='all'||e.k===sf);
const shot=e=>e.im?`<figure class="shot"><img src="${esc(e.im.src)}" alt="${esc(e.im.alt||'')}" loading="lazy"><figcaption>${esc(e.im.caption||'')} ${e.im.caption?'· ':''}<a href="${esc(e.im.href)}" target="_blank" rel="noopener">${esc(e.im.credit)}</a></figcaption></figure>`:'';
function openEvent(e,keep){if(!keep)stopStory();cur=e;sel=e.c;if(e.y>year)setYear(e.y,true);fill();ensure();flyTo(e.p,Math.max(K,2.2));
 const L2=SL(),j=L2.indexOf(e),inL=j>-1;
 card.innerHTML=`${xb}${inL?`<div class="stops" role="group" aria-label="Stories">${L2.map((x,k)=>`<button class="${k===j?'on':''}" data-k="${k}" aria-label="${esc(x.t)}" title="${esc(x.d+': '+x.t)}"></button>`).join('')}</div>`:''}
 <div class="when" style="color:${css(COL[e.k])}">${esc(e.d)} · ${TN[e.k]}</div><h2>${esc(e.t)}</h2>${shot(e)}<p>${esc(e.x)}</p><p class="src">Source: ${esc(e.s)}</p>
 <div class="snav">${inL?`<button id="sp" class="ico" ${j?'':'disabled'} aria-label="Previous story">${ICO.l}</button><button id="splay" class="pri">${storyT?ICO.pa+'Pause':ICO.p+'Play story'}</button><button id="sn" ${j<L2.length-1?'':'disabled'} aria-label="Next story">Next${ICO.r}</button>`:''}<button class="all" id="sall">All stories</button></div>`;
 wire(true);
 card.querySelectorAll('.stops button').forEach(b=>b.onclick=()=>openEvent(L2[+b.dataset.k],!!storyT));
 const g=id=>document.getElementById(id);
 if(g('sp'))g('sp').onclick=()=>storyStep(-1);if(g('sn'))g('sn').onclick=()=>storyStep(1);
 if(g('splay'))g('splay').onclick=toggleStory;g('sall').onclick=()=>{stopStory();openStories()}}
function storyStep(d){const L2=SL();let j=L2.indexOf(cur)+d;if(j<0||j>=L2.length){stopStory();if(cur)openEvent(cur);return false}openEvent(L2[j],!!storyT);return true}
function stopStory(){if(storyT){clearInterval(storyT);storyT=null;const b=document.getElementById('splay');if(b)b.innerHTML=ICO.p+'Play story'}}
function toggleStory(){if(storyT){stopStory();return}stopPlay();const L2=SL();if(!cur||L2.indexOf(cur)<0||L2.indexOf(cur)===L2.length-1)cur=L2[0];storyT=setInterval(()=>{if(!storyStep(1))stopStory()},7000/speed);openEvent(cur,true)}
function openStories(){stopStory();cur=null;sel=null;fill();ensure();
 const L2=SL(),yrs=[...new Set(L2.map(e=>e.y))];
 card.innerHTML=`${xb}<h2>Stories</h2><p>The crises behind today's numbers, from ${Y0} to ${Y1}. Choose one, then use Next or Play story.</p>
 <div class="filt" role="group" aria-label="Filter stories">${[['all','All'],['w','Conflict'],['d','Disease'],['x','Disaster'],['m','Exodus']].map(([k,l])=>`<button data-f="${k}" aria-pressed="${sf===k}">${l}</button>`).join('')}</div>
 <div class="slist">${yrs.map(y=>`<h4>${y}</h4>`+L2.filter(e=>e.y===y).map(e=>`<button data-id="${e.id}"><i style="background:${css(COL[e.k])}"></i>${esc(e.t)}<small>${esc(e.d)}</small></button>`).join('')).join('')}</div>
 <div class="snav"><button class="pri" id="splay">${ICO.p}Play all</button></div>`;
 wire(true);
 card.querySelectorAll('.filt button').forEach(b=>b.onclick=()=>{sf=b.dataset.f;openStories()});
 card.querySelectorAll('.slist button').forEach(b=>b.onclick=()=>openEvent(EVENTS.find(e=>e.id===b.dataset.id)));
 document.getElementById('splay').onclick=toggleStory}
document.getElementById('bst').onclick=()=>{document.querySelectorAll('.menu').forEach(x=>x.classList.remove('open'));openStories()};
function openRoute(r){stopStory();cur=null;sel=null;fill();ensure();flyTo(r.mid,Math.max(K,2.8));
 card.innerHTML=`${xb}<div class="when" style="color:#2a9d8f">Migration route</div><h2>${esc(r.t)}</h2><p>${esc(r.x)}</p><p class="src">Source: ${esc(r.s)}. Line is schematic.</p>`;wire(true)}

// timeline: a line of how many people were displaced each year, with the crises on it
const track=document.getElementById('track'),yrin=document.getElementById('yrin'),fillr=document.getElementById('fillr'),timeEl=document.getElementById('time');
const TR=(U.trend||[]).map(t=>({y:t[0],p:t[1],v:t[2]+t[3]+t[4]}));
const Y0=Math.max(2011,Math.min(...EVENTS.map(e=>e.y))),Y1=2026,xp=y=>100*(y-Y0)/(Y1-Y0);
yrin.min=Y0;yrin.max=Y1;
{const tr=TR.filter(t=>t.y>=Y0),vm=d3.max(tr,t=>t.v)||1,sp=d3.select('#spark').attr('viewBox','0 0 100 26');
 const x=t=>xp(t.y),y=t=>26-24*t.v/vm;
 sp.append('path').attr('class','ar').attr('d',d3.area().x(x).y0(26).y1(y).curve(d3.curveMonotoneX)(tr));
 sp.append('clipPath').attr('id','pastc').append('rect').attr('id','pastr').attr('x',0).attr('y',0).attr('height',26).attr('width',100);
 sp.append('path').attr('class','past').attr('clip-path','url(#pastc)').attr('d',d3.area().x(x).y0(26).y1(y).curve(d3.curveMonotoneX)(tr));
 sp.append('path').attr('class','ln').attr('d',d3.line().x(x).y(y).curve(d3.curveMonotoneX)(tr))}
[Y0,2016,2021,Y1].forEach(y=>{const t=document.createElement('div');t.className='tick';t.style.left=xp(y)+'%';t.textContent=y;track.appendChild(t)});
[...new Set(EVENTS.map(e=>e.y))].forEach(y=>{const b=document.createElement('button');b.className='ev';b.style.left=xp(y)+'%';const es=EVENTS.filter(e=>e.y===y);b.setAttribute('aria-label',es.map(e=>e.t).join(', '));b.title=es.map(e=>e.d+': '+e.t).join('\n');b.dataset.y=y;b.onclick=()=>{stopPlay();setYear(y);openEvent(es[es.length-1])};track.appendChild(b)});
const knob=document.createElement('div');knob.className='knob';track.appendChild(knob);
const capOf=y=>{const t=TR.find(t=>t.y===y);const v=t?(t.v/1e6).toFixed(1)+'M displaced':'';return y>=Y1?`${v} at mid-2026`:`${v} at end-${y}. Map shows mid-2026`};
function setYear(y,quiet){year=Math.max(Y0,Math.min(Y1,y));yrin.value=year;document.getElementById('yr').textContent=year;fillr.style.width=xp(year)+'%';knob.style.left=xp(year)+'%';const pr=document.getElementById('pastr');if(pr)pr.setAttribute('width',xp(year));track.querySelectorAll('.ev').forEach(b=>b.classList.toggle('on',+b.dataset.y<=year));fill();render()}
yrin.addEventListener('input',()=>{stopPlay();stopStory();setYear(+yrin.value)});
// the large year doubles as an input
const yrb=document.getElementById('yr');
yrb.onclick=()=>{const i=document.createElement('input');i.id='yrt';i.type='number';i.min=Y0;i.max=Y1;i.value=year;i.setAttribute('aria-label',`Type a year from ${Y0} to ${Y1}`);yrb.replaceWith(i);i.focus();i.select();
 const done=ok=>{if(ok&&i.value)setYear(+i.value);i.replaceWith(yrb);yrb.textContent=year;yrb.focus()};
 i.onkeydown=e=>{if(e.key==='Enter')done(true);if(e.key==='Escape'){e.stopPropagation();done(false)}};i.onblur=()=>done(true)};
let playT=null,speed=1;const SP=[1,2,.5],playBtn=document.getElementById('play');
function stopPlay(){if(playT){clearInterval(playT);playT=null}playBtn.innerHTML=ICO.p;playBtn.classList.remove('on');playBtn.setAttribute('aria-label','Play the events timeline')}
function step(){if(year>=Y1){stopPlay();return}const y=year+1;setYear(y);const es=EVENTS.filter(e=>e.y===y);if(es.length)openEvent(es[es.length-1])}
function togglePlay(){if(playT){stopPlay();return}stopStory();if(year>=Y1){setYear(Y0);openEvent(EVENTS[0])}playBtn.innerHTML=ICO.pa;playBtn.classList.add('on');playBtn.setAttribute('aria-label','Pause');playT=setInterval(step,2800/speed)}
playBtn.onclick=togglePlay;
document.getElementById('spd').onclick=e=>{speed=SP[(SP.indexOf(speed)+1)%SP.length];e.target.textContent=speed+'×';if(playT){clearInterval(playT);playT=setInterval(step,2800/speed)}};

// menus
function menu(btn,m){btn.onclick=e=>{e.stopPropagation();const o=!m.classList.contains('open');document.querySelectorAll('.menu').forEach(x=>x.classList.remove('open'));document.querySelectorAll('.mb').forEach(x=>x.setAttribute('aria-expanded',false));if(o){m.classList.add('open');btn.setAttribute('aria-expanded',true)}}}
menu(document.getElementById('bw'),document.getElementById('mw'));menu(document.getElementById('bl'),document.getElementById('ml'));menu(document.getElementById('bm'),document.getElementById('mm'));
document.addEventListener('click',e=>{if(!e.target.closest('#tl')){document.querySelectorAll('.menu').forEach(x=>x.classList.remove('open'));document.querySelectorAll('.mb').forEach(x=>x.setAttribute('aria-expanded',false))}});

// search
const q=document.getElementById('q'),hits=document.getElementById('hits');
const IDX=[...all.filter(c=>cen[c.i]&&c.i!=='UNK').map(c=>({k:'c',l:c.n,i:c.i,s:c.d||c.h||c.f?fm(c.d+c.h+c.f):''})),...EVENTS.map(e=>({k:'e',l:e.t,e,s:e.d})),...migs.filter((r,j,a)=>a.findIndex(x=>x.t===r.t)===j).map(r=>({k:'r',l:r.t,r,s:'route'}))];
let hi=0,res=[];
function go(h){hits.innerHTML='';q.value='';document.getElementById('mw').classList.remove('open');if(h.k==='c')openCountry(h.i);else if(h.k==='e'){if(h.e.y>year)setYear(h.e.y);openEvent(h.e)}else openRoute(h.r)}
function draw(){hits.innerHTML=res.map((h,j)=>`<button class="${j===hi?'on':''}" data-j="${j}">${esc(h.l)}<small>${esc(h.s)}</small></button>`).join('');hits.querySelectorAll('button').forEach(b=>b.onclick=()=>go(res[+b.dataset.j]))}
q.addEventListener('input',()=>{const v=q.value.trim().toLowerCase();hi=0;res=v?IDX.filter(h=>h.l.toLowerCase().includes(v)).sort((a,b)=>a.l.toLowerCase().indexOf(v)-b.l.toLowerCase().indexOf(v)).slice(0,8):[];draw()});
q.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){hi=Math.min(res.length-1,hi+1);draw();e.preventDefault()}else if(e.key==='ArrowUp'){hi=Math.max(0,hi-1);draw();e.preventDefault()}else if(e.key==='Enter'&&res[hi])go(res[hi])});
const typing=()=>/INPUT|TEXTAREA|SELECT/.test((document.activeElement||{}).tagName||'');
const anyDlg=()=>document.querySelector('.dlg.open');
addEventListener('keydown',e=>{
 if((e.key==='/'||(e.key==='k'&&(e.metaKey||e.ctrlKey)))&&!typing()){e.preventDefault();document.getElementById('mw').classList.add('open');q.focus();return}
 if(e.key==='Escape'){if(anyDlg()){closeDlgs();return}const m=document.querySelector('.menu.open');if(m){document.querySelectorAll('.menu').forEach(x=>x.classList.remove('open'));return}if(cur||sel){back_();return}return}
 if(typing()||anyDlg()||e.metaKey||e.ctrlKey||e.altKey)return;
 if(e.key===' '&&!(document.activeElement&&document.activeElement.tagName==='BUTTON')){e.preventDefault();cur?toggleStory():togglePlay();return}
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){const d=e.key==='ArrowRight'?1:-1;e.preventDefault();if(cur&&SL().includes(cur))storyStep(d);else{stopPlay();setYear(year+d)}}
});
// sources and help
const srcs=document.getElementById('srcs'),help=document.getElementById('help');
function closeDlgs(){document.querySelectorAll('.dlg').forEach(d=>d.classList.remove('open'))}
const closeSrc=closeDlgs;
const openDlg=(d,x)=>{closeDlgs();d.classList.add('open');document.getElementById(x).focus()};
document.getElementById('bsrc').onclick=()=>openDlg(srcs,'srcx');
document.getElementById('bhelp').onclick=()=>openDlg(help,'helpx');
document.getElementById('srcx').onclick=closeDlgs;document.getElementById('helpx').onclick=closeDlgs;
document.querySelectorAll('.dlg').forEach(d=>d.onclick=e=>{if(e.target===d)closeDlgs()});

// pinch to zoom on touch screens
{let pd=0,pk=1;const dist=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
 const el=svg.node();
 el.addEventListener('touchstart',e=>{if(e.touches.length===2){pd=dist(e.touches);pk=K;stopSpin()}},{passive:true});
 el.addEventListener('touchmove',e=>{if(e.touches.length===2&&pd){e.preventDefault();K=Math.max(.7,Math.min(10,pk*dist(e.touches)/pd));render()}},{passive:false});
 el.addEventListener('touchend',e=>{if(e.touches.length<2)pd=0},{passive:true})}

// views
function setView(v){view=v==='irc'?'irc':'overall';document.body.classList.toggle('irc',view==='irc');
 document.getElementById('v-overall').setAttribute('aria-checked',view==='overall');document.getElementById('v-irc').setAttribute('aria-checked',view==='irc');
 document.getElementById('wl').textContent=view==='irc'?'IRC':'World';
 document.querySelector('#lays [data-k=off]').style.display=view==='irc'?'':'none';
 sel=null;fill();summary();legend();render()}
document.getElementById('v-overall').onclick=()=>{location.hash='overall';document.getElementById('mw').classList.remove('open')};
document.getElementById('v-irc').onclick=()=>{location.hash='irc';document.getElementById('mw').classList.remove('open')};
addEventListener('hashchange',()=>setView(location.hash.slice(1)));
addEventListener('resize',render);
timeEl.classList.add('open');
if(!cardOpen){card.style.display='none';document.getElementById('reopen').style.display='flex'}
setYear(Y1);setView(location.hash.slice(1));
})();
