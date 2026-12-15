/* 馬太鞍溪成果頁圖表: 以 SVG 依容器寬度繪製，字級不隨螢幕縮小 */
(function(){
'use strict';
var NS='http://www.w3.org/2000/svg';
function el(tag,attrs,parent,text){
  var e=document.createElementNS(NS,tag);
  for(var k in attrs){ if(attrs[k]!==null&&attrs[k]!==undefined) e.setAttribute(k,attrs[k]); }
  if(text!==undefined) e.textContent=text;
  if(parent) parent.appendChild(e);
  return e;
}
function T(s){ return window.MTA_T?window.MTA_T(s):s; }
function LANG(){ return window.MTA_LANG||'zh'; }
function fmt(v){ return Math.round(v).toLocaleString('en-US'); }
function lin(d0,d1,r0,r1){ var f=function(v){return r0+(v-d0)/(d1-d0)*(r1-r0)}; f.inv=function(p){return d0+(p-r0)/(r1-r0)*(d1-d0)}; return f; }
function day(s){ var p=s.split('-'); return Date.UTC(+p[0],+p[1]-1,+(p[2]||1))/864e5; }
function path(pts){ return pts.map(function(p,i){return (i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)}).join(''); }

/* 建立 svg 與提示框 */
function stage(host,H,label){
  host.innerHTML='';
  var W=Math.max(280,Math.floor(host.clientWidth));
  var svg=el('svg',{width:W,height:H,viewBox:'0 0 '+W+' '+H,role:'img','aria-label':label},null);
  host.appendChild(svg);
  var tip=document.createElement('div'); tip.className='tip'; tip.hidden=true; host.appendChild(tip);
  return {svg:svg,W:W,H:H,tip:tip,host:host};
}
/* 橫向格線與 y 軸刻度 */
function yAxis(st,y,ticks,x0,x1,f){
  ticks.forEach(function(t){
    el('line',{x1:x0,x2:x1,y1:y(t),y2:y(t),class:t===0?'base':'grid'},st.svg);
    el('text',{x:x0-6,y:y(t)+4,'text-anchor':'end',class:'ax'},st.svg,f?f(t):fmt(t));
  });
}
/* 滑動或點按: 找最近的 x，畫十字線並顯示提示 */
function hover(st,box,xs,html,onMark){
  var cross=el('line',{y1:box.top,y2:box.bottom,class:'cross',visibility:'hidden'},st.svg);
  var hit=el('rect',{x:box.left,y:box.top,width:box.right-box.left,height:box.bottom-box.top,fill:'transparent',class:'hit'},st.svg);
  function at(ev){
    var r=st.svg.getBoundingClientRect(), px=ev.clientX-r.left, best=0, bd=1e9;
    xs.forEach(function(x,i){ var d=Math.abs(x-px); if(d<bd){bd=d;best=i;} });
    cross.setAttribute('x1',xs[best]); cross.setAttribute('x2',xs[best]); cross.setAttribute('visibility','visible');
    st.tip.innerHTML=html(best); st.tip.hidden=false;
    var tw=st.tip.offsetWidth, left=xs[best]+12; if(left+tw>st.W-4) left=xs[best]-12-tw; if(left<4) left=4;
    st.tip.style.left=left+'px'; st.tip.style.top=(st.svg.offsetTop+box.top+6)+'px';
    if(onMark) onMark(best);
  }
  function off(){ cross.setAttribute('visibility','hidden'); st.tip.hidden=true; if(onMark) onMark(-1); }
  hit.addEventListener('pointermove',at); hit.addEventListener('pointerdown',at);
  hit.addEventListener('pointerleave',off);
}
/* 線端標籤上下錯開，避免重疊 */
function dodge(items,minGap,top,bottom){
  items.sort(function(a,b){return a.y-b.y});
  for(var i=1;i<items.length;i++){ if(items[i].y-items[i-1].y<minGap) items[i].y=items[i-1].y+minGap; }
  var over=items.length?items[items.length-1].y-bottom:0;
  if(over>0){ items[items.length-1].y-=over; for(var j=items.length-2;j>=0;j--){ if(items[j+1].y-items[j].y<minGap) items[j].y=items[j+1].y-minGap; } }
  return items;
}
function yTitle(st,x,ya,yb,txt){
  var cy=(ya+yb)/2, m=/^([\u3040-\u30ff\u4e00-\u9fff]+)\s*(\(.*\))?$/.exec(txt);
  if(!m){ el('text',{x:x,y:cy,'text-anchor':'middle',class:'ytitle',transform:'rotate(-90 '+x+' '+cy+')'},st.svg,txt); return; }
  /* 中日文: 字直立由上往下排，單位橫寫在最下方 */
  var ch=m[1].split(''), step=14, n=ch.length+(m[2]?1:0), y0=cy-(n-1)*step/2+4.5;
  ch.forEach(function(c,i){ el('text',{x:x,y:y0+i*step,'text-anchor':'middle',class:'ytitle'},st.svg,c); });
  if(m[2]) el('text',{x:x,y:y0+ch.length*step+2,'text-anchor':'middle',class:'ytitle'},st.svg,m[2]);
}
function tipRows(title,rows){
  return '<div class="tip-h">'+title+'</div>'+rows.map(function(r){
    return '<div class="tip-r"><span><i class="sw" style="background:'+r[0]+'"></i>'+r[1]+'</span><b>'+r[2]+'</b></div>';
  }).join('');
}

/* ───────── 圖 4: 河道坡降與累積沖淤 (1K 至 10K+500，每 0.5 公里) ───────── */
var SLOPE=[[1000,4.2,19.85],[1500,4.79,20.59],[2000,5.01,20.6],[2500,4.19,21.44],[3000,5.17,19.31],[3500,5.37,17.87],[4000,5.55,15.81],[4500,5.77,12.92],[5000,6.01,8.54],[5500,6.31,5.39],[6000,7.24,0.96],[6500,7.3,-3.97],[7000,8.45,-12.86],[7500,8.49,-17.59],[8000,9.14,-26.47],[8500,9.35,-31.13],[9000,10.08,-35.59],[9500,10.83,-46.87],[10000,10.41,-50.24],[10500,14.85,-40.23]];
function chain(m){ var k=Math.floor(m/1000), r=Math.round(m-k*1000); return k+'K+'+('00'+r).slice(-3); }
function drawSlope(host){
  var st=stage(host,400,T('沿程河道坡降與累積沖淤')), m={l:60,r:14,t:20,b:34};
  var box={left:m.l,right:st.W-m.r,top:m.t,bottom:st.H-m.b};
  var p1={top:m.t,bottom:m.t+130}, p2={top:m.t+166,bottom:st.H-m.b};
  var x=lin(10.9,0.6,box.left,box.right), y1=lin(0,16,p1.bottom,p1.top), y2=lin(-60,30,p2.bottom,p2.top);
  /* 轉換段 6K 至 6K+500 */
  var bx0=x(6.75), bx1=x(5.75);
  el('rect',{x:bx0,y:p1.top,width:bx1-bx0,height:p2.bottom-p1.top,class:'band'},st.svg);
  el('text',{x:(bx0+bx1)/2,y:p1.top-6,'text-anchor':'middle',class:'val'},st.svg,T('轉換段'));
  yAxis(st,y1,[0,5,10,15],box.left,box.right,function(t){return t+'%'});
  yAxis(st,y2,[-50,-25,0,25],box.left,box.right,function(t){return (t>0?'+':'')+t});
  yTitle(st,14,p1.top,p1.bottom,T('河道坡降 (%)'));
  yTitle(st,14,p2.top,p2.bottom,T('累積河床高程變化 (m)'));
  el('line',{x1:box.left,x2:box.right,y1:y1(7),y2:y1(7),class:'ref'},st.svg);
  el('text',{x:box.right-2,y:y1(7)-5,'text-anchor':'end',class:'val'},st.svg,'7%');
  [10,8,6,4,2].forEach(function(k){
    el('line',{x1:x(k),x2:x(k),y1:p2.bottom,y2:p2.bottom+5,class:'tick'},st.svg);
    el('text',{x:x(k),y:p2.bottom+18,'text-anchor':'middle',class:'ax'},st.svg,k+'K');
  });
  el('text',{x:box.left,y:st.H-2,class:'ax'},st.svg,T('← 上游'));
  el('text',{x:box.right,y:st.H-2,'text-anchor':'end',class:'ax'},st.svg,T('下游 (治理界點) →'));
  var xs=SLOPE.map(function(d){return x(d[0]/1000)}), bw=Math.max(5,Math.abs(xs[1]-xs[0])-2), bars=[], dots=[];
  SLOPE.forEach(function(d,i){
    var up=d[2]>=0, h=Math.max(1,Math.abs(y2(d[2])-y2(0))), rr=Math.min(3,bw/2,h), x0=xs[i]-bw/2, yb=y2(0), sg=up?-1:1;
    bars.push(el('path',{d:'M'+x0+' '+yb+'v'+sg*(h-rr)+'q0 '+sg*rr+' '+rr+' '+sg*rr+'h'+(bw-2*rr)+'q'+rr+' 0 '+rr+' '+(-sg*rr)+'v'+(-sg*(h-rr))+'z',fill:up?'var(--fill)':'var(--mark)'},st.svg));
  });
  el('path',{d:path(SLOPE.map(function(d,i){return [xs[i],y1(d[1])]})),fill:'none',stroke:'var(--sT)','stroke-width':2,'stroke-linejoin':'round'},st.svg);
  SLOPE.forEach(function(d,i){ dots.push(el('circle',{cx:xs[i],cy:y1(d[1]),r:3,class:'dot',stroke:'var(--sT)'},st.svg)); });
  el('text',{x:x(2.6),y:y2(21.4)-6,'text-anchor':'middle',class:'val'},st.svg,T('淤積'));
  el('text',{x:x(9.2),y:y2(-50)+16,'text-anchor':'middle',class:'val'},st.svg,T('沖刷'));
  hover(st,box,xs,function(i){
    var d=SLOPE[i];
    return tipRows(chain(d[0]),[['var(--sT)',T('河道坡降'),d[1].toFixed(1)+'%'],[d[2]>=0?'var(--fill)':'var(--mark)',d[2]>=0?T('淤積'):T('沖刷'),(d[2]>0?'+':'')+d[2].toFixed(1)+' '+T('公尺')]]);
  },function(i){ bars.forEach(function(b,j){b.setAttribute('opacity',(i<0||i===j)?1:0.45)}); dots.forEach(function(c,j){c.setAttribute('r',i===j?5:3)}); });
}

/* ───────── 橫剖面共用: 水平與垂直同比例 ───────── */
function xsStage(host,view,label){
  host.innerHTML='';
  var W=Math.max(280,Math.floor(host.clientWidth)), m={l:44,r:18,t:24,b:32};
  var sc=(W-m.l-m.r)/(view.x1-view.x0), ph=(view.y1-view.y0)*sc, H=Math.round(ph+m.t+m.b);
  var svg=el('svg',{width:W,height:H,viewBox:'0 0 '+W+' '+H,role:'img','aria-label':label},null); host.appendChild(svg);
  var tip=document.createElement('div'); tip.className='tip'; tip.hidden=true; host.appendChild(tip);
  var st={svg:svg,W:W,H:H,tip:tip,host:host}, box={left:m.l,right:W-m.r,top:m.t,bottom:m.t+ph};
  var x=lin(view.x0,view.x1,box.left,box.right), y=lin(view.y0,view.y1,box.bottom,box.top);
  var ystep=(view.y1-view.y0)>420?100:50, yt=[]; for(var v=Math.ceil(view.y0/ystep)*ystep;v<=view.y1;v+=ystep) yt.push(v);
  yt.forEach(function(t){ el('line',{x1:box.left,x2:box.right,y1:y(t),y2:y(t),class:'grid'},svg); el('text',{x:box.left-6,y:y(t)+4,'text-anchor':'end',class:'ax'},svg,fmt(t)); });
  var xstep=(view.x1-view.x0)>700?200:100;
  for(var q=Math.ceil(view.x0/xstep)*xstep;q<=view.x1;q+=xstep){ el('line',{x1:x(q),x2:x(q),y1:box.bottom,y2:box.bottom+5,class:'tick'},svg); el('text',{x:x(q),y:box.bottom+18,'text-anchor':'middle',class:'ax'},svg,q); }
  el('line',{x1:box.left,x2:box.right,y1:box.bottom,y2:box.bottom,class:'base'},svg);
  el('text',{x:box.right,y:H-1,'text-anchor':'end',class:'ax'},svg,T('距離 (公尺)'));
  el('text',{x:2,y:12,class:'ax'},svg,T('高程 (公尺)'));
  var id='clip'+Math.random().toString(36).slice(2,8), cp=el('clipPath',{id:id},svg);
  el('rect',{x:box.left,y:box.top,width:box.right-box.left,height:box.bottom-box.top},cp);
  var g=el('g',{'clip-path':'url(#'+id+')'},svg);
  function P(a){ return a.map(function(p){return [x(p[0]),y(p[1])]}); }
  return {st:st,box:box,x:x,y:y,g:g,P:P,sc:sc};
}
function arrowV(g,x,ya,yb,color){
  el('line',{x1:x,x2:x,y1:ya,y2:yb,stroke:color,'stroke-width':1.6},g);
  [[ya,1],[yb,-1]].forEach(function(e){ el('path',{d:'M'+(x-4)+' '+(e[0]+6*e[1])+'L'+x+' '+e[0]+'L'+(x+4)+' '+(e[0]+6*e[1]),fill:'none',stroke:color,'stroke-width':1.6},g); });
}
function badge(g,x,y,n,color){
  el('circle',{cx:x,cy:y,r:9,fill:color,stroke:'var(--surface)','stroke-width':1.5},g);
  el('text',{x:x,y:y+4,'text-anchor':'middle',class:'badge'},g,n);
}
function elevAt(arr,xm){ var b=null,bd=1e9; arr.forEach(function(p){var d=Math.abs(p[0]-xm); if(d<bd){bd=d;b=p[1];}}); return b; }

/* ───────── 圖 5: 橫剖面 6K+400 ───────── */
function drawXS6400(host){
  var X=window.MTA_DATA.x6400, narrow=host.clientWidth<560;
  var c=xsStage(host,narrow?{x0:330,x1:700,y0:490,y1:720}:{x0:150,x1:850,y0:480,y1:860},T('橫剖面 6K+400'));
  el('path',{d:path(c.P(X.fill))+'Z',class:'terrain'},c.g);
  var col=['var(--sT)','var(--e1)','var(--e3)','var(--e4)','var(--e5)'];
  X.lines.forEach(function(l,i){ el('path',{d:path(c.P(l.p)),fill:'none',stroke:col[i],'stroke-width':(i===0||i===4)?2.2:1.3,'stroke-linejoin':'round'},c.g); });
  arrowV(c.g,c.x(506),c.y(575.5)+1,c.y(516.1)-1,'var(--ink)');
  el('text',{x:c.x(560),y:c.y(540),class:'val'},c.g,T('淤高約 60 公尺'));
  el('text',{x:c.x(505),y:c.y(575.5)-12,'text-anchor':'middle',class:'val'},c.g,T('河寬約 70 公尺'));
  var ref=X.lines[0].p, xs=ref.map(function(p){return c.x(p[0])}), keep=[];
  xs.forEach(function(v,i){ if(v>=c.box.left&&v<=c.box.right) keep.push(i); });
  hover(c.st,c.box,keep.map(function(i){return xs[i]}),function(j){
    var xm=ref[keep[j]][0];
    return tipRows(T('距離')+' '+xm+' '+T('公尺'),X.lines.map(function(l,i){ return [col[i],l.d.replace(/-0?/g,'/'),fmt(elevAt(l.p,xm))+' m']; }));
  });
}

/* ───────── 圖 2: 橫剖面 10K+750 與保守情境滑動面 ───────── */
function drawXS10750(host){
  var X=window.MTA_DATA.x10750, narrow=host.clientWidth<560;
  var c=xsStage(host,narrow?{x0:380,x1:1000,y0:860,y1:1215}:{x0:0,x1:1000,y0:850,y1:1320},T('橫剖面 10K+750'));
  var OR='var(--dam)', PU='var(--slip)';
  el('path',{d:path(c.P(X.fill))+'Z',class:'terrain'},c.g);
  el('path',{d:path(c.P(X.dam))+'Z',fill:'var(--damfill)',opacity:.8},c.g);
  el('path',{d:path(c.P(X.base)),fill:'none',stroke:'var(--sT)','stroke-width':2.2,'stroke-linejoin':'round'},c.g);
  el('path',{d:path(c.P(X.latest)),fill:'none',stroke:'var(--e5)','stroke-width':2.2,'stroke-linejoin':'round'},c.g);
  el('path',{d:path(c.P(X.damtop)),fill:'none',stroke:OR,'stroke-width':2},c.g);
  el('path',{d:path(c.P(X.reach)),fill:'none',stroke:OR,'stroke-width':1.2,'stroke-dasharray':'2 4'},c.g);
  el('path',{d:path(c.P(X.slip)),fill:'none',stroke:PU,'stroke-width':2.4,'stroke-dasharray':'7 5'},c.g);
  var sx=c.x(X.spill[0]), sy=c.y(X.spill[1]), by=c.y(X.bedmin[1]);
  /* 壩高: 溢流口高程至原河床最低點 */
  var hx=c.x(437);
  el('line',{x1:c.x(431),x2:c.x(X.bedmin[0]),y1:by,y2:by,stroke:OR,'stroke-width':1,'stroke-dasharray':'4 3'},c.g);
  el('line',{x1:c.x(431),x2:sx,y1:sy,y2:sy,stroke:OR,'stroke-width':1},c.g);
  arrowV(c.g,hx,sy+1,by-1,OR);
  var dx=c.x(X.depth[0]); arrowV(c.g,dx,c.y(X.depth[2])+1,c.y(X.depth[1])-1,PU);
  el('circle',{cx:sx,cy:sy,r:4.5,fill:'var(--surface)',stroke:OR,'stroke-width':2},c.g);
  el('circle',{cx:c.x(920),cy:c.y(1153.3),r:3.5,fill:OR},c.g);
  var rx=c.x(850), ry=c.y(1131.9);
  if(narrow){
    badge(c.g,sx-2,sy-17,'1',OR); badge(c.g,hx+15,(sy+by)/2,'2',OR);
    badge(c.g,dx-15,(c.y(X.depth[1])+c.y(X.depth[2]))/2,'3',PU); badge(c.g,rx,ry-14,'4',OR);
  } else {
    el('line',{x1:sx+3,y1:sy-4,x2:c.x(500),y2:c.y(1090),stroke:OR,'stroke-width':1},c.g);
    el('text',{x:c.x(465),y:c.y(1097),class:'val'},c.g,T('溢流口高程約 1,010 公尺'));
    el('text',{x:hx-8,y:(sy+by)/2+4,'text-anchor':'end',class:'val'},c.g,T('壩高約 140 公尺'));
    el('text',{x:dx-8,y:c.y(1050)+4,'text-anchor':'end',class:'val'},c.g,T('滑動深度約 100 公尺'));
    el('text',{x:rx,y:ry-6,'text-anchor':'middle',class:'val',transform:'rotate(-17 '+rx+' '+ry+')'},c.g,T('抵達角 17°'));
  }
  var ref=X.base, xs=ref.map(function(p){return c.x(p[0])}), keep=[];
  xs.forEach(function(v,i){ if(v>=c.box.left&&v<=c.box.right) keep.push(i); });
  hover(c.st,c.box,keep.map(function(i){return xs[i]}),function(j){
    var xm=ref[keep[j]][0];
    return tipRows(T('距離')+' '+xm+' '+T('公尺'),[['var(--sT)','2022/7/1',fmt(elevAt(X.base,xm))+' m'],['var(--e5)','2026/12/5',fmt(elevAt(X.latest,xm))+' m']]);
  });
}

/* ───────── 啟動與重繪 ───────── */
var REG={ 'c-slope':drawSlope, 'c-xs6400':drawXS6400, 'c-xs10750':drawXS10750 };
function renderAll(){ Object.keys(REG).forEach(function(id){ var h=document.getElementById(id); if(h) REG[id](h); }); }
var lastW=0, timer=null;
function onResize(){ var w=document.documentElement.clientWidth; if(w===lastW) return; lastW=w; clearTimeout(timer); timer=setTimeout(renderAll,80); }
window.MTA={renderAll:renderAll,register:function(id,fn){REG[id]=fn; var h=document.getElementById(id); if(h) fn(h);},el:el,stage:stage,yAxis:yAxis,hover:hover,lin:lin,fmt:fmt,path:path,tipRows:tipRows,dodge:dodge};
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',function(){lastW=document.documentElement.clientWidth;renderAll();});
else { lastW=document.documentElement.clientWidth; renderAll(); }
window.addEventListener('resize',onResize);
})();
