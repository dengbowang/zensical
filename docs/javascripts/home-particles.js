(() => {
  const hero = document.querySelector(".cube-hero");
  if (!hero || document.querySelector(".cube-scene")) return;
  const scene = document.createElement("div");
  const still = document.createElement("canvas");
  const canvas = document.createElement("canvas");
  const base = still.getContext("2d");
  const ink = canvas.getContext("2d");
  if (!base || !ink) return;
  scene.className = "cube-scene";
  scene.setAttribute("aria-hidden", "true");
  canvas.className = "cube-hero__particles";
  scene.append(still, canvas);
  document.body.prepend(scene);

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const palette = ["#ffad43", "#ffa14f", "#fa763c", "#ffd37e", "#ff8965", "#f9bc54"];
  const TAU = Math.PI * 2;
  const steps = 580;
  let w = 1, h = 1, narrow = false, tracks = [], streaks = [];
  let elapsed = 0, last = 0, raf = 0, resizeRaf = 0, sceneSize = "";
  const frac = x => x - Math.floor(x);
  const mix = (a, b, t) => a + (b - a) * t;
  const cubic = (a, b, c, d, t) =>
    mix(mix(mix(a,b,t), mix(b,c,t), t), mix(mix(b,c,t),mix(c,d,t),t), t);

  // An open stream of curves: enter from the edge, tighten at the throat, then flow out.
  function stream(i, count, sweep = false) {
    const band = (i / (count-1)) * 2 - 1;
    const ripple = Math.sin(i*2.399) * .035;
    const cx = w*(narrow ? .56 : .53);
    const cy = h*(narrow ? .285 : .30);
    const sx = w*(narrow ? .96 : .72);
    const sy = h*(narrow ? .62 : .79);
    const phase = -.66 + band*.36 + ripple;
    const pinch = .013 + (band+1)*.012 + .004*Math.sin(i*.8);
    const dx = cx + sx*pinch*Math.cos(phase);
    const dy = cy + sy*pinch*Math.sin(phase) + h*(band*.028+ripple*.22);
    const raw = [];
    for (let j=0;j<=390;j++) {
      const t=j/390;
      if (sweep) {
        raw.push([
          w*cubic(-.22,.18,.56,1.19,t),
          h*cubic(1.38+band*.40,1.24+band*.32,.58+band*.18,.67+band*.30+ripple,t)
        ]);
      } else if (t<.26) {
        const u=t/.26;
        raw.push([
          cubic(-w*(.16+.10*(band+1)), w*.05, dx-w*.19, dx, u),
          cubic(h*(.25+band*.63+ripple), h*(.38+band*.42), dy+h*(.08+band*.14), dy, u)
        ]);
      } else {
        const u=(t-.26)/.74;
        const r=pinch+(1.62+band*.24)*Math.pow(u,2.04);
        const theta=phase+(13.6+band*.67)*Math.pow(u,.83) + .22*Math.sin(u*TAU);
        const depth=1+.14*Math.sin(theta-.7);
        raw.push([
          cx+sx*r*Math.cos(theta)*depth + w*.16*u*u,
          cy+sy*r*Math.sin(theta)*depth + h*(band*.028+ripple*.22) + h*.09*u
        ]);
      }
    }
    const lengths=[0];
    for (let j=1;j<raw.length;j++) {
      lengths[j]=lengths[j-1]+Math.hypot(raw[j][0]-raw[j-1][0],raw[j][1]-raw[j-1][1]);
    }
    const x=new Float32Array(steps+1),y=new Float32Array(steps+1);
    let k=1;
    for (let j=0;j<=steps;j++) {
      const dist=lengths[lengths.length-1]*j/steps;
      while (k<lengths.length-1 && lengths[k]<dist) k++;
      const u=(dist-lengths[k-1])/Math.max(.0001,lengths[k]-lengths[k-1]);
      x[j]=mix(raw[k-1][0],raw[k][0],u);
      y[j]=mix(raw[k-1][1],raw[k][1],u);
    }
    const throat=Math.round(lengths[101]/lengths[lengths.length-1]*steps);
    return {x,y,sweep,throat,color:palette[(i+(sweep?2:0))%palette.length]};
  }

  function sizeScene() {
    const r=scene.getBoundingClientRect();
    w=Math.max(1,r.width);
    h=Math.max(1,r.height);
    narrow=w<640;
    const scale=Math.min(devicePixelRatio||1,narrow?1.32:1.6,Math.sqrt(2800000/(w*h)));
    const pixelWidth=Math.max(1,Math.round(w*scale));
    const pixelHeight=Math.max(1,Math.round(h*scale));
    const key=[w,h,pixelWidth,pixelHeight].join("/");
    if (key===sceneSize) return;
    sceneSize=key;
    canvas.width=still.width=pixelWidth;
    canvas.height=still.height=pixelHeight;
    for (const c of [ink,base]) c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);

    const count=narrow ? 38 : 76;
    const sweeps=narrow ? 12 : 23;
    tracks=Array.from({length:count},(_,i)=>stream(i,count));
    for(let i=0;i<sweeps;i++) tracks.push(stream(i,sweeps,true));
    streaks=[];
    base.lineWidth=narrow ? .52 : .64;
    for (const [i,path] of tracks.entries()) {
      base.strokeStyle=path.color;
      base.globalAlpha=path.sweep ? .37 : i%5===0 ? .60 : .39;
      if (i%4!==0) base.setLineDash([4+(i%4),2+(i%4)]);
      drawPath(base,path,0,steps,2);
      base.setLineDash([]);
      if (!path.sweep) {
        base.globalCompositeOperation="lighter";
        base.globalAlpha=.21;
        drawPath(base,path,Math.max(0,path.throat-14),Math.min(steps,path.throat+6),1);
        base.globalCompositeOperation="source-over";
      }
      for (let j=0;j<(narrow?3:4);j++) {
        streaks.push({
          path,
          shift:frac(i*.61803399+j*.271+i*j*.014),
          speed:.062+(i%11)*.0018+j*.006,
          len:4+(i*13+j*3)%13,
          opacity:.39+(i%7)*.065,
          halo:!narrow || (i+j)%3===0
        });
      }
    }
    paint();
  }

  function drawPath(ctx,path,start,end,stride) {
    if (start>=end) return;
    ctx.beginPath();
    ctx.moveTo(path.x[start],path.y[start]);
    for (let j=start+stride;j<end;j+=stride) ctx.lineTo(path.x[j],path.y[j]);
    ctx.lineTo(path.x[end],path.y[end]);
    ctx.stroke();
  }

  function drawStreak(path, from, to, x, y) {
    if (from>=to) return;
    const start=Math.floor(from), blend=from-start;
    ink.beginPath();
    ink.moveTo(mix(path.x[start],path.x[start+1],blend),mix(path.y[start],path.y[start+1],blend));
    for (let j=start+1;j<to;j+=2) ink.lineTo(path.x[j],path.y[j]);
    ink.lineTo(x,y);
    ink.stroke();
  }

  function paint() {
    ink.clearRect(0,0,w,h);
    ink.lineCap="round";
    ink.globalCompositeOperation="lighter";
    ink.fillStyle="#ffe4b1";
    for (const p of streaks) {
      const f=frac(p.shift+elapsed*p.speed);
      const to=f*steps;
      const head=Math.floor(to), blend=to-head;
      const path=p.path;
      const x=mix(path.x[head],path.x[head+1],blend);
      const y=mix(path.y[head],path.y[head+1],blend);
      // Keep the stroke smooth between samples; skip segments far outside the viewport.
      const start=Math.max(0,to-p.len), tail=Math.floor(start);
      const tx=path.x[tail], ty=path.y[tail];
      const margin=44;
      if ((x<-margin&&tx<-margin)||(x>w+margin&&tx>w+margin)||
          (y<-margin&&ty<-margin)||(y>h+margin&&ty>h+margin)) continue;
      const fade=Math.min(1,f*28,(1-f)*28);
      const pulse=.78+.22*Math.sin(p.shift*95+elapsed*.95);
      const a=p.opacity*fade*pulse*(path.sweep ? .87 : 1);
      ink.strokeStyle=path.color;
      if (p.halo) {
        ink.globalAlpha=a*.17;
        ink.lineWidth=narrow ? 1.55 : 2.1;
        drawStreak(path,start,to,x,y);
      }
      ink.globalAlpha=a;
      ink.lineWidth=narrow ? .63 : .79;
      drawStreak(path,Math.max(0,to-p.len*.65),to,x,y);
      ink.globalAlpha=a*.81;
      const dot=narrow ? .79 : 1.05;
      ink.fillRect(x,y,dot,dot);
    }
    ink.globalAlpha=1;
    ink.globalCompositeOperation="source-over";
  }

  const canAnimate=()=>!motion.matches&&!document.hidden;

  function tick(now) {
    raf=0;
    if (!canAnimate()) return;
    if (!last) last=now;
    const delta=now-last;
    if (delta>=(narrow?31:16)) {
      elapsed+=Math.min(delta,64)/1000;
      last=now;
      paint();
    }
    raf=requestAnimationFrame(tick);
  }

  function stop() {
    cancelAnimationFrame(raf);
    raf=0;
    last=0;
  }

  function sync() {
    if (!canAnimate()) stop();
    else if (!raf) raf=requestAnimationFrame(tick);
  }

  motion.addEventListener("change",sync);
  document.addEventListener("visibilitychange",sync);
  window.addEventListener("pagehide",stop);
  window.addEventListener("pageshow",sync);
  const resize=()=>{
    cancelAnimationFrame(resizeRaf);
    resizeRaf=requestAnimationFrame(sizeScene);
  };
  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(scene);
  else window.addEventListener("resize",resize,{passive:true});
  sizeScene();
  sync();
})();
