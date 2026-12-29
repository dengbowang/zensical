(() => {
  const hero = document.querySelector(".cube-hero");
  if (!hero || document.querySelector(".cube-scene")) return;
  const scene = document.createElement("div");
  const canvas = document.createElement("canvas");
  const ink = canvas.getContext("2d");
  if (!ink) return;
  const modes = [
    {name:"vortex", colors:["#ffad43","#ffa14f","#fa763c","#ffd37e","#ff8965","#f9bc54"]},
    {name:"ribbons", colors:["#f4aa69","#ff846b","#d7766f","#ffd28a","#f8b084","#e88e65"]},
    {name:"ripples", colors:["#ffc372","#ffdb94","#ebb079","#fff0bc","#e89960","#f9bd70"]}
  ];
  scene.className = "cube-scene";
  scene.setAttribute("aria-hidden", "true");
  canvas.className = "cube-hero__particles";
  for (const mode of modes) {
    mode.layer = document.createElement("canvas");
    mode.layer.dataset.pattern = mode.name;
    mode.layer.style.opacity = "0";
    mode.stroke = mode.layer.getContext("2d");
    if (!mode.stroke) return;
    mode.opacity = 0;
    mode.streaks = [];
    scene.append(mode.layer);
  }
  scene.append(canvas);
  document.body.prepend(scene);

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const TAU = Math.PI * 2;
  const steps = 540;
  const sceneSeconds = 7.2, blendSeconds = 2.15;
  let w = 1, h = 1, narrow = false, embers = [];
  let elapsed = 0, last = 0, raf = 0, resizeRaf = 0, sceneSize = "";
  const frac = x => x - Math.floor(x);
  const mix = (a, b, t) => a + (b - a) * t;
  const cubic = (a, b, c, d, t) =>
    mix(mix(mix(a,b,t), mix(b,c,t), t), mix(mix(b,c,t),mix(c,d,t),t), t);

  // Open curves tighten at the throat before sweeping outward.
  function stream(i, count, colors, sweep = false) {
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
    return resample(raw,colors[(i+(sweep?2:0))%colors.length],sweep ? -1 : 101);
  }

  // Two families of flowing curves, travelling in opposite directions.
  function ribbon(i,count,colors) {
    const n=Math.floor(count/2);
    const reverse=i>=n;
    const q=(i%n)/(n-1);
    const band=q*2-1;
    const raw=[];
    for(let j=0;j<=320;j++) {
      const u=(reverse?320-j:j)/320;
      const f=u*TAU;
      const x=w*(-.16+1.32*u);
      const y=reverse
        ? .52+band*.52 + .18*Math.sin(f*.92+.9+band*.49) + .21*(u-.5)
        : .47+band*.37 + .22*Math.sin(f*1.17-.45+band*.62) - .25*(u-.5);
      raw.push([x,h*y]);
    }
    return resample(raw,colors[i%colors.length]);
  }

  // Nested, slightly warped rings span the viewport without a hard edge.
  function ripple(i,count,colors) {
    const q=i/(count-1);
    const radius=.09+1.42*Math.pow(q,.87);
    const cx=w*.61,cy=h*(narrow?.35:.42);
    const sx=w*(narrow?.77:.58),sy=h*(narrow?.61:.63);
    const axis=-.20;
    const raw=[];
    const offset=TAU*frac(i*.3660254);
    for(let j=0;j<=380;j++) {
      const t=offset+(j/380)*TAU*(i%3===0?-1:1);
      const d=radius*(1+.065*Math.sin(t*3+q*1.6));
      const a=d*Math.cos(t),b=.86*d*Math.sin(t);
      raw.push([
        cx+sx*(a*Math.cos(axis)-b*Math.sin(axis)),
        cy+sy*(a*Math.sin(axis)+b*Math.cos(axis))
      ]);
    }
    return resample(raw,colors[i%colors.length]);
  }

  function resample(raw,color,pinchIndex=-1) {
    const lengths=[0];
    for (let j=1;j<raw.length;j++) {
      lengths[j]=lengths[j-1]+Math.hypot(raw[j][0]-raw[j-1][0],raw[j][1]-raw[j-1][1]);
    }
    const length=lengths[lengths.length-1];
    const x=new Float32Array(steps+1),y=new Float32Array(steps+1);
    let k=1;
    for (let j=0;j<=steps;j++) {
      const dist=length*j/steps;
      while (k<lengths.length-1 && lengths[k]<dist) k++;
      const u=(dist-lengths[k-1])/Math.max(.0001,lengths[k]-lengths[k-1]);
      x[j]=mix(raw[k-1][0],raw[k][0],u);
      y[j]=mix(raw[k-1][1],raw[k][1],u);
    }
    return {x,y,color,throat:pinchIndex<0?-1:Math.round(lengths[pinchIndex]/length*steps)};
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
    canvas.width=pixelWidth;
    canvas.height=pixelHeight;
    ink.setTransform(pixelWidth/w,0,0,pixelHeight/h,0,0);

    // Guide strokes are cached at lower resolution; only light heads redraw per frame.
    const guideScale=Math.min(devicePixelRatio||1,1.05,Math.sqrt(1100000/(w*h)));
    for (const mode of modes) {
      mode.layer.width=Math.max(1,Math.round(w*guideScale));
      mode.layer.height=Math.max(1,Math.round(h*guideScale));
      mode.stroke.setTransform(mode.layer.width/w,0,0,mode.layer.height/h,0,0);
      mode.ready=false;
    }
    const count=narrow?68:110;
    embers=Array.from({length:count},(_,i)=>({
      x:frac(.021+i*.754877666+.045*Math.sin(i*31.19)),
      y:frac(.097+i*.569840296+.039*Math.sin(i*12.53)),
      offset:i*.831, drift:1.1+i%7*.57,
      size:.5+(i%6)*.13, glow:i%9===0
    }));
    paint();
  }

  function prepare(mode) {
    if(mode.ready) return;
    const {stroke,colors,name}=mode;
    const tracks=[];
    const count=name==="vortex"?(narrow?38:76):name==="ribbons"?(narrow?34:60):(narrow?29:54);
    if(name==="vortex") {
      for(let i=0;i<count;i++) tracks.push(stream(i,count,colors));
      const extras=narrow?12:23;
      for(let i=0;i<extras;i++) tracks.push(stream(i,extras,colors,true));
    } else {
      const make=name==="ribbons"?ribbon:ripple;
      for(let i=0;i<count;i++) tracks.push(make(i,count,colors));
    }
    mode.streaks=[];
    stroke.lineWidth=.72;
    for (const [i,path] of tracks.entries()) {
      stroke.strokeStyle=path.color;
      stroke.globalAlpha=name==="vortex"?(i%5===0?.59:.37):name==="ribbons"?(i%5===0?.60:.38):(i%5===0?.59:.29);
      if (i%4!==0) stroke.setLineDash(name==="ripples"?[2,4+(i%4)]:[4+(i%5),2+(i%4)]);
      drawPath(stroke,path,0,steps,2);
      stroke.setLineDash([]);
      if (path.throat>=0) {
        stroke.globalCompositeOperation="lighter";
        stroke.globalAlpha=.20;
        drawPath(stroke,path,Math.max(0,path.throat-14),Math.min(steps,path.throat+6),1);
        stroke.globalCompositeOperation="source-over";
      }
      for (let j=0;j<(narrow?3:4);j++) {
        mode.streaks.push({
          path,
          shift:frac(i*.61803399+j*.271+i*j*.014),
          speed:(name==="ribbons"?.095:name==="ripples"?.047:.059)+(i%11)*.0018+j*.006,
          len:(name==="ribbons"?7:4)+(i*13+j*3)%13,
          opacity:.44+(i%7)*.065,
          halo:!narrow || (i+j)%3===0
        });
      }
    }
    mode.ready=true;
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

  function paintMode(mode,weight) {
    ink.fillStyle="#ffe7c3";
    for (const p of mode.streaks) {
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
      const a=p.opacity*fade*pulse*weight;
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
  }

  function paint() {
    const idx=Math.floor(elapsed/sceneSeconds)%modes.length;
    const next=(idx+1)%modes.length;
    const span=elapsed%sceneSeconds;
    const u=Math.max(0,(span-(sceneSeconds-blendSeconds))/blendSeconds);
    const blend=u*u*(3-2*u);
    ink.clearRect(0,0,w,h);
    ink.lineCap="round";
    ink.globalCompositeOperation="lighter";
    for (let i=0;i<modes.length;i++) {
      const mode=modes[i];
      const weight=i===idx?1-blend:i===next?blend:0;
      if (weight>0) {
        prepare(mode);
        paintMode(mode,weight);
      }
      if (mode.opacity!==weight) {
        mode.opacity=weight;
        mode.layer.style.opacity=String(weight);
      }
    }
    // Unattached sparks drift gently across the whole screen in every mode.
    ink.fillStyle="#ffd79b";
    for (const e of embers) {
      const x=frac(e.x+elapsed*e.drift/w)*w;
      const y=frac(e.y-elapsed*(e.drift+1.2)/h)*h;
      const pulse=.5+.5*Math.sin(elapsed*.91+e.offset);
      ink.globalAlpha=.14+.33*pulse;
      ink.fillRect(x,y,e.size,e.size);
      if(e.glow) {
        ink.globalAlpha=.035+.09*pulse;
        ink.fillRect(x-1,y-1,e.size+2.7,e.size+2.7);
      }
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
