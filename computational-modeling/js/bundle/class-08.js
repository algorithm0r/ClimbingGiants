/* Generated bundle: kit, the propagating-by-resampling, coverage and extrapolation-amplifies demo, this deck's
   figures, the slide runtime, the presenter tools, page.js.
   Do not edit. */

const $ = (s, r = document) => r.querySelector(s);
const svgEl = (n, a = {}) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n);
  for (const k in a) e.setAttribute(k, a[k]); return e; };

/* cumulative trapezoid: s[i] is the integral from the start up to sample i.
   Shared because pages 5-8 and 24 all build one. */
function integrate(y, dt) {
  const s = new Float64Array(y.length);
  for (let i = 1; i < y.length; i++) s[i] = s[i-1] + (y[i] + y[i-1]) * 0.5 * dt;
  return s;
}

function extent(a){let lo=Infinity,hi=-Infinity;for(const v of a){if(!isFinite(v))continue;
  if(v<lo)lo=v;if(v>hi)hi=v} if(!isFinite(lo)||lo===hi){lo=(isFinite(lo)?lo:0)-1;hi=lo+2}return [lo,hi]}
function niceTicks(lo,hi,want=4){const span=hi-lo;if(!(span>0))return[lo];
  const mag=Math.pow(10,Math.floor(Math.log10(span/want)));
  let best=null;
  for(const m of [1,2,2.5,5,10,20]){const step=m*mag;
    const cnt=Math.floor(hi/step+1e-9)-Math.ceil(lo/step-1e-9)+1;
    if(cnt<2||cnt>12)continue;
    const score=Math.abs(cnt-want);
    if(!best||score<best.score)best={step,score};}
  const step=best?best.step:span/want,out=[];
  for(let v=Math.ceil(lo/step-1e-9)*step;v<=hi+step*1e-9;v+=step)
    out.push(Math.abs(v)<step*1e-9?0:v);
  return out}
const fmt = step => {
  const a = Math.abs(step);
  if (a < 1e-3 || a >= 1e5) return v => v === 0 ? '0' : v.toExponential(1);
  let dp = 0;
  while (dp < 8 && Math.abs(parseFloat(a.toFixed(dp)) - a) > a * 1e-9) dp++;
  return v => v.toFixed(dp);
};
const MINUS=s=>String(s).replace('-','−');
const SUP={'-':'⁻','0':'⁰','1':'¹','2':'²','3':'³','4':'⁴',
           '5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹'};
const supNum=n=>String(n).split('').map(c=>SUP[c]||c).join('');

/* panel(): one stacked plot. Time series or any other x quantity.
   opts on each render: pred, label, marks, bands, rings, iterates, hlines. */
/* decade ticks for a log axis, and log-spaced sampling to go with them */
function decadeTicks(lo,hi){const out=[];
  for(let e=Math.ceil(Math.log10(lo)-1e-9);e<=Math.floor(Math.log10(hi)+1e-9);e++)out.push(Math.pow(10,e));
  return out.length>=2?out:[lo,hi]}
function logspace(a,b,n){const x=new Float64Array(n);
  const la=Math.log10(a),lb=Math.log10(b);
  for(let i=0;i<n;i++)x[i]=Math.pow(10,la+(lb-la)*i/(n-1));
  return x}

let CGP_UID = 0;
function panel(parent,{label,unit,height=128,xAxis=false,xLabel='time',xUnit='ms',xScale=1000,
                       yClamp=null,xLog=false,yLog=false,lens=false,lensZoom=6,
                       lensZoomY=null}){
  const W=900,PADL=78,PADR=14,PADT=20,PADB=xAxis?32:12;
  const svg=svgEl('svg',{viewBox:`0 0 ${W} ${height}`,role:'img',class:'cgp'});
  svg.setAttribute('aria-label',`${label} in ${unit} against ${xLabel}`);
  parent.appendChild(svg);
  const gBand=svgEl('g'),gGrid=svgEl('g'),gLines=svgEl('g'),gText=svgEl('g'),gMark=svgEl('g');
  /* the drawn content lives in one identified group so the lens can <use> it
     rather than redraw or recompute anything */
  const uid='cgp'+(++CGP_UID);
  const gPlot=svgEl('g',{id:uid+'-plot'});
  gPlot.append(gBand,gGrid,gLines,gText,gMark);
  svg.appendChild(gPlot);
  const yl=svgEl('text',{x:0,y:12,class:'ylab'});gText.appendChild(yl);
  const ghost=svgEl('path',{class:'ghost'}),trace=svgEl('path',{class:'trace'}),
        pred=svgEl('path',{class:'pred'}),zero=svgEl('line',{class:'zero'});
  gLines.append(zero,ghost,pred,trace);
  const fmtZ=v=>v>=100?String(Math.round(v)):(v>=10?v.toFixed(0):v.toFixed(1));
  /* ---- the magnifier ---- */
  let lensAt=null;                       /* [x,y] in user units, or null */
  /* the last render publishes its data and its coordinate mapping, so the lens
     can ride the curve instead of wherever the pointer happens to be */
  let curT=null,curY=null,curMapX=null,curMapY=null;
  let lensSync=null;                     /* refreshes the lens copy, per render */
  /* the magnification can be set per render, because how much stretch is useful
     depends on the state the demo is in -- a trapezoid error falls as h^2 */
  let zx=lensZoom, zy=lensZoomY===null?lensZoom:lensZoomY;
  if(lens){
    const LW=210,LH=140;
    const defs=svgEl('defs');
    const clip=svgEl('clipPath',{id:uid+'-clip'});
    const clipR=svgEl('rect',{x:0,y:0,width:LW,height:LH,rx:3});
    clip.appendChild(clipR);defs.appendChild(clip);
    const gLens=svgEl('g',{class:'lens'});
    const back=svgEl('rect',{class:'lensback',x:0,y:0,width:LW,height:LH,rx:3});
    const inner=svgEl('g',{'clip-path':`url(#${uid}-clip)`});
    /* a clone, not a <use>: the stylesheet's descendant selectors do not reach
       into a use-element's shadow tree, and every shape would render black */
    const use=svgEl('g');
    inner.appendChild(use);
    lensSync=()=>{
      const c=gPlot.cloneNode(true);
      c.removeAttribute('id');
      c.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'));
      /* magnify the geometry, not the ink: point markers are shrunk by the same
         factor the lens enlarges by, and strokes are held at their drawn width
         by non-scaling-stroke in the stylesheet. Otherwise a 3.5 px dot becomes
         a 28 px blob and covers the gap the lens exists to show. */
      const shrink=Math.max(zx,zy);
      c.querySelectorAll('circle').forEach(e=>{
        const r=parseFloat(e.getAttribute('r'));
        if(isFinite(r))e.setAttribute('r',r/shrink);
      });
      c.querySelectorAll('rect').forEach(e=>{
        const rx=parseFloat(e.getAttribute('rx'));
        if(isFinite(rx))e.setAttribute('rx',rx/shrink);
      });
      /* axis labels and tick text magnify into nonsense, so drop them */
      c.querySelectorAll('text').forEach(e=>e.remove());
      use.replaceChildren(c);
    };
    const frame=svgEl('rect',{class:'lensframe',x:0,y:0,width:LW,height:LH,rx:3});
    const cross=svgEl('circle',{class:'lenscross',r:2.5});
    const tag=svgEl('text',{class:'lenstag'});
    gLens.append(back,inner,frame,tag);
    svg.append(defs,gLens,cross);
    gLens.style.display=cross.style.display='none';

    const place=()=>{
      if(!lensAt){gLens.style.display=cross.style.display='none';return}
      const [px,py]=lensAt;
      /* keep the box on the canvas, and away from the point it magnifies */
      let bx=px+18, by=py-LH-14;
      if(bx+LW>W-2)bx=px-LW-18;
      if(bx<2)bx=2;
      if(by<2)by=py+18;
      if(by+LH>height-2)by=Math.max(2,height-LH-2);
      gLens.setAttribute('transform',`translate(${bx} ${by})`);
      /* map the magnified point to the center of the box */
      use.setAttribute('transform',
        `translate(${LW/2} ${LH/2}) scale(${zx} ${zy}) translate(${-px} ${-py})`);
      cross.setAttribute('cx',px);cross.setAttribute('cy',py);
      tag.setAttribute('x',6);tag.setAttribute('y',LH-6);
      tag.textContent=(zx===zy)?('\u00d7'+fmtZ(zx))
        :('\u00d7'+fmtZ(zx)+' across, \u00d7'+fmtZ(zy)+' up');
      gLens.style.display=cross.style.display='';
    };

    /* vertically the lens follows the plotted series, because at these
       magnifications a free pointer misses the curve almost every time and the
       thing worth magnifying is always on it */
    const onCurve=x=>{
      if(!curT||!curY||!curMapX||!curMapY)return null;
      let best=null,bd=Infinity;
      for(let i=0;i<curT.length;i++){
        const d=Math.abs(curMapX(curT[i])-x);
        if(d<bd&&isFinite(curY[i])){bd=d;best=i}
      }
      if(best===null||bd>40)return null;
      const y=curMapY(curY[best]);
      return isFinite(y)?y:null;
    };
    const at=e=>{
      const r=svg.getBoundingClientRect();
      const x=(e.clientX-r.left)/r.width*W, y=(e.clientY-r.top)/r.height*height;
      if(x<PADL||x>W-PADR||y<PADT||y>height-PADB){lensAt=null;place();return}
      const cy=onCurve(x);
      lensAt=[x, cy===null?y:Math.max(PADT,Math.min(height-PADB,cy))];
      place();
    };
    svg.addEventListener('pointermove',at);
    svg.addEventListener('pointerleave',()=>{lensAt=null;place()});
    svg.classList.add('haslens');
    /* keyboard: the lens is a convenience, so it is not the only way to read
       the figure, but it should not be mouse-only either */
    svg.setAttribute('tabindex','0');
    svg.addEventListener('keydown',e=>{
      const step=(W-PADL-PADR)/40;
      if(!lensAt)lensAt=[(PADL+W-PADR)/2,height/2];
      if(e.key==='ArrowLeft')lensAt[0]-=step;
      else if(e.key==='ArrowRight')lensAt[0]+=step;
      else if(e.key==='ArrowUp')lensAt[1]-=step;
      else if(e.key==='ArrowDown')lensAt[1]+=step;
      else if(e.key==='Escape'){lensAt=null;place();return}
      else return;
      e.preventDefault();
      lensAt[0]=Math.max(PADL,Math.min(W-PADR,lensAt[0]));
      lensAt[1]=Math.max(PADT,Math.min(height-PADB,lensAt[1]));
      place();
    });
  }

  /* Coordinate precision in the path strings. One decimal is a 0.05-unit
     quantum, which is a twentieth of a pixel at 1x and invisible -- until the
     lens magnifies it a hundredfold and starts putting trapezoid tops above the
     curve they are supposed to sit under. Three decimals is 0.1 px at the
     highest magnification the lens offers. */
  const P=3;

  return function update(t,ys,yg,tRange,opts={}){
    const hlines=opts.hlines||[];
    const predFn=opts.pred||null, marks=opts.marks||[], bands=opts.bands||[],
          rings=opts.rings||[], iterates=opts.iterates||null, polys=opts.polys||[],
          curves=opts.curves||[];
    /* zero, ghost, pred and trace persist across renders; anything else in
       gLines was added by the last render and has to go, or extra curves and
       scatter points accumulate every time a control moves */
    for(const el of [...gLines.children])
      if(el!==zero&&el!==ghost&&el!==pred&&el!==trace)el.remove();
    const [t0,t1]=tRange;
    const vis=[];for(let i=0;i<t.length;i++)if(t[i]>=t0&&t[i]<=t1)vis.push(i);
    const pick=arr=>vis.map(i=>arr[i]);
    /* opts.yRange fixes the axis for this render only, so a demo can hold its
       axes still while a control moves the curve on them */
    const yFix = opts.yRange || yClamp;
    let [lo,hi] = yFix ? [yFix[0],yFix[1]]
                       : extent(yg?[...pick(ys),...pick(yg)]:pick(ys));
    if(!yFix){
      if(yLog){const pos=[...pick(ys),...(yg?pick(yg):[])].filter(v=>v>0&&isFinite(v));
        lo=Math.pow(10,Math.floor(Math.log10(Math.min(...pos))));
        hi=Math.pow(10,Math.ceil(Math.log10(Math.max(...pos))));}
      else {const pad=(hi-lo)*0.10;lo-=pad;hi+=pad;}
    }
    /* on a log axis everything is positioned by log10 of the value; the tick
       labels still print the value itself */
    const gx=v=>xLog?Math.log10(v):v, gy=v=>yLog?Math.log10(v):v;
    const T0=gx(t0),T1=gx(t1),LO=gy(lo),HI=gy(hi);
    const X=v=>PADL+(gx(v)-T0)/(T1-T0)*(W-PADL-PADR);
    const Y=v=>PADT+(HI-gy(v))/(HI-LO)*(height-PADT-PADB);
    /* hand the lens this render's data and mapping */
    curT=t;curY=ys;curMapX=X;curMapY=Y;
    /* a render setting lensZoom moves both axes: the magnifier is isotropic
       unless a caller deliberately asks for a stretch */
    if(opts.lensZoom!==undefined)zx=zy=opts.lensZoom;
    if(opts.lensZoomY!==undefined)zy=opts.lensZoomY;
    if(lensSync)queueMicrotask(lensSync);   /* after this render has drawn */
    const inY=v=>isFinite(v)&&(yLog?v>0:true)&&v>=lo&&v<=hi;
    const path=arr=>{const step=Math.max(1,Math.floor(vis.length/900));let d='',open=false;
      for(let k=0;k<vis.length;k+=step){const i=vis[k];
        if(!inY(arr[i])){open=false;continue}
        d+=(open?'L':'M')+X(t[i]).toFixed(P)+' '+Y(arr[i]).toFixed(P);open=true}
      return d};
    /* opts.scatter: further point sets [{x, y, cls, r}] drawn under the main
       series, such as the raw values a smoothed series is compared with */
    for(const s of (opts.scatter||[]))
      for(let i=0;i<s.x.length;i++){
        if(s.x[i]<t0||s.x[i]>t1||!inY(s.y[i]))continue;
        gLines.appendChild(svgEl('circle',{class:s.cls||'scatter',cx:X(s.x[i]),cy:Y(s.y[i]),r:s.r||3}));
      }
    /* opts.dots: the samples are a scatter, not a series, so draw the points
       and suppress the line that would imply an order between them */
    if(opts.dots){
      trace.setAttribute('d','');
      for(const i of vis){
        if(!isFinite(ys[i])||!inY(ys[i]))continue;
        gLines.appendChild(svgEl('circle',{class:opts.dotCls||'scatter',
          cx:X(t[i]),cy:Y(ys[i]),r:opts.dotR||3}));
      }
    } else trace.setAttribute('d',path(ys));
    if(yg){ghost.setAttribute('d',path(yg));ghost.style.display=''}else ghost.style.display='none';
    if(predFn){let d='';for(const v of (xLog?logspace(t0,t1,40):[t0,t1]))
        d+=(d?'L':'M')+X(v)+' '+Y(predFn(v));
      pred.setAttribute('d',d);pred.style.display=''}else pred.style.display='none';
    if(yLog){zero.style.display='none';}
    else{zero.style.display='';const y0=Y(0);
      zero.setAttribute('x1',PADL);zero.setAttribute('x2',W-PADR);
      zero.setAttribute('y1',y0);zero.setAttribute('y2',y0);}

    gBand.textContent='';
    /* a horizontal threshold: a design limit, a tolerance, a level the prose
       names. Drawn in the band group so it sits under the trace rather than
       over it, and labeled at the left where the axis already is. */
    for(const hl of hlines){
      if(!inY(hl.y))continue;
      const hy=Y(hl.y);
      gBand.appendChild(svgEl('line',{class:hl.cls||'limit',x1:PADL,x2:W-PADR,y1:hy,y2:hy}));
      if(hl.text){
        const tx=svgEl('text',{x:W-PADR,y:hy-5,'text-anchor':'end',class:'mk'});
        tx.textContent=hl.text;gBand.appendChild(tx);
      }
    }
    for(const b of bands){
      const bx0=X(Math.max(b.x0,t0)),bx1=X(Math.min(b.x1,t1));
      if(bx1<=bx0)continue;
      gBand.appendChild(svgEl('rect',{class:b.cls||'band',x:bx0,y:PADT,
        width:bx1-bx0,height:height-PADT-PADB}));
      for(const bx of [bx0,bx1])
        gBand.appendChild(svgEl('line',{class:'bandedge',x1:bx,x2:bx,y1:PADT,y2:height-PADB}));
    }

    /* extra parametric curves, each with its own x. The trace and ghost share
       one x array, which is right for a time series and cannot express two
       trajectories in a plane; a phase portrait needs this. */
    for(const c of curves){
      let d='',open=false;
      const st=Math.max(1,Math.floor(c.x.length/900));
      for(let i=0;i<c.x.length;i+=st){
        if(c.x[i]<t0||c.x[i]>t1||!inY(c.y[i])){open=false;continue}
        d+=(open?'L':'M')+X(c.x[i]).toFixed(P)+' '+Y(c.y[i]).toFixed(P);open=true;
      }
      if(d)gLines.appendChild(svgEl('path',{class:c.cls||'ghost',d}));
    }

    /* filled shapes in data coordinates: integration panels, and anything else
       whose area is the thing being shown */
    for(const q of polys){
      const d=q.pts.map((p2,i)=>(i?'L':'M')+X(p2.x).toFixed(P)+' '+Y(p2.y).toFixed(P)).join('')+'Z';
      gBand.appendChild(svgEl('path',{class:q.cls||'poly',d}));
    }

    gGrid.textContent='';[...gText.querySelectorAll('.tick')].forEach(e=>e.remove());
    const yt=yLog?decadeTicks(lo,hi):niceTicks(lo,hi,4);
    const maxAbs=Math.max(...yt.map(Math.abs));
    let ex=0;
    if(!yLog&&maxAbs>0){const m=Math.floor(Math.log10(maxAbs)); if(m<-2||m>4) ex=m;}
    const sc=Math.pow(10,ex);
    const uparen = (unit||ex) ? ` (${ex?'×10'+supNum(ex)+(unit?' ':''):''}${unit})` : '';
    yl.textContent=`${opts.label||label}${uparen}`;
    const yf=yLog?(v=>'10'+supNum(Math.round(Math.log10(v))))
                 :fmt((yt.length>1?yt[1]-yt[0]:1)/sc);
    yt.forEach(v=>{const y=Y(v);
      gGrid.appendChild(svgEl('line',{class:'grid',x1:PADL,x2:W-PADR,y1:y,y2:y}));
      const tx=svgEl('text',{x:PADL-8,y:y+4,'text-anchor':'end',class:'tick'});
      tx.textContent=yLog?yf(v):MINUS(yf(v/sc));gText.appendChild(tx)});
    if(xAxis){const xt=xLog?decadeTicks(t0,t1):niceTicks(t0,t1,6),yb=height-PADB+14;
      const xf=xLog?(v=>'10'+supNum(Math.round(Math.log10(v))))
                   :fmt(xt.length>1?(xt[1]-xt[0])*xScale:1);
      xt.forEach(v=>{
        if(xLog)gGrid.appendChild(svgEl('line',{class:'grid',x1:X(v),x2:X(v),y1:PADT,y2:height-PADB}));
        const tx=svgEl('text',{x:X(v),y:yb,'text-anchor':'middle',class:'tick'});
        tx.textContent=xLog?xf(v):MINUS(xf(v*xScale));gText.appendChild(tx)});
      const lab=svgEl('text',{x:W-PADR,y:yb+14,'text-anchor':'end',class:'tick'});
      lab.textContent=xUnit?`${xLabel} (${xUnit})`:xLabel;gText.appendChild(lab)}

    gMark.textContent='';
    for(const r of rings){
      if(r.x<t0||r.x>t1)continue;
      gMark.appendChild(svgEl('circle',{class:'rootmk',cx:X(r.x),cy:Y(r.y||0),r:6}));
      if(r.text){const tx=svgEl('text',{x:X(r.x),y:Y(r.y||0)+20,'text-anchor':'middle',class:'mk'});
        tx.textContent=r.text;gMark.appendChild(tx)}
    }
    if(iterates){
      const vis2=[];
      iterates.forEach((q,k)=>{
        if(q.x<t0||q.x>t1||!inY(q.y))return;
        vis2.push({px:X(q.x),py:Y(q.y),k});
      });
      let d='';
      for(const q of vis2) d+=(d?'L':'M')+q.px.toFixed(P)+' '+q.py.toFixed(P);
      if(d) gMark.appendChild(svgEl('path',{class:'itpath',d}));
      /* keep the last of any run that lands within 10 px, so a converged run
         shows one dot carrying its true step number */
      const keep=[];
      for(const q of vis2){
        const prev=keep[keep.length-1];
        if(prev&&Math.hypot(q.px-prev.px,q.py-prev.py)<10) keep[keep.length-1]=q;
        else keep.push(q);
      }
      for(const q of keep){
        gMark.appendChild(svgEl('circle',{class:'itmk',cx:q.px,cy:q.py,r:7.5}));
        const tx=svgEl('text',{x:q.px,y:q.py+3.4,'text-anchor':'middle',class:'itlab'});
        tx.textContent=String(q.k);gMark.appendChild(tx);
      }
    }
    for(const m of marks){
      const mx=X(m.t),my=Y(m.y);
      if(m.cast==='y'||m.cast==='both')
        gMark.appendChild(svgEl('line',{class:'cast',x1:PADL,y1:my,x2:mx,y2:my}));
      if(m.cast==='x'||m.cast==='both')
        gMark.appendChild(svgEl('line',{class:'cast',x1:mx,y1:my,x2:mx,y2:height-PADB}));
      /* ring: an open circle rather than a filled dot, for a point the method
         did not visit. A filled dot in the same style as the evaluated points
         reads as one of them. */
      gMark.appendChild(m.square?svgEl('rect',{class:'bimk',x:mx-4.5,y:my-4.5,width:9,height:9})
        :svgEl('circle',m.ring?{class:'rootmk',cx:mx,cy:my,r:5.5}
                               :{class:'dot',cx:mx,cy:my,r:3.5}));
      if(m.text){
        const tx=svgEl('text',{x:mx+(m.dx||8),y:my+(m.dy||-8),class:'mk',
          'text-anchor':m.anchor||'start'});
        tx.textContent=m.text;gMark.appendChild(tx);
      }
    }
  };
}

/* histogram(): the kit's second display primitive. Same axis machinery as
   panel(), but bars over bins rather than a trace over samples. */
function histogram(parent, {label, unit, height = 230, xLabel, xUnit, nbins = 48}) {
  const W = 900, PADL = 62, PADR = 14, PADT = 20, PADB = 34;
  const svg = svgEl('svg', {viewBox: `0 0 ${W} ${height}`, role: 'img', class: 'cgp'});
  svg.setAttribute('aria-label', `${label} against ${xLabel}`);
  parent.appendChild(svg);
  const gBand = svgEl('g'), gGrid = svgEl('g'), gBars = svgEl('g'),
        gText = svgEl('g'), gMark = svgEl('g');
  svg.append(gBand, gGrid, gBars, gText, gMark);
  const yl = svgEl('text', {x: 0, y: 12, class: 'ylab'}); gText.appendChild(yl);

  return function update(values, opts = {}) {
    const {truth = null, band = null, range = null, truthLabel = 'truth',
           bandCls = 'claimband'} = opts;
    gBand.textContent = ''; gGrid.textContent = ''; gBars.textContent = '';
    gMark.textContent = '';
    [...gText.querySelectorAll('.tick')].forEach(e => e.remove());
    yl.textContent = `${label}${unit ? ' (' + unit + ')' : ''}`;

    if (!values.length) return;
    const sorted = [...values].sort((a, b) => a - b);
    const pct = q => sorted[Math.min(sorted.length - 1,
                     Math.max(0, Math.round(q * (sorted.length - 1))))];
    let [x0, x1] = range || [pct(0.01), pct(0.99)];
    if (truth !== null) { x0 = Math.min(x0, truth - 0.02); x1 = Math.max(x1, truth + 0.02); }
    if (!(x1 > x0)) { x0 -= 0.05; x1 += 0.05; }
    const pad = (x1 - x0) * 0.04; x0 -= pad; x1 += pad;

    const counts = new Array(nbins).fill(0);
    let outside = 0;
    for (const v of values) {
      const k = Math.floor((v - x0) / (x1 - x0) * nbins);
      if (k < 0 || k >= nbins) { outside++; continue; }
      counts[k]++;
    }
    const cmax = Math.max(1, ...counts);
    const X = v => PADL + (v - x0) / (x1 - x0) * (W - PADL - PADR);
    const Y = c => PADT + (1 - c / cmax) * (height - PADT - PADB);

    if (band) {
      const bx0 = X(Math.max(band[0], x0)), bx1 = X(Math.min(band[1], x1));
      gBand.appendChild(svgEl('rect', {class: bandCls, x: bx0, y: PADT,
        width: Math.max(1.5, bx1 - bx0), height: height - PADT - PADB}));
    }

    const yt = niceTicks(0, cmax, 4), yf = fmt(yt.length > 1 ? yt[1] - yt[0] : 1);
    yt.forEach(v => { const y = Y(v);
      gGrid.appendChild(svgEl('line', {class: 'grid', x1: PADL, x2: W - PADR, y1: y, y2: y}));
      const tx = svgEl('text', {x: PADL - 8, y: y + 4, 'text-anchor': 'end', class: 'tick'});
      tx.textContent = yf(v); gText.appendChild(tx); });

    const bw = (W - PADL - PADR) / nbins;
    counts.forEach((c, k) => {
      if (!c) return;
      gBars.appendChild(svgEl('rect', {class: 'bar', x: PADL + k * bw + 0.5,
        y: Y(c), width: Math.max(1, bw - 1), height: height - PADB - Y(c)}));
    });

    const xt = niceTicks(x0, x1, 6), yb = height - PADB + 15;
    const xf = fmt(xt.length > 1 ? xt[1] - xt[0] : 1);
    xt.forEach(v => { const tx = svgEl('text', {x: X(v), y: yb, 'text-anchor': 'middle', class: 'tick'});
      tx.textContent = MINUS(xf(v)); gText.appendChild(tx); });
    const lab = svgEl('text', {x: W - PADR, y: yb + 14, 'text-anchor': 'end', class: 'tick'});
    lab.textContent = xUnit ? `${xLabel} (${xUnit})` : xLabel; gText.appendChild(lab);

    if (truth !== null && truth >= x0 && truth <= x1) {
      gMark.appendChild(svgEl('line', {class: 'truth', x1: X(truth), x2: X(truth),
        y1: PADT - 6, y2: height - PADB}));
      /* the y-axis label occupies the same row above the plot, so a mark near
         the left edge has to drop inside the frame rather than sit on top of it */
      const clash = X(truth) < PADL + 150;
      const tx = svgEl('text', {x: X(truth), y: clash ? PADT + 13 : PADT - 9,
        'text-anchor': 'middle', class: 'mk'});
      tx.textContent = truthLabel + ' ' + (+truth.toPrecision(5));
      gMark.appendChild(tx);
    }
    if (outside) {
      const tx = svgEl('text', {x: W - PADR, y: PADT + 2, 'text-anchor': 'end', class: 'mk'});
      tx.textContent = outside + ' outside the plotted range'; gMark.appendChild(tx);
    }
  };
}

/* ---------------------------------------------------------------------------
   diagram() — a schematic figure, deliberately not a plot.

   panel() draws measurements. It hangs units on both axes, formats tick labels
   so they state their own positions, and marks points that carry values, and
   every one of those is right for a curve that came out of an instrument.

   Some figures argue about shape instead. "Here are two samples, and here are
   three different curves that pass through both of them" has nothing to read
   off an axis, because nothing here was measured and the vertical scale means
   only 'more' and 'less'. Putting that through panel() would print tick values
   on a picture that has none and invite a reader to measure a drawing.

   So a diagram carries axis lines without tick values, sits at about a third of
   the text column, and tiles: three in a row inside one <figure> is the shape
   these were built for. Styles key off svg.cgs, set here, so a diagram is
   styled wherever it appears.

   diagram(parent, {
     w, h,                        // viewBox, in its own units
     xRange, yRange,              // data coordinates mapped onto it
     title,                       // small heading inside the frame
     curves:  [{x, y, cls}],      // cls: trace (default) | alt | ghost
     points:  [{x, y, cls, r}],   // the samples, drawn as dots
     areas:   [{pts, cls}],       // a filled region: the panel, the sliver it misses
     drops:   [{x, y}],           // dashed line from a point down to the axis
     leads:   [{from: [x,y], to: [x,y], cls}],  // leader from a label to what it names
     notes:   [{x, y, text, dx, dy, anchor, cls}],   // or tex: 'f(x_{i+1})' in place of text
     axes,                        // false to suppress the L-shaped rule
     zero                         // draw a zero line, when the range spans it
   })
--------------------------------------------------------------------------- */
function diagram(parent, spec) {
  const {w = 300, h = 172, xRange, yRange, title = '', axes = true} = spec;
  const PADL = 10, PADR = 10, PADT = title ? 24 : 10, PADB = 16;
  const svg = svgEl('svg', {viewBox: `0 0 ${w} ${h}`, class: 'cgs', role: 'img'});
  if (spec.alt) svg.setAttribute('aria-label', spec.alt);
  parent.appendChild(svg);

  const [x0, x1] = xRange, [y0, y1] = yRange;
  const X = v => PADL + (v - x0) / (x1 - x0) * (w - PADL - PADR);
  const Y = v => h - PADB - (v - y0) / (y1 - y0) * (h - PADT - PADB);

  if (title) {
    const t = svgEl('text', {x: PADL, y: 13, class: 'cgs-title'});
    t.textContent = title;
    svg.appendChild(t);
  }
  if (axes) {
    const ax = svgEl('path', {class: 'axis', d:
      `M${PADL} ${PADT} L${PADL} ${h - PADB} L${w - PADR} ${h - PADB}`});
    svg.appendChild(ax);
  }
  /* a zero line, for the panels whose curves go negative. Without it "below
     zero" is a claim in the caption and nothing on the drawing. */
  if (spec.zero && y0 < 0 && y1 > 0)
    svg.appendChild(svgEl('line', {class: 'zeroline', x1: PADL, x2: w - PADR,
                                   y1: Y(0), y2: Y(0)}));
  for (const a of spec.areas || []) {
    let d = '';
    for (const q of a.pts) d += (d ? 'L' : 'M') + X(q.x).toFixed(2) + ' ' + Y(q.y).toFixed(2);
    svg.appendChild(svgEl('path', {class: a.cls || 'fill', d: d + 'Z'}));
  }
  for (const d of spec.drops || []) {
    const l = svgEl('line', {class: 'cast', x1: X(d.x), y1: Y(d.y),
                             x2: X(d.x), y2: h - PADB});
    svg.appendChild(l);
  }
  /* a lead with over: true is drawn after the curves, so a mark that lies along
     a curve (a tangent) sits on top of it and is not hidden by it */
  const lead = l => svg.appendChild(svgEl('line', {class: l.cls || 'lead',
    x1: X(l.from[0]), y1: Y(l.from[1]), x2: X(l.to[0]), y2: Y(l.to[1])}));
  for (const l of spec.leads || []) if (!l.over) lead(l);
  for (const c of spec.curves || []) {
    let d = '';
    for (let i = 0; i < c.x.length; i++)
      d += (i ? 'L' : 'M') + X(c.x[i]).toFixed(2) + ' ' + Y(c.y[i]).toFixed(2);
    svg.appendChild(svgEl('path', {class: c.cls || 'trace', d}));
  }
  for (const l of spec.leads || []) if (l.over) lead(l);
  for (const p of spec.points || [])
    svg.appendChild(svgEl('circle', {class: p.cls || 'dot', cx: X(p.x),
                                     cy: Y(p.y), r: p.r || 3.6}));
  for (const n of spec.notes || []) {
    if (n.tex !== undefined) {
      /* one <text> per line, so a subscript's shift cannot leak into the next */
      String(n.tex).split('\n').forEach((line, i) => {
        const t = svgEl('text', {x: X(n.x) + (n.dx || 0), y: Y(n.y) + (n.dy || 0) + i * 13.5,
                                 class: 'mk tex ' + (n.cls || '')});
        if (n.anchor) t.setAttribute('text-anchor', n.anchor);
        texInto(t, line);
        svg.appendChild(t);
      });
      continue;
    }
    const t = svgEl('text', {x: X(n.x) + (n.dx || 0), y: Y(n.y) + (n.dy || 0),
                             class: 'mk ' + (n.cls || '')});
    if (n.anchor) t.setAttribute('text-anchor', n.anchor);
    /* a note may be two short lines; the second is a tspan on the same anchor */
    String(n.text).split('\n').forEach((line, i) => {
      const s = svgEl('tspan', {x: X(n.x) + (n.dx || 0)});
      if (i) s.setAttribute('dy', '1.15em');
      s.textContent = line;
      t.appendChild(s);
    });
    svg.appendChild(t);
  }
  return svg;
}

/* texInto: set a short piece of math into an SVG <text> in KaTeX's own fonts,
   so a label on a figure matches the same symbol typeset beside it.

   It is not TeX. It knows exactly what a figure label needs: letters are
   italic (KaTeX_Math), digits, brackets and operators are upright (KaTeX_Main),
   '-' is a true minus, and _x or _{...} is a subscript, set smaller and
   dropped. The drop is done with dy on the subscript and undone on whatever
   follows, because baseline-shift is not honored by every browser. */
function texInto(t, src) {
  const SUB = 0.72, DROP = 0.22;            /* subscript size, and its drop in ems */
  let pending = 0;                          /* rise owed after a subscript, in ems */
  const put = (s, cls, sub) => {
    const ts = svgEl('tspan', {class: cls + (sub ? ' sub' : '')});
    ts.textContent = s;
    if (sub && !pending) { ts.setAttribute('dy', (DROP / SUB).toFixed(3) + 'em'); pending = DROP; }
    else if (!sub && pending) { ts.setAttribute('dy', (-pending).toFixed(3) + 'em'); pending = 0; }
    t.appendChild(ts);
  };
  const run = (s, sub) => {
    for (const m of s.matchAll(/[A-Za-z]+|[^A-Za-z]+/g)) {
      const piece = m[0].replace(/-/g, '\u2212');
      put(piece, /[A-Za-z]/.test(piece) ? 'mi' : 'mn', sub);
    }
  };
  let i = 0;
  while (i < src.length) {
    const u = src.indexOf('_', i);
    if (u < 0) { run(src.slice(i), false); break; }
    if (u > i) run(src.slice(i, u), false);
    let body, next;
    if (src[u + 1] === '{') { const c = src.indexOf('}', u); body = src.slice(u + 2, c); next = c + 1; }
    else { body = src[u + 1]; next = u + 2; }
    run(body, true);
    i = next;
  }
}

/* A row of diagrams inside one <figure>, so small multiples share a caption and
   a frame. Returns the host elements, in order, for diagram() to draw into. */
function diagramRow(figBody, n) {
  const row = document.createElement('div');
  row.className = 'figrow';
  const cells = [];
  for (let i = 0; i < n; i++) {
    const c = document.createElement('div');
    c.className = 'figcell';
    row.appendChild(c);
    cells.push(c);
  }
  figBody.appendChild(row);
  return cells;
}

/* ---------------------------------------------------------------------------
   makeDemo / mountDemo — the declarative path.

   Most demos are: a few controls, one or more stacked panels, a row of
   readouts. Those are written as a spec and mounted with mountDemo(). A page
   whose demo needs something the spec cannot express defines its own CgDemo
   class instead; both kinds coexist because this file only defines functions.

   spec = {
     setting, caption,
     controls: [{key, label, min, max, step, value, unit, dp}],
     segments: [{key, label, value, options: [{value, label}]}],
     buttons:  [{key, label}],           // compute() sees state.fired === key
     panels:   [{label, unit, xLabel, xUnit, xScale, height, xAxis, yClamp}],
     readouts: [{key, label}],
     init:     state => {...},           // once, before the first compute
     compute:  state => ({
                 panels: [{x, y, ghost, opts}],   // one per declared panel
                 readouts: {key: 'text'}
               })
   }
--------------------------------------------------------------------------- */
function makeDemo(host, spec) {
  const root = document.createElement('div');
  root.className = 'cgd';
  const ctl = [], seg = [], btn = [];
  for (const c of spec.controls || [])
    ctl.push(`<label>${c.label}
      <input type="range" data-c="${c.key}" min="${c.min}" max="${c.max}"
             step="${c.step ?? 'any'}" value="${c.value}">
      <span class="cgd-val" data-v="${c.key}"></span></label>`);
  for (const s of spec.segments || [])
    seg.push(`<label>${s.label} <span class="cgd-seg" data-s="${s.key}">` +
      s.options.map(o => `<button type="button" data-o="${o.value}"` +
        `${o.value === s.value ? ' aria-pressed="true"' : ''}>${o.label}</button>`).join('') +
      `</span></label>`);
  if ((spec.buttons || []).length)
    btn.push(`<span class="cgd-seg">` + spec.buttons.map(b =>
      `<button type="button" data-b="${b.key}">${b.label}</button>`).join('') + `</span>`);

  root.innerHTML =
    (spec.setting ? `<div class="cgd-setting">${spec.setting}</div>` : '') +
    `<div class="cgd-plots"></div>` +
    (ctl.length + seg.length + btn.length
      ? `<div class="cgd-controls">${ctl.join('')}${seg.join('')}${btn.join('')}</div>` : '') +
    ((spec.readouts || []).length
      ? `<div class="cgd-readouts">` + spec.readouts.map(r =>
          `<div><span class="k">${r.label}</span><span class="v" data-r="${r.key}"></span></div>`
        ).join('') + `</div>` : '') +
    (spec.caption ? `<div class="cgd-caption">${spec.caption}</div>` : '') +
    sourceBlock(spec.source);
  host.appendChild(root);

  const plotBox = root.querySelector('.cgd-plots');
  /* a panel declaring hist:true is a distribution, not a trace; the two
     primitives take different render arguments, handled below */
  const panels = (spec.panels || []).map(p =>
    p.hist ? histogram(plotBox, p) : panel(plotBox, p));
  const state = {};
  for (const c of spec.controls || []) state[c.key] = +c.value;
  for (const s of spec.segments || []) state[s.key] = s.value;
  state.fired = null;
  state.root = root;
  if (spec.init) spec.init(state);

  const render = () => {
    /* call with the spec as `this`, so a demo that loaded data in data()
       can reach it as this.<name> rather than through a module global */
    const out = spec.compute.call(spec, state) || {};
    (out.panels || []).forEach((pd, i) => {
      if (!panels[i] || !pd) return;
      if (spec.panels[i].hist) { panels[i](pd.values || [], pd.opts || {}); return; }
      panels[i](pd.x, pd.y, pd.ghost || null,
                pd.range || [pd.x[0], pd.x[pd.x.length - 1]], pd.opts || {});
    });
    for (const c of spec.controls || []) {
      const el = root.querySelector(`[data-v="${c.key}"]`);
      if (el) el.textContent = (c.fmt ? c.fmt(state[c.key])
        : state[c.key].toFixed(c.dp ?? 2)) + (c.unit ? ' ' + c.unit : '');
    }
    for (const k in (out.readouts || {})) {
      const el = root.querySelector(`[data-r="${k}"]`);
      if (el) el.textContent = out.readouts[k];
    }
    state.fired = null;
  };

  root.querySelectorAll('input[type=range]').forEach(el =>
    el.addEventListener('input', () => { state[el.dataset.c] = parseFloat(el.value); render(); }));
  root.querySelectorAll('[data-s]').forEach(box =>
    box.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const v = b.dataset.o;
      state[box.dataset.s] = isNaN(+v) || v === '' ? v : +v;
      [...box.children].forEach(x => x.setAttribute('aria-pressed', x === b));
      render();
    }));
  root.querySelectorAll('[data-b]').forEach(b =>
    b.addEventListener('click', () => { state.fired = b.dataset.b; render(); }));

  render();
  return {state, render, root};
}

/* Mount one spec, or a map of specs keyed by the element's `case` attribute.
   A `set` attribute ("key=value;key=value") overrides the starting value of the
   named controls or segments, so one case can open at a different setting on
   each slide that shows it. */
function mountDemo(specs) {
  class CgDemo extends HTMLElement {
    async connectedCallback() {
      if (this._done) return; this._done = true;
      let spec = typeof specs === 'function' ? specs : specs;
      if (spec && !spec.compute) {                 // a map of cases
        const key = this.getAttribute('case');
        spec = spec[key];
        if (!spec) { this.textContent = 'unknown demo case: ' + key; return; }
      }
      if (spec.data) spec = {...spec, ...(await spec.data())};
      const set = this.getAttribute('set');
      if (set) {
        const o = {};
        for (const kv of set.split(';')) {
          const [k, v] = kv.split('=').map(z => z.trim());
          if (k) o[k] = v;
        }
        spec = {...spec,
          controls: (spec.controls || []).map(c =>
            c.key in o ? {...c, value: +o[c.key]} : c),
          segments: (spec.segments || []).map(g =>
            g.key in o ? {...g, value: o[g.key]} : g)};
      }
      makeDemo(this, spec);
    }
  }
  customElements.define('cg-demo', CgDemo);
}

/* linspace, and a small seeded RNG so demo pages reproduce their own figures */
function linspace(a, b, n) {
  const x = new Float64Array(n);
  for (let i = 0; i < n; i++) x[i] = a + (b - a) * i / (n - 1);
  return x;
}
function sample(f, a, b, n) {
  const x = linspace(a, b, n), y = new Float64Array(n);
  for (let i = 0; i < n; i++) y[i] = f(x[i]);
  return {x, y};
}
function mulberry(seed) {           // deterministic uniform generator
  let t = seed >>> 0;
  return () => { t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
}
function gaussFrom(rand) {          // Box-Muller on a given uniform source
  let spare = null;
  return () => {
    if (spare !== null) { const v = spare; spare = null; return v; }
    let u = 0; while (u === 0) u = rand();
    const r = Math.sqrt(-2 * Math.log(u)), th = 2 * Math.PI * rand();
    spare = r * Math.sin(th);
    return r * Math.cos(th);
  };
}

/* ---------------------------------------------------------------------------
   SAE J211 CFC filter. Two-pole Butterworth with the coefficients the standard
   specifies; applied once it is causal and lags, applied forward then backward
   it is phaseless. Weeks 4 and beyond use both, and the difference between them
   is the subject of one of the pages.
--------------------------------------------------------------------------- */
function cfcOnce(x, cfc, T) {
  const wd = 2 * Math.PI * cfc * 2.0775;
  const wa = Math.tan(wd * T / 2);
  const den = 1 + Math.SQRT2 * wa + wa * wa;
  const a0 = wa * wa / den, a1 = 2 * a0, a2 = a0;
  const b1 = -2 * (wa * wa - 1) / den;
  const b2 = (-1 + Math.SQRT2 * wa - wa * wa) / den;
  const y = new Float64Array(x.length);
  y[0] = x[0]; y[1] = x[1];
  for (let i = 2; i < x.length; i++)
    y[i] = a0 * x[i] + a1 * x[i-1] + a2 * x[i-2] + b1 * y[i-1] + b2 * y[i-2];
  return y;
}
const reversed = x => { const y = new Float64Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = x[x.length - 1 - i]; return y; };
function cfc(x, klass, T) { return reversed(cfcOnce(reversed(cfcOnce(x, klass, T)), klass, T)); }

/* central, forward and backward differences on a uniform grid */
function differentiate(y, dt, kind = 'central') {
  const n = y.length, d = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    if (kind === 'forward')  d[i] = i < n - 1 ? (y[i+1] - y[i]) / dt : (y[i] - y[i-1]) / dt;
    else if (kind === 'backward') d[i] = i > 0 ? (y[i] - y[i-1]) / dt : (y[i+1] - y[i]) / dt;
    else d[i] = (i > 0 && i < n - 1) ? (y[i+1] - y[i-1]) / (2 * dt)
              : (i === 0 ? (y[1] - y[0]) / dt : (y[n-1] - y[n-2]) / dt);
  }
  return d;
}

/* a centered moving average of odd width w */
function movingAverage(y, w) {
  const n = y.length, half = (w - 1) >> 1, out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0, c = 0;
    for (let k = -half; k <= half; k++) {
      const j = i + k;
      if (j >= 0 && j < n) { s += y[j]; c++; }
    }
    out[i] = s / c;
  }
  return out;
}

/* ---------------------------------------------------------------------------
   Time stepping. One system definition per page, stepped by any of the rules.
   state is a plain array; deriv(t, s) returns the array of rates.
--------------------------------------------------------------------------- */
const STEPPERS = {
  euler: (f, t, s, h) => {
    const k1 = f(t, s);
    return s.map((v, i) => v + h * k1[i]);
  },
  heun: (f, t, s, h) => {                     // explicit trapezoid, order 2
    const k1 = f(t, s);
    const p = s.map((v, i) => v + h * k1[i]);
    const k2 = f(t + h, p);
    return s.map((v, i) => v + h / 2 * (k1[i] + k2[i]));
  },
  rk4: (f, t, s, h) => {
    const k1 = f(t, s);
    const k2 = f(t + h / 2, s.map((v, i) => v + h / 2 * k1[i]));
    const k3 = f(t + h / 2, s.map((v, i) => v + h / 2 * k2[i]));
    const k4 = f(t + h, s.map((v, i) => v + h * k3[i]));
    return s.map((v, i) => v + h / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
  },
  symplectic: (f, t, s, h) => {               // for [x, v] systems only
    const a = f(t, s)[1];
    const v = s[1] + h * a;
    return [s[0] + h * v, v];
  }
};

/* Integrate to time T, returning every state visited. Bails out if the state
   stops being finite or grows past `bound`, and says so, because a run that
   diverged is a different outcome from one that finished. */
function stepTo(f, s0, h, T, method = 'rk4', bound = 1e8) {
  const step = STEPPERS[method];
  const n = Math.max(1, Math.round(T / h));
  const ts = [0], ss = [s0.slice()];
  let s = s0.slice(), t = 0;
  for (let k = 0; k < n; k++) {
    s = step(f, t, s, h);
    t += h;
    if (!s.every(isFinite) || s.some(v => Math.abs(v) > bound))
      return {ts, ss, t, diverged: true};
    ts.push(t); ss.push(s.slice());
  }
  return {ts, ss, t, diverged: false};
}
const column = (ss, i) => Float64Array.from(ss, s => s[i]);


/* ---------------------------------------------------------------------------
   Source attribution. Every demo says where its numbers came from, in one of
   three kinds:

     measured    — a real recording, named, with the channel and test
     constructed — values generated so that the truth is known exactly
     mixed       — a constructed signal carrying real recorded noise

   The distinction matters to a reader deciding how much to believe a figure, and
   it is invisible from the plot. spec.source is rendered into the demo; pages
   use the same markup inline with <div class="source">.
--------------------------------------------------------------------------- */
function sourceBlock(src) {
  if (!src) return '';
  const kind = src.kind || 'measured';
  const tag = {measured: 'Measured', constructed: 'Constructed', mixed: 'Mixed'}[kind] || kind;
  return `<div class="source ${kind}"><span class="tag">${tag}</span><span>${src.text}</span></div>`;
}


/* ---------------------------------------------------------------------------
   REAL instrument noise, embedded so that any demo can use it synchronously.

   These are 625 consecutive samples from the pre-impact window of channel 093
   (left rear seat crossmember, longitudinal) of NHTSA test 10642, with their
   mean removed. During that window the vehicle is on the tow line at constant
   speed, so the true acceleration is zero and every value here is the
   instrument: its electrical noise, its mounting, the vehicle's own vibration.

   It is not Gaussian. Its excess kurtosis is +0.78, so it has heavier tails than
   the normal distribution every formula in weeks 3 and 9 assumes. That is the
   reason to prefer it to a generator.

   realNoise(n, sd) returns n values scaled to the requested standard deviation,
   cycling through the sequence if more than 625 are asked for.
--------------------------------------------------------------------------- */
const REAL_NOISE = [-0.132, -1.336, -0.734, 0.47, 1.072, -0.132, -0.132, 0.47, 0.47, 1.072, 0.47, 1.072, -0.132, 0.47, 0.47, -0.132, 1.072, -0.734, -0.132, 0.47, 0.47, 0.47, -0.734, -0.734, -1.336, -0.132, 0.47, 0.47, -0.132, -0.132, -0.132, 1.072, -0.132, -0.132, 0.47, 1.072, 0.47, 0.47, 0.47, 1.072, -0.132, -0.132, 0.47, 0.47, 0.47, 1.072, 1.072, 1.072, -0.132, -0.734, 0.47, -0.132, -0.132, 0.47, 0.47, 0.47, 1.674, 0.47, 1.072, 1.072, 1.674, 1.674, 1.072, 1.674, 1.674, 0.47, 1.072, 0.47, 0.47, -0.132, -0.132, -1.336, -0.132, -1.336, -1.336, -0.734, -0.132, 1.072, 1.674, 1.674, 1.674, 1.674, -0.132, -0.734, -1.336, -0.734, 2.879, 1.072, -0.132, -0.734, -0.132, -0.132, 1.072, 0.47, 0.47, 1.072, -1.938, -1.336, -0.132, -0.132, 0.47, 0.47, 0.47, 0.47, 0.47, 1.072, 1.072, 1.072, -0.132, 0.47, -1.336, -0.132, -0.132, 0.47, -0.132, -0.132, 0.47, -0.734, -0.734, -0.734, -0.734, -0.132, -0.734, -0.132, 0.47, 0.47, 0.47, 0.47, 1.072, 0.47, 0.47, 1.674, 1.072, 1.674, -1.938, -0.734, 1.072, 1.674, 1.072, 1.072, -0.734, 0.47, 1.072, 1.072, 0.47, -0.132, 1.072, 0.47, -0.132, 0.47, 0.47, 0.47, 1.072, 0.47, 0.47, 1.072, 1.072, 0.47, 0.47, 0.47, 0.47, -1.336, 0.47, -0.132, -1.336, -0.734, -1.938, -0.734, -1.336, -1.336, -0.734, -0.734, -1.336, -1.336, 0.47, -0.132, 1.072, 0.47, 1.072, 1.072, 0.47, 0.47, 0.47, -1.336, -2.541, -1.938, -1.336, -1.938, -1.336, -1.336, -0.734, -1.336, -0.734, -1.336, -0.734, -0.734, -1.336, 0.47, -0.132, -0.132, 1.072, 1.674, 1.674, 1.674, 2.879, 2.879, 2.879, 2.879, 1.674, 1.674, 1.072, -0.132, -0.132, -0.734, 1.072, -0.734, -0.132, -1.938, -3.143, -4.347, -4.949, -4.347, -4.949, -5.551, -3.143, -1.938, 1.072, 1.674, 2.879, 1.674, -0.132, -0.734, -1.336, -0.734, 1.674, 3.481, 2.277, 2.879, 3.481, 4.083, 1.072, 1.072, -0.734, -2.541, -3.745, -4.347, -4.347, -3.143, -2.541, 0.47, 2.277, 2.277, 2.277, 1.674, 1.674, 2.879, 1.674, 0.47, -0.132, -1.938, -1.938, -1.336, -0.734, 1.072, 0.47, 1.072, 0.47, -0.734, -1.938, -3.143, -4.949, -4.347, -3.745, -1.938, -0.132, 2.879, 5.287, 4.685, 4.685, 3.481, 3.481, 0.47, -0.734, -2.541, -2.541, -3.143, -3.745, -4.347, -1.938, 1.072, 1.674, 2.277, 0.47, -1.938, -4.347, -4.347, -4.949, -2.541, 0.47, 5.89, 7.696, 7.696, 5.89, 2.277, -1.938, -2.541, -2.541, 0.47, 0.47, -0.132, 1.674, -0.132, -3.143, -5.551, -1.938, -0.132, -0.734, 1.072, 1.674, -0.734, -1.336, -4.949, -3.745, -2.541, 1.674, 4.685, 4.083, 1.072, -1.938, -1.938, -0.734, 0.47, 1.072, -0.734, -3.143, -1.938, 0.47, 2.277, 1.674, 1.072, 1.072, 1.674, 0.47, -0.734, -1.336, 1.674, 2.277, 3.481, 3.481, 1.674, -1.336, -1.336, -1.336, -1.938, -1.336, -0.734, -1.938, -3.143, -4.949, -3.745, -1.938, 2.277, 5.287, 6.492, 1.072, -3.745, -6.756, -6.756, -3.745, -0.132, 1.674, 2.277, -0.132, -0.132, -0.734, 0.47, -1.336, -2.541, -3.143, -3.143, -2.541, -1.938, -0.734, -0.132, -0.132, -0.734, -2.541, -3.745, -0.734, 1.674, 2.879, 0.47, -3.143, -4.347, -1.336, 2.277, 5.287, 5.287, 4.685, 2.277, 0.47, -0.734, -0.132, 2.277, 2.879, 2.277, 2.879, -0.734, -4.347, -4.949, -3.143, 1.674, 7.094, 7.696, 5.89, 1.072, -3.143, -6.153, -3.143, -0.132, 4.685, 3.481, 1.072, -0.132, -1.336, -1.938, -3.143, -2.541, -4.949, -4.347, -4.347, -3.745, -2.541, -3.143, -1.938, -0.734, 0.47, -0.734, -1.938, -4.347, -2.541, 1.674, 2.879, 4.685, 5.287, 2.879, 1.674, 2.277, 0.47, -0.132, -0.132, -0.132, -0.132, 1.072, -0.132, 1.674, 0.47, 0.47, 1.072, 3.481, 2.277, 1.674, 0.47, -0.734, -0.132, -1.938, -1.938, -1.336, 0.47, 1.072, 1.072, -0.132, 1.072, 2.879, 3.481, 2.879, 3.481, -1.336, -1.938, -1.336, -1.336, -3.745, -4.347, -4.347, -3.143, -1.938, -0.734, 1.674, 2.879, 4.083, 3.481, 1.072, -1.938, -4.347, -2.541, 0.47, 3.481, 4.083, 2.879, 1.072, -0.132, 1.674, 2.277, 5.89, 3.481, -0.734, -3.745, -6.756, -4.949, -1.938, -0.132, 0.47, -1.336, -1.336, 0.47, 2.277, 2.277, 4.685, 4.685, 2.879, 0.47, -1.938, -2.541, -2.541, -0.734, 1.072, 4.685, 4.685, 2.277, 0.47, -1.938, -3.143, -4.949, -6.153, -7.358, -7.358, -6.153, -0.132, 2.879, 4.685, 4.685, 2.277, 0.47, -0.132, -0.734, 0.47, 1.674, 2.277, 1.674, -0.734, -2.541, -3.143, -2.541, -0.734, 0.47, 1.674, 2.277, 2.277, 1.674, -0.132, -0.734, -0.734, -0.734, 1.674, 4.685, 4.083, 4.083, 2.277, 0.47, 0.47, 2.277, 2.879, 3.481, 3.481, 1.674, -1.938, -5.551, -4.949, -4.347, -0.734, 0.47, -0.734, -1.938, -2.541, -1.938, 0.47, 1.072, -0.132, -0.132, -0.132, -0.132, 0.47, 1.674, -0.132, -1.938, -2.541, -2.541, -1.938, -1.336, -1.336, -0.734, 0.47, 0.47, -0.132, -1.336, -0.734, 0.47, 1.072, 1.072, -0.734, -1.336, -0.734, 1.072, 1.674, 1.072, 1.072, -0.734, 1.072, 4.083, 5.287, 2.277, 0.47, -3.143, -4.347, -3.143];
const REAL_NOISE_SD = 2.379064;   /* m/s^2, as recorded */
/* Consecutive samples of this record are NOT independent: the laboratory's
   2000 Hz anti-alias filter, at a 12500 Hz sample rate, leaves a lag-1
   correlation of +0.78. It falls to zero by lag 3.

   realNoise()    strides by 3, so the values behave like independent draws —
                  which is what every fitting and error-propagation formula in
                  this course assumes about its inputs.
   realNoiseRaw() returns consecutive samples, correlation intact, for the pages
                  where the correlation is the subject. */
const NOISE_STRIDE = 3;

/* Both return exactly the requested standard deviation. A short slice of a real
   sequence does not have the sd of the whole sequence — for n = 24 it can be
   several times off — so the slice is rescaled to what the caller asked for.
   The values, their shape and their correlation are the recording's; only the
   overall amplitude is set by the caller. */
function scaleTo(out, sd) {
  let m = 0;
  for (let i = 0; i < out.length; i++) m += out[i];
  m /= out.length;
  let v = 0;
  for (let i = 0; i < out.length; i++) v += (out[i] - m) * (out[i] - m);
  const s = Math.sqrt(v / Math.max(1, out.length - 1));
  const k = s > 0 ? sd / s : 0;
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - m) * k;
  return out;
}
function realNoise(n, sd = 1, offset = 0) {
  const out = new Float64Array(n);
  const o = ((offset % REAL_NOISE.length) + REAL_NOISE.length) % REAL_NOISE.length;
  for (let i = 0; i < n; i++)
    out[i] = REAL_NOISE[(o + i * NOISE_STRIDE) % REAL_NOISE.length];
  return scaleTo(out, sd);
}
function realNoiseRaw(n, sd = 1) {
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) out[i] = REAL_NOISE[i % REAL_NOISE.length];
  return scaleTo(out, sd);
}

/* Whiteboards: math worked out on a slide as if written by hand (the
   handwriting, the wipes, circles, strikes and moves), with presenter controls.
   Shared by every deck bundle; a deck's figures file registers its boards in
   CG_BOARDS by name, and any element with data-board="name" becomes one once
   the bundle has run. */
const CG_BOARDS = {};
/* A whiteboard is a list of beats. Each beat changes the board, with motion,
   or without it when `fast`, and both must end in the same state. Seeking
   resets the board and replays every beat before the target fast, so going
   back is always exact (the Player pattern from the TCSS 490 decks, cut down
   to the controls a presenter needs). A board plays from the start when its
   slide comes up and shows its finished state otherwise. Its HTML root has
   data-board="name"; every piece it moves has data-k. */
const WB_CSS = `
  .wbc{position:absolute; right:2vw; bottom:5.2vh; z-index:30; display:flex; align-items:center; gap:.3rem;
       font:600 .8rem/1 system-ui,sans-serif; color:#5A5550; background:rgba(255,255,255,.92);
       border:1px solid #e6e0d4; border-radius:999px; padding:.25rem .5rem}
  .wbc button{display:grid; place-items:center; width:1.9rem; height:1.9rem; border:0; border-radius:50%;
       background:transparent; color:#3f3b36; cursor:pointer; padding:0}
  .wbc button:hover{background:#f1ede4}
  .wbc button:focus-visible{outline:2px solid #5F7038; outline-offset:1px}
  .wbc button.pp{background:#5F7038; color:#fff}
  .wbc button.pp:hover{background:#4c5a2d}
  .wbc svg{width:.95rem; height:.95rem; fill:currentColor}
  .wbc .pp .ic-pause{display:none}
  .wbc.playing .pp .ic-play{display:none}
  .wbc.playing .pp .ic-pause{display:block}
  .wbc .cnt{min-width:3.6em; text-align:center; font-variant-numeric:tabular-nums}
  .wbc button.spd{width:auto; padding:0 .55rem; border-radius:999px; font:inherit; color:inherit}
  @media print{.wbc{display:none}}`;
const ICON = {
  first: '<svg viewBox="0 0 24 24"><path d="M6 5h2v14H6zM20 5v14L9 12z"/></svg>',
  prev: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  play: '<svg class="ic-play" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
  pause: '<svg class="ic-pause" viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'};
const WIPE = 'inset(-100% 100% -100% 0)', OPEN = 'inset(-100% -5% -100% 0)', GONE = 'inset(-100% -5% -100% 106%)';
const SPEEDS = [0.5, 0.75, 1, 1.5];

function whiteboard(root, def) {
  const sl = root.closest('.deck-slide'), E = {};
  root.querySelectorAll('[data-k]').forEach(e => { E[e.dataset.k] = e; });
  const rot = root.dataset.strike || '-24deg';
  let at = 0, playing = false, timer = 0, live = [], speed = 1;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* the pieces a beat is made of */
  const ink = k => (E[k].classList.contains('it') && E[k].querySelector('.ink')) || E[k];
  const anim = (el, kf, ms, opt) => { const a = el.animate(kf, Object.assign({duration: ms, easing: 'cubic-bezier(.35,.1,.65,.9)'}, opt || {}));
    a.playbackRate = speed; live.push(a); return a; };
  const h = {
    E,
    hide(...ks) { ks.forEach(k => { E[k].style.visibility = 'hidden'; ink(k).style.clipPath = WIPE; }); },
    write(k, ms, fast) { E[k].style.visibility = ''; ink(k).style.clipPath = OPEN;
      if (!fast) anim(ink(k), [{clipPath: WIPE}, {clipPath: OPEN}], ms); },
    erase(k, fast) { const el = ink(k); el.style.clipPath = GONE;
      if (!fast) anim(el, [{clipPath: OPEN, opacity: 1}, {clipPath: GONE, opacity: 0}], 650, {easing: 'ease-in'}); },
    ring(k, fast) { E[k].style.setProperty('--a', '360deg');
      if (!fast) anim(E[k], [{'--a': '0deg'}, {'--a': '360deg'}], 750, {easing: 'ease-in-out'}); },
    unring(...ks) { ks.forEach(k => E[k].style.setProperty('--a', '0deg')); },
    /* a piece can set its own slant with data-rot (a wide group of terms wants
       a shallow stroke, a single letter a steep one); its CSS must match */
    strike(k, fast) { E[k].classList.add('on');
      const r = E[k].dataset.rot || rot;
      if (!fast) anim(E[k], [{transform: `rotate(${r}) scaleX(0)`}, {transform: `rotate(${r}) scaleX(1)`}],
                      420, {pseudoElement: '::after', easing: 'ease-out'}); },
    unstrike(...ks) { ks.forEach(k => E[k].classList.remove('on')); },
    /* a canceled piece fades and then closes up, so what survives slides
       together into the next line. It must be a box (inline-block or a flex
       item); data-fold="y" closes it vertically instead, as for the bottom of
       a fraction that cancels away, bar and all */
    collapse(k, fast) { const el = E[k], y = el.dataset.fold === 'y', r = el.getBoundingClientRect();
      const gap = parseFloat(getComputedStyle(el.parentElement).columnGap) || 0;
      const from = y ? {height: r.height + 'px', borderTopWidth: getComputedStyle(el).borderTopWidth}
                     : {width: r.width + 'px', marginRight: '0px'};
      const to = y ? {height: '0px', borderTopWidth: '0px'} : {width: '0px', marginRight: -gap + 'px'};
      Object.assign(el.style, to, {opacity: 0});
      if (!fast) anim(el, [Object.assign({opacity: 1}, from), Object.assign({opacity: 0, offset: .4}, from),
                           Object.assign({opacity: 0}, to)], 1300, {easing: 'ease-in-out'}); },
    uncollapse(...ks) { ks.forEach(k => ['width', 'height', 'marginRight', 'borderTopWidth', 'opacity']
      .forEach(p => { E[k].style[p] = ''; })); },
    /* ink changes color (a term added in blue joins the line in black) */
    tint(k, c, fast) { const was = getComputedStyle(E[k]).color; E[k].style.color = c;
      if (!fast) anim(E[k], [{color: was}, {color: c}], 900, {easing: 'ease-in-out'}); },
    untint(...ks) { ks.forEach(k => { E[k].style.color = ''; }); },
    /* pieces of one flex line change places ({key: order}); every piece in the
       line glides to its new spot, and the named ones pass under the others */
    reorder(o, fast) { const sibs = [...E[Object.keys(o)[0]].parentElement.children];
      const was = sibs.map(e => e.getBoundingClientRect());
      Object.entries(o).forEach(([k, v]) => { E[k].style.order = v; });
      if (fast) return;
      sibs.forEach((e, i) => { const now = e.getBoundingClientRect(), dx = was[i].left - now.left, dy = was[i].top - now.top;
        if (!dx && !dy) return;
        const dip = e.dataset.k in o ? parseFloat(getComputedStyle(e).fontSize) * 1.5 : 0;
        anim(e, [{transform: `translate(${dx}px,${dy}px)`}, {transform: `translate(${dx / 2}px,${dy / 2 + dip}px)`},
                 {transform: 'none'}], 1100, {easing: 'ease-in-out'}); }); },
    unorder(...ks) { ks.forEach(k => { E[k].style.order = ''; }); },
    put(k, p) { E[k].style.left = p[0] + 'px'; E[k].style.top = p[1] + 'px'; },
    move(k, p, fast) { const from = [parseFloat(E[k].style.left), parseFloat(E[k].style.top)];
      h.put(k, p);
      if (!fast) anim(E[k], [{transform: `translate(${from[0] - p[0]}px,${from[1] - p[1]}px)`}, {transform: 'none'}],
                      950, {easing: 'cubic-bezier(.45,0,.25,1)'}); },
    pulse(k, fast) { if (!fast) anim(E[k], [{transform: 'scale(1)'}, {transform: 'scale(1.12)'}, {transform: 'scale(1)'}], 700); }
  };
  const beats = def.beats(h), n = beats.length;

  /* the controls, in the slide's bottom right corner */
  const bar = document.createElement('div');
  bar.className = 'wbc';
  bar.innerHTML = `<button type="button" data-a="first" aria-label="Start over">${ICON.first}</button>` +
    `<button type="button" data-a="prev" aria-label="Back one step">${ICON.prev}</button>` +
    `<button type="button" class="pp" data-a="pp" aria-label="Play or pause">${ICON.play}${ICON.pause}</button>` +
    `<button type="button" data-a="next" aria-label="Forward one step">${ICON.next}</button>` +
    `<span class="cnt"></span><button type="button" class="spd" data-a="spd" aria-label="Speed">1×</button>`;
  sl.appendChild(bar);
  const cnt = bar.querySelector('.cnt'), spd = bar.querySelector('.spd');
  const ui = () => { cnt.textContent = at + ' / ' + n; bar.classList.toggle('playing', playing);
    spd.textContent = speed + '×'; };

  function halt() { clearTimeout(timer); live.forEach(a => a.cancel()); live = []; }
  function seek(k) {
    halt(); if (def.layout) def.layout(h); def.reset(h);
    for (let i = 0; i < k; i++) beats[i].run(true);
    at = k; ui();
  }
  /* play the next beat with its motion; keep going if playing */
  function step() {
    if (at >= n) { playing = false; ui(); return; }
    const b = beats[at];
    /* a beat never starts on top of an unfinished one (a hidden or busy
       page can hold animations back while the timers keep running) */
    live.forEach(a => { if (a.playState !== 'finished') a.finish(); });
    live = [];
    b.run(false); at++; ui();
    timer = setTimeout(() => {
    /* the beat's time is up, so its motion ends even if the page held it back */
    live.forEach(a => { if (a.playState !== 'finished') a.finish(); });
    if (playing) step(); else ui();
  }, b.d / speed);
  }
  function play() { if (at >= n) seek(0); playing = true; ui(); step(); }
  function pause() { playing = false; seek(at); }
  let touched = false;
  bar.addEventListener('click', e => {
    const a = e.target.closest('button'); if (!a) return;
    e.stopPropagation(); touched = true;
    switch (a.dataset.a) {
      case 'first': playing = false; seek(0); play(); break;
      case 'prev': playing = false; seek(Math.max(0, at - 1)); break;
      case 'pp': playing ? pause() : play(); break;
      case 'next': playing = false; if (at < n) { seek(at); step(); } break;
      case 'spd': speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
        live.forEach(x => { x.playbackRate = speed; }); ui(); break;
    }
  });

  let wasOn = false;
  const enter = () => { playing = false; if (still) { seek(n); return; } seek(0); play(); };
  const leave = () => { playing = false; seek(n); };
  new MutationObserver(() => {
    const on = sl.classList.contains('on');
    if (on && !wasOn) enter(); else if (!on && wasOn) leave();
    wasOn = on;
  }).observe(sl, {attributes: true, attributeFilter: ['class']});
  /* after the fit script and the handwriting font have settled */
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => setTimeout(() => {
    if (touched) return;
    wasOn = sl.classList.contains('on'); wasOn ? enter() : seek(n);
  }, 250));
  addEventListener('resize', () => setTimeout(() => { playing = false; seek(at); }, 300));
}


/* mount after the rest of the bundle (the deck's figures file registers its
   boards below this file) */
setTimeout(() => {
  const roots = document.querySelectorAll('[data-board]');
  if (!roots.length) return;
  const css = document.createElement('style');
  css.textContent = WB_CSS;
  document.head.appendChild(css);
  roots.forEach(root => {
    const make = CG_BOARDS[root.dataset.board];
    if (!make) return;
    try { whiteboard(root, make(root)); } catch (e) { console.error('whiteboard ' + root.dataset.board + ':', e); }
  });
}, 0);

(() => {
const mountDemo = () => {};
/* Resampling the week's ball, example shot 1144 of data/example/train.json,
   cut to a short record the way assignment 8 cuts its training arcs: the 7
   frames after the hand's last upward push (frames 11 to 17, 0.04 to 0.28 s
   after the release at frame 10 that the week 9 decks count from). The
   pipeline is assignment 8's: lines across the floor, a parabola in height
   with g held at 9.81 (or fitted, to show what holding it does), the falling
   crossing of rim height, and the crossing split into how far past the hoop
   center it lands (along the line from the first fitted frame to the hoop)
   and how far to the right of that line. Each draw adds the tracker's noise
   from the file header to every coordinate of every fitted frame and runs the
   whole pipeline again (the shortcut, which gives the same refit as adding
   the noise to the fitted curve, see onFit). The 90% interval leaves out the lowest and highest 5%
   of the answers, as assignment 8's program does. The deck (lecture 27) uses
   these same functions, so the page and the deck resample alike. */

const G = 9.81, RIM = 3.048, K = 0.016;       // K per meter, week 9's drag
const CLEAN = 0.109, OUT = 0.348;             // hoop radius minus and plus the ball's, m
const NSHORT = 7;                             // frames in a short record after the last push
const SEED = 1144;

function polyfit(xs, ys, deg) {
  const n = deg + 1;
  const A = Array.from({length: n}, (_, i) => {
    const row = new Float64Array(n + 1);
    for (let j = 0; j < n; j++) { let q = 0; for (let k = 0; k < xs.length; k++) q += Math.pow(xs[k], i + j); row[j] = q; }
    let q = 0; for (let k = 0; k < xs.length; k++) q += ys[k] * Math.pow(xs[k], i);
    row[n] = q; return row;
  });
  for (let k = 0; k < n; k++) {
    let p = k;
    for (let i = k + 1; i < n; i++) if (Math.abs(A[i][k]) > Math.abs(A[p][k])) p = i;
    [A[k], A[p]] = [A[p], A[k]];
    if (Math.abs(A[k][k]) < 1e-300) return null;
    for (let i = 0; i < n; i++) {
      if (i === k) continue;
      const f = A[i][k] / A[k][k];
      for (let c = k; c <= n; c++) A[i][c] -= f * A[k][c];
    }
  }
  return Array.from({length: n}, (_, i) => A[i][n] / A[i][i]);   // c0, c1, c2
}

/* least-squares intercept and slope */
function line(T, Y) {
  const n = T.length;
  let st = 0, sy = 0, stt = 0, sty = 0;
  for (let i = 0; i < n; i++) { st += T[i]; sy += Y[i]; stt += T[i] * T[i]; sty += T[i] * Y[i]; }
  const b = (n * sty - st * sy) / (n * stt - st * st);
  return [(sy - b * st) / n, b];
}

/* assignment 8's last push: the last frame before the top where a parabola
   through the 9 frames centered on it curves upward */
function lastPush(t, z) {
  const top = z.indexOf(Math.max(...z));
  let last = 4;
  for (let i = 4; i < Math.min(top, t.length - 4); i++) {
    const c = polyfit(t.slice(i - 4, i + 5).map(v => v - t[i]), z.slice(i - 4, i + 5), 2);
    if (c && c[2] > 0) last = i;
  }
  return last;
}

/* the week 9 decks' release, which sets the clock: back from the top while
   the vertical speed (a centered difference over four frames) still rises */
function releaseFrame(t, z) {
  const vz = z.map((_, i) => i >= 2 && i < z.length - 2 ? (z[i + 2] - z[i - 2]) / (t[i + 2] - t[i - 2]) : NaN);
  let i = z.indexOf(Math.max(...z));
  while (i > 3 && (vz[i - 1] > vz[i] || vz[i - 2] > vz[i])) i--;
  return i;
}

/* the fit of a set of frames, as functions of u, seconds from the first */
function fitFrames(U, X, Y, Z, fitG) {
  const cx = line(U, X), cy = line(U, Y);
  let cz;
  if (fitG) { cz = polyfit(U, Z, 2); if (!cz) return null; }
  else { const b = line(U, Z.map((z, i) => z + 0.5 * G * U[i] * U[i])); cz = [b[0], b[1], -G / 2]; }
  return {cx, cy, cz, at: u => [cx[0] + cx[1] * u, cy[0] + cy[1] * u, cz[0] + cz[1] * u + cz[2] * u * u]};
}

/* the fitted curve read at the frame times: the frames a tracker with no
   noise would have recorded, if the fit were the ball's true path. The page
   and deck teach resampling as noise added to these points. resample() below
   adds the same noise to the recorded frames instead, which gives the same
   refit draw for draw, because every fit here is least squares and so linear
   in the frames: the refit is the fit of the frames plus a fit of the noise
   alone, which with g held is a straight line in each coordinate. */
function onFit(rec, X, Y, Z, fitG) {
  const f = fitFrames(rec.U, X, Y, Z, fitG), p = rec.U.map(u => f.at(u));
  return {X: p.map(q => q[0]), Y: p.map(q => q[1]), Z: p.map(q => q[2])};
}

/* the pipeline: fit, then the falling crossing of rim height. Returns u at
   the crossing and the point there, or null when the fitted curve never
   comes back down through the rim (it opens upward or peaks below it) */
function crossing(U, X, Y, Z, fitG) {
  const f = fitFrames(U, X, Y, Z, fitG);
  if (!f) return null;
  const [c0, c1, c2] = f.cz;
  if (!(c2 < 0)) return null;
  const disc = c1 * c1 - 4 * c2 * (c0 - RIM);
  if (disc < 0) return null;
  const u = (-c1 - Math.sqrt(disc)) / (2 * c2);   // with c2 < 0, the later root
  const p = f.at(u);
  return {u, x: p[0], y: p[1]};
}

/* week 9's flight with drag from the same fit: the state read at the middle
   of the fitted frames, stepped by RK4 in 5 ms steps until the height comes
   down through the rim */
const dragRate = (t, s) => {
  const sp = Math.hypot(s[3], s[4], s[5]);
  return [s[3], s[4], s[5], -K * sp * s[3], -K * sp * s[4], -G - K * sp * s[5]];
};
function dragCrossing(U, X, Y, Z) {
  const f = fitFrames(U, X, Y, Z, false);
  const um = U.reduce((p, q) => p + q, 0) / U.length;
  const p = f.at(um);
  let s = [p[0], p[1], p[2], f.cx[1], f.cy[1], f.cz[1] + 2 * f.cz[2] * um], u = um;
  const h = 0.005;
  for (let k = 0; k < 2000; k++) {
    const nx = STEPPERS.rk4(dragRate, u, s, h);
    if (nx[5] < 0 && nx[2] < RIM) {
      const q = (s[2] - RIM) / (s[2] - nx[2]);
      return {u: u + q * h, x: s[0] + q * (nx[0] - s[0]), y: s[1] + q * (nx[1] - s[1])};
    }
    s = nx; u += h;
  }
  return null;
}

/* a crossing point as [past, right]: meters past the hoop center along the
   line from (x0, y0) to the hoop, and meters to the right of that line as the
   shooter sees it */
function split(xc, yc, x0, y0, hx, hy) {
  let ux = hx - x0, uy = hy - y0;
  const n = Math.hypot(ux, uy); ux /= n; uy /= n;
  const dx = xc - hx, dy = yc - hy;
  return [dx * ux + dy * uy, uy * dx - ux * dy];
}

/* the shot, its clock, its short record and where the tracked ball came
   down through the rim (straight between the frames either side, page 19) */
function shortRecord(shot, nAfter = NSHORT) {
  const rel = releaseFrame(shot.t, shot.z), lp = lastPush(shot.t, shot.z);
  const first = lp + 1, end = first + nAfter;
  const T = shot.t.map(v => v - shot.t[rel]);
  const pick = arr => arr.slice(first, end);
  const top = shot.z.indexOf(Math.max(...shot.z));
  let ic = top; while (shot.z[ic] >= RIM) ic++;
  const q = (shot.z[ic - 1] - RIM) / (shot.z[ic - 1] - shot.z[ic]);
  const lerp = arr => arr[ic - 1] + q * (arr[ic] - arr[ic - 1]);
  const x0 = shot.x[first], y0 = shot.y[first], hx = shot.hoop_x, hy = shot.hoop_y;
  const tracked = {t: lerp(T), x: lerp(shot.x), y: lerp(shot.y)};
  tracked.pr = split(tracked.x, tracked.y, x0, y0, hx, hy);
  return {shot, rel, lp, first, end, T, t0: T[first], tFr: pick(T), U: pick(T).map(v => v - T[first]),
          X: pick(shot.x), Y: pick(shot.y), Z: pick(shot.z), x0, y0, hx, hy, tracked};
}

/* one answer from a set of frames, as the report gives it */
function answer(rec, X, Y, Z, mode) {
  const c = mode === 'drag' ? dragCrossing(rec.U, X, Y, Z) : crossing(rec.U, X, Y, Z, mode === 'fitg');
  if (!c) return null;
  const [past, right] = split(c.x, c.y, rec.x0, rec.y0, rec.hx, rec.hy);
  return {t: rec.t0 + c.u, x: c.x, y: c.y, past, right, dist: Math.hypot(c.x - rec.hx, c.y - rec.hy)};
}

/* n draws: each adds the tracker's noise to every coordinate of every frame
   and runs the whole pipeline again. One fixed stream, so more draws extend
   the run and never replace it. Answers that never come down are null. */
function resample(rec, noise, n, mode, seed = SEED) {
  const g = gaussFrom(mulberry(seed)), out = [];
  for (let b = 0; b < n; b++) {
    const Z = rec.Z.map(v => v + noise.vertical_m * g()),
          X = rec.X.map(v => v + noise.horizontal_m * g()),
          Y = rec.Y.map(v => v + noise.horizontal_m * g());
    out.push({X, Y, Z, a: answer(rec, X, Y, Z, mode)});
  }
  return out;
}

/* the interval at a level: sort, leave out the lowest and highest share */
function interval(vals, level) {
  const s = [...vals].sort((p, q) => p - q), n = s.length;
  const leave = Math.round(n * (1 - level) / 2);
  return {lo: s[leave], hi: s[n - 1 - leave], med: s[Math.floor((n - 1) / 2)], leave, n, sorted: s};
}

const LEVELS = [0.5, 0.68, 0.9, 0.95, 0.99];
const KSIG = {0.5: 0.674, 0.68: 1.000, 0.9: 1.645, 0.95: 1.960, 0.99: 2.576};
const QTY = {
  past: {get: a => a.past, label: 'past the hoop center', short: 'past the center'},
  right: {get: a => a.right, label: 'right of the line to the hoop', short: 'to the right'},
  dist: {get: a => a.dist, label: 'distance from the hoop center', short: 'from the center'}
};

if (typeof document !== 'undefined') {
  const loadShot = async () => {
    const d = await (await fetch('data/example/train.json')).json();
    const shot = d.shots.find(s => s.id === 1144);
    return {rec: shortRecord(shot), noise: d.header.tracking_noise};
  };
  const cm = v => (100 * v).toFixed(0).replace('-', '−') + ' cm';
  const SRC = {kind: 'measured', text: 'Example shot 1144 (example pack, <code>train.json</code>), SportVU optical tracking, 2015&ndash;16 NBA season, 25&nbsp;Hz, in meters. The noise added is the tracker&rsquo;s own, from the header of the shots file: 3.07&nbsp;cm vertical and 2.84&nbsp;cm horizontal per frame.'};

  mountDemo({
    resample: {
      async data() {
        const L = await loadShot();
        /* every draw once, for each way of fitting; the slider reads the first n */
        L.runs = {held: resample(L.rec, L.noise, 1500, 'held'), fitg: resample(L.rec, L.noise, 1500, 'fitg')};
        return L;
      },
      setting: 'Ball 1144, cut to its first 7 frames after the hand&rsquo;s last push, 0.04 to 0.28&nbsp;s ' +
               'after release. Each draw takes the fit of those frames as the ball&rsquo;s path, scatters ' +
               'a new set of frames about it by the tracker&rsquo;s noise, fits them again, and finds where ' +
               'that fit comes down through rim height.',
      source: SRC,
      caption: 'The shaded band is the interval at the chosen level, read off the draws so far. ' +
               'The marked line is where the tracked ball actually came down. Raise the draws and ' +
               'watch the band stop moving.',
      controls: [{key: 'n', label: 'draws', min: 20, max: 1500, step: 20, value: 1000, dp: 0},
                 {key: 'lvl', label: 'level', min: 0, max: 4, step: 1, value: 2, dp: 0,
                  fmt: v => Math.round(100 * LEVELS[Math.round(v)]) + '%'}],
      segments: [{key: 'q', label: 'answer', value: 'past', options: [
                   {value: 'past', label: 'Past the center'}, {value: 'right', label: 'To the right'},
                   {value: 'dist', label: 'From the center'}]},
                 {key: 'g', label: 'gravity', value: 'held', options: [
                   {value: 'held', label: 'Held at 9.81'}, {value: 'fitg', label: 'Fitted'}]}],
      panels: [{hist: true, label: 'number of draws', unit: '', height: 250,
                xLabel: 'where the draw comes down', xUnit: 'cm', nbins: 54}],
      readouts: [
        {key: 'base', label: 'from the frames as recorded'},
        {key: 'band', label: 'interval'},
        {key: 'w', label: 'width'},
        {key: 'none', label: 'never came down'},
        {key: 'seen', label: 'tracked ball'}
      ],
      compute(s) {
        const Q = QTY[s.q], lvl = LEVELS[Math.round(s.lvl)];
        const runs = this.runs[s.g].slice(0, Math.round(s.n));
        const vals = runs.filter(r => r.a).map(r => 100 * Q.get(r.a));
        const base = answer(this.rec, this.rec.X, this.rec.Y, this.rec.Z, s.g);
        const tr = this.rec.tracked;
        const seen = s.q === 'past' ? tr.pr[0] : s.q === 'right' ? tr.pr[1] : Math.hypot(tr.x - this.rec.hx, tr.y - this.rec.hy);
        const iv = interval(vals, lvl);
        const lo = iv.lo, hi = iv.hi;
        return {
          panels: [{values: vals, opts: {band: [lo, hi], bandCls: 'pctband', truth: Math.round(100 * seen),
                    truthLabel: 'tracked', range: [iv.sorted[Math.floor(0.01 * iv.n)], iv.sorted[Math.ceil(0.99 * (iv.n - 1))]]}}],
          readouts: {
            base: base ? cm(Q.get(base)) + ' ' + Q.short : 'never comes down',
            band: lo.toFixed(0).replace('-', '−') + ' to ' + hi.toFixed(0).replace('-', '−') + ' cm, ' +
                  Math.round(100 * lvl) + '% of ' + vals.length.toLocaleString('en-US'),
            w: (hi - lo).toFixed(0) + ' cm',
            none: (runs.length - vals.length) + ' of ' + runs.length,
            seen: cm(seen) + ', ' + (100 * seen >= lo && 100 * seen <= hi ? 'inside' : 'outside') + ' the interval'
          }
        };
      }
    },

    /* the optional block: the same draws read under the two conventions */
    interval: {
      async data() {
        const L = await loadShot();
        L.runs = {held: resample(L.rec, L.noise, 1000, 'held'), fitg: resample(L.rec, L.noise, 1000, 'fitg')};
        return L;
      },
      setting: 'The thousand draws from the demo above, held fixed. The controls change only how the ' +
               'interval is read off them.',
      source: SRC,
      caption: 'The shaded band is the interval as reported. Switch conventions at a fixed level: the ' +
               'same draws, the same level, two different intervals.',
      segments: [{key: 'conv', label: 'convention', value: 'pct', options: [
                   {value: 'pct', label: 'Percentiles'}, {value: 'sd', label: 'Mean ± kσ'}]},
                 {key: 'g', label: 'gravity', value: 'fitg', options: [
                   {value: 'held', label: 'Held at 9.81'}, {value: 'fitg', label: 'Fitted'}]}],
      controls: [{key: 'lvl', label: 'level', min: 0, max: 4, step: 1, value: 2, dp: 0,
                  fmt: v => Math.round(100 * LEVELS[Math.round(v)]) + '%'}],
      panels: [{hist: true, label: 'number of draws', unit: '', height: 250,
                xLabel: 'distance from the hoop center', xUnit: 'cm', nbins: 54}],
      readouts: [
        {key: 'band', label: 'interval'},
        {key: 'other', label: 'the other convention gives'},
        {key: 'cov', label: 'draws actually inside'}
      ],
      compute(s) {
        const lvl = LEVELS[Math.round(s.lvl)], kk = KSIG[lvl];
        const vals = this.runs[s.g].filter(r => r.a).map(r => 100 * r.a.dist);
        const n = vals.length, iv = interval(vals, lvl);
        const mean = vals.reduce((p, v) => p + v, 0) / n;
        let sq = 0; for (const v of vals) sq += (v - mean) ** 2;
        const sd = Math.sqrt(sq / (n - 1));
        const sLo = mean - kk * sd, sHi = mean + kk * sd;
        const pct = s.conv === 'pct';
        const lo = pct ? iv.lo : sLo, hi = pct ? iv.hi : sHi;
        let inside = 0; for (const v of vals) if (v >= lo && v <= hi) inside++;
        const c = v => v.toFixed(0).replace('-', '−') + ' cm';
        return {
          panels: [{values: vals, opts: {band: [Math.max(lo, 0), hi], bandCls: 'pctband',
                    range: [0, iv.sorted[Math.ceil(0.97 * (n - 1))]]}}],
          readouts: {
            band: c(lo) + ' to ' + c(hi) + (pct ? ', by percentiles' : ', mean ± ' + kk + 'σ'),
            other: pct ? c(sLo) + ' to ' + c(sHi) : c(iv.lo) + ' to ' + c(iv.hi),
            cov: (100 * inside / n).toFixed(1) + '% of ' + n.toLocaleString('en-US')
          }
        };
      }
    }
  });
}

/* Lecture 27's own figures, on the week's ball, example shot 1144 of
   data/example/train.json, cut to a short record: the 7 frames after the
   hand's last push, 0.04 to 0.28 s after release. Everything is computed by
   the notes page's demo module (shortRecord, resample, answer, interval,
   fitFrames), with the same seed, so the deck, the page and its demo give the
   same numbers.
   The hoop from above is drawn first in court axes, the tracker's own: x along
   the court to the right, y across it up the page, both measured from the
   hoop's center. From lec27-turn on it is drawn in the shot's own axes: up is
   past the center (long), along the line from the first fitted frame to the
   hoop, and right is to the right of that line as the shooter sees it.
   lec27-problem: each frame's offset from the fit; side view of the 7 frames and the parabola; its crossing (court axes).
   lec27-wobble:  five sets of frames with new noise on the fitted parabola, and how far each answer moves (animated).
   lec27-normal:  the normal spread in standard deviations, the 1 and 2 standard deviation bands (animated).
   lec27-one:     one resample, shifts about the fitted parabola, refit, crossing (animated).
   lec27-cloud:   the 1000 crossings building, court axes, with the middle-90% box settling (animated).
   lec27-shortcut: the same shifts on the fitted parabola and on the recorded frames give one refit (animated).
   The deck teaches the shifts as added to the fitted parabola read at the
   frame times (onFit). resample() adds them to the recorded frames, which
   gives the same refit draw for draw, so every crossing here is the same
   either way; only where the shifted frames are drawn differs.
   lec27-sortx:   the 1000 x offsets sorted, tails left out, the interval at three levels (animated).
   lec27-xy:      the 90% intervals in x and in y over the cloud, and as error bars.
   lec27-box:     the box the two intervals make, and what falls outside it.
   lec27-turn:    the court from above with the line to the hoop and the shot's axes.
   lec27-rotate:  the cloud turned from court axes to the shot's axes (animated).
   lec27-tracked: the cloud and its 90% intervals in court axes and shot axes, with their widths.
   lec27-models:  three clouds from the same frames: g fitted, g held, drag.
   lec27-report:  the reported value and interval against the draws.
   Hosts are found by data-fig. An animation plays when its slide comes on and
   has a Replay button, as lecture 24's do. */
(() => {
  const FIGS = ['lec27-problem', 'lec27-wobble', 'lec27-normal', 'lec27-one', 'lec27-cloud',
                'lec27-shortcut', 'lec27-sortx', 'lec27-xy', 'lec27-box', 'lec27-turn', 'lec27-rotate',
                'lec27-tracked', 'lec27-models', 'lec27-report'];
  const hosts = f => document.querySelectorAll('[data-fig="' + f + '"] .fig-body');
  if (!FIGS.some(f => hosts(f).length)) return;

  const axis = (xr, yr, xt, yt, xl, yl, fx = v => String(v), fy = v => String(v)) => [
    ...xt.map(v => ({x: v, y: yr[0], dy: 13, anchor: 'middle', text: fx(v)})),
    ...yt.map(v => ({x: xr[0], y: v, dx: 4, dy: 4, anchor: 'start', text: fy(v)})),
    {x: xr[1], y: yr[0], dy: -5, anchor: 'end', text: xl},
    {x: xr[0], y: yr[1], dx: 4, dy: 10, anchor: 'start', text: yl}];

  /* draw(k) redraws the figure at stage k of n; the still state is stage n */
  const animate = (host, n, draw, ms) => {
    draw(n);
    const slide = host.closest('.deck-slide'), fig = host.closest('figure');
    if (!slide || !fig) return;
    let timer = null;
    const play = () => {
      clearTimeout(timer);
      let k = 0;
      const step = () => { draw(k); if (k++ < n) timer = setTimeout(step, typeof ms === 'function' ? ms(k) : ms); };
      step();
    };
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'anim-replay'; btn.textContent = 'Replay';
    btn.addEventListener('click', play);
    fig.after(btn);
    let was = slide.classList.contains('on');
    if (was) play();
    new MutationObserver(() => {
      const on = slide.classList.contains('on');
      if (on && !was) play();
      if (!on) clearTimeout(timer);
      was = on;
    }).observe(slide, {attributes: true, attributeFilter: ['class']});
  };
  const clear = host => { host.textContent = ''; return host; };
  const m = v => v.toFixed(2).replace('-', '−');
  const cmv = v => (100 * v).toFixed(0).replace('-', '−');
  /* an arrowhead on every line of one class */
  const arrows = (svg, cls, color) => {
    const id = 'l27a-' + cls + '-' + Math.random().toString(36).slice(2, 7);
    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    defs.innerHTML = '<marker id="' + id + '" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="' + color + '"/></marker>';
    svg.prepend(defs);
    svg.querySelectorAll('line.' + cls).forEach(l => l.setAttribute('marker-end', 'url(#' + id + ')'));
  };
  const disk = (rad, x0 = 0, n = 90) => Array.from({length: n}, (_, j) =>
    ({x: x0 + rad * Math.cos(2 * Math.PI * j / n), y: rad * Math.sin(2 * Math.PI * j / n)}));
  const ring = Array.from({length: 121}, (_, j) => 2 * Math.PI * j / 120);
  const hoopAt = (x0 = 0) => ({
    areas: [{pts: disk(OUT, x0), cls: 'tri'}, {pts: disk(CLEAN, x0), cls: 'pos'}],
    curve: {x: ring.map(q => x0 + 0.2286 * Math.cos(q)), y: ring.map(q => 0.2286 * Math.sin(q)), cls: 'rim'}});
  const hoop = () => { const h = hoopAt(0); return {areas: h.areas, curves: [h.curve]}; };
  const band = (lo, hi, x0, x1, cls = 'band') => ({pts: [{x: x0, y: lo}, {x: x1, y: lo}, {x: x1, y: hi}, {x: x0, y: hi}], cls});
  const vband = (lo, hi, y0, y1, cls = 'band') => ({pts: [{x: lo, y: y0}, {x: hi, y: y0}, {x: hi, y: y1}, {x: lo, y: y1}], cls});
  /* a histogram as filled bars, its bins inside [lo, hi] in a second class */
  const bars = (vals, x0, x1, nb, bnd, scale) => {
    const w = (x1 - x0) / nb, c = new Array(nb).fill(0);
    for (const v of vals) { const k = Math.floor((v - x0) / w); if (k >= 0 && k < nb) c[k]++; }
    return c.map((n, k) => {
      const a = x0 + k * w, b = a + w * 0.92, mid = a + w / 2;
      const inb = bnd && mid >= bnd[0] && mid <= bnd[1];
      return {pts: [{x: a, y: 0}, {x: b, y: 0}, {x: b, y: n * scale}, {x: a, y: n * scale}], cls: inb ? 'barin' : 'bar'};
    }).filter((_, k) => c[k]);
  };

  fetch('data/example/train.json').then(r => r.json()).then(d => {
    const shot = d.shots.find(s => s.id === 1144), rec = shortRecord(shot), noise = d.header.tracking_noise;
    const held = resample(rec, noise, 1000, 'held'), base = answer(rec, rec.X, rec.Y, rec.Z, 'held');
    const tr = rec.tracked, tP = tr.pr[0], tR = tr.pr[1];
    /* court offsets from the hoop center, and the shot's axes */
    const cx = a => a.x - rec.hx, cy = a => a.y - rec.hy;
    const tX = tr.x - rec.hx, tY = tr.y - rec.hy;
    const pastH = held.map(r => r.a.past), ivH = interval(pastH, 0.9), ivR = interval(held.map(r => r.a.right), 0.9);
    const xH = held.map(r => cx(r.a)), yH = held.map(r => cy(r.a));
    const ivX = interval(xH, 0.9), ivY = interval(yH, 0.9);
    const top = shot.z.indexOf(Math.max(...shot.z));
    let ic = top; while (shot.z[ic] >= RIM) ic++;
    /* the side view: height against distance toward the hoop, along the line
       from the first fitted frame to the hoop */
    const ux0 = rec.hx - rec.x0, uy0 = rec.hy - rec.y0, sH = Math.hypot(ux0, uy0), ux = ux0 / sH, uy = uy0 / sH;
    const along = (x, y) => (x - rec.x0) * ux + (y - rec.y0) * uy;
    const xrS = [-0.5, sH + 1.45], yrS = [2.75, 4.95];
    const sidePts = (r = 2.6) => {
      const p = [];
      for (let i = rec.rel; i <= ic; i++)
        p.push({x: along(shot.x[i], shot.y[i]), y: shot.z[i], r, cls: i >= rec.first && i < rec.end ? 'fr7' : 'frl'});
      return p;
    };
    const arc = (X, Y, Z, cls) => {
      const f = fitFrames(rec.U, X, Y, Z, false), c = crossing(rec.U, X, Y, Z, false);
      const x = [], y = [];
      for (let k = 0; k <= 80; k++) { const p = f.at(c.u * k / 80); x.push(along(p[0], p[1])); y.push(p[2]); }
      return {x, y, cls};
    };
    /* the fitted parabola at the frame times, and a resample's frames as the
       deck teaches them: those points plus the resample's own shifts */
    const fit0 = onFit(rec, rec.X, rec.Y, rec.Z, false);
    const simFrames = r => ({X: fit0.X.map((v, j) => v + r.X[j] - rec.X[j]), Y: fit0.Y.map((v, j) => v + r.Y[j] - rec.Y[j]),
                             Z: fit0.Z.map((v, j) => v + r.Z[j] - rec.Z[j])});
    const onArcPts = (r = 2.2) => fit0.Z.map((z, j) => ({x: along(fit0.X[j], fit0.Y[j]), y: z, r, cls: 'fr7'}));
    /* height against time after release: each frame keeps its own time, so
       new noise moves a frame's height straight up or down (the floor noise
       does not show in this view) */
    const xrT = [-0.06, 1.36];
    const arcT = (X, Y, Z, cls) => {
      const f = fitFrames(rec.U, X, Y, Z, false), c = crossing(rec.U, X, Y, Z, false);
      const x = [], y = [];
      for (let k = 0; k <= 80; k++) { const u = -rec.t0 + (c.u + rec.t0) * k / 80; x.push(rec.t0 + u); y.push(f.at(u)[2]); }
      return {x, y, cls};
    };
    const timeBase = () => ({
      leads: [{from: [xrT[0], RIM], to: [xrT[1], RIM], cls: 'level'}],
      notes: [...axis(xrT, yrS, [0, 0.5, 1], [3.5, 4.5], 'time after release (s) →', '↑ height (m)'),
              {x: 0.62, y: RIM, dy: -5, anchor: 'middle', text: 'rim height'}]});
    const framesT = (F, r, cls) => F.Z.map((z, j) => ({x: rec.tFr[j], y: z, r, cls}));
    const sideBase = () => ({
      leads: [{from: [xrS[0], RIM], to: [xrS[1], RIM], cls: 'level'}, {from: [sH - 0.2286, RIM], to: [sH + 0.2286, RIM], cls: 'rimseg'}],
      notes: [...axis(xrS, yrS, [0, 2, 4, 6], [3.5, 4.5], 'toward the hoop (m) →', '↑ height (m)'),
              {x: sH, y: RIM, dy: -8, anchor: 'middle', text: 'hoop'},
              {x: xrS[0], y: RIM, dx: 4, dy: -5, anchor: 'start', text: 'rim height'}]});
    const courtNotes = (xr, yr) => [{x: xr[0], y: yr[1], dx: 4, dy: 10, anchor: 'start', text: 'at the rim, from above'},
      {x: xr[0], y: yr[1], dx: 4, dy: 24, anchor: 'start', text: '↑ y, across the court'},
      {x: xr[0], y: yr[0], dx: 4, dy: -5, anchor: 'start', text: 'x, along the court →'},
      {x: xr[0], y: yr[0], dx: 4, dy: -19, anchor: 'start', text: 'gold dot: where the ball came down'}];
    const shotNotes = (xr, yr) => [{x: xr[0], y: yr[1], dx: 4, dy: 10, anchor: 'start', text: 'shot axes, from above'},
      {x: xr[0], y: yr[1], dx: 4, dy: 24, anchor: 'start', text: '↑ long, past the center'},
      {x: xr[0], y: yr[0], dx: 4, dy: -5, anchor: 'start', text: 'to the right →'}];
    /* intervals as a graph of numbers: each value a point, its 90% interval a
       bar with end caps, and where the ball came down in gold beside it */
    const errGraph = (c, rows, o) => {
      const xr = o.xr || [0.2, 3.75], yr = o.yr, cap = 0.1, lx = o.lx || 2.6;
      const leads = [{from: [xr[0], 0], to: [lx - 0.05, 0], cls: 'cast'}, ...(o.leads || [])], points = [];
      const notes = [...axis(xr, yr, [], o.yt, '', '↑ offset from the hoop center (m)', v => String(v), v => String(v).replace('-', '−'))];
      rows.forEach(q => {
        leads.push({from: [q.c, q.iv.lo], to: [q.c, q.iv.hi], cls: 'endl'},
                   {from: [q.c - cap, q.iv.lo], to: [q.c + cap, q.iv.lo], cls: 'endl'}, {from: [q.c - cap, q.iv.hi], to: [q.c + cap, q.iv.hi], cls: 'endl'});
        points.push({x: q.c, y: q.v, r: 4.5, cls: 'miss'}, {x: q.c, y: q.t, r: 4, cls: 'dot'});
        notes.push({x: q.c, y: yr[0], dy: q.sub ? -16 : -4, anchor: 'middle', text: q.lab},
                   {x: q.c - 0.16, y: q.v, dy: 4, anchor: 'end', cls: 'hi', text: m(q.v)},
                   {x: q.c - 0.16, y: q.iv.hi, dy: 4, anchor: 'end', cls: 'acc', text: m(q.iv.hi)},
                   {x: q.c - 0.16, y: q.iv.lo, dy: 4, anchor: 'end', cls: 'acc', text: m(q.iv.lo)});
        if (q.sub) notes.push({x: q.c, y: yr[0], dy: -4, anchor: 'middle', text: q.sub});
      });
      notes.push({x: lx, y: o.ly, anchor: 'start', cls: 'hi', text: 'point: value'},
                 {x: lx, y: o.ly, dy: 14, anchor: 'start', cls: 'acc', text: 'bar: 90% interval'},
                 {x: lx, y: o.ly, dy: 28, anchor: 'start', text: 'gold: where the'},
                 {x: lx, y: o.ly, dy: 42, anchor: 'start', text: 'ball came down'}, ...(o.notes || []));
      return diagram(c, {w: o.w || 300, h: o.h, xRange: xr, yRange: yr, leads, points, notes, alt: o.alt});
    };
    const xrPC = [-1.4, 0.91], yrPC = [-1.25, 0.35];     // court hoop, two-panel figures
    const xrC = [-2.0, 2.5], yrC = [-1.25, 0.45];       // court hoop with a cloud, wide, content centered

    /* the problem: the 7 frames, the parabola, where it comes down */
    hosts('lec27-problem').forEach(host => {
      const [c1, c2] = diagramRow(host, 2);
      const sb = sideBase();
      diagram(c1, {w: 300, h: 220, xRange: xrS, yRange: yrS,
        alt: 'Seen from the side, height against distance toward the hoop. The 7 fitted frames are red, and the rest of the tracked flight is faded. The parabola fitted to the 7 frames comes down through rim height past the hoop, while the tracked ball comes down at the hoop.',
        leads: sb.leads, curves: [arc(rec.X, rec.Y, rec.Z, 'par')], points: sidePts(),
        notes: [...sb.notes, {x: 1.6, y: 3.8, anchor: 'start', cls: 'hi', text: 'red: 7 frames and their fit'},
                {x: 1.6, y: 3.8, dy: 14, anchor: 'start', text: 'faded: the real flight'}]});
      /* the predicted crossing against where the tracked ball came down */
      const err = Math.hypot(cx(base) - tX, cy(base) - tY);
      diagram(c2, {w: 300, h: 220, xRange: xrPC, yRange: yrPC, axes: false,
        alt: 'The hoop from above in court axes. The fit predicts the ball comes down ' + m(base.dist) + ' m from the hoop center, outside the rim band, so out. The tracked ball came down ' + m(Math.hypot(tX, tY)) + ' m from the center, clean. The prediction is ' + m(err) + ' m from where the ball came down.',
        ...hoop(), leads: [{from: [cx(base), cy(base)], to: [tX, tY], cls: 'shl'}],
        points: [{x: 0, y: 0, r: 2}, {x: tX, y: tY, r: 4.5, cls: 'dot'}, {x: cx(base), y: cy(base), r: 5.5, cls: 'miss'}],
        notes: [...courtNotes(xrPC, yrPC),
                {x: cx(base), y: cy(base), dx: -9, dy: 4, anchor: 'end', cls: 'hi', text: 'predicted, out'},
                {x: (cx(base) + tX) / 2, y: (cy(base) + tY) / 2, dx: 7, dy: 4, anchor: 'start', text: m(err) + ' m off'},
                {x: xrPC[1], y: yrPC[0], dx: -4, dy: -5, anchor: 'end', text: 'gold band: hits the rim'}]});
    });

    /* five shifted sets of frames, each fitted and carried to the rim */
    hosts('lec27-wobble').forEach(host => {
      const five = held.slice(0, 5);
      animate(host, 5, k => {
        const [c1, c2] = diagramRow(clear(host), 2);
        const sh = five.slice(0, k).map(simFrames), tb = timeBase();
        diagram(c1, {w: 300, h: 220, xRange: xrT, yRange: yrS,
          alt: 'Height against time after release. The parabola fitted to the 7 recorded frames, taken as the ball’s path, with its height at the 7 frame times marked. Five sets of new noise move each frame’s height up or down at its own time, and each set gets its own parabola down to rim height.',
          leads: tb.leads, curves: [...sh.map(r => arcT(r.X, r.Y, r.Z, 'parg')), arcT(rec.X, rec.Y, rec.Z, 'par')],
          points: [...framesT(fit0, 2.6, 'fr7'), ...sh.flatMap(r => framesT(r, 1.5, 'frs'))],
          notes: [...tb.notes, {x: 0.34, y: 3.4, anchor: 'start', cls: 'hi', text: 'red: the fit, as the path'},
                  {x: 0.34, y: 3.4, dy: 14, anchor: 'start', text: 'gray: new noise on it'}]});
        diagram(c2, {w: 300, h: 220, xRange: xrPC, yRange: yrPC, axes: false,
          alt: 'The hoop from above in court axes. Our answer, from the recorded frames, is red. Each set of frames with new noise, run through the same method, gives a new answer, gray, joined to ours by a line showing how much it changed.',
          ...hoop(),
          leads: five.slice(0, k).map(r => ({from: [cx(base), cy(base)], to: [cx(r.a), cy(r.a)], cls: 'shl'})),
          points: [{x: 0, y: 0, r: 2}, {x: tX, y: tY, r: 4.5, cls: 'dot'}, ...five.slice(0, k).map(r => ({x: cx(r.a), y: cy(r.a), r: 3.4, cls: 'shp'})),
                   {x: cx(base), y: cy(base), r: 5.5, cls: 'miss'}],
          notes: [...courtNotes(xrPC, yrPC),
                  {x: cx(base), y: cy(base), dx: -9, dy: 4, anchor: 'end', cls: 'hi', text: 'our answer'},
                  ...(k ? [{x: xrPC[1], y: -0.3, anchor: 'end', text: 'gray: the same method'},
                           {x: xrPC[1], y: -0.3, dy: 13, anchor: 'end', text: 'on new noise'},
                           {x: xrPC[1], y: -0.3, dy: 30, anchor: 'end', text: 'lines: the change'}] : [])]});
      }, 900);
    });

    /* the shape assumed for the noise: the normal spread, in standard
       deviations, with the shares within one and two of zero */
    hosts('lec27-normal').forEach(host => {
      const zs = Array.from(linspace(-3.6, 3.6, 145)), pdf = v => Math.exp(-v * v / 2) / Math.sqrt(2 * Math.PI);
      const fill = (a, cls) => ({pts: [...zs.filter(v => Math.abs(v) <= a + 1e-9).map(v => ({x: v, y: pdf(v)})), {x: a, y: 0}, {x: -a, y: 0}], cls});
      const xr = [-3.8, 3.8], yr = [-0.03, 0.47];
      animate(host, 2, k => {
        const areas = [];
        if (k >= 2) areas.push(fill(2, 'band2'));
        if (k >= 1) areas.push(fill(1, 'band1'));
        const notes = [...axis(xr, yr, [-3, -2, -1, 0, 1, 2, 3], [], 'noise, in standard deviations →', '', v => String(v).replace('-', '−')),
                       {x: -3.7, y: 0.42, anchor: 'start', text: 'the normal spread: many small errors, few large ones'}];
        if (k >= 1) notes.push({x: 0, y: 0.13, anchor: 'middle', cls: 'acc', text: '68% within 1'},
                               {x: 0, y: 0.13, dy: 14, anchor: 'middle', text: 'about two in three'});
        if (k >= 2) notes.push({x: 2.1, y: 0.17, anchor: 'start', text: '95% within 2'},
                               {x: 2.1, y: 0.17, dy: 14, anchor: 'start', text: 'about 19 in 20'});
        diagram(clear(host), {w: 520, h: 210, xRange: xr, yRange: yr,
          alt: 'The normal, bell-shaped spread, with the noise measured in standard deviations. 68% of the values, about two in three, lie within one standard deviation of zero, and 95%, about 19 in 20, within two.',
          areas, curves: [{x: zs, y: zs.map(pdf), cls: 'bell'}], notes});
      }, 1300);
    });

    /* three resamples in turn: each one's 21 shifts and new frames, its new
       parabola, then its new guess at the rim; earlier ones stay faint */
    hosts('lec27-one').forEach(host => {
      const NEX = 3, ex = held.slice(0, NEX).map(r => ({r, F: simFrames(r),
        shifts: [['height', r.Z, rec.Z], ['x', r.X, rec.X], ['y', r.Y, rec.Y]].map(([lab, a, b]) => ({lab, v: a.map((q, j) => 100 * (q - b[j]))}))}));
      animate(host, 3 * NEX, k => {
        const [c1, c2, c3] = diagramRow(clear(host), 3);
        const e = k ? Math.floor((k - 1) / 3) : -1, st = k ? (k - 1) % 3 + 1 : 0, cur = e >= 0 ? ex[e] : null;
        const done = ex.slice(0, Math.max(e, 0));            // finished examples, drawn faint
        const xr = [-0.5, 23], yr = [-7.5, 7.5];
        const leads = [], points = [], notes = [{x: xr[0], y: yr[1], dx: 4, dy: 10, anchor: 'start',
          text: cur ? '↑ shift (cm), example ' + (e + 1) + ' of ' + NEX : '↑ shift (cm)'}];
        ['height', 'x', 'y'].forEach((lab, gi) => notes.push({x: 1 + 8 * gi + 3, y: yr[0], dy: -2, anchor: 'middle', text: lab}));
        if (cur) cur.shifts.forEach((g, gi) => g.v.forEach((v, j) => {
          const x0 = 1 + 8 * gi;
          leads.push({from: [x0 + j, 0], to: [x0 + j, v], cls: 'shl'}); points.push({x: x0 + j, y: v, r: 2.2, cls: 'frs'});
        }));
        leads.push({from: [xr[0], 0], to: [xr[1], 0], cls: 'cast'});
        for (const s of [-3, 3]) notes.push({x: xr[1], y: s, dx: -2, dy: 4, anchor: 'end', text: (s > 0 ? '+' : '−') + '3'});
        diagram(c1, {w: 240, h: 200, xRange: xr, yRange: yr, axes: false,
          alt: cur ? 'The 21 random shifts of example ' + (e + 1) + ', in centimeters, one for each coordinate of each of the 7 frames: height, then x, then y.' : 'The 21 shifts, one for each coordinate of each of the 7 frames, not yet drawn.',
          leads, points, notes});
        const tb = timeBase();
        diagram(c2, {w: 240, h: 200, xRange: xrT, yRange: yrS,
          alt: 'Height against time after release: the fitted parabola, taken as the ball’s path, with its height at the 7 frame times marked. Each example adds its shifts to those points, each frame at its own time, and fits a new parabola, dashed, carried down to rim height.',
          leads: tb.leads,
          curves: [...done.map(x => arcT(x.F.X, x.F.Y, x.F.Z, 'parg')), arcT(rec.X, rec.Y, rec.Z, 'par'),
                   ...(cur && st >= 2 ? [arcT(cur.F.X, cur.F.Y, cur.F.Z, 'pars')] : [])],
          points: [...framesT(fit0, 2.2, 'fr7'), ...(cur ? framesT(cur.F, 1.6, 'frs') : [])],
          notes: [...tb.notes, {x: 0.36, y: 3.65, anchor: 'start', cls: 'hi', text: 'red: the fitted path'},
                  ...(cur ? [{x: 0.36, y: 3.65, dy: 13, anchor: 'start', text: 'gray: new frames'}] : []),
                  ...(cur && st >= 2 ? [{x: 0.36, y: 3.65, dy: 26, anchor: 'start', text: 'dashed: new parabola'}] : [])]});
        const xr3 = [-1.4, 0.62], yr3 = [-1.15, 0.45];
        const guesses = [...done, ...(cur && st >= 3 ? [cur] : [])];
        diagram(c3, {w: 240, h: 200, xRange: xr3, yRange: yr3, axes: false,
          alt: 'The hoop from above in court axes. Our answer comes down ' + m(base.dist) + ' m from the center. ' +
               (guesses.length ? 'The new guesses come down ' + guesses.map(x => m(x.r.a.dist)).join(', ') + ' m from it.' : ''),
          ...hoop(), points: [{x: 0, y: 0, r: 2}, {x: tX, y: tY, r: 4.5, cls: 'dot'}, {x: cx(base), y: cy(base), r: 5, cls: 'miss'},
                              ...guesses.map(x => ({x: cx(x.r.a), y: cy(x.r.a), r: 4, cls: 'shp'}))],
          notes: [{x: xr3[0], y: yr3[1], dx: 4, dy: 10, anchor: 'start', text: 'at the rim, from above'},
                  {x: xr3[0], y: yr3[0], dx: 4, dy: -5, anchor: 'start', text: 'gold dot: where the ball came down'},
                  {x: cx(base), y: cy(base), dx: -8, dy: 4, anchor: 'end', cls: 'hi', text: 'our answer'},
                  ...guesses.map((x, i) => ({x: cx(x.r.a), y: cy(x.r.a), dx: 7, dy: 4, anchor: 'start', text: String(ex.indexOf(x) + 1)})),
                  ...(guesses.length ? [{x: xr3[0], y: yr3[1], dx: 4, dy: 24, anchor: 'start', text: 'gray: new guesses'}] : [])]});
      }, 1100);
    });

    /* the cloud of 1000 crossings in court axes, building */
    const counts = rs => {
      const dd = rs.map(r => r.a.dist);
      return [dd.filter(v => v > OUT).length, dd.filter(v => v >= CLEAN && v <= OUT).length, dd.filter(v => v < CLEAN).length];
    };
    const courtCloud = (rs, cls = 'cl') => rs.map(r => ({x: cx(r.a), y: cy(r.a), r: 1.5, cls}));
    /* the cloud building, with the box of its middle 90% in x and in y
       redrawn at each count; earlier boxes stay as faint outlines, so the box
       is seen to stop moving as the cloud fills in */
    hosts('lec27-cloud').forEach(host => {
      const steps = [10, 20, 35, 50, 75, 100, 150, 200, 300, 400, 500, 700, 1000];
      const boxAt = n => { const ix = interval(xH.slice(0, n), 0.9), iy = interval(yH.slice(0, n), 0.9); return [ix.lo, ix.hi, iy.lo, iy.hi]; };
      const B = steps.map(boxAt), fin = B[B.length - 1];
      let settle = 1000;
      for (let n = 1000; n >= 20; n -= 10) { const q = boxAt(n); if (q.every((v, j) => Math.abs(v - fin[j]) <= 0.01)) settle = n; else break; }
      const rect = (q, cls) => [{from: [q[0], q[2]], to: [q[1], q[2]], cls}, {from: [q[1], q[2]], to: [q[1], q[3]], cls},
                                {from: [q[1], q[3]], to: [q[0], q[3]], cls}, {from: [q[0], q[3]], to: [q[0], q[2]], cls}];
      animate(host, steps.length - 1, k => {
        const n = steps[k], rs = held.slice(0, n), [o, rm, cl] = counts(rs), last = k === steps.length - 1;
        const leads = [...B.slice(0, k).flatMap(q => rect(q, 'cast')), ...rect(B[k], 'endl')];
        diagram(clear(host), {w: 560, h: 230, xRange: xrC, yRange: yrC, axes: false,
          alt: 'The hoop from above in court axes with ' + n + ' resampled crossings, a cloud below and to the left of the hoop, and a box around its middle 90% in x and in y. Early on the box jumps as resamples are added. From ' + settle + ' on it moves less than 1 cm. Of the 1000, ' + o + ' are out, ' + rm + ' hit the rim and ' + cl + (cl === 1 ? ' is' : ' are') + ' clean.',
          ...hoop(), leads, points: [{x: 0, y: 0, r: 2}, ...courtCloud(rs), {x: tX, y: tY, r: 4.5, cls: 'dot'}, {x: cx(base), y: cy(base), r: 5, cls: 'miss'}],
          notes: [...courtNotes(xrC, yrC),
                  {x: 0.9, y: -0.2, anchor: 'start', text: n.toLocaleString('en-US') + ' resamples'},
                  {x: 0.9, y: -0.2, dy: 16, anchor: 'start', text: 'out ' + o + ', rim ' + rm + ', clean ' + cl},
                  {x: 0.9, y: -0.2, dy: 40, anchor: 'start', cls: 'acc', text: 'box: the middle 90% in x and in y'},
                  {x: 0.9, y: -0.2, dy: 54, anchor: 'start', text: 'dashed: the box at fewer resamples'},
                  ...(last ? [{x: 0.9, y: -0.2, dy: 78, anchor: 'start', text: 'from ' + settle + ' on, the box moves'},
                              {x: 0.9, y: -0.2, dy: 92, anchor: 'start', text: 'less than 1 cm'}] : [])]});
      }, k => (k === 1 ? 900 : 650));
    });

    /* the shortcut, in height: the same 7 shifts added to the fitted
       parabola and to the recorded frames, drawn as height above the fitted
       parabola. The recorded frames' own departures fit to zero, so both
       refits depart from the parabola by the same line, the fit of the shifts */
    hosts('lec27-shortcut').forEach(host => {
      const r1 = held[0], tf = rec.tFr;
      const res = rec.Z.map((z, j) => 100 * (z - fit0.Z[j])), sh = r1.Z.map((z, j) => 100 * (z - rec.Z[j]));
      const ln = line(rec.U, sh), lt = [rec.U[0] - 0.01, rec.U[NSHORT - 1] + 0.01];
      const lineCurve = {x: lt.map(u => rec.t0 + u), y: lt.map(u => ln[0] + ln[1] * u), cls: 'pars'};
      const zero = {x: [tf[0] - 0.03, tf[NSHORT - 1] + 0.03], y: [0, 0], cls: 'par'};
      const xr = [0, 0.33], yr = [-5.4, 5.4];
      const panel = (el, from, title, k) => {
        const leads = [], points = from.map((v, j) => ({x: tf[j], y: v, r: 3, cls: 'fr7'}));
        if (k >= 1) from.forEach((v, j) => {
          leads.push({from: [tf[j], v], to: [tf[j], v + sh[j]], cls: 'shl'});
          points.push({x: tf[j], y: v + sh[j], r: 2.4, cls: 'frs'});
        });
        const notes = [...axis(xr, yr, [0.1, 0.2], [-4, -2, 2, 4], 'time after release (s) →', '↑ height above the fitted parabola (cm)',
                               v => String(v), v => String(v).replace('-', '−')),
                       {x: 0.17, y: -4.3, anchor: 'middle', cls: 'hi', text: title},
                       {x: tf[NSHORT - 1] + 0.03, y: 0, dx: 3, dy: 4, anchor: 'start', text: 'fitted'}];
        if (k >= 2) notes.push({x: lineCurve.x[0], y: lineCurve.y[0], dx: -2, dy: -6, anchor: 'start', text: 'dashed: refit'});
        diagram(el, {w: 300, h: 210, xRange: xr, yRange: yr,
          alt: title + '. Height above the parabola fitted to the recorded frames, at the 7 frame times. ' +
               (k >= 2 ? 'The refit departs from the parabola by a straight line from ' + (ln[0]).toFixed(1) + ' cm to ' + (ln[0] + ln[1] * rec.U[NSHORT - 1]).toFixed(1) + ' cm.' : ''),
          leads, curves: [zero, ...(k >= 2 ? [lineCurve] : [])], points, notes});
      };
      animate(host, 3, k => {
        const [c1, c2] = diagramRow(clear(host), 2);
        panel(c1, fit0.Z.map(() => 0), 'shifts added to the fitted parabola', k);
        panel(c2, res, 'the same shifts added to the recorded frames', k);
        if (k >= 3) {
          const p = document.createElement('p');
          p.className = 'fig-eq'; p.style.cssText = 'text-align:center;margin:.4vh 0 0;color:#8A6508';
          p.textContent = 'either way, the refit = the fitted parabola + a straight line fitted to the shifts';
          host.append(p);
        }
      }, 1400);
    });

    /* the 1000 x offsets, in draw order, then sorted, then the tails, then
       the interval at three levels as bars beside the sorted answers */
    hosts('lec27-sortx').forEach(host => {
      const L = [0.5, 0.9, 0.99].map(l => ({l, ...interval(xH, l)}));
      const sorted = ivX.sorted, xr = [-30, 1330];
      const yr = [Math.min(-1.05, L[2].lo - 0.12), Math.max(0.32, L[2].hi + 0.3)], cap = 16;
      animate(host, 4, k => {
        const order = k === 0 ? xH : sorted;
        const pts = order.map((v, i) => ({x: i + 1, y: v, r: 1.3,
          cls: k >= 2 && (i < ivX.leave || i > 999 - ivX.leave) ? 'clf' : 'cl'}));
        const notes = [...axis(xr, yr, [1, 250, 500, 750, 1000], [-1, -0.5, 0], '', '↑ x from the hoop center (m)', v => String(v), v => String(v).replace('-', '−')),
                       {x: 1000, y: yr[0], dy: -5, anchor: 'end', text: k === 0 ? 'the 1000 answers in the order drawn →' : 'the 1000 answers, sorted (rank) →'}];
        const leads = [];
        if (k >= 4) L.forEach((q, j) => {
          const c = 1110 + 85 * j, cls = j === 1 ? 'acc' : '';
          leads.push({from: [c, q.lo], to: [c, q.hi], cls: 'endl'},
                     {from: [c - cap, q.lo], to: [c + cap, q.lo], cls: 'endl'}, {from: [c - cap, q.hi], to: [c + cap, q.hi], cls: 'endl'});
          notes.push({x: c, y: q.hi, dy: -20, anchor: 'middle', cls, text: Math.round(100 * q.l) + '%'},
                     {x: c, y: q.hi, dy: -7, anchor: 'middle', cls, text: cmv(q.hi - q.lo) + ' cm'});
        });
        if (k >= 3) {
          leads.push({from: [xr[0], ivX.lo], to: [ivX.leave + 1, ivX.lo], cls: 'cast'}, {from: [xr[0], ivX.hi], to: [1000 - ivX.leave, ivX.hi], cls: 'cast'});
          pts.push({x: ivX.leave + 1, y: ivX.lo, r: 4, cls: 'endp'}, {x: 1000 - ivX.leave, y: ivX.hi, r: 4, cls: 'endp'});
          notes.push({x: ivX.leave + 1, y: ivX.lo, dx: 10, dy: 14, anchor: 'start', cls: 'acc', text: '51st, ' + m(ivX.lo) + ' m (5th percentile)'},
                     {x: 1000 - ivX.leave, y: ivX.hi, dx: -10, dy: -8, anchor: 'end', cls: 'acc', text: '950th, ' + m(ivX.hi) + ' m (95th percentile)'});
        }
        if (k >= 2) notes.push({x: 25, y: -0.95, anchor: 'start', text: 'lowest 50'}, {x: 1040, y: 0.2, anchor: 'end', text: 'highest 50'});
        diagram(clear(host), {w: 600, h: 230, xRange: xr, yRange: yr,
          alt: 'The x offsets of the 1000 resampled crossings from the hoop center, sorted from lowest to highest. Leaving out the lowest 50 and the highest 50 leaves the middle 900, from ' + m(ivX.lo) + ' to ' + m(ivX.hi) + ' m. Beside them, the interval at three levels as bars: the middle 50% from ' + m(L[0].lo) + ' to ' + m(L[0].hi) + ' m, the middle 90%, and the middle 99% from ' + m(L[2].lo) + ' to ' + m(L[2].hi) + ' m.',
          leads, points: pts, notes});
      }, 1300);
    });

    /* the 90% intervals in x and in y, over the cloud */
    hosts('lec27-xy').forEach(host => {
      const [c1, c2] = diagramRow(host, 2), xrB = [-1.45, 0.86], yrB = [-1.3, 0.4];
      diagram(c1, {w: 300, h: 220, xRange: xrB, yRange: yrB, axes: false,
        alt: 'The hoop from above in court axes with the 1000 crossings. A vertical band marks the 90% interval in x, from ' + m(ivX.lo) + ' to ' + m(ivX.hi) + ' m, and a horizontal band the 90% interval in y, from ' + m(ivY.lo) + ' to ' + m(ivY.hi) + ' m.',
        areas: [vband(ivX.lo, ivX.hi, yrB[0], yrB[1]), band(ivY.lo, ivY.hi, xrB[0], xrB[1]), ...hoop().areas], curves: hoop().curves,
        points: [{x: 0, y: 0, r: 2}, ...courtCloud(held), {x: tX, y: tY, r: 4.5, cls: 'dot'}, {x: cx(base), y: cy(base), r: 4.5, cls: 'miss'}],
        notes: [...courtNotes(xrB, yrB),
                {x: (ivX.lo + ivX.hi) / 2, y: yrB[1], dy: 10, anchor: 'middle', cls: 'acc', text: 'x band'},
                {x: xrB[1], y: (ivY.lo + ivY.hi) / 2, dx: -4, dy: 4, anchor: 'end', cls: 'acc', text: 'y band'}]});
      errGraph(c2, [{c: 1, lab: 'x', v: cx(base), iv: ivX, t: tX}, {c: 2, lab: 'y', v: cy(base), iv: ivY, t: tY}],
        {h: 220, yr: [-1.05, 0.18], yt: [-1, -0.5, 0], ly: -0.25,
         alt: 'The two intervals plotted as numbers on a graph. x: value ' + m(cx(base)) + ' m, 90% interval ' + m(ivX.lo) + ' to ' + m(ivX.hi) + ' m, drawn as a bar with end caps through the value. y: value ' + m(cy(base)) + ' m, interval ' + m(ivY.lo) + ' to ' + m(ivY.hi) + ' m. Gold marks where the ball came down.'});
    });

    /* the box the two intervals make */
    hosts('lec27-box').forEach(host => {
      const inside = a => cx(a) >= ivX.lo && cx(a) <= ivX.hi && cy(a) >= ivY.lo && cy(a) <= ivY.hi;
      const nIn = held.filter(r => inside(r.a)).length;
      const vx = cx(base), vy = cy(base);
      const [c1, c2] = diagramRow(host, 2);
      /* the box over the cloud, crossings outside it in red */
      const xrB = [-1.45, 0.86], yrB = [-1.3, 0.4];
      diagram(c1, {w: 300, h: 220, xRange: xrB, yRange: yrB, axes: false,
        alt: 'The box made by the 90% interval in x and the 90% interval in y. ' + nIn + ' of the 1000 crossings fall inside it, and ' + (1000 - nIn) + ', drawn in red, fall outside.',
        areas: [vband(ivX.lo, ivX.hi, ivY.lo, ivY.hi), ...hoop().areas], curves: hoop().curves,
        points: [{x: 0, y: 0, r: 2}, ...held.map(r => ({x: cx(r.a), y: cy(r.a), r: inside(r.a) ? 1.3 : 1.8, cls: inside(r.a) ? 'clf' : 'clo'})),
                 {x: tX, y: tY, r: 4.5, cls: 'dot'}, {x: vx, y: vy, r: 4.5, cls: 'miss'}],
        notes: [...courtNotes(xrB, yrB),
                {x: xrB[1], y: yrB[0], dx: -4, dy: -19, anchor: 'end', text: 'inside the box: ' + nIn},
                {x: xrB[1], y: yrB[0], dx: -4, dy: -5, anchor: 'end', cls: 'hi', text: 'outside (red): ' + (1000 - nIn)}]});
      errGraph(c2, [{c: 1, lab: 'x', v: vx, iv: ivX, t: tX}, {c: 2, lab: 'y', v: vy, iv: ivY, t: tY}],
        {h: 220, yr: [-1.05, 0.18], yt: [-1, -0.5, 0], ly: -0.25,
         alt: 'The two intervals plotted as numbers on a graph. x: value ' + m(vx) + ' m, 90% interval ' + m(ivX.lo) + ' to ' + m(ivX.hi) + ' m, drawn as a bar with end caps through the value. y: value ' + m(vy) + ' m, interval ' + m(ivY.lo) + ' to ' + m(ivY.hi) + ' m. Gold marks where the ball came down, ' + m(tX) + ' m in x and ' + m(tY) + ' m in y.'});
    });

    /* the court from above: the frames, the line to the hoop, the shot's axes */
    hosts('lec27-turn').forEach(host => {
      const xr = [-1.2, 15.0], yr = [6.3, 12.4];
      const pts = [];
      for (let i = rec.rel; i <= ic; i++)
        pts.push({x: shot.x[i], y: shot.y[i], r: 2.3, cls: i >= rec.first && i < rec.end ? 'fr7' : 'frl'});
      const ext = 1.6, A = 1.2;
      const svg = diagram(host, {w: 560, h: 230, xRange: xr, yRange: yr,
        alt: 'The court from above in the tracker’s x and y. The tracked frames run from the shooter toward the hoop. A line runs from the first fitted frame through the hoop’s center. At the hoop, two new axes: long, along that line past the hoop, and right, square to it, to the shooter’s right. ',
        curves: [{x: ring.map(q => rec.hx + 0.2286 * Math.cos(q)), y: ring.map(q => rec.hy + 0.2286 * Math.sin(q)), cls: 'rim'}],
        leads: [{from: [rec.x0, rec.y0], to: [rec.hx + ext * ux, rec.hy + ext * uy], cls: 'aim'},
                {from: [rec.hx, rec.hy], to: [rec.hx + A * ux, rec.hy + A * uy], cls: 'axl'},
                {from: [rec.hx, rec.hy], to: [rec.hx + A * uy, rec.hy - A * ux], cls: 'axl'},
                {from: [-0.6, 10.6], to: [0.7, 10.6], cls: 'axc'},
                {from: [-0.6, 10.6], to: [-0.6, 11.9], cls: 'axc'}],
        points: [...pts, {x: rec.x0, y: rec.y0, r: 4.5, cls: 'endp'}],
        notes: [{x: 0.8, y: 10.6, dy: 4, anchor: 'start', text: 'x'}, {x: -0.6, y: 12.0, anchor: 'middle', text: 'y'},
                {x: 1.4, y: 10.6, dy: 4, anchor: 'start', text: 'court axes'},
                {x: rec.x0, y: rec.y0, dx: 8, dy: -6, anchor: 'start', text: 'first fitted frame'},
                {x: rec.hx + A * ux, y: rec.hy + A * uy, dx: -4, dy: 14, anchor: 'end', cls: 'acc', text: 'long'},
                {x: rec.hx + A * uy, y: rec.hy - A * ux, dx: 6, dy: 4, anchor: 'start', cls: 'acc', text: 'right'},
                {x: 8.0, y: 10.4, anchor: 'start', text: 'The shot’s own axes, at the hoop:'},
                {x: 8.0, y: 10.4, dy: 16, anchor: 'start', cls: 'acc', text: 'long: along the line from the first'},
                {x: 8.0, y: 10.4, dy: 30, anchor: 'start', cls: 'acc', text: 'fitted frame to the hoop'},
                {x: 8.0, y: 10.4, dy: 46, anchor: 'start', cls: 'acc', text: 'right: square to it, to the'},
                {x: 8.0, y: 10.4, dy: 60, anchor: 'start', cls: 'acc', text: 'shooter’s right'},
                {x: 8.0, y: 10.4, dy: 82, anchor: 'start', text: 'The recorded first frame sets the line,'},
                {x: 8.0, y: 10.4, dy: 96, anchor: 'start', text: 'and every resample keeps it.'},
                {x: rec.hx, y: rec.hy, dx: 10, dy: 18, anchor: 'start', text: 'hoop'}]});
      arrows(svg, 'axl', '#8A6508');
      arrows(svg, 'axc', '#7a7466');
    });

    /* the cloud turned from court axes to the shot's axes */
    hosts('lec27-rotate').forEach(host => {
      /* (right, past) = R (dx, dy) with R = [[uy, -ux], [ux, uy]], a turn by phi */
      const phi = Math.atan2(ux, uy), N = 12;
      const [c1, c2] = diagramRow(host, 2);
      /* right: the two intervals in the shot's axes as a graph, shown once the turn ends */
      errGraph(c2, [{c: 1, lab: 'long', v: base.past, iv: ivH, t: tP}, {c: 2, lab: 'right', sub: '(− is left)', v: base.right, iv: ivR, t: tR}],
        {h: 240, yr: [-0.78, 1.2], yt: [-0.5, 0, 0.5, 1], ly: 1.02,
         alt: 'The two intervals in the shot’s axes plotted as numbers on a graph. Long: value ' + m(base.past) + ' m, 90% interval ' + m(ivH.lo) + ' to ' + m(ivH.hi) + ' m, drawn as a bar with end caps through the value. Right: value ' + m(base.right) + ' m, interval ' + m(ivR.lo) + ' to ' + m(ivR.hi) + ' m, negative values to the left. Gold marks where the ball came down, ' + m(tP) + ' m long and ' + m(tR) + ' m right.'});
      /* left: the cloud turning, the same scale in both directions */
      const xr = [-1.85, 1.46], yr = [-1.25, 1.4];
      animate(c1, N + 1, k => {
        c2.style.visibility = k > N ? 'visible' : 'hidden';
        const f = Math.min(k, N) / N, a = f * phi, ca = Math.cos(a), sa = Math.sin(a);
        const rot = (x, y) => [ca * x - sa * y, sa * x + ca * y];
        const pts = held.map(r => { const [px, py] = rot(cx(r.a), cy(r.a)); return {x: px, y: py, r: 1.4, cls: 'cl'}; });
        const [ax, ay] = rot(1.1 * ux, 1.1 * uy), [du, dv] = rot(ux, uy);
        const areas = [...hoop().areas];
        if (k > N) areas.unshift(band(ivH.lo, ivH.hi, -1.15, 0.45), vband(ivR.lo, ivR.hi, -0.5, 1.15));
        const notes = [{x: xr[0], y: yr[1], dx: 4, dy: 10, anchor: 'start', text: f === 0 ? 'court axes' : f < 1 ? 'turning…' : 'shot axes'},
                       {x: ax, y: ay, dx: 6 * du, dy: 4 - 16 * dv, anchor: du < -0.35 ? 'end' : du > 0.35 ? 'start' : 'middle', text: 'along the shot'}];
        if (k > N) notes.push({x: xr[0], y: yr[1], dx: 4, dy: 24, anchor: 'start', text: '↑ long'},
                              {x: xr[0], y: yr[1], dx: 4, dy: 38, anchor: 'start', text: '→ right'});
        const svg = diagram(clear(c1), {w: 300, h: 240, xRange: xr, yRange: yr, axes: false,
          alt: 'The 1000 crossings turned from court axes into the shot’s axes. In court axes the cloud runs diagonally, and its 90% intervals are ' + cmv(ivX.hi - ivX.lo) + ' cm wide in x and ' + cmv(ivY.hi - ivY.lo) + ' cm in y. Turned so the line to the hoop points up, it stretches along that line: the long interval is ' + cmv(ivH.hi - ivH.lo) + ' cm wide, from ' + m(ivH.lo) + ' to ' + m(ivH.hi) + ' m, and the right interval ' + cmv(ivR.hi - ivR.lo) + ' cm, from ' + m(ivR.lo) + ' to ' + m(ivR.hi) + ' m.',
          areas, curves: hoop().curves, leads: [{from: [0, 0], to: [ax, ay], cls: 'axl'}],
          points: [{x: 0, y: 0, r: 2}, ...pts, (([px, py]) => ({x: px, y: py, r: 4.5, cls: 'dot'}))(rot(tX, tY)), ...(k > N ? [{x: base.right, y: base.past, r: 5, cls: 'miss'}] : [])], notes});
        arrows(svg, 'axl', '#8A6508');
      }, k => (k === 1 ? 1600 : k > N ? 900 : 130));
    });

    /* the tracked ball against the intervals: court axes, then shot axes */
    hosts('lec27-tracked').forEach(host => {
      /* the same cloud and its 90% intervals in court axes and in the shot's
         axes, each band labeled with its width */
      const [c1, c2] = diagramRow(host, 2);
      const w = iv => cmv(iv.hi - iv.lo) + ' cm wide';
      const xrB = [-1.45, 0.86], yrB = [-1.3, 0.4], xrS = [-1.5, 0.96], yrS = [-0.45, 1.35];
      diagram(c1, {w: 300, h: 220, xRange: xrB, yRange: yrB, axes: false,
        alt: 'The 1000 crossings in court axes with their 90% intervals: x is ' + w(ivX) + ' and y is ' + w(ivY) + '.',
        areas: [vband(ivX.lo, ivX.hi, yrB[0], yrB[1]), band(ivY.lo, ivY.hi, xrB[0], xrB[1]), ...hoop().areas], curves: hoop().curves,
        points: [{x: 0, y: 0, r: 2}, ...courtCloud(held)],
        notes: [{x: xrB[0], y: yrB[1], dx: 4, dy: 10, anchor: 'start', text: 'court axes'},
                {x: xrB[0], y: yrB[1], dx: 4, dy: 24, anchor: 'start', text: '↑ y'},
                {x: xrB[0], y: yrB[0], dx: 4, dy: -5, anchor: 'start', text: 'x →'},
                {x: (ivX.lo + ivX.hi) / 2, y: yrB[0], dy: -5, anchor: 'middle', cls: 'acc', text: 'x: ' + w(ivX)},
                {x: xrB[1], y: (ivY.lo + ivY.hi) / 2, dx: -4, dy: 4, anchor: 'end', cls: 'acc', text: 'y: ' + w(ivY)}]});
      diagram(c2, {w: 300, h: 220, xRange: xrS, yRange: yrS, axes: false,
        alt: 'The same crossings turned into the shot’s axes: the long interval is ' + w(ivH) + ' and the across interval ' + w(ivR) + '.',
        areas: [band(ivH.lo, ivH.hi, xrS[0], xrS[1]), vband(ivR.lo, ivR.hi, yrS[0], yrS[1]), ...hoop().areas], curves: hoop().curves,
        points: [{x: 0, y: 0, r: 2}, ...held.map(r => ({x: r.a.right, y: r.a.past, r: 1.5, cls: 'cl'}))],
        notes: [{x: xrS[0], y: yrS[1], dx: 4, dy: 10, anchor: 'start', text: 'shot axes'},
                {x: xrS[0], y: yrS[1], dx: 4, dy: 24, anchor: 'start', text: '↑ long'},
                {x: xrS[0], y: yrS[0], dx: 4, dy: -5, anchor: 'start', text: 'across →'},
                {x: (ivR.lo + ivR.hi) / 2, y: yrS[1], dy: 10, anchor: 'middle', cls: 'acc', text: 'across: ' + w(ivR)},
                {x: xrS[1], y: (ivH.lo + ivH.hi) / 2, dx: -4, dy: 4, anchor: 'end', cls: 'acc', text: 'long: ' + w(ivH)}]});
    });

    /* three clouds in the shot's axes from the same shifted frames: g fitted,
       g held, and the flight stepped with drag. Each panel is square with the
       hoop and a 1 m bar drawn to its own scale; g held and drag share one */
    hosts('lec27-models').forEach(host => {
      const fg = resample(rec, noise, 1000, 'fitg'), okF = fg.filter(r => r.a), lost = 1000 - okF.length;
      const dr = resample(rec, noise, 1000, 'drag').filter(r => r.a);
      const ivF = interval(okF.map(r => r.a.past), 0.9), ivD = interval(dr.map(r => r.a.past), 0.9);
      const sq = (cxm, cym, half) => [[cxm - half, cxm + half], [cym - half, cym + half]];
      const hF = 0.72 * (ivF.hi - ivF.lo), [xF, yF] = sq(-0.5 * hF, (ivF.lo + ivF.hi) / 2, hF);
      const [xN, yN] = sq(-0.2, 0.72, 1.3);
      const panels = [
        {rs: okF, iv: ivF, xr: xF, yr: yF, cls: 'cl', title: 'g fitted', bar: 5},
        {rs: held, iv: ivH, xr: xN, yr: yN, cls: 'cl', title: 'g held at 9.81', bar: 1},
        {rs: dr, iv: ivD, xr: xN, yr: yN, cls: 'cld', title: 'g held, with drag', bar: 1}];
      const cells = diagramRow(host, 3);
      panels.forEach((q, j) => {
        const inside = q.rs.filter(r => r.a.right >= q.xr[0] && r.a.right <= q.xr[1] && r.a.past >= q.yr[0] && r.a.past <= q.yr[1]);
        const sp = q.xr[1] - q.xr[0], bx = q.xr[0] + 0.06 * sp + q.bar, by = q.yr[0] + 0.07 * sp;
        diagram(cells[j], {w: 200, h: 200, xRange: q.xr, yRange: q.yr, axes: false,
          alt: q.title + ': ' + q.rs.length + ' resampled crossings in the shot’s axes. The 90% interval in long runs from ' + m(q.iv.lo) + ' to ' + m(q.iv.hi) + ' m, ' + (q.iv.hi - q.iv.lo).toFixed(q.iv.hi - q.iv.lo > 3 ? 1 : 2) + ' m wide. The tracked ball came down ' + m(tP) + ' m long.' + (j === 0 ? ' ' + lost + ' resample never comes back down to the rim and is left out.' : ''),
          areas: [band(q.iv.lo, q.iv.hi, q.xr[0], q.xr[1]), ...hoop().areas], curves: hoop().curves,
          leads: [{from: [bx - q.bar, by], to: [bx, by], cls: 'endl'}],
          points: [{x: 0, y: 0, r: 2}, ...inside.map(r => ({x: r.a.right, y: r.a.past, r: 1.3, cls: q.cls})), {x: tR, y: tP, r: 4.5, cls: 'dot'}],
          notes: [{x: q.xr[0], y: q.yr[1], dx: 4, dy: 11, anchor: 'start', text: q.title},
                  {x: q.xr[0], y: q.yr[1], dx: 4, dy: 25, anchor: 'start', cls: 'acc', text: 'long: ' + m(q.iv.lo) + ' to ' + m(q.iv.hi) + ' m'},
                  {x: q.xr[0], y: q.yr[1], dx: 4, dy: 39, anchor: 'start', cls: 'acc', text: (q.iv.hi - q.iv.lo).toFixed(q.iv.hi - q.iv.lo > 3 ? 1 : 2) + ' m wide'},
                  {x: bx - q.bar / 2, y: by, dy: -5, anchor: 'middle', text: q.bar + ' m'},
                  ...(q.rs.length > inside.length ? [{x: q.xr[0], y: q.yr[1], dx: 4, dy: 53, anchor: 'start', text: (q.rs.length - inside.length) + ' beyond the edge'}] : [])]});
      });
    });

    /* the report: the value, the interval and the draws behind it */
    hosts('lec27-report').forEach(host => {
      const xr = [-0.12, 1.32], yr = [-0.3, 1.5], jit = gaussFrom(mulberry(11));
      diagram(host, {w: 560, h: 170, xRange: xr, yRange: yr,
        alt: 'The 1000 answers past the center as a strip, the middle 900 in the band of the 90% interval from ' + m(ivH.lo) + ' to ' + m(ivH.hi) + ' m, and the value from the frames as recorded, ' + m(base.past) + ' m, marked.',
        areas: [{pts: [{x: ivH.lo, y: 0.3}, {x: ivH.hi, y: 0.3}, {x: ivH.hi, y: 1.1}, {x: ivH.lo, y: 1.1}], cls: 'band'}],
        points: pastH.map(v => ({x: v, y: 0.7 + 0.12 * Math.max(-2.5, Math.min(2.5, jit())), r: 1.3, cls: 'cl'})),
        leads: [{from: [base.past, 0.15], to: [base.past, 1.25], cls: 'val'}],
        notes: [...axis(xr, yr, [0, 0.25, 0.5, 0.75, 1, 1.25], [], 'long, past the center (m) →', ''),
                {x: base.past, y: 1.25, dy: -4, anchor: 'middle', cls: 'hi', text: 'value, ' + m(base.past) + ' m'},
                {x: ivH.lo, y: 0.3, dy: 14, anchor: 'middle', cls: 'acc', text: m(ivH.lo)},
                {x: ivH.hi, y: 0.3, dy: 14, anchor: 'middle', cls: 'acc', text: m(ivH.hi)}]});
    });
  });
})();
})();

(() => {
const mountDemo = () => {};
/* Coverage on real shots. Each of the 391 training arcs in data/coverage-shots.json
   (made by lectures/coverage_real_shots.py) is cut to a short record, the 7 frames
   after the hand lets go. The demo fits them as assignment 8 does (lines across the
   floor, a parabola in height with g held at 9.81), reruns the fit with the tracker's
   noise added, and takes the middle 90% of the reruns as the interval. The page teaches
   the noise as added to the fit at the frame times; the code adds it to the recorded
   frames, which gives the same refits for these least-squares fits. Each interval
   is then checked against where that ball really came down through rim height, read
   off its frames. "Gravity and drag" starts from the same fit at the middle of the
   fitted frames, where the fitted velocity belongs (as lectures 27 to 29 do), and
   steps gravity plus drag (k = 0.016 per meter) by RK4 at 20 ms. The Python steps at
   5 ms; the two land within a millimeter.
   The page's counts come from the Python with 1000 reruns a shot. The demo uses 200,
   so its counts can differ from the page's by a few shots.
   fitShort, crossParabola, crossDrag and splitCrossing are shared with lecture 28's
   figures, which load in the same bundle. */

const RIM = 3.048, G = 9.81, KDRAG = 0.016, HSTEP = 0.02, NRES = 200;

/* lines in x and y, and z + g t^2 / 2 as a line, over the times t (t[0] = 0) */
function fitShort(t, x, y, z) {
  const n = t.length;
  let st = 0, stt = 0;
  for (const v of t) { st += v; stt += v * v; }
  const det = n * stt - st * st;
  const line = v => {
    let sv = 0, stv = 0;
    for (let i = 0; i < n; i++) { sv += v[i]; stv += t[i] * v[i]; }
    return [(stt * sv - st * stv) / det, (n * stv - st * sv) / det];
  };
  return {x: line(x), y: line(y), z: line(z.map((v, i) => v + 0.5 * G * t[i] * t[i]))};
}

/* where the parabola comes down through rim height, and when */
function crossParabola(f) {
  const [c0, c1] = f.z;
  const tc = (c1 + Math.sqrt(c1 * c1 + 2 * G * (c0 - RIM))) / G;
  return [f.x[0] + f.x[1] * tc, f.y[0] + f.y[1] * tc, tc];
}

/* the same fit, stepped with drag from its state at time T; path collects the
   states when an array is passed */
function crossDrag(f, T, path) {
  let s = [f.x[0] + f.x[1] * T, f.y[0] + f.y[1] * T, f.z[0] + f.z[1] * T - 0.5 * G * T * T,
           f.x[1], f.y[1], f.z[1] - G * T];
  const rate = q => {
    const sp = Math.hypot(q[3], q[4], q[5]);
    return [q[3], q[4], q[5], -KDRAG * sp * q[3], -KDRAG * sp * q[4], -G - KDRAG * sp * q[5]];
  };
  const add = (a, b, h) => a.map((v, i) => v + h * b[i]);
  if (path) path.push([T, ...s]);
  for (let k = 0; k < 200; k++) {
    const k1 = rate(s), k2 = rate(add(s, k1, HSTEP / 2)), k3 = rate(add(s, k2, HSTEP / 2)),
          k4 = rate(add(s, k3, HSTEP));
    const n = s.map((v, i) => v + HSTEP / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
    if (path) path.push([T + (k + 1) * HSTEP, ...n]);
    if (n[5] < 0 && n[2] < RIM) {
      const w = (s[2] - RIM) / (s[2] - n[2]);
      return [s[0] + w * (n[0] - s[0]), s[1] + w * (n[1] - s[1]), T + (k + w) * HSTEP];
    }
    s = n;
  }
  return [NaN, NaN, NaN];
}

/* a crossing point as [long, right]: meters past the hoop center along the line
   from the first fitted frame to the hoop, and meters to the shooter's right */
function splitCrossing(p, a) {
  let ux = a.hoop_x - a.x[0], uy = a.hoop_y - a.y[0];
  const n = Math.hypot(ux, uy); ux /= n; uy /= n;
  const dx = p[0] - a.hoop_x, dy = p[1] - a.hoop_y;
  return [dx * ux + dy * uy, uy * dx - ux * dy];
}

/* the 90% interval on one shot: NRES reruns with the noise times mult, the
   lowest and highest 5% left out. Returns [low, high] for long and for right,
   and the reruns themselves. */
function shotInterval(a, model, mult, noise, g) {
  const SZ = noise.vertical * mult, SH = noise.horizontal * mult,
        T = a.t.reduce((p, q) => p + q, 0) / a.t.length;   // the middle of the fitted frames
  const L = [], R = [], runs = [];
  for (let b = 0; b < NRES; b++) {
    const f = fitShort(a.t, a.x.map(v => v + SH * g()), a.y.map(v => v + SH * g()),
                       a.z.map(v => v + SZ * g()));
    const p = model === 'drag' ? crossDrag(f, T) : crossParabola(f);
    if (!isFinite(p[0])) continue;
    const q = splitCrossing(p, a);
    L.push(q[0]); R.push(q[1]); runs.push(q);
  }
  L.sort((p, q) => p - q); R.sort((p, q) => p - q);
  const m = L.length, lo = Math.round(m / 20), hi = m - 1 - lo;
  return {long: [L[lo], L[hi]], right: [R[lo], R[hi]], runs};
}

mountDemo({
  coverage: {
    async data() {
      const d = await (await fetch('data/coverage-shots.json')).json();
      return {set: d.arcs, noise: d.tracking_noise_m, cache: {}};
    },
    setting: '391 real three-point shots, each cut to the 7 frames after the hand lets go. ' +
             'For each one the fit is taken as the true flight, the tracker&rsquo;s noise is added ' +
             'to it at the frame times and the points are refit, 200 times. ' +
             'The middle 90% of the reruns is the interval, and the interval is checked ' +
             'against where that ball really came down through rim height.',
    source: {kind: 'measured', text: 'SportVU optical tracking, 2015&ndash;16 NBA season, 25&nbsp;Hz, the course training set. The 391 shots are the ones that come down through rim height before touching the rim or the backboard, so the crossing can be read off the frames.'},
    caption: 'One thin bar a shot: its 90% interval, drawn from where the ball really came ' +
             'down (the zero line). A green bar crosses the zero line, so it contains the real ' +
             'crossing. A red bar misses it, and a red bar above the line is an interval that ' +
             'sits past where the ball came down (long, or across, to its right).',
    controls: [
      {key: 'mult', label: 'noise assumed', min: 1, max: 3, step: 0.5, value: 1, dp: 1,
       fmt: v => v === 1 ? '×1, the header' : '×' + v.toFixed(1) + ' the header'}
    ],
    segments: [
      {key: 'model', label: 'model', value: 'parabola', options: [
        {value: 'parabola', label: 'gravity only'}, {value: 'drag', label: 'gravity and drag'}]},
      {key: 'dir', label: 'direction', value: 'long', options: [
        {value: 'long', label: 'long or short'}, {value: 'right', label: 'left or right'}]}
    ],
    panels: [{label: 'interval, from the real crossing', unit: 'cm', height: 260, xAxis: true,
              xLabel: 'shots, in order of where the interval sits', xUnit: '', xScale: 1}],
    readouts: [
      {key: 'n',   label: 'shots checked'},
      {key: 'in',  label: 'real crossing inside its 90% interval'},
      {key: 'neg', label: 'came down short of it (across: to its left)'},
      {key: 'pos', label: 'came down past it (across: to its right)'},
      {key: 'wid', label: 'median interval width'}
    ],
    /* every shot's interval for one model and noise, from where the ball came
       down, both directions, made once and kept */
    intervals(model, mult) {
      const key = model + mult;
      if (this.cache[key]) return this.cache[key];
      const g = gaussFrom(mulberry(310));
      return (this.cache[key] = this.set.map(a => {
        const r = shotInterval(a, model, mult, this.noise, g);
        const seen = splitCrossing([a.seen_x, a.seen_y], a);
        return {long: [r.long[0] - seen[0], r.long[1] - seen[0]],
                right: [r.right[0] - seen[1], r.right[1] - seen[1]]};
      }));
    },
    compute(s) {
      const rows = this.intervals(s.model, s.mult).map(r => r[s.dir])
        .sort((p, q) => (p[0] + p[1]) - (q[0] + q[1]));
      const N = rows.length, Y = 150;
      let inside = 0, neg = 0, pos = 0;
      const clip = v => Math.max(-Y, Math.min(Y, v));
      const polys = rows.map(([lo, hi], i) => {
        const ok = lo <= 0 && hi >= 0;
        if (ok) inside++; else if (lo > 0) neg++; else pos++;
        return {cls: ok ? 'poly' : 'poly-over', pts: [
          {x: i, y: clip(100 * lo)}, {x: i + 0.8, y: clip(100 * lo)},
          {x: i + 0.8, y: clip(100 * hi)}, {x: i, y: clip(100 * hi)}]};
      });
      const w = rows.map(r => r[1] - r[0]).sort((p, q) => p - q);
      const pct = k => k + ' of ' + N + ' (' + (100 * k / N).toFixed(0) + '%)';
      return {
        panels: [{x: [0, N], y: [0, 0], range: [0, N], opts: {yRange: [-Y, Y], polys}}],
        readouts: {n: String(N), in: pct(inside), neg: pct(neg), pos: pct(pos),
                   wid: (100 * w[N >> 1]).toFixed(0) + ' cm'}
      };
    }
  }
});

/* Lecture 28's own figures. The counts are read from data/coverage-shots.json,
   which lectures/coverage_real_shots.py writes from data/shots/train.json with
   1000 resamples a shot. Shot 1144 (example pack) is drawn with lecture 27's own
   draws: seed 1144, each draw shifting the heights, then x, then y, by the
   tracker's noise, so the numbers match that deck. The noise is added to the
   recorded frames, the code's shortcut: for these least-squares fits that gives the
   same refit, draw for draw, as adding it to the fitted arc, which is how the
   decks teach it. fitShort, crossParabola and
   splitCrossing, and RIM and G, come from the page's demo module in the same
   bundle; mulberry, gaussFrom and diagram from the kit.
   lec28-problem:  1144's 1000 resampled crossings from above, the 90% interval
                   past the center, and where the tracked ball came down.
   lec28-claim:    1144 and the next nine shots in the file, each with its 90% interval
                   along the line and where its ball came down: coverage on ten shots.
   lec28-interp:   1144's frames either side of rim height, the straight line
                   between them and the crossing read off it.
   lec28-bars:     every interval minus the real crossing, one bar a shot, sorted
                   (animated); data-dir x, y, long or right (two, or four in a grid), data-model parabola,
                   drag or parabola x2 (twice the noise, long and right only).
   lec28-offsets:  where each ball came down minus where the parabola said, along
                   and across.
   lec28-answer:   the share inside for each way of measuring.
   An animation plays when its slide comes on and has a Replay button. */
(() => {
  const FIGS = ['lec28-problem', 'lec28-claim', 'lec28-interp',
                'lec28-bars', 'lec28-offsets', 'lec28-answer'];
  const hosts = f => document.querySelectorAll('[data-fig="' + f + '"] .fig-body');
  if (!FIGS.some(f => hosts(f).length)) return;
  const ID = 1144, HOOP_R = 0.2286;
  const cm = v => (100 * v).toFixed(0);
  const m2 = v => v.toFixed(2).replace('-', '−');
  const fmtN = n => n.toLocaleString('en-US');

  const animate = (host, n, draw, tick) => {
    draw(n);
    const slide = host.closest('.deck-slide'), fig = host.closest('figure');
    if (!slide) return;
    let timer = null;
    const play = () => {
      clearTimeout(timer);
      let i = 0;
      const go = () => { draw(i); if (i++ < n) timer = setTimeout(go, tick); };
      go();
    };
    if (fig) {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'sweep-replay'; btn.textContent = 'Replay';
      btn.addEventListener('click', play);
      fig.after(btn);
    }
    let was = slide.classList.contains('on');
    if (was) play();
    new MutationObserver(() => {
      const on = slide.classList.contains('on');
      if (on && !was) play();
      if (!on) clearTimeout(timer);
      was = on;
    }).observe(slide, {attributes: true, attributeFilter: ['class']});
  };
  const redraw = (host, spec) => { host.textContent = ''; diagram(host, spec); };
  const ring = (cx, cy, r, n = 120) => {
    const x = [], y = [];
    for (let j = 0; j <= n; j++) { x.push(cx + r * Math.cos(2 * Math.PI * j / n)); y.push(cy + r * Math.sin(2 * Math.PI * j / n)); }
    return {x, y};
  };
  const split2 = (host, ...flex) => {
    Object.assign(host.style, {display: 'flex', gap: '1.4rem', alignItems: 'flex-end'});
    return flex.map(f => { const d = document.createElement('div'); d.style.cssText = 'flex:' + f + ' 1 0;min-width:0'; host.append(d); return d; });
  };
  /* a parabola through the 9 frames centered on frame i: its height curvature
     times 2 is the vertical acceleration there (assignment 5) */
  const accelAt = (t, z, i) => {
    let s = [0, 0, 0, 0, 0], r = [0, 0, 0];
    for (let k = i - 4; k <= i + 4; k++) {
      const u = t[k] - t[i];
      for (let p = 0; p < 5; p++) s[p] += Math.pow(u, p);
      for (let p = 0; p < 3; p++) r[p] += z[k] * Math.pow(u, p);
    }
    const A = [[s[0], s[1], s[2], r[0]], [s[1], s[2], s[3], r[1]], [s[2], s[3], s[4], r[2]]];
    for (let c = 0; c < 3; c++) for (let q = 0; q < 3; q++) if (q !== c) {
      const f = A[q][c] / A[c][c]; for (let j = c; j < 4; j++) A[q][j] -= f * A[c][j];
    }
    return 2 * A[2][3] / A[2][2];
  };

  Promise.all([fetch('data/coverage-shots.json').then(r => r.json()),
               fetch('data/example/train.json').then(r => r.json())]).then(([D, E]) => {
    const A = D.arcs, a = A.find(q => q.id === ID), whole = E.shots.find(q => q.id === ID);
    const N = A.length, noise = E.header.tracking_noise;

    /* lecture 27's 1000 draws on 1144 */
    const g = gaussFrom(mulberry(1144)), runs = [];
    for (let b = 0; b < 1000; b++) {
      const Z = a.z.map(v => v + noise.vertical_m * g()), X = a.x.map(v => v + noise.horizontal_m * g()),
            Y = a.y.map(v => v + noise.horizontal_m * g());
      const p = crossParabola(fitShort(a.t, X, Y, Z));
      runs.push(splitCrossing(p, a));
    }
    const iv90 = vals => { const s = [...vals].sort((p, q) => p - q); return [s[50], s[949]]; };
    const ivL = iv90(runs.map(q => q[0]));
    const seen = splitCrossing([a.seen_x, a.seen_y], a);

    /* ---- from above, near the hoop: up is long (past the center), right is the shooter's right ---- */
    const above = (extra, title) => {
      const xr = [-0.8, 0.6], yr = [-0.32, 1.32], hr = ring(0, 0, HOOP_R);
      return Object.assign({w: 240, h: 282, xRange: xr, yRange: yr, title,
        curves: [{x: hr.x, y: hr.y, cls: 'rim'}],
        leads: [{from: [xr[0], 0], to: [xr[1], 0], cls: 'cast'}, {from: [0, yr[0]], to: [0, yr[1]], cls: 'cast'}],
        notes: [{x: xr[1], y: 0, dy: -4, anchor: 'end', text: 'right →'},
                {x: 0, y: yr[1], dx: 4, dy: 10, anchor: 'start', text: '↑ long'},
                {x: HOOP_R, y: 0, dx: 3, dy: 12, anchor: 'start', text: 'rim'}]}, extra);
    };
    const bracket = (lo, hi, x) => [
      {from: [x, lo], to: [x, hi], cls: 'ivline'}, {from: [x - 0.02, lo], to: [x + 0.04, lo], cls: 'ivline'},
      {from: [x - 0.02, hi], to: [x + 0.04, hi], cls: 'ivline'}];

    /* ---- lec28-problem ---- */
    hosts('lec28-problem').forEach(host => {
      host.style.cssText = 'max-width:calc(60vh * 0.85);margin:0 auto';
      const spec = above({
        alt: 'Shot 1144 at rim height from above. The 1000 resampled crossings make a streak past the rim. The middle 90% runs from ' + m2(ivL[0]) + ' to ' + m2(ivL[1]) + ' m past the hoop center. The tracked ball came down ' + m2(seen[0]) + ' m past the center, through the hoop, short of the whole interval.',
        points: [...runs.map(q => ({x: q[1], y: q[0], r: 1.1, cls: 'run'})), {x: seen[1], y: seen[0], r: 4.6, cls: 'seenpt'}]},
        '1000 resamples of shot 1144');
      spec.leads.push(...bracket(ivL[0], ivL[1], -0.74));
      spec.notes.push({x: -0.74, y: ivL[1], dx: 7, dy: 4, anchor: 'start', cls: 'acc', text: m2(ivL[1]) + ' m'},
                      {x: -0.74, y: ivL[0], dx: 7, dy: 4, anchor: 'start', cls: 'acc', text: m2(ivL[0]) + ' m'},
                      {x: -0.74, y: (ivL[0] + ivL[1]) / 2, dx: 7, dy: 4, anchor: 'start', cls: 'acc', text: '90%'},
                      {x: seen[1], y: seen[0], dx: -8, dy: -6, anchor: 'end', cls: 'acc', text: 'the ball'});
      diagram(host, spec);
    });

    /* ---- lec28-claim ---- */
    /* 1144 (lecture 27's draws) and the first nine other shots in the file, not
       chosen: each one's 90% interval along its line and where its ball came down */
    hosts('lec28-claim').forEach(host => {
      const ten = [a, ...A.filter(q => q !== a).slice(0, 9)], g2 = gaussFrom(mulberry(310));
      const rows = ten.map(s => {
        let iv = ivL;
        if (s !== a) {
          const L = [];
          for (let b = 0; b < 1000; b++) {
            const Z = s.z.map(v => v + noise.vertical_m * g2()), X = s.x.map(v => v + noise.horizontal_m * g2()),
                  Y = s.y.map(v => v + noise.horizontal_m * g2());
            const p = crossParabola(fitShort(s.t, X, Y, Z));
            if (isFinite(p[0])) L.push(splitCrossing(p, s)[0]);
          }
          L.sort((p, q) => p - q);
          const lo = Math.round(L.length / 20);
          iv = [L[lo], L[L.length - 1 - lo]];
        }
        const c = splitCrossing([s.seen_x, s.seen_y], s)[0];
        return {lo: iv[0], hi: iv[1], c, ok: iv[0] <= c && c <= iv[1]};
      });
      const inside = rows.filter(r => r.ok).length;
      const top = Math.max(...rows.map(r => Math.max(r.hi, r.c))), bot = Math.min(...rows.map(r => Math.min(r.lo, r.c)));
      const yr = [Math.floor(10 * bot) / 10 - 0.05, Math.ceil(10 * top) / 10 + 0.3];
      const leads = [], points = [];
      rows.forEach((r, i) => {
        const cls = r.ok ? 'ivin' : 'ivout';
        leads.push({from: [i, r.lo], to: [i, r.hi], cls}, {from: [i - 0.15, r.lo], to: [i + 0.15, r.lo], cls},
                   {from: [i - 0.15, r.hi], to: [i + 0.15, r.hi], cls});
        points.push({x: i, y: r.c, r: 4.2, cls: 'seenpt'});
      });
      leads.push({from: [-0.6, 0], to: [9.6, 0], cls: 'cast'});
      diagram(host, {w: 460, h: 190, xRange: [-2.8, 9.8], yRange: yr,
        alt: 'Shot 1144 and nine more real shots, each with its 90% interval along the line to the hoop and its crossing. ' + inside + ' of the 10 intervals contain their crossing.',
        leads, points,
        notes: [{x: -0.6, y: yr[1], dy: 10, anchor: 'start', text: '↑ m past the hoop center'},
                {x: -0.6, y: 1, dx: -3, dy: 4, anchor: 'end', text: '1 m'},
                {x: -0.6, y: 0, dx: -3, dy: 4, anchor: 'end', text: 'hoop center'},
                {x: 0, y: rows[0].hi, dy: -6, anchor: 'middle', text: 'shot 1144'},
                {x: 0, y: rows[0].c, dy: 18, anchor: 'middle', cls: 'acc', text: 'crossing'},
                {x: 9.6, y: yr[1], dy: 10, anchor: 'end', cls: 'acc', text: inside + ' of these 10 contain their crossing'}]});
    });

    /* a whole shot's top, its last frame above rim height (k) and where it leaves the free-fall band */
    const flight = s => {
      const t = s.t, z = s.z, top = z.indexOf(Math.max(...z));
      let k = top; while (k < z.length - 1 && !(z[k] >= RIM && z[k + 1] < RIM)) k++;
      const acc = z.map((_, i) => i >= 4 && i < z.length - 4 ? accelAt(t, z, i) : NaN);
      let end = z.length - 1;
      for (let i = top; i <= z.length - 4; i++) {
        if ([0, 1, 2, 3].every(j => isFinite(acc[i + j]) && Math.abs(acc[i + j] + G) >= 5) || z[i] < RIM) { end = i - 1; break; }
      }
      return {t, z, acc, top, k, end, touched: end < k - 4};
    };
    /* ---- lec28-interp: the crossing read off the frames ---- */
    hosts('lec28-interp').forEach(host => {
      const f = flight(whole), k = f.k, t0 = whole.t[k];
      const ts = [], zs = [];
      for (let i = k - 3; i <= k + 3; i++) { ts.push(whole.t[i] - t0); zs.push(whole.z[i]); }
      const q = (whole.z[k] - RIM) / (whole.z[k] - whole.z[k + 1]), tc = q * (whole.t[k + 1] - t0);
      const xr = [ts[0] - 0.01, ts[ts.length - 1] + 0.01], yr = [RIM - 0.75, RIM + 0.75];
      diagram(host, {w: 460, h: 210, xRange: xr, yRange: yr,
        alt: 'Shot 1144 near rim height: the tracked frames 40 ms apart, the two either side of rim height joined by a straight line, and the crossing where that line meets 3.048 m.',
        leads: [{from: [xr[0], RIM], to: [xr[1], RIM], cls: 'cast'}, {from: [0, whole.z[k]], to: [whole.t[k + 1] - t0, whole.z[k + 1]], cls: 'ivline'}],
        points: [...ts.map((t, i) => ({x: t, y: zs[i], r: 3, cls: 'frame'})), {x: tc, y: RIM, r: 4.4, cls: 'seenpt'}],
        notes: [{x: xr[0], y: RIM, dx: 4, dy: -4, anchor: 'start', text: 'rim height, 3.048 m'},
                {x: tc, y: RIM, dx: 8, dy: 16, anchor: 'start', cls: 'acc', text: 'crossing read off the line'},
                {x: xr[1], y: yr[0], dy: -5, anchor: 'end', text: 'time from the last frame above rim height (s) →'},
                {x: xr[0], y: yr[1], dx: 4, dy: 10, anchor: 'start', text: '↑ height (m)'}]});
    });

    /* ---- lec28-bars ---- */
    const barsFor = (model, dir) => {
      const get = {long: q => [q.iv[model][0], q.seen[0]], right: q => [q.iv[model][1], q.seen[1]],
                   x: q => [q.ivc[model][0], q.seen_court[0]], y: q => [q.ivc[model][1], q.seen_court[1]]}[dir];
      return A.map(q => { const [iv, s] = get(q); return [iv[0] - s, iv[1] - s]; })
              .sort((p, q) => (p[0] + p[1]) - (q[0] + q[1]));
    };
    const WORDS = {long: ['short of it', 'past it'], right: ['to its left', 'to its right'],
                   x: ['below it in x', 'above it in x'], y: ['below it in y', 'above it in y']};
    /* returns draw(i), which shows the first i of STEPS parts of the shots */
    const barsDraw = (host, model, dir, label, W = 460, H = 220, corner = false) => {   // corner: only the share inside, bottom right
      const rows = barsFor(model, dir), Y = 1.6;
      let inside = 0, neg = 0, pos = 0;
      rows.forEach(([lo, hi]) => { if (lo <= 0 && hi >= 0) inside++; else if (lo > 0) neg++; else pos++; });
      const widthMed = rows.map(r => r[1] - r[0]).sort((p, q) => p - q)[N >> 1];
      const clip = v => Math.max(-Y, Math.min(Y, v));
      const STEPS = 30, w = WORDS[dir], ry = Math.max(-1.0, -Y + 2 * Y * 38 / H);   // readout clear of the bottom
      const draw = i => {
        const n = Math.round(N * i / STEPS);
        const areas = rows.slice(0, n).map(([lo, hi], k) => ({cls: lo <= 0 && hi >= 0 ? 'bin' : 'bout',
          pts: [{x: k, y: clip(lo)}, {x: k + 0.75, y: clip(lo)}, {x: k + 0.75, y: clip(hi)}, {x: k, y: clip(hi)}]}));
        const notes = [
          {x: 0, y: Y, dx: 4, dy: 10, anchor: 'start', text: label},
          {x: N, y: 0, dy: 14, anchor: 'end', text: 'where the ball came down'},
          ...[-1, 1].map(v => ({x: 0, y: v, dx: -2, dy: 4, anchor: 'end', text: (v > 0 ? '+' : '−') + '1 m'}))];
        const share = 'inside: ' + inside + ' of ' + N + ' (' + (100 * inside / N).toFixed(1) + '%)';
        if (i === STEPS && corner) notes.push({x: N, y: ry, dy: 28, anchor: 'end', cls: 'acc', text: share});
        else if (i === STEPS) notes.push(
          {x: N * 0.03, y: ry, anchor: 'start', cls: 'acc', text: share},
          {x: N * 0.03, y: ry, dy: 14, anchor: 'start', cls: 'hi', text: 'came down ' + w[0] + ': ' + neg + ',  ' + w[1] + ': ' + pos},
          {x: N * 0.03, y: ry, dy: 28, anchor: 'start', text: 'median width ' + cm(widthMed) + ' cm'});
        redraw(host, {w: W, h: H, xRange: [-22 * (N + 20) / W, N + 4], yRange: [-Y, Y], zero: true,
          alt: 'One bar for each of the ' + N + ' shots: its 90% interval (' + label + '), slid so the ball sits on the zero line. ' + inside + ' contain the ball; of the misses ' + neg + ' came down ' + w[0] + ' and ' + pos + ' ' + w[1] + '.',
          areas, notes});
      };
      return draw;
    };
    const BAR_STEPS = 30;
    const LABELS = {long: '↑ long/short interval, from where the ball came down', right: '↑ left/right interval, from where the ball came down',
                    x: '↑ court x interval, from where the ball came down', y: '↑ court y interval, from where the ball came down'};
    const SHORT = {x: '↑ court x (m)', y: '↑ court y (m)', long: '↑ long/short (m)', right: '↑ left/right (m)'};
    hosts('lec28-bars').forEach(host => {
      const fig = host.closest('figure'), model = fig.dataset.model || 'parabola';
      const dirs = (fig.dataset.dir || 'long').split(',');
      let draws;
      if (dirs.length === 1) draws = [barsDraw(host, model, dirs[0], LABELS[dirs[0]])];
      else if (dirs.length === 4) {   /* two rows of two */
        Object.assign(host.style, {display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem 1.4rem'});
        draws = dirs.map(d => {
          const pane = document.createElement('div'); pane.style.minWidth = '0'; host.append(pane);
          return barsDraw(pane, model, d, SHORT[d], 360, 140, true);
        });
      } else {
        const panes = split2(host, ...dirs.map(() => 1));
        draws = dirs.map((d, j) => barsDraw(panes[j], model, d, SHORT[d], 300, 250));
      }
      animate(host, BAR_STEPS, i => draws.forEach(d => d(i)), 60);   // every pane together, one Replay
    });

    /* ---- lec28-offsets ---- */
    hosts('lec28-offsets').forEach(host => {
      const panes = split2(host, 1, 1);
      [0, 1].forEach(j => {
        const off = A.map(q => q.seen[j] - q.pred.parabola[j]);
        const srt = [...off].sort((p, q) => p - q), med = srt[srt.length >> 1];
        const W = 0.05, bins = {};
        off.forEach(v => { const b = Math.floor(v / W); bins[b] = (bins[b] || 0) + 1; });
        const areas = Object.entries(bins).map(([b, c]) => ({cls: 'bin', pts: [
          {x: b * W, y: 0}, {x: (+b + 1) * W - 0.004, y: 0}, {x: (+b + 1) * W - 0.004, y: c}, {x: b * W, y: c}]}));
        diagram(panes[j], {w: 300, h: 210, xRange: [-1.2, 0.8], yRange: [0, 75],
          title: j ? 'across: came down minus predicted (m)' : 'long/short: came down minus predicted (m)',
          alt: (j ? 'Across' : 'Along') + ' the line to the hoop, where each of the ' + N + ' balls came down minus where the parabola said. The median is ' + cm(med) + ' cm.',
          areas,
          leads: [{from: [0, 0], to: [0, 72], cls: 'cast'}, {from: [med, 0], to: [med, 66], cls: 'medline'}],
          notes: [...[-1, -0.5, 0, 0.5].map(v => ({x: v, y: 0, dy: 12, anchor: 'middle', text: v.toFixed(1)})),
                  {x: med, y: 58, dx: j ? 5 : -5, dy: 4, anchor: j ? 'start' : 'end', cls: 'hi', text: 'median ' + (Math.round(100 * med) === 0 ? '0' : (med < 0 ? '−' : '+') + Math.abs(100 * med).toFixed(0)) + ' cm'}]});
      });
    });

    /* ---- lec28-answer ---- */
    hosts('lec28-answer').forEach(host => {
      const inside = (get) => A.filter(q => { const [iv, s] = get(q); return iv[0] <= s && s <= iv[1]; }).length;
      const bars = [['court x', 'gravity only', q => [q.ivc.parabola[0], q.seen_court[0]], 'bmute'],
                    ['court y', 'gravity only', q => [q.ivc.parabola[1], q.seen_court[1]], 'bmute'],
                    ['across', 'gravity only', q => [q.iv.parabola[1], q.seen[1]], 'bin'],
                    ['long/short', 'gravity only', q => [q.iv.parabola[0], q.seen[0]], 'bout'],
                    ['long/short', 'with drag', q => [q.iv.drag[0], q.seen[0]], 'bout']];
      const areas = [], notes = [];
      bars.forEach(([lab, model, get, cls], i) => {
        const n = inside(get), top = 100 * n / N, x = i * 1.3;
        areas.push({cls, pts: [{x, y: 0}, {x: x + 0.9, y: 0}, {x: x + 0.9, y: top}, {x, y: top}]});
        notes.push({x: x + 0.45, y: top, dy: -5, anchor: 'middle', text: top.toFixed(1) + '%'},
                   {x: x + 0.45, y: 0, dy: 12, anchor: 'middle', text: lab},
                   {x: x + 0.45, y: 0, dy: 25, anchor: 'middle', text: model});
      });
      notes.push({x: 6.4, y: 90, dy: 4, anchor: 'start', cls: 'hi', text: '90% claimed'});
      diagram(host, {w: 460, h: 210, xRange: [-0.3, 7.6], yRange: [-24, 108], axes: false,
        alt: 'Of ' + N + ' shots, the share whose real crossing is inside its 90% interval, for each way of measuring.',
        areas, leads: [{from: [-0.2, 90], to: [6.3, 90], cls: 'claimline'}, {from: [-0.2, 0], to: [6.3, 0], cls: 'zeroline'}], notes});
    });

    /* lecture 27's numbers, for anyone checking the deck against it */
  });
})();
})();

(() => {
const mountDemo = () => {};
/* Extrapolation on the week's example shot, 1144 (data/example/train.json,
   public, in no student's pack, made). The fit is assignment 8's: the frames
   after the last upward push, a parabola in height with gravity held at 9.81
   (or fitted, for comparison), straight lines across the floor, and the falling
   crossing of rim height. The crossing is split as the A8 example program
   splits it: meters past the hoop center along the line from the first fitted
   frame to the hoop, and meters to the right of that line. Each rerun adds the
   tracker's own noise, from the file's header, to every fitted frame. Nothing
   here is tuned.

   The xa* functions are shared with lecture 29's figures, which the deck
   bundle loads after this module, so the page and the deck compute alike. */

const XA = {ID: 1144, RIM: 3.048, G: 9.81, DRAWS: 1000, LEAVE: 50, SEED: 1144, DT: 0.04,
            /* frames after the last push in the example pack's short, medium
               and long records (the median over the 12 records of each) */
            LENGTHS: [7, 11, 15]};

/* least squares of v on the columns of A (rows of basis values) */
function xaLsq(rows, v) {
  const n = rows[0].length, M = Array.from({length: n}, () => new Float64Array(n + 1));
  for (let k = 0; k < rows.length; k++)
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) M[i][j] += rows[k][i] * rows[k][j];
      M[i][n] += rows[k][i] * v[k];
    }
  for (let k = 0; k < n; k++) {
    let p = k;
    for (let i = k + 1; i < n; i++) if (Math.abs(M[i][k]) > Math.abs(M[p][k])) p = i;
    [M[k], M[p]] = [M[p], M[k]];
    for (let i = 0; i < n; i++) {
      if (i === k) continue;
      const f = M[i][k] / M[k][k];
      for (let c = k; c <= n; c++) M[i][c] -= f * M[k][c];
    }
  }
  return Array.from({length: n}, (_, i) => M[i][n] / M[i][i]);
}

/* the last frame before the top where a parabola through the 9 frames
   centered on it curves upward, so the hand is still pushing (A8's rule) */
function xaLastPush(t, z) {
  let top = 0;
  for (let i = 1; i < z.length; i++) if (z[i] > z[top]) top = i;
  let last = 4;
  for (let i = 4; i < Math.min(top, t.length - 4); i++) {
    const rows = [], v = [];
    for (let j = i - 4; j <= i + 4; j++) { const d = t[j] - t[i]; rows.push([1, d, d * d]); v.push(z[j]); }
    if (xaLsq(rows, v)[2] > 0) last = i;
  }
  return last;
}

/* fit frames given as times from the first fitted frame. Height: gravity held
   (a line through z + g t^2 / 2) or fitted (a parabola). Lines in x and y. */
function xaFit(T, X, Y, Z, freeG) {
  const lin = T.map(t => [1, t]);
  const cx = xaLsq(lin, X), cy = xaLsq(lin, Y);
  const cz = freeG ? xaLsq(T.map(t => [1, t, t * t]), Z)
                   : [...xaLsq(lin, Z.map((z, i) => z + 0.5 * XA.G * T[i] * T[i])), -XA.G / 2];
  return {cx, cy, cz};
}
const xaZ = (f, t) => f.cz[0] + f.cz[1] * t + f.cz[2] * t * t;
const xaXY = (f, t) => [f.cx[0] + f.cx[1] * t, f.cy[0] + f.cy[1] * t];

/* the later time the fitted height passes rim height, or null if it never does */
function xaCross(f) {
  const [c, b, a] = f.cz;
  if (!(a < 0)) return null;
  const disc = b * b - 4 * a * (c - XA.RIM);
  if (disc < 0) return null;
  return (-b - Math.sqrt(disc)) / (2 * a);
}

/* the shot as fitted from n frames after the last push, and DRAWS reruns.
   Times are after release, the last push frame. */
function xaStudy(s, n, freeG = false, draws = XA.DRAWS, seed = XA.SEED, noise) {
  const lp = xaLastPush(s.t, s.z), first = lp + 1, t0 = s.t[first];
  const T = [], X = [], Y = [], Z = [];
  for (let i = first; i < first + n; i++) { T.push(s.t[i] - t0); X.push(s.x[i]); Y.push(s.y[i]); Z.push(s.z[i]); }
  const x0 = X[0], y0 = Y[0];
  const ux0 = s.hoop_x - x0, uy0 = s.hoop_y - y0, un = Math.hypot(ux0, uy0);
  const ux = ux0 / un, uy = uy0 / un;
  /* meters past the hoop center along the line to it, and right of that line */
  const split = (px, py) => { const dx = px - s.hoop_x, dy = py - s.hoop_y; return [dx * ux + dy * uy, uy * dx - ux * dy]; };
  /* along the shot from the first fitted frame, toward the hoop */
  const along = (px, py) => (px - x0) * ux + (py - y0) * uy;
  const rel = s.t[lp], off = t0 - rel;         /* fit time + off = time after release */
  const at = f => { const tc = xaCross(f); return tc === null ? null : {tc: tc + off, p: split(...xaXY(f, tc))}; };

  const base = xaFit(T, X, Y, Z, freeG), bc = at(base);
  const g = gaussFrom(mulberry(seed)), SV = noise.vertical_m, SH = noise.horizontal_m;
  const runs = [];
  for (let k = 0; k < draws; k++) {
    const Zk = Z.map(v => v + SV * g()), Xk = X.map(v => v + SH * g()), Yk = Y.map(v => v + SH * g());
    const f = xaFit(T, Xk, Yk, Zk, freeG);
    runs.push({f, c: at(f)});
  }
  const ok = runs.filter(r => r.c);
  const pct = vals => { const v = vals.slice().sort((p, q) => p - q), m = v.length;
    const L = Math.round(XA.LEAVE * m / draws); return [v[L], v[m - 1 - L]]; };
  const longI = ok.length > 20 ? pct(ok.map(r => r.c.p[0])) : [NaN, NaN];
  const rightI = ok.length > 20 ? pct(ok.map(r => r.c.p[1])) : [NaN, NaN];
  return {s, n, freeG, lp, first, rel, off, T, X, Y, Z, base, bc, runs, ok, longI, rightI, split, along, ux, uy, x0, y0,
          tLast: T[T.length - 1] + off, tMid: T.reduce((p, q) => p + q, 0) / T.length + off,
          /* the 5th and 95th percentile across reruns of the position along the
             shot at time t after release, as the offset from the fit's own */
          spreadAt: t => { const ft = t - off, b = along(...xaXY(base, ft));
            return pct(runs.map(r => along(...xaXY(r.f, ft)) - b)); },
          /* the same in height */
          spreadZ: t => { const ft = t - off, b = xaZ(base, ft); return pct(runs.map(r => xaZ(r.f, ft) - b)); }};
}

/* where the tracked ball came down through rim height: the frame before it
   falls below, and a straight line to the next frame, split as above */
function xaObserved(st) {
  const {s} = st;
  let top = 0;
  for (let i = 1; i < s.z.length; i++) if (s.z[i] > s.z[top]) top = i;
  for (let k = top; k < s.z.length - 1; k++)
    if (s.z[k] >= XA.RIM && s.z[k + 1] < XA.RIM) {
      const f = (s.z[k] - XA.RIM) / (s.z[k] - s.z[k + 1]);
      const x = s.x[k] + f * (s.x[k + 1] - s.x[k]), y = s.y[k] + f * (s.y[k + 1] - s.y[k]);
      return {t: s.t[k] + f * (s.t[k + 1] - s.t[k]) - st.rel, x, y, p: st.split(x, y)};
    }
  return null;
}

if (typeof document !== 'undefined') mountDemo({
  extrap: {
    async data() {
      const d = await (await fetch('data/example/train.json')).json();
      return {shot: d.shots.find(q => q.id === XA.ID), noise: d.header.tracking_noise};
    },
    setting: 'Example shot 1144, cut a chosen number of frames after the ball leaves the hand. ' +
             'The frames are fitted and the fit is carried to where the ball comes down through rim ' +
             'height. Then the fit is taken as the true flight, the tracker&rsquo;s own noise is added ' +
             'to it at every frame time, and the fit is run again, 1000 times. Only the number of frames changes.',
    source: {kind: 'measured', text: 'SportVU optical tracking, 2015&ndash;16 NBA season, 25&nbsp;Hz, in meters, the example pack&rsquo;s shot 1144. The noise added is the header&rsquo;s: 3.07&nbsp;cm vertical and 2.84&nbsp;cm horizontal per frame.'},
    caption: 'Top: the shot from the side, with 40 of the reruns, the tracked frames in gray, rim height ' +
             'dashed and a square where the tracked ball came down. Bottom: how far apart the reruns put the ' +
             'ball along the shot at each moment (the middle 90% of them). The shaded block is the fitted ' +
             'frames. The spread is smallest in the middle of them and grows in a straight line after.',
    segments: [{key: 'g', label: 'gravity', value: 'held', options: [
      {value: 'held', label: 'held at 9.81'}, {value: 'free', label: 'fitted'}]}],
    controls: [{key: 'n', label: 'frames fitted', min: 4, max: 22, step: 1, value: 7, dp: 0}],
    panels: [{label: 'height', unit: 'm', height: 240, xAxis: true,
              xLabel: 'along the shot', xUnit: 'm', xScale: 1, yClamp: [2.6, 5.4]},
             {label: '90% spread along the shot', unit: 'cm', height: 200, xAxis: true,
              xLabel: 'time after release', xUnit: 's', xScale: 1}],
    readouts: [
      {key: 'seen', label: 'last fitted frame'},
      {key: 'when', label: 'comes down through rim height'},
      {key: 'long', label: '90% interval, past the center'},
      {key: 'wide', label: 'width'},
      {key: 'right', label: '90% interval, right of the line'},
      {key: 'real', label: 'where the ball came down'},
      {key: 'note', label: ''}
    ],
    compute(st) {
      const s = this.shot, n = Math.round(st.n), freeG = st.g === 'free';
      const r = xaStudy(s, n, freeG, XA.DRAWS, XA.SEED, this.noise), obs = xaObserved(r);
      const tEnd = 1.35, cm = v => (100 * v).toFixed(0);
      /* the side view: along the shot against height, frames and fits */
      const ft = linspace(-r.off, tEnd - r.off, 160);
      const side = f => ({x: Float64Array.from(ft, t => r.along(...xaXY(f, t))), y: Float64Array.from(ft, t => xaZ(f, t))});
      const bs = side(r.base);
      const tracked = [];
      for (let i = r.lp; i < s.t.length && s.t[i] - r.rel <= tEnd; i++)
        tracked.push({x: r.along(s.x[i], s.y[i]), y: s.z[i]});
      const fanned = r.runs.slice(0, 40).map(q => ({...side(q.f), cls: 'cast'}));
      /* the spread along the shot against time after release */
      const TS = linspace(0, tEnd, 120), lo = new Float64Array(120), hi = new Float64Array(120), hw = new Float64Array(120);
      TS.forEach((t, i) => { const [a, b] = r.spreadAt(t); lo[i] = a; hi[i] = b; hw[i] = 100 * (b - a); });
      const ok = r.ok.length > 20;
      return {
        panels: [
          {x: bs.x, y: bs.y, range: [-0.6, 8.2],
           opts: {label: 'height, from the side',
             curves: fanned,
             scatter: [{x: tracked.map(p => p.x), y: tracked.map(p => p.y), cls: 'scatter', r: 2.4}],
             rings: r.X.map((x, i) => ({x: r.along(x, r.Y[i]), y: r.Z[i]})),
             marks: obs ? [{t: r.along(obs.x, obs.y), y: XA.RIM, square: true, text: 'came down', dx: -8, dy: 18}] : [],
             hlines: [{y: XA.RIM, text: ''}]}},
          {x: TS, y: hw, range: [0, tEnd],
           opts: {label: 'spread of the reruns along the shot', bands: [{x0: r.T[0] + r.off, x1: r.tLast}],
             yRange: freeG ? undefined : [0, 60],
             marks: ok && r.bc ? [{t: r.bc.tc, y: 100 * r.spreadAt(r.bc.tc).reduce((p, q) => q - p), text: 'at the crossing'}] : []}}],
        readouts: {
          seen: r.tLast.toFixed(2) + ' s after release',
          when: r.bc ? r.bc.tc.toFixed(2) + ' s after release, ' + (r.bc.tc - r.tLast).toFixed(2) + ' s after the last frame' : 'never',
          long: ok ? cm(r.longI[0]) + ' to ' + cm(r.longI[1]) + ' cm' : '—',
          wide: ok ? cm(r.longI[1] - r.longI[0]) + ' cm' : '—',
          right: ok ? cm(r.rightI[0]) + ' to ' + cm(r.rightI[1]) + ' cm' : '—',
          real: obs ? cm(obs.p[0]) + ' cm past the center, ' + cm(Math.abs(obs.p[1])) +
                      (obs.p[1] < 0 ? ' cm left' : ' cm right') + ', ' + obs.t.toFixed(2) + ' s after release' : '—',
          note: r.ok.length < XA.DRAWS
            ? (XA.DRAWS - r.ok.length) + ' of ' + XA.DRAWS + ' reruns curve the wrong way or never come back down to rim height.'
            : ''
        }
      };
    }
  }
});

/* Lecture 29's own figures. The example is the week's ball, shot 1144
   (data/example/train.json); the errors come from the coverage video's 391
   shots. The fit, the 1000 reruns with the header's tracking noise, the
   crossing and its split into "past the hoop center" and "right of the line
   to the hoop" all
   come from the notes page's demo module (xaStudy, xaObserved, XA), so the
   deck and the page compute alike. Times are after release, the last push
   frame.
   lec29-display: a display that refits after every frame from 7 until the
   ball comes down, the reruns' 90% box and the call, the box at 22 kept past
   22, with a side view of the frames fitted and the fit (animated).
   lec29-display-drag: the same display with each fit and rerun stepped
   with drag (animated).
   lec29-crossing: where the ball came down, on the line between the last
   frame above rim height and the first below, and beside it how far that
   reading lies from the exact crossing on made-up shots (animated).
   The rest read data/trust-by-frames.json (lectures/trust_by_frames.py, the
   coverage page's 391 shots, every count of frames from 5 to 29):
   lec29-misses: where each ball came down about its own prediction, inside
   or outside that shot's claimed box, by frames fitted (animated).
   lec29-interval: the odd-numbered shots at 22 frames about their own
   predictions, the 90% rule drawing the prediction box, and the median
   claimed box beside it (animated).
   lec29-holdout: the even-numbered shots against that box (animated).
   lec29-widths: the width of the claimed box and the prediction box along
   the shot by frames fitted (animated).
   lec29-display-err and lec29-display-err-drag: shot 1144 refit frame by
   frame with its claimed and prediction boxes, and whether the ball came
   down inside each, without and with drag (animated).
   lec29-calls: accuracy (balls inside the box) and precision (the box's
   area) of the claimed box and the prediction box by frames fitted
   (animated).
   Hosts are found by data-fig. An animation plays when its slide comes on and
   has a Replay button, as lecture 26's do. */
(() => {
  const FIGS = ['lec29-display', 'lec29-display-drag', 'lec29-misses', 'lec29-crossing',
                'lec29-interval', 'lec29-holdout', 'lec29-widths', 'lec29-display-err', 'lec29-display-err-drag', 'lec29-calls'];
  const hosts = f => document.querySelectorAll('[data-fig="' + f + '"] .fig-body');
  const any = (...fs) => fs.some(f => hosts(f).length);
  const K = 0.016;                      /* drag per meter, week 9's */
  const IN = 0.109, OUT = 0.348;        /* hoop inner radius minus and plus the ball's, m */
  const HOOP = 0.2286;

  /* draw(i) for i = 0..n when the slide comes on, then hold on draw(n); off
     the deck, or before the slide is shown, the figure is draw(n) */
  const animate = (host, n, draw, tick) => {
    draw(n);
    const slide = host.closest('.deck-slide'), fig = host.closest('figure');
    if (!slide) return;
    let timer = null;
    const play = () => {
      clearTimeout(timer);
      let i = 0;
      const go = () => { draw(i); if (i++ < n) timer = setTimeout(go, tick); };
      go();
    };
    if (fig) {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'sweep-replay'; btn.textContent = 'Replay';
      btn.addEventListener('click', play);
      fig.after(btn);
    }
    let was = slide.classList.contains('on');
    if (was) play();
    new MutationObserver(() => {
      const on = slide.classList.contains('on');
      if (on && !was) play();
      if (!on) clearTimeout(timer);
      was = on;
    }).observe(slide, {attributes: true, attributeFilter: ['class']});
  };
  const cm = v => (100 * v).toFixed(0);
  const pct90 = vals => { const v = vals.slice().sort((p, q) => p - q), m = v.length;
    const L = Math.round(XA.LEAVE * m / XA.DRAWS); return [v[L], v[m - 1 - L]]; };

  if (!any(...FIGS)) return;
  fetch('data/example/train.json').then(r => r.json()).then(d => {
    const s = d.shots.find(q => q.id === XA.ID), noise = d.header.tracking_noise;
    const cache = {};
    const study = (n, freeG = false) => cache[n + (freeG ? 'f' : 'h')] ||
      (cache[n + (freeG ? 'f' : 'h')] = xaStudy(s, n, freeG, XA.DRAWS, XA.SEED, noise));
    const obs = xaObserved(study(7));

    /* the crossing stepped with drag (RK4, 1 ms) from a fit's state at the
       middle of its frames, split as the reruns are. The reruns use 4 ms
       steps, which land within 0.02 mm of 1 ms. */
    const dragCross = (r, f = r.base, h = 0.001) => {
      const tm = r.tMid - r.off;
      let st = [...xaXY(f, tm), xaZ(f, tm), f.cx[1], f.cy[1], f.cz[1] + 2 * f.cz[2] * tm];
      const rate = q => { const sp = Math.hypot(q[3], q[4], q[5]);
        return [q[3], q[4], q[5], -K * sp * q[3], -K * sp * q[4], -K * sp * q[5] - XA.G]; };
      const add = (a, b, c) => a.map((v, i) => v + c * b[i]);
      for (let i = 0; i < 4000; i++) {
        const k1 = rate(st), k2 = rate(add(st, k1, h / 2)), k3 = rate(add(st, k2, h / 2)), k4 = rate(add(st, k3, h));
        const nx = st.map((v, j) => v + h / 6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]));
        if (nx[5] < 0 && nx[2] < XA.RIM) {
          const fr = (st[2] - XA.RIM) / (st[2] - nx[2]);
          return r.split(st[0] + fr * (nx[0] - st[0]), st[1] + fr * (nx[1] - st[1]));
        }
        st = nx;
      }
      return null;
    };

    /* the hoop from above: right of the line across, past the center up,
       at the same scale both ways */
    const circ = (rad, cls, cx = 0, cy = 0) => { const a = linspace(0, 2 * Math.PI, 90);
      return {x: Array.from(a, v => cx + rad * Math.cos(v)), y: Array.from(a, v => cy + rad * Math.sin(v)), cls}; };
    const topView = (host, {boxes, specks = [], extra, alt, zoom, leads: more = []}) => {
      /* zoom: a closer view, the hoop nearer the middle and the key at the bottom */
      const W = 300, H = 236, yr = zoom ? [-0.6, 0.62] : [-0.42, 1.02], ys = yr[1] - yr[0];
      const xs = ys * (W - 20) / (H - 26), xr = zoom ? [-0.66 * xs, 0.34 * xs] : [-1.3, -1.3 + xs];
      const ky = zoom ? yr[0] + 0.02 : -0.2, kd = zoom ? -26 : 0;
      const areas = [], notes = [], points = [];
      for (const b of boxes) {
        const [l0, l1] = b.l, [r0, r1] = b.r;
        areas.push({pts: [{x: r0, y: l0}, {x: r1, y: l0}, {x: r1, y: l1}, {x: r0, y: l1}], cls: b.cls});
        if (b.label) notes.push({x: r0, y: l1, dx: -5, dy: 4, anchor: 'end', cls: 'hi', text: b.label});
      }
      for (const [p, rt] of specks) if (p > yr[0] && p < yr[1]) points.push({x: rt, y: p, r: 0.9, cls: 'speck'});
      if (extra) extra({points, notes, xr, yr});
      diagram(host, {w: W, h: H, xRange: xr, yRange: yr, axes: false, alt,
        areas,
        curves: [circ(HOOP, 'trace'), circ(IN, 'ghost'), circ(OUT, 'ghost')],
        leads: [{from: [xr[0], 0], to: [xr[1], 0], cls: 'lead'}, {from: [0, yr[0]], to: [0, yr[1]], cls: 'lead'}, ...more],
        points,
        notes: [...notes,
          {x: xr[0], y: ky, dx: 4, dy: kd, anchor: 'start', text: 'solid circle: the rim'},
          {x: xr[0], y: ky, dx: 4, dy: kd + 13, anchor: 'start', text: 'inside 10.9 cm (21.8 across): in clean'},
          {x: xr[0], y: ky, dx: 4, dy: kd + 26, anchor: 'start', text: 'outside 34.8 cm: misses the rim'},
          {x: xr[1], y: 0, dx: -4, dy: -4, anchor: 'end', text: 'right →'},
          {x: 0, y: yr[1], dx: 6, dy: 10, anchor: 'start', text: '↑ past the center'},
          {x: 0, y: yr[0], dx: 6, dy: -4, anchor: 'start', text: 'toward the shooter'}]});
    };

    /* the live display's call: a zone when the whole box is inside it, two
       zones when the box crosses one boundary, none when it reaches all three */
    const liveCall = (a0, a1, c0, c1) => {
      const near = Math.hypot(Math.min(Math.max(0, a0), a1), Math.min(Math.max(0, c0), c1));
      let far = 0;
      for (const a of [a0, a1]) for (const c of [c0, c1]) far = Math.max(far, Math.hypot(a, c));
      const zone = d => d < IN ? 0 : d < OUT ? 1 : 2, lo = zone(near), hi = zone(far);
      if (lo === hi) return ['in clean', 'on the rim', 'out'][lo];
      return hi - lo === 1 ? (lo === 0 ? 'rim/in' : 'rim/out') : null;
    };

    /* the live displays, claimed and from the errors, without and with drag:
       refit after every frame from 7 to the last frame before the ball comes
       down, the 90% box and the call; past 22 frames the box at 22 stays on
       as a dashed outline. With drag, each fit and rerun is stepped with drag
       from the middle of its frames, as lec29-drag did. */
    const dragRate = q => { const sp = Math.hypot(q[3], q[4], q[5]);
      return [q[3], q[4], q[5], -K * sp * q[3], -K * sp * q[4], -K * sp * q[5] - XA.G]; };
    const rk4 = (st, h) => { const add = (a, b, c) => a.map((v, i) => v + c * b[i]);
      const k1 = dragRate(st), k2 = dragRate(add(st, k1, h / 2)), k3 = dragRate(add(st, k2, h / 2)), k4 = dragRate(add(st, k3, h));
      return st.map((v, j) => v + h / 6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j])); };
    /* the fit stepped with drag from the middle of its frames, back to release
       and on to rim height, as [meters past the hoop center, height] */
    const dragPath = (r, f, h = 0.004) => {
      const tm = r.tMid - r.off, st0 = [...xaXY(f, tm), xaZ(f, tm), f.cx[1], f.cy[1], f.cz[1] + 2 * f.cz[2] * tm];
      const back = [], fwd = [];
      let st = st0;
      for (let t = tm; t > -r.off; t -= h) { st = rk4(st, -h); back.push(st); }
      st = st0;
      for (let i = 0; i < 4000 && !(st[5] < 0 && st[2] < XA.RIM); i++) { st = rk4(st, h); fwd.push(st); }
      const all = [...back.reverse(), st0, ...fwd];
      return {x: all.map(q => r.split(q[0], q[1])[0]), y: all.map(q => q[2])};
    };
    /* each count's reruns' box, the fit's own crossing and its path, by model */
    const NREF = 22, r0 = study(NREF), NS1144 = [];
    for (let n = 7; r0.first + n - 1 < s.t.length && s.t[r0.first + n - 1] - r0.rel < obs.t; n++) NS1144.push(n);
    const NEND = NS1144[NS1144.length - 1];
    const PRED = {};
    const pred = (n, drag) => PRED[n + (drag ? 'd' : 'p')] || (PRED[n + (drag ? 'd' : 'p')] = (() => {
      const r = study(n);
      if (!drag) {
        const tc = xaCross(r.base), ft = tc === null ? [] : Array.from(linspace(-r.off, tc, 120));
        return {r, l: r.longI, rt: r.rightI, p: r.bc && r.bc.p,
                path: {x: ft.map(t => r.split(...xaXY(r.base, t))[0]), y: ft.map(t => xaZ(r.base, t))}};
      }
      const cs = r.runs.map(q => dragCross(r, q.f, 0.004)).filter(p => p);
      return {r, l: pct90(cs.map(p => p[0])), rt: pct90(cs.map(p => p[1])), p: dragCross(r), path: dragPath(r, r.base)};
    })());
    /* the side view of shot 1144: height against meters past the hoop center
       along the shot, from release to where the ball comes down */
    const past = k => r0.split(s.x[k], s.y[k])[0];
    let zTop = 0;
    for (let k = r0.lp; k <= r0.first + NEND - 1; k++) zTop = Math.max(zTop, s.z[k]);
    const sxr = [past(r0.lp) - 0.3, 0.75], syr = [2.4, zTop + 0.35];
    const arcSide = (c, n, q, {done = false, mark = true, drag = false} = {}) => {
      const used = r0.first + n - 1, pts = [], k22 = r0.first + NREF - 1, notes22 = [];
      for (let k = r0.lp; k <= used; k++)
        pts.push(k >= r0.first ? {x: past(k), y: s.z[k], r: 2.8, cls: 'miss'} : {x: past(k), y: s.z[k], r: 2, cls: 'speck'});
      if (mark && used >= k22) {
        pts.push({x: past(k22), y: s.z[k22], r: 5.5, cls: 'miss'});
        notes22.push({x: past(k22), y: s.z[k22], dx: 8, dy: -6, anchor: 'start', cls: 'hi', text: 'frame ' + NREF});
      }
      if (q.p) pts.push({x: q.p[0], y: XA.RIM, r: 2.6, cls: 'miss'});
      if (done) pts.push({x: obs.p[0], y: XA.RIM, r: 4.4, cls: 'dot'});
      diagram(c, {w: 380, h: 236, xRange: sxr, yRange: syr,
        alt: 'Shot 1144 from the side, height against distance along the shot. The ' + n + ' frames fitted are marked, and the fit through them is ' +
          (drag ? 'stepped with drag' : 'drawn') + ' on to rim height.',
        curves: q.path.x.length ? [{x: q.path.x, y: q.path.y, cls: 'trace'}] : [],
        leads: [{from: [sxr[0], XA.RIM], to: [sxr[1], XA.RIM], cls: 'cast'}, {from: [-HOOP, XA.RIM], to: [HOOP, XA.RIM], cls: 'shared'}],
        points: pts,
        notes: [...notes22, {x: sxr[0], y: syr[1], dx: 4, dy: 10, anchor: 'start', text: '↑ height (m)'},
                {x: sxr[0] / 2, y: XA.RIM, dy: 14, anchor: 'middle', text: 'rim height, 3.048 m'},
                {x: 0, y: XA.RIM, dy: 14, anchor: 'middle', text: 'hoop'},
                {x: sxr[0], y: syr[1], dx: 4, dy: 26, anchor: 'start', cls: 'hi', text: 'red: frames fitted'},
                {x: sxr[1], y: syr[0], dx: -4, dy: -5, anchor: 'end', text: 'along the shot →'}]});
    };
    const twoPanels = host => { const [a, b] = diagramRow(host, 2);
      a.parentElement.style.gridTemplateColumns = '380fr 300fr';   /* both panels the same height */
      return [a, b]; };
    /* errQ(n), when given, is the interval from the real errors at n frames,
       {qa: [5th, 50th, 95th] along, qc: across}, laid about the prediction */
    const liveDisplay = (host, drag, errQ) => {
      const boxOf = n => { const q = pred(n, drag);
        if (!errQ) return {l: q.l, rt: q.rt};
        const e = errQ(n);
        return {l: [q.p[0] + e.qa[0], q.p[0] + e.qa[2]], rt: [q.p[1] + e.qc[0], q.p[1] + e.qc[2]]}; };
      const ns = NS1144.filter(n => !errQ || errQ(n));
      const calls = ns.map(n => liveCall(...boxOf(n).l, ...boxOf(n).rt));
      /* the runs of the same call, for the alt text */
      const runs = [];
      calls.forEach((c, k) => { const u = runs[runs.length - 1];
        if (u && u.c === c) u.to = ns[k]; else runs.push({c, from: ns[k], to: ns[k]}); });
      const sz = b => cm(b.l[1] - b.l[0]) + ' by ' + cm(b.rt[1] - b.rt[0]) + ' cm';
      const draw = i => {
        const n = ns[Math.min(i, ns.length - 1)], q = pred(n, drag), b = boxOf(n), b0 = boxOf(NREF), done = i >= ns.length;
        const call = calls[ns.indexOf(n)];
        host.textContent = '';
        const [cSide, cTop] = twoPanels(host);
        arcSide(cSide, n, q, {done, drag});
        const boxes = [...(n > NREF ? [{l: b0.l, r: b0.rt, cls: 'box faint'}] : []),
                       {l: b.l, r: b.rt, cls: drag ? 'box drag b1' : 'box b1'}];
        topView(cTop, {boxes,
          alt: 'The hoop from above. A display refits shot 1144 after every frame from ' + ns[0] + ' to ' + ns[ns.length - 1] + ', the last before the ball comes down, ' +
            (drag ? 'steps the fit with drag, ' : '') + 'and draws ' + (errQ ? 'the prediction box, set from the errors of the odd-numbered shots, about each prediction' : 'the 90% box from the reruns') +
            '. It names one zone when the whole box is inside it, two when the box crosses one boundary, and none when it reaches all three. Its calls: ' +
            runs.map(u => (u.c || 'none yet') + ' from ' + u.from + ' to ' + u.to + ' frames').join(', ') + '. At ' + NREF + ' frames the box is ' + sz(b0) +
            ', and past ' + NREF + ' frames it stays on as a dashed outline. The ball came down ' + obs.t.toFixed(2) + ' s after release, ' + cm(obs.p[0]) + ' cm past the center and ' + cm(-obs.p[1]) + ' cm left, in clean.',
          extra: ({points, notes}) => {
            const kx = -1.28, ky = 0.96;
            if (q.p) points.push({x: q.p[1], y: q.p[0], r: 2.6, cls: 'miss'});
            const L = [{text: n + ' frames, ' + q.r.tLast.toFixed(2) + ' s after release', cls: 'hi'}, {text: 'call: ' + (call || 'none yet'), cls: 'hi'}];
            if (n > NREF) L.push({text: 'dashed: the box at ' + NREF + ' frames'});
            if (done) L.push({text: 'gold: came down ' + obs.t.toFixed(2) + ' s, in clean'});
            L.forEach((u, k) => notes.push({x: kx, y: ky, dy: 14 * k, anchor: 'start', cls: u.cls, text: u.text}));
            if (done) points.push({x: obs.p[1], y: obs.p[0], r: 4.4, cls: 'dot'});
          }});
      };
      animate(host, ns.length, draw, 450);
    };
    hosts('lec29-display').forEach(host => liveDisplay(host, false));
    hosts('lec29-display-drag').forEach(host => liveDisplay(host, true));

    /* the left of lec29-crossing: where the ball came down, read off the
       frames, on the line between the last frame above rim height and the
       first below it; step i of 0 to 2 */
    const crossingLeft = (() => {
      let top = 0;
      for (let k = 1; k < s.z.length; k++) if (s.z[k] > s.z[top]) top = k;
      let ka = top;
      while (ka < s.z.length - 1 && !(s.z[ka] >= XA.RIM && s.z[ka + 1] < XA.RIM)) ka++;
      const tt = k => s.t[k] - r0.rel, xr = [tt(ka) - 0.17, tt(ka + 1) + 0.13], yr = [2.45, 3.75];
      const pts = [];
      for (let k = r0.lp; k < s.t.length; k++) if (tt(k) > xr[0] && tt(k) < xr[1] && s.z[k] > yr[0] && s.z[k] < yr[1]) pts.push(k);
      return (host, i) => {
        diagram(host, {w: 380, h: 300, xRange: xr, yRange: yr,
          alt: 'Shot 1144 near rim height, height against time after release. The last frame above rim height is ' + s.z[ka].toFixed(3) + ' m at ' + tt(ka).toFixed(2) +
            ' s and the first below is ' + s.z[ka + 1].toFixed(3) + ' m at ' + tt(ka + 1).toFixed(2) + ' s. The straight line between them passes rim height, 3.048 m, at ' + obs.t.toFixed(3) + ' s.',
          leads: [{from: [xr[0], XA.RIM], to: [xr[1], XA.RIM], cls: 'cast'}, ...(i >= 2 ? [{from: [tt(ka), s.z[ka]], to: [tt(ka + 1), s.z[ka + 1]], cls: 'trace'}] : [])],
          points: [...pts.map(k => ({x: tt(k), y: s.z[k], r: i >= 1 && (k === ka || k === ka + 1) ? 3.6 : 2.4, cls: i >= 1 && (k === ka || k === ka + 1) ? 'miss' : 'speck'})),
                   ...(i >= 2 ? [{x: obs.t, y: XA.RIM, r: 4.4, cls: 'dot'}] : [])],
          notes: [
            ...(i >= 1 ? [{x: tt(ka), y: s.z[ka], dx: -8, dy: -2, anchor: 'end', cls: 'hi', text: s.z[ka].toFixed(3) + ' m at ' + tt(ka).toFixed(2) + ' s'},
                          {x: tt(ka + 1), y: s.z[ka + 1], dx: 8, dy: 10, anchor: 'start', cls: 'hi', text: s.z[ka + 1].toFixed(3) + ' m at ' + tt(ka + 1).toFixed(2) + ' s'}] : []),
            ...(i >= 2 ? [{x: obs.t, y: XA.RIM, dx: 8, dy: -8, anchor: 'start', text: 'came down ' + obs.t.toFixed(3) + ' s'}] : []),
            {x: xr[0], y: XA.RIM, dx: 4, dy: 14, anchor: 'start', text: 'rim height, 3.048 m'},
            {x: xr[1], y: yr[0], dy: -5, anchor: 'end', text: 'time after release (s) →'},
            {x: xr[0], y: yr[1], dx: 4, dy: 10, anchor: 'start', text: '↑ height (m)'}]});
      };
    })();

    /* the end of the deck reads the 391 shots' numbers from
       lectures/trust_by_frames.py */
    if (!any('lec29-misses', 'lec29-crossing', 'lec29-interval', 'lec29-holdout', 'lec29-widths', 'lec29-display-err', 'lec29-display-err-drag', 'lec29-calls')) return;
    fetch('data/trust-by-frames.json').then(q => q.json()).then(tb => {
      const NS = tb.frames, P = tb.models.parabola, Dg = tb.models.drag;
      const NS22 = NS.filter(n => n <= 22);
      /* the p-th percentile, interpolated between neighbors as numpy does */
      const pctLin = (sorted, p) => { const x = p * (sorted.length - 1), i = Math.floor(x);
        return i + 1 < sorted.length ? sorted[i] + (x - i) * (sorted[i + 1] - sorted[i]) : sorted[i]; };
      const q3 = v => { const w = v.slice().sort((p, q) => p - q); return [pctLin(w, 0.05), pctLin(w, 0.5), pctLin(w, 0.95)]; };
      /* every shot's error at n frames, where it came down less the prediction, m */
      const errs = (M, n) => { const e = M[n].errors_mm;
        return e.ids.map((id, k) => ({id, a: e.along[k] / 1000, c: e.across[k] / 1000})); };
      const odd = v => v.filter(q => q.id % 2 === 1), even = v => v.filter(q => q.id % 2 === 0);
      /* the interval from the odd-numbered shots' errors */
      const oddQ = (M, n) => { const v = odd(errs(M, n)); return {qa: q3(v.map(q => q.a)), qc: q3(v.map(q => q.c))}; };

      /* the error plane: along the shot up, across it to the right, the same
         scale both ways, in meters */
      const CY = [-0.62, 0.62], CW = 300, CH = 300;
      const cxs = (CY[1] - CY[0]) * (CW - 20) / (CH - 26), CX = [-cxs / 2, cxs / 2];
      /* z scales the plane: 0.5 shows half the span, ticks at 10 and 20 cm */
      const plane = (c, {pts, boxes = [], lines = [], marks = [], notes = [], alt, z = 1}) => {
        const cx = CX.map(v => v * z), cy = CY.map(v => v * z);
        const inView = p => p.x > cx[0] && p.x < cx[1] && p.y > cy[0] && p.y < cy[1];
        return diagram(c, {w: CW, h: CH, xRange: cx, yRange: cy, axes: false, alt,
          areas: boxes.map(b => ({pts: [{x: b.c[0], y: b.a[0]}, {x: b.c[1], y: b.a[0]}, {x: b.c[1], y: b.a[1]}, {x: b.c[0], y: b.a[1]}], cls: b.cls})),
          leads: [{from: [cx[0], 0], to: [cx[1], 0], cls: 'lead'}, {from: [0, cy[0]], to: [0, cy[1]], cls: 'lead'}, ...lines],
          points: [...pts.filter(inView), ...marks],
          notes: [...notes,
            ...[-0.4, -0.2, 0.2, 0.4].map(v => v * z).map(v => ({x: cx[1], y: v, dx: -4, dy: 4, anchor: 'end', text: (v > 0 ? '+' : '−') + Math.abs(100 * v).toFixed(0) + ' cm'})),
            {x: 0, y: cy[1], dx: 6, dy: 10, anchor: 'start', text: '↑ along the shot'},
            {x: cx[1], y: 0, dx: -4, dy: -4, anchor: 'end', text: 'across →'}]});
      };

      /* lec29-misses: where each ball came down, measured from its own
         prediction, against that shot's own claimed box, by frames fitted from
         7 to 22; the box drawn is the median size (animated) */
      hosts('lec29-misses').forEach(host => {
        const ns = NS22.filter(n => n >= 7);
        const shotsAt = n => { const e = P[n].errors_mm;
          return e.ids.map((id, k) => {
            const a = e.along[k] / 1000, c = e.across[k] / 1000, pa = e.pred_along[k] / 1000, pc = e.pred_across[k] / 1000;
            const b = e.claimed[k].map(v => v / 1000), oa = pa + a, oc = pc + c;
            return {a, c, inside: oa >= b[0] && oa <= b[1] && oc >= b[2] && oc <= b[3], box: [b[0] - pa, b[1] - pa, b[2] - pc, b[3] - pc]};
          }); };
        const S = {};
        const at = n => S[n] || (S[n] = (() => { const v = shotsAt(n), med = k => q3(v.map(q => q.box[k]))[1];
          return {v, held: v.filter(q => q.inside).length, box: [0, 1, 2, 3].map(med)}; })());
        const pc = (k, m) => (100 * k / m).toFixed(0);
        const first = at(ns[0]), last = at(ns[ns.length - 1]);
        const draw = i => {
          const k = Math.min(i, ns.length - 1), n = ns[k], {v, held, box} = at(n);
          host.textContent = '';
          const [cPlane, cLine] = diagramRow(host, 2);
          cPlane.parentElement.style.gridTemplateColumns = '300fr 360fr';   /* both panels the same height */
          /* right: the share inside, by frames fitted, up to this count */
          const xr = [3.6, 24.4], yr = [0, 106], sh = ns.slice(0, k + 1), pv = sh.map(m => 100 * at(m).held / at(m).v.length);
          diagram(cLine, {w: 360, h: 300, xRange: xr, yRange: yr,
            alt: 'The share of the balls that came down inside their own shot’s claimed box, against frames fitted: ' + pc(first.held, first.v.length) + '% at ' + ns[0] +
              ' frames and ' + pc(last.held, last.v.length) + '% at ' + ns[ns.length - 1] + ', against the 90% the box promises.',
            leads: [{from: [xr[0], 90], to: [22.6, 90], cls: 'level'}],
            curves: [{x: sh, y: pv, cls: 'trace'}],
            points: [{x: n, y: pv[pv.length - 1], r: 3.6, cls: 'dot'}],
            notes: [{x: xr[0], y: 90, dx: 4, dy: -5, anchor: 'start', text: '90%, what the box promises'},
                    {x: n, y: pv[pv.length - 1], dx: 7, dy: -6, anchor: 'start', cls: 'hi', text: pc(held, v.length) + '%'},
                    {x: xr[0], y: 50, dx: 4, dy: 4, anchor: 'start', text: '50%'},
                    ...[7, 11, 15, 19, 22].map(m => ({x: m, y: yr[0], dy: 13, anchor: 'middle', text: String(m)})),
                    {x: xr[1], y: yr[0], dy: -5, anchor: 'end', text: 'frames fitted →'},
                    {x: xr[0], y: yr[1], dx: 4, dy: 10, anchor: 'start', text: '↑ balls inside their own box'}]});
          plane(cPlane, {pts: v.map(q => ({x: q.c, y: q.a, r: q.inside ? 2.2 : 1.3, cls: q.inside ? 'dot' : 'speck'})),
            boxes: [{a: [box[0], box[1]], c: [box[2], box[3]], cls: 'box b1'}],
            alt: 'Where each real ball came down, measured from its own prediction at the center, with the claimed 90% box. At ' + ns[0] + ' frames ' + first.held + ' of ' + first.v.length +
              ' balls came down inside the claimed box of their own shot (' + pc(first.held, first.v.length) + '%); at ' + ns[ns.length - 1] + ' frames ' + last.held + ' of ' + last.v.length + ' (' +
              pc(last.held, last.v.length) + '%). The median box shrinks from ' + cm(first.box[1] - first.box[0]) + ' by ' + cm(first.box[3] - first.box[2]) + ' cm to ' +
              cm(last.box[1] - last.box[0]) + ' by ' + cm(last.box[3] - last.box[2]) + ' cm, while the cloud of balls stays wide.',
            marks: [{x: 0, y: 0, r: 3.4, cls: 'miss'}],
            notes: [{x: CX[0], y: CY[0], dx: 4, dy: -32, anchor: 'start', cls: 'hi', text: n + ' frames: ' + held + ' of ' + v.length + ' inside (' + pc(held, v.length) + '%)'},
                    {x: CX[0], y: CY[0], dx: 4, dy: -18, anchor: 'start', text: 'gold: inside its own box, grey: outside'},
                    {x: CX[0], y: CY[0], dx: 4, dy: -4, anchor: 'start', text: 'red: the prediction'}]});
        };
        animate(host, ns.length, draw, 500);
      });

      /* lec29-crossing: left, where shot 1144 came down, read off the frames;
         right, on shots made from each real shot's whole-flight fit with the
         tracker's noise added to their frames, how far the crossing read off
         those frames lies from the exact crossing, with the claimed box at 22
         frames (the median, from the real shots) drawn about it to the same
         scale (animated) */
      hosts('lec29-crossing').forEach(host => {
        const pm = tb.perfect_model[22].shots_mm.map(r => ({a: (r[4] - r[2]) / 1000, c: (r[5] - r[3]) / 1000}));
        const qa = q3(pm.map(q => q.a)), qc = q3(pm.map(q => q.c));
        const wa = P[22].claimed.width_along, wc = P[22].claimed.width_across, Z = 0.25;
        const draw = i => {
          host.textContent = '';
          const [cLeft, cRight] = diagramRow(host, 2);
          cLeft.parentElement.style.gridTemplateColumns = '380fr 300fr';   /* both panels the same height */
          crossingLeft(cLeft, Math.min(i, 2));
          const cx0 = CX[0] * Z, cy0 = CY[0] * Z;
          /* the readings' own 90% box, from their 5th and 95th percentiles */
          const q90 = [[qc[0], qa[0]], [qc[2], qa[0]], [qc[2], qa[2]], [qc[0], qa[2]]];
          plane(cRight, {z: Z, pts: i >= 3 ? pm.map(q => ({x: q.c, y: q.a, r: 1.4, cls: 'speck'})) : [],
            boxes: i >= 5 ? [{a: [-wa / 2, wa / 2], c: [-wc / 2, wc / 2], cls: 'box b1'}] : [],
            lines: i >= 4 ? q90.map((p, k) => ({from: p, to: q90[(k + 1) % 4], cls: 'alt'})) : [],
            alt: 'On ' + pm.length + ' made-up shots whose exact crossing is known, how far the crossing read off the noisy frames lies from it: 9 in 10 within ' + cm(qa[0]) + ' to +' + cm(qa[2]) +
              ' cm along the shot and ' + cm(qc[0]) + ' to +' + cm(qc[2]) + ' cm across, a box ' + cm(qa[2] - qa[0]) + ' by ' + cm(qc[2] - qc[0]) + ' cm. The claimed box at 22 frames, ' + cm(wa) + ' by ' + cm(wc) + ' cm, is drawn about the exact crossing to the same scale.',
            marks: i >= 3 ? [{x: 0, y: 0, r: 3.6, cls: 'dot'}] : [],
            notes: i >= 3 ? [{x: cx0, y: cy0, dx: 4, dy: -46, anchor: 'start', cls: 'hi', text: pm.length + ' made-up shots: read off, less exact'},
                             {x: cx0, y: cy0, dx: 4, dy: -32, anchor: 'start', text: 'gold: the exact crossing'},
                             ...(i >= 4 ? [{x: cx0, y: cy0, dx: 4, dy: -18, anchor: 'start', cls: 'hi', text: 'red: 9 in 10 readings, ' + cm(qa[2] - qa[0]) + ' by ' + cm(qc[2] - qc[0]) + ' cm'}] : []),
                             ...(i >= 5 ? [{x: cx0, y: cy0, dx: 4, dy: -4, anchor: 'start', text: 'filled: claimed box at 22 frames, ' + cm(wa) + ' by ' + cm(wc) + ' cm'}] : [])] : []});
        };
        animate(host, 5, draw, 1400);
      });

      /* the median claimed box at n frames, about the prediction, from the
         real shots' reruns */
      const claimedMed = n => { const e = P[n].errors_mm, med = k => q3(e.claimed.map((b, j) =>
          (b[k] - (k < 2 ? e.pred_along[j] : e.pred_across[j])) / 1000))[1];
        return [0, 1, 2, 3].map(med); };
      /* the four sides of a box [along lo, hi] x [across lo, hi] as leads */
      const outline = (a, c, cls) => { const p = [[c[0], a[0]], [c[1], a[0]], [c[1], a[1]], [c[0], a[1]]];
        return p.map((q, k) => ({from: q, to: p[(k + 1) % 4], cls})); };
      const NB = 22;

      /* lec29-interval: the odd-numbered shots at 22 frames, where each ball
         came down about its own prediction; the 90% rule (5th to 95th
         percentile each way) draws the prediction box, and the median claimed
         box is drawn beside it (animated) */
      hosts('lec29-interval').forEach(host => {
        const n = NB, v = odd(errs(P, n)), {qa, qc} = oddQ(P, n), cb = claimedMed(n);
        const draw = i => {
          host.textContent = '';
          plane(host, {pts: v.map(q => ({x: q.c, y: q.a, r: 1.4, cls: 'speck'})),
            boxes: i >= 2 ? [{a: [cb[0], cb[1]], c: [cb[2], cb[3]], cls: 'box b1'}] : [],
            lines: i >= 1 ? outline([qa[0], qa[2]], [qc[0], qc[2]], 'alt') : [],
            alt: 'The ' + v.length + ' odd-numbered shots at ' + n + ' frames: each dot is where a ball came down, measured from its own prediction at the center. The 5th and 95th percentiles each way make the prediction box, ' +
              cm(qa[0]) + ' to +' + cm(qa[2]) + ' cm along the shot and ' + cm(qc[0]) + ' to +' + cm(qc[2]) + ' cm across, ' + cm(qa[2] - qa[0]) + ' by ' + cm(qc[2] - qc[0]) + ' cm. The median claimed box is ' +
              cm(cb[1] - cb[0]) + ' by ' + cm(cb[3] - cb[2]) + ' cm.',
            marks: [{x: 0, y: 0, r: 3.4, cls: 'miss'}],
            notes: [{x: CX[0], y: CY[0], dx: 4, dy: -46, anchor: 'start', cls: 'hi', text: v.length + ' odd-numbered shots, ' + n + ' frames'},
                    {x: CX[0], y: CY[0], dx: 4, dy: -32, anchor: 'start', text: 'red dot: the prediction'},
                    ...(i >= 1 ? [{x: CX[0], y: CY[0], dx: 4, dy: -18, anchor: 'start', cls: 'hi', text: 'red box: 9 in 10, ' + cm(qa[2] - qa[0]) + ' by ' + cm(qc[2] - qc[0]) + ' cm'}] : []),
                    ...(i >= 2 ? [{x: CX[0], y: CY[0], dx: 4, dy: -4, anchor: 'start', text: 'filled: claimed box, ' + cm(cb[1] - cb[0]) + ' by ' + cm(cb[3] - cb[2]) + ' cm'}] : [])]});
        };
        animate(host, 2, draw, 1400);
      });

      /* lec29-holdout: the even-numbered shots at 22 frames against the
         prediction box drawn from the odd-numbered shots, gold inside and grey
         outside (animated) */
      hosts('lec29-holdout').forEach(host => {
        const n = NB, v = even(errs(P, n)), {qa, qc} = oddQ(P, n);
        const ina = q => q.a >= qa[0] && q.a <= qa[2], inc = q => q.c >= qc[0] && q.c <= qc[2], inb = q => ina(q) && inc(q);
        const pc = f => (100 * v.filter(f).length / v.length).toFixed(0);
        const draw = i => {
          host.textContent = '';
          plane(host, {pts: v.map(q => ({x: q.c, y: q.a, r: i >= 1 && inb(q) ? 2.2 : 1.4, cls: i >= 1 && inb(q) ? 'dot' : 'speck'})),
            lines: outline([qa[0], qa[2]], [qc[0], qc[2]], 'alt'),
            alt: 'The ' + v.length + ' even-numbered shots at ' + n + ' frames against the prediction box drawn from the odd-numbered shots. It holds where the ball came down for ' + pc(ina) + '% of them along the shot, ' +
              pc(inc) + '% across, and ' + pc(inb) + '% both ways.',
            marks: [{x: 0, y: 0, r: 3.4, cls: 'miss'}],
            notes: [{x: CX[0], y: CY[0], dx: 4, dy: -32, anchor: 'start', cls: 'hi', text: v.length + ' even-numbered shots, ' + n + ' frames'},
                    ...(i >= 1 ? [{x: CX[0], y: CY[0], dx: 4, dy: -18, anchor: 'start', cls: 'hi', text: 'inside: ' + pc(ina) + '% along, ' + pc(inc) + '% across'},
                                  {x: CX[0], y: CY[0], dx: 4, dy: -4, anchor: 'start', cls: 'hi', text: pc(inb) + '% both ways (gold)'}] : [])]});
        };
        animate(host, 1, draw, 1400);
      });

      /* lec29-widths: the width of each box along the shot by frames fitted,
         without drag: the claimed box (the reruns', median over shots) and the
         prediction box (from the odd-numbered shots' errors) (animated) */
      hosts('lec29-widths').forEach(host => {
        const lines = [{v: NS22.map(n => 100 * P[n].claimed.width_along), cls: 'trace', label: 'claimed box'},
                       {v: NS22.map(n => { const q = oddQ(P, n).qa; return 100 * (q[2] - q[0]); }), cls: 'alt', label: 'prediction box'}];
        const xr = [3.6, 28.5], yr = [0, 160], at = (q, n) => q.v[NS22.indexOf(n)];
        const draw = i => {
          host.textContent = '';
          const m = Math.min(NS22.length, i + 1), done = m === NS22.length, x = NS22.slice(0, m);
          diagram(host, {w: 440, h: 200, xRange: xr, yRange: yr,
            alt: 'Width of each box along the shot against frames fitted, without drag. The claimed box narrows from ' + at(lines[0], 7).toFixed(0) + ' cm at 7 frames to ' + at(lines[0], 22).toFixed(0) +
              ' cm at 22. The prediction box narrows from ' + at(lines[1], 7).toFixed(0) + ' cm to ' + at(lines[1], 15).toFixed(0) + ' cm at 15 frames and flattens out near ' + at(lines[1], 22).toFixed(0) + ' cm at 22, while the claimed box keeps falling.',
            curves: lines.map(q => ({x, y: q.v.slice(0, m), cls: q.cls})),
            notes: [...lines.map(q => ({x: x[m - 1], y: q.v[m - 1], dx: 5, dy: 4, anchor: 'start', cls: 'hi', text: (done ? q.label + ', ' : '') + q.v[m - 1].toFixed(0) + ' cm'})),
                    {x: xr[0], y: 50, dx: 4, dy: 4, anchor: 'start', text: '50'},
                    {x: xr[0], y: 100, dx: 4, dy: 4, anchor: 'start', text: '100'},
                    ...[5, 7, 11, 15, 19, 22].map(v => ({x: v, y: yr[0], dy: 13, anchor: 'middle', text: String(v)})),
                    {x: xr[1], y: yr[0], dy: 13, anchor: 'end', text: 'frames fitted →'},
                    {x: xr[0], y: yr[1], dx: 4, dy: 10, anchor: 'start', text: '↑ width of the box along the shot (cm)'}]});
        };
        animate(host, NS22.length - 1, draw, 120);
      });

      /* lec29-display-err and lec29-display-err-drag: the live display on shot
         1144 with the interval from the odd-numbered shots' errors */
      /* lec29-display-err and lec29-display-err-drag: shot 1144 refit after
         every frame, its claimed box (filled) and its prediction box (red, from
         the odd-numbered shots' errors about the prediction) from above, with
         where the ball came down; beside it, for every count of frames so far,
         whether the ball came down inside each box (animated) */
      const holdDisplay = (host, drag, M) => {
        const ns = NS1144.filter(n => M[n]);
        const inside = b => obs.p[0] >= b.l[0] && obs.p[0] <= b.l[1] && obs.p[1] >= b.rt[0] && obs.p[1] <= b.rt[1];
        const rows = ns.map(n => { const q = pred(n, drag), e = oddQ(M, n);
          const cl = {l: q.l, rt: q.rt}, pr = {l: [q.p[0] + e.qa[0], q.p[0] + e.qa[2]], rt: [q.p[1] + e.qc[0], q.p[1] + e.qc[2]]};
          return {n, q, cl, pr, cIn: inside(cl), pIn: inside(pr)}; });
        const count = (k, upto) => rows.slice(0, upto).filter(r => r[k]).length;
        const sz = b => cm(b.l[1] - b.l[0]) + ' by ' + cm(b.rt[1] - b.rt[0]) + ' cm';
        const r22 = rows.find(r => r.n === NREF);
        const draw = i => {
          const k = Math.min(i, rows.length - 1), r = rows[k];
          host.textContent = '';
          const [cTop, cStrip] = diagramRow(host, 2);
          cTop.parentElement.style.gridTemplateColumns = '300fr 340fr';   /* both panels the same height */
          topView(cTop, {boxes: [{l: r.cl.l, r: r.cl.rt, cls: drag ? 'box drag b1' : 'box b1'}],
            leads: outline(r.pr.l, r.pr.rt, 'alt'),
            alt: 'Shot 1144 from above at ' + r.n + ' frames' + (drag ? ', fits stepped with drag' : '') + ': the claimed box, ' + sz(r.cl) + ', and the prediction box, ' + sz(r.pr) + ', with where the ball came down.',
            extra: ({points, notes}) => {
              if (r.q.p) points.push({x: r.q.p[1], y: r.q.p[0], r: 2.6, cls: 'miss'});
              points.push({x: obs.p[1], y: obs.p[0], r: 4.4, cls: 'dot'});
              [{text: r.n + ' frames, ' + r.q.r.tLast.toFixed(2) + ' s after release', cls: 'hi'},
               {text: 'filled: claimed box, ball ' + (r.cIn ? 'inside' : 'outside')},
               {text: 'red: prediction box, ball ' + (r.pIn ? 'inside' : 'outside'), cls: 'hi'},
               {text: 'gold: where the ball came down'}].forEach((u, j) => notes.push({x: -1.28, y: 0.96, dy: 14 * j, anchor: 'start', cls: u.cls, text: u.text}));
            }});
          const xr = [5.2, 31], yr = [-0.4, 2.3], YC = 1.5, YP = 0.55, seen = rows.slice(0, k + 1);
          diagram(cStrip, {w: 340, h: 236, xRange: xr, yRange: yr, axes: false,
            alt: 'For every count of frames from ' + ns[0] + ' to ' + ns[ns.length - 1] + ', whether shot 1144 came down inside each box: the claimed box at ' + count('cIn', rows.length) + ' of ' + rows.length +
              ' counts, the prediction box at ' + count('pIn', rows.length) + ' of ' + rows.length + '.',
            leads: [{from: [xr[0], YC - 0.45], to: [xr[1], YC - 0.45], cls: 'lead'}],
            points: [...seen.map(u => ({x: u.n, y: YC, r: u.cIn ? 4 : 3, cls: u.cIn ? 'dot' : 'speck'})),
                     ...seen.map(u => ({x: u.n, y: YP, r: u.pIn ? 4 : 3, cls: u.pIn ? 'dot' : 'speck'}))],
            notes: [{x: xr[0], y: YC + 0.42, anchor: 'start', text: 'claimed box: inside at ' + count('cIn', k + 1) + ' of ' + (k + 1)},
                    {x: xr[0], y: YP + 0.42, anchor: 'start', cls: 'hi', text: 'prediction box: inside at ' + count('pIn', k + 1) + ' of ' + (k + 1)},
                    ...[7, 11, 15, 19, 22, 29].filter(t => ns.includes(t)).map(t => ({x: t, y: yr[0], dy: 4, anchor: 'middle', text: String(t)})),
                    {x: xr[1], y: yr[0], dy: -10, anchor: 'end', text: 'frames fitted →'},
                    {x: xr[0], y: yr[1], dy: 10, anchor: 'start', text: 'gold: the ball came down inside the box'}]});
        };
        animate(host, rows.length - 1, draw, 450);
      };
      hosts('lec29-display-err').forEach(host => holdDisplay(host, false, P));
      hosts('lec29-display-err-drag').forEach(host => holdDisplay(host, true, Dg));

      /* lec29-calls: accuracy and precision of the two boxes by frames fitted.
         Left, accuracy: how often the ball came down inside the box both ways
         (the claimed box on all shots, the prediction box on the half that did
         not draw it). Right, precision: the box's area, the claimed box's
         median over shots and the prediction box's from its widths, on a log
         scale (animated) */
      hosts('lec29-calls').forEach(host => {
        const ns = NS22.filter(n => n >= 7);
        const claimedIn = (M, n) => { const e = M[n].errors_mm; let k = 0;
          e.ids.forEach((id, j) => { const b = e.claimed[j], oa = e.pred_along[j] + e.along[j], oc = e.pred_across[j] + e.across[j];
            if (oa >= b[0] && oa <= b[1] && oc >= b[2] && oc <= b[3]) k++; });
          return 100 * k / e.ids.length; };
        const claimedArea = (M, n) => q3(M[n].errors_mm.claimed.map(b => (b[1] - b[0]) * (b[3] - b[2]) / 100))[1];
        const acc = [{v: ns.map(n => claimedIn(P, n)), cls: 'trace', label: 'claimed'},
                     {v: ns.map(n => claimedIn(Dg, n)), cls: 'trace dash', label: 'claimed, drag'},
                     {v: ns.map(n => 100 * P[n].record.held_both / P[n].record.tested), cls: 'alt', label: 'prediction'},
                     {v: ns.map(n => 100 * Dg[n].record.held_both / Dg[n].record.tested), cls: 'alt dash', label: 'prediction, drag'}];
        const area = [{v: ns.map(n => claimedArea(P, n)), cls: 'trace', label: 'claimed'},
                      {v: ns.map(n => claimedArea(Dg, n)), cls: 'trace dash', label: 'claimed, drag'},
                      {v: ns.map(n => 1e4 * P[n].record.width_along * P[n].record.width_across), cls: 'alt', label: 'prediction'},
                      {v: ns.map(n => 1e4 * Dg[n].record.width_along * Dg[n].record.width_across), cls: 'alt dash', label: 'prediction, drag'}];
        const L = Math.log10, last = q => q.v[q.v.length - 1];
        /* end labels stacked at least gap apart, bottom up */
        const stack = (ys, gap) => { const o = ys.map((y, k) => ({k, y})).sort((p, q) => p.y - q.y);
          o.forEach((u, j) => { if (j && u.y - o[j - 1].y < gap) u.y = o[j - 1].y + gap; });
          const out = []; o.forEach(u => { out[u.k] = u.y; }); return out; };
        const draw = i => {
          const m = Math.min(ns.length, i + 1), x = ns.slice(0, m), done = m === ns.length;
          host.textContent = '';
          const [cA, cP] = diagramRow(host, 2);
          const xr = [4.6, 31];
          const ya = stack(acc.map(q => q.v[m - 1]), 8);
          diagram(cA, {w: 330, h: 260, xRange: xr, yRange: [0, 106],
            alt: 'Accuracy, how often the ball came down inside the box both ways, against frames fitted. ' + acc.map(q => q.label + ' box ' + q.v[0].toFixed(0) + '% at ' + ns[0] + ' frames and ' + last(q).toFixed(0) + '% at 22').join('; ') +
              '. The prediction boxes are checked on shots that did not draw them.',
            leads: [{from: [xr[0], 90], to: [22.4, 90], cls: 'level'}],
            curves: acc.map(q => ({x, y: q.v.slice(0, m), cls: q.cls})),
            notes: [...acc.map((q, k) => ({x: x[m - 1], y: ya[k], dx: 5, dy: 4, anchor: 'start', cls: 'hi', text: (done ? q.label + ' ' : '') + q.v[m - 1].toFixed(0) + '%'})),
                    {x: xr[0], y: 90, dx: 4, dy: -5, anchor: 'start', text: '90%'},
                    {x: xr[0], y: 50, dx: 4, dy: 4, anchor: 'start', text: '50%'},
                    ...[7, 11, 15, 19, 22].map(t => ({x: t, y: 0, dy: 13, anchor: 'middle', text: String(t)})),
                    {x: xr[1], y: 0, dy: -5, anchor: 'end', text: 'frames fitted →'},
                    {x: xr[0], y: 106, dx: 4, dy: 10, anchor: 'start', text: '↑ accuracy: balls inside the box'}]});
          const yr = [L(30), L(8000)], yp = stack(area.map(q => L(q.v[m - 1])), 0.17);
          diagram(cP, {w: 330, h: 260, xRange: xr, yRange: yr,
            alt: 'Precision, the area of the box in square centimeters on a log scale, against frames fitted. ' + area.map(q => q.label + ' box ' + q.v[0].toFixed(0) + ' at ' + ns[0] + ' frames and ' + last(q).toFixed(0) + ' at 22').join('; ') + '.',
            curves: area.map(q => ({x, y: q.v.slice(0, m).map(L), cls: q.cls})),
            notes: [...area.map((q, k) => ({x: x[m - 1], y: yp[k], dx: 5, dy: 4, anchor: 'start', cls: 'hi', text: (done ? q.label + ' ' : '') + q.v[m - 1].toFixed(0)})),
                    ...[100, 1000].map(v => ({x: xr[0], y: L(v), dx: 4, dy: 4, anchor: 'start', text: String(v)})),
                    ...[7, 11, 15, 19, 22].map(t => ({x: t, y: yr[0], dy: 13, anchor: 'middle', text: String(t)})),
                    {x: xr[1], y: yr[0], dy: -5, anchor: 'end', text: 'frames fitted →'},
                    {x: xr[0], y: yr[1], dx: 4, dy: 10, anchor: 'start', text: '↑ box area (cm², log scale): smaller is more precise'}]});
        };
        animate(host, ns.length - 1, draw, 150);
      });
    });
  });
})();
})();

/* Slide runtime. Every slide is in the DOM from the start, so the figure code
   in the bundle draws into its hosts once, at load, exactly as on a notes page.
   Slides are shown by class, never by insertion.

   There is no reveal. A slide shows everything it has the moment it appears,
   and anything that would have been a second reveal is a second slide. */

const slides = [...document.querySelectorAll('.deck-slide')];
if (slides.length) {
  const bar = document.querySelector('.deck-bar > i');
  const num = document.querySelector('.deck-num');
  const notes = document.querySelector('.deck-notes');
  let at = 0;

  function paint() {
    slides.forEach((s, i) => s.classList.toggle('on', i === at));
    if (num) num.textContent = at + 1;
    if (bar) bar.style.width = ((at + 1) / slides.length * 100).toFixed(2) + '%';
    if (notes) notes.innerHTML = slides[at].dataset.notes || '';
    /* the hash is the slide, so a lecture resumes where it stopped */
    if (('#' + (at + 1)) !== location.hash) history.replaceState(null, '', '#' + (at + 1));
  }

  function go(d) {
    const next = at + d;
    if (next < 0 || next > slides.length - 1) return;
    at = next;
    paint();
  }

  function jump(i) { at = Math.max(0, Math.min(slides.length - 1, i)); paint(); }

  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    switch (e.key) {
      case 'ArrowRight': case 'ArrowDown': case ' ': case 'PageDown':
        e.preventDefault(); go(1); break;
      case 'ArrowLeft': case 'ArrowUp': case 'PageUp':
        e.preventDefault(); go(-1); break;
      case 'Home': e.preventDefault(); jump(0); break;
      case 'End':  e.preventDefault(); jump(slides.length - 1); break;
      /* n shows what to say; the notes are the script for this slide */
      case 'n': case 'N': document.body.classList.toggle('notes-on'); break;
      /* b blanks the screen, the way a projector remote does */
      case 'b': case 'B': document.body.classList.toggle('blank'); break;
    }
  });

  /* a click advances, so a remote that sends one works, but not when the click
     was meant for a demo control or a box the class is typing into */
  addEventListener('click', e => {
    if (e.target.closest('cg-demo, a, button, input, label, textarea, [contenteditable], .deck-notes')) return;
    go(1);
  });

  const start = parseInt((location.hash || '').slice(1), 10);
  jump(Number.isFinite(start) && start > 0 ? start - 1 : 0);
}

/* Presenter tools: a pointer you can see on a recording, and an ink layer to
   write on a slide.

   This file adds nothing to deck.js and changes nothing in it. It reads the
   current slide from the DOM (.deck-slide.on) and watches for that class to
   move, so the slide runtime stays the sixty lines it is and either file can
   be removed without touching the other.

   Everything here is off until a key turns it on, so a student who never
   presses p or d sees exactly the deck that shipped before.

   Wrapped in an IIFE, not left at module top level: the bundle concatenates
   this with deck.js, which already declares `slides` and `at`. */
(() => {
  const slides = [...document.querySelectorAll('.deck-slide')];
  if (!slides.length) return;

  /* Ink is kept per slide and in slide coordinates, so going back shows what
     was drawn there and a window resize does not smear it. A stroke is a list
     of points in fractions of the viewport, plus how to paint it. */
  const strokes = slides.map(() => []);
  const at = () => Math.max(0, slides.findIndex(s => s.classList.contains('on')));

  /* Three inks, chosen against what is actually on a slide. The first is the
     site's own "what is said about it" gold, which is what an annotation is.
     The other two are colors the course does not use anywhere: ink has to
     read over a figure, and the term green is exactly the green every plot
     trace is drawn in, so a circle round a curve in it vanishes. */
  const INKS = ['#B07A08', '#1F5FA8', '#C2381F'];

  let drawing = false;   // ink mode: clicks draw instead of advancing
  let erasing = false;
  let pointer = false;   // the visible dot
  let ink = 0;
  let live = null;       // the stroke being drawn right now

  // ---------------------------------------------------------------- surfaces
  const cv = document.createElement('canvas');
  cv.className = 'deck-ink';
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');

  const dot = document.createElement('div');
  dot.className = 'deck-dot';
  document.body.appendChild(dot);

  const hud = document.createElement('div');
  hud.className = 'deck-hud';
  document.body.appendChild(hud);

  /* A canvas has to be sized in device pixels or a stroke is soft on exactly
     the screens this is for. Scale the context instead of the element so the
     drawing code can keep working in CSS pixels. */
  function size() {
    const r = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(innerWidth * r);
    cv.height = Math.round(innerHeight * r);
    cv.style.width = innerWidth + 'px';
    cv.style.height = innerHeight + 'px';
    ctx.setTransform(r, 0, 0, r, 0, 0);
    paint();
  }

  /* Line weight follows the window, not a fixed pixel count: the same deck is
     recorded at 1080p and shown on a laptop, and a 4px line is confident on
     one and thin on the other. */
  const weight = () => Math.max(2.5, innerHeight / 260);

  function stroke(s) {
    const p = s.pts;
    if (!p.length) return;
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.lineWidth = s.w * innerHeight;
    if (s.erase) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.lineWidth *= 4;            // an eraser wants to be wider than a pen
    } else {
      ctx.strokeStyle = s.ink;
    }
    ctx.beginPath();
    if (p.length === 1) {
      /* a tap is a dot, and a zero-length path draws nothing */
      ctx.arc(p[0].x * innerWidth, p[0].y * innerHeight, ctx.lineWidth / 2, 0, 7);
      ctx.fillStyle = s.erase ? 'rgba(0,0,0,1)' : s.ink;
      ctx.fill();
    } else {
      /* through the midpoints, so handwriting is a curve and not a chain of
         straight segments with visible corners at every sample */
      ctx.moveTo(p[0].x * innerWidth, p[0].y * innerHeight);
      for (let i = 1; i < p.length - 1; i++) {
        const a = p[i], b = p[i + 1];
        ctx.quadraticCurveTo(a.x * innerWidth, a.y * innerHeight,
                             (a.x + b.x) / 2 * innerWidth, (a.y + b.y) / 2 * innerHeight);
      }
      const l = p[p.length - 1];
      ctx.lineTo(l.x * innerWidth, l.y * innerHeight);
      ctx.stroke();
    }
    ctx.restore();
  }

  function paint() {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    strokes[at()].forEach(stroke);
  }

  function status() {
    document.body.classList.toggle('inking', drawing);
    document.body.classList.toggle('pointing', pointer);
    cv.style.pointerEvents = drawing ? 'auto' : 'none';
    dot.style.background = drawing ? INKS[ink] : '';
    if (!drawing && !pointer) { hud.textContent = ''; return; }
    hud.innerHTML = drawing
      ? `<i style="background:${INKS[ink]}"></i>${erasing ? 'erase' : 'draw'}` +
        `<span>1 2 3 color &nbsp;e erase &nbsp;u undo &nbsp;c clear &nbsp;d off</span>`
      : `<i></i>pointer<span>p off</span>`;
  }

  // ------------------------------------------------------------------ drawing
  const posn = e => ({ x: e.clientX / innerWidth, y: e.clientY / innerHeight });

  cv.addEventListener('pointerdown', e => {
    if (!drawing) return;
    e.preventDefault();
    /* capture keeps a stroke going if the pen leaves the canvas, but it is a
       convenience: a browser that refuses the id must not cost the stroke */
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    live = { pts: [posn(e)], ink: INKS[ink], erase: erasing, w: weight() / innerHeight };
    strokes[at()].push(live);
    paint();
  });

  cv.addEventListener('pointermove', e => {
    if (pointer || drawing) place(e);
    if (!live) return;
    const p = posn(e), last = live.pts[live.pts.length - 1];
    /* drop samples that have barely moved: they add nothing to the shape and
       a hundred of them per letter makes the redraw on slide change visible */
    if (Math.hypot(p.x - last.x, p.y - last.y) * innerWidth < 1.2) return;
    live.pts.push(p);
    paint();
  });

  const done = () => { live = null; };
  cv.addEventListener('pointerup', done);
  cv.addEventListener('pointercancel', done);

  /* deck.js advances on click. In ink mode a click is a pen stroke, so it is
     stopped in the capture phase, which runs before any bubble listener no
     matter which file registered first. Arrow keys are untouched and stay the
     way to move, which is the point. */
  addEventListener('click', e => { if (drawing) { e.stopPropagation(); } }, true);

  // ------------------------------------------------------------------ pointer
  function place(e) {
    dot.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
  }
  addEventListener('pointermove', e => { if (pointer || drawing) place(e); });

  // --------------------------------------------------------------------- keys
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    const k = e.key;

    if (k === 'p' || k === 'P') { pointer = !pointer; status(); return; }
    if (k === 'd' || k === 'D') {
      drawing = !drawing;
      if (!drawing) erasing = false;
      status();
      return;
    }
    if (!drawing) return;          // the rest only mean something while inking

    if (k === 'Escape') { drawing = erasing = false; status(); e.preventDefault(); }
    else if (k === 'e' || k === 'E') { erasing = !erasing; status(); }
    else if (k === 'u' || k === 'U') { strokes[at()].pop(); paint(); }
    else if (k === 'c' || k === 'C') { strokes[at()].length = 0; paint(); }
    else if (k >= '1' && k <= String(INKS.length)) {
      ink = +k - 1; erasing = false; status();
    } else return;
    e.preventDefault();
  });

  /* The slide index lives in deck.js. Rather than reach into it, watch the
     class it toggles: whichever slide is .on is the one whose ink to show. */
  new MutationObserver(paint).observe(document.body, {
    subtree: true, attributeFilter: ['class'],
  });

  addEventListener('resize', size);
  size();
  status();
})();

/* ---- code: highlighting + per-line notes ---- */
const RULES={
  python:{kw:/\b(def|return|import|from|as|for|in|if|else|elif|while|with|not|and|or|is|try|except|finally|raise|break|continue|pass|lambda|None|True|False)\b/g,
          cmt:/#.*$/gm, str:/(['"])(?:\\.|(?!\1).)*\1/g},
  matlab:{kw:/\b(function|end|for|while|if|else|elseif|switch|case|otherwise|try|catch|break|continue|return|true|false|nargin|abs)\b/g,
          cmt:/%.*$/gm, str:/'(?:[^']|'')*'/g},
  js:{kw:/\b(function|const|let|var|return|for|of|in|if|else|new|=>)\b/g,
      cmt:/\/\/.*$/gm, str:/(['"`])(?:\\.|(?!\1).)*\1/g}
};
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
function highlight(raw,lang){
  const r=RULES[lang]||RULES.python;
  const marks=[];
  const grab=(re,cls)=>{let m;re.lastIndex=0;while((m=re.exec(raw))){marks.push([m.index,m.index+m[0].length,cls])}};
  grab(r.cmt,'cmt');grab(r.str,'str');
  grab(/\b\d+(\.\d+)?(e-?\d+)?\b/g,'num');grab(r.kw,'kw');
  marks.sort((a,b)=>a[0]-b[0]||b[1]-a[1]);
  let out='',pos=0;
  for(const [s,e,cls] of marks){ if(s<pos)continue;
    out+=esc(raw.slice(pos,s))+`<span class="${cls}">${esc(raw.slice(s,e))}</span>`;pos=e}
  return out+esc(raw.slice(pos));
}
/* A note may carry a link, written [text](page.html). The hover preview is CSS
   and can only show text, so it shows the link's words. Clicking, tapping, Enter
   or Space pins the note open as a real element, where the link works. That is
   also the only way to read a note on a phone or from the keyboard. */
const LINK=/\[([^\]]+)\]\(([^)\s]+)\)/g;
const notePlain=n=>n.replace(LINK,'$1');
const noteHTML=n=>esc(n).replace(LINK,(m,t,h)=>`<a href="${h.replace(/"/g,'&quot;')}">${t}</a>`);
const attr=s=>esc(s).replace(/"/g,'&quot;');
document.querySelectorAll('.codetabs pre').forEach(pre=>{
  const lang=pre.dataset.lang;
  const notes={};
  /* split only where a line number follows, so a note may contain a ';' */
  (pre.dataset.notes||'').split(/;(?=\d+\|)/).filter(Boolean).forEach(s=>{
    const i=s.indexOf('|'); notes[+s.slice(0,i)]=s.slice(i+1);
  });
  const src=pre.textContent.replace(/\n$/,'');
  pre.innerHTML=src.split('\n').map((line,i)=>{
    const note=notes[i+1];
    return `<span class="ln"${note?` data-note="${attr(notePlain(note))}" data-note-src="${attr(note)
      }" tabindex="0" role="button" aria-expanded="false"`:''}>${highlight(line,lang)||'&nbsp;'}</span>`;
  }).join('');
});
function unpin(){
  document.querySelectorAll('.codetabs .ln.pinned').forEach(ln=>{
    ln.classList.remove('pinned');ln.setAttribute('aria-expanded','false');
    ln.querySelector('.ln-note')?.remove();
  });
}
function togglePin(ln){
  if(ln.classList.contains('pinned')){unpin();return}
  unpin();
  const box=document.createElement('span');
  box.className='ln-note';
  box.innerHTML=noteHTML(ln.dataset.noteSrc);
  ln.appendChild(box);ln.classList.add('pinned');ln.setAttribute('aria-expanded','true');
}
document.addEventListener('click',e=>{
  const ln=e.target.closest&&e.target.closest('.codetabs .ln[data-note]');
  if(!ln){unpin();return}
  if(e.target.closest('.ln-note'))return;
  /* a drag to select code is not a request for its note */
  if(String(getSelection()).length)return;
  togglePin(ln);
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){unpin();return}
  const ln=e.target.closest&&e.target.closest('.codetabs .ln[data-note]');
  if(ln&&e.target===ln&&(e.key==='Enter'||e.key===' ')){e.preventDefault();togglePin(ln)}
});
document.addEventListener('focusout',e=>{
  const ln=e.target.closest&&e.target.closest('.codetabs .ln.pinned');
  if(ln&&!ln.contains(e.relatedTarget))unpin();
});
const LANG_KEY='cg-code-lang';
function applyLang(lang){
  document.querySelectorAll('.codetabs').forEach(box=>{
    /* a box that lacks the chosen language falls back to Python, and one that
       has no Python either (a MATLAB-only guide) to whatever it does have */
    const langs=[...box.querySelectorAll('pre')].map(p=>p.dataset.lang);
    const use=langs.includes(lang)?lang:(langs.includes('python')?'python':langs[0]);
    box.querySelectorAll('pre,.out').forEach(p=>{p.hidden=p.dataset.lang!==use});
    box.querySelectorAll('.tabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.lang===use));
  });
}
document.querySelectorAll('.codetabs .tabs button').forEach(b=>b.addEventListener('click',()=>{
  localStorage.setItem(LANG_KEY,b.dataset.lang);applyLang(b.dataset.lang)}));
applyLang(localStorage.getItem(LANG_KEY)||'python');

/* ---- glossary: shared store + hover/focus definitions + generated list ----
   data/glossary.json is the single source of truth for every page on the site. */
(async function(){
  let TERMS={}, TITLES={};
  try{
    /* no-store because a cached glossary that predates a term makes that term
       silently vanish from the page. On the built site this becomes a hashed
       filename instead; see BUILD_PLAN. */
    const r=await fetch('data/glossary.json',{cache:'no-store'});
    if(!r.ok) throw new Error(r.status);
    TERMS=(await r.json()).terms;
  }catch(e){ console.error('glossary unavailable:',e); return; }
  /* page titles for "Taught on" (pipeline/python_inventory.py --write); without
     them the definitions still show, just with no pointer to where they are taught */
  try{ const r=await fetch('data/page-titles.json',{cache:'no-store'}); if(r.ok) TITLES=await r.json(); }catch(e){}
  const here=(location.pathname.split('/').pop()||'index.html').replace(/\.html$/,'');
  const taughtElsewhere=e=>e.taught&&e.taught!==here&&TITLES[e.taught];

  /* the slide decks have no <main>; measure the page body there instead */
  const used=new Set(), main=(document.querySelector('main')||document.body).getBoundingClientRect();
  document.querySelectorAll('dfn[data-g]').forEach(el=>{
    const e=TERMS[el.dataset.g];
    if(!e){
      /* fail loudly rather than quietly dropping the highlight: an unresolved
         term is an authoring error, not something a reader should absorb */
      console.error('glossary: no entry for',el.dataset.g,'- page is out of step with the store');
      el.removeAttribute('data-g');
      return;
    }
    el.setAttribute('data-def',taughtElsewhere(e)?e.def+' Taught on: '+TITLES[e.taught]+'.':e.def);
    el.setAttribute('tabindex','0');
    used.add(el.dataset.g);
    if(el.getBoundingClientRect().left-main.left > main.width-440) el.classList.add('right');
  });
  const dl=document.querySelector('dl.glossary');
  if(!dl)return;
  [...used].map(k=>TERMS[k]).sort((a,b)=>a.term.localeCompare(b.term)).forEach(e=>{
    const dt=document.createElement('dt'),dd=document.createElement('dd');
    dt.textContent=e.term;dd.textContent=e.def;
    if(taughtElsewhere(e)){
      const a=document.createElement('a');a.href=e.taught+'.html';a.textContent=TITLES[e.taught];
      dd.append(' Taught on ',a,'.');
    }
    dl.append(dt,dd);
  });
  const all=document.createElement('p');
  all.className='glossary-all';all.innerHTML='<a href="terms.html">Every term in the course</a>';
  dl.after(all);
})();


/* Printing a closed <details> omits its content in most browsers, so every
   answer is opened before the print and restored afterwards. A reader who has
   opened some already keeps them open. */
(() => {
  let wasOpen = null;
  addEventListener('beforeprint', () => {
    const all = [...document.querySelectorAll('.check .ans')];
    wasOpen = all.map(d => d.open);
    all.forEach(d => { d.open = true; });
  });
  addEventListener('afterprint', () => {
    if (!wasOpen) return;
    [...document.querySelectorAll('.check .ans')].forEach((d, i) => { d.open = wasOpen[i]; });
    wasOpen = null;
  });
})();
/* ---- the data phrase, remembered ----
   A student's four words choose their data (assign.js), and nothing about them
   is stored on the server. This keeps them in the browser so any page can find
   them: the header shows them, the data page restores them, and a demo that can
   load "your data" reads them from here. localStorage belongs to the whole
   climbinggiants.com origin, so the phrase follows the student to every course
   site in the same browser, and to no other device. The phrase itself stays the
   way back from anywhere else. */
const PHRASE_KEY = 'cg-data-phrase';
window.cgPhrase = {
  get() { try { return localStorage.getItem(PHRASE_KEY) || ''; } catch (e) { return ''; } },
  set(p) { try { localStorage.setItem(PHRASE_KEY, p); } catch (e) {} cgPhraseChip(); },
  clear() { try { localStorage.removeItem(PHRASE_KEY); } catch (e) {} cgPhraseChip(); }
};
function cgPhraseChip() {
  const box = document.getElementById('cg-phrase');
  if (!box) return;
  const p = window.cgPhrase.get();
  box.textContent = '';
  const a = document.createElement('a');
  a.href = 'data-pack.html';
  /* The label only: the header has no room for the phrase beside it (see the
     .cg-phrase rules in layout.njk), so the phrase goes in the title. */
  a.textContent = 'Your data';
  a.title = p ? 'Your data phrase: ' + p + ' (remembered on this browser)' : 'Get your data phrase';
  box.appendChild(a);
  if (p) {
    const x = document.createElement('button');
    x.type = 'button';
    x.textContent = '\u00d7';
    x.title = 'Forget this phrase on this browser (your data is not affected)';
    x.setAttribute('aria-label', 'Forget the remembered data phrase');
    x.onclick = () => window.cgPhrase.clear();
    box.appendChild(x);
  }
}
cgPhraseChip();

/* A link marked data-phrase-handoff carries the remembered phrase to a site on
   another origin (the slope lab), which cannot read this localStorage. It goes
   in the fragment, which the browser never sends to a server; the receiving
   page reads it, keeps it, and clears it from the address bar. Set at click
   time so a phrase entered after the page loaded still travels. */
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[data-phrase-handoff]');
  if (!a) return;
  const p = window.cgPhrase.get();
  const base = a.href.split('#')[0];
  a.href = p ? base + '#phrase=' + encodeURIComponent(p) : base;
});
