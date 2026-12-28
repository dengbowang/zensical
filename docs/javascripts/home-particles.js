(() => {
  const hero = document.querySelector(".cube-hero");
  if (!hero) return;
  const canvas = document.createElement("canvas");
  const ink = canvas.getContext("2d", { alpha: true });
  const backdrop = document.createElement("canvas");
  const base = backdrop.getContext("2d", { alpha: true });
  if (!ink || !base) return;
  canvas.className = "cube-hero__particles";
  canvas.setAttribute("aria-hidden", "true");
  hero.prepend(canvas);

  const toggle = document.createElement("button");
  toggle.className = "cube-hero__motion";
  toggle.type = "button";
  hero.append(toggle);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let paused = motion.matches;
  let visible = true, frame = 0, last = 0, time = 0;
  let w = 1, h = 1, dpr = 1, narrow = false;
  let tracks = [], particles = [];
  let resizeFrame = 0;

  const TAU = Math.PI * 2;
  const steps = 360;
  const palette = [[255,151,59], [255,197,89], [239,121,79], [255,224,152]];
  const color = (rgb, alpha) => "rgba(" + rgb.join(",") + "," + alpha + ")";
  const wave = v => v - Math.floor(v);
  const wrapped = i => ((i % steps) + steps) % steps;

  function point(t, n, tilt, rotation) {
    const phase = n * 0.151;
    const over = 3*t + phase*1.27;
    const around = 2*t - phase*0.59;
    const radius = 0.66 + (0.27 + 0.022*Math.sin(phase*2))*Math.cos(over);
    const x = radius*Math.cos(around) + 0.065*Math.sin(3*t+phase);
    const y = radius*Math.sin(around);
    const z = 0.32*Math.sin(over) + 0.037*Math.cos(t-phase);
    const yy = y*Math.cos(tilt) - z*Math.sin(tilt);
    const depth = y*Math.sin(tilt) + z*Math.cos(tilt);
    const perspective = 1/(1 - 0.21*depth);
    return [
      (x*Math.cos(rotation) - yy*Math.sin(rotation))*perspective,
      (x*Math.sin(rotation) + yy*Math.cos(rotation))*perspective
    ];
  }

  function sizeScene() {
    const rect = hero.getBoundingClientRect();
    w = Math.max(1, rect.width);
    h = Math.max(1, rect.height);
    narrow = w < 670;
    dpr = Math.min(devicePixelRatio || 1, narrow ? 1.4 : 1.7);
    canvas.width = backdrop.width = Math.round(w*dpr);
    canvas.height = backdrop.height = Math.round(h*dpr);
    for (const context of [ink, base]) context.setTransform(dpr,0,0,dpr,0,0);
    const cx = w*(narrow ? .61 : .738);
    const cy = h*(narrow ? .306 : .49);
    const scale = narrow ? Math.min(w*.73,h*.48) : Math.min(w*.42,h*.587);
    tracks = [];
    particles = [];
    const count = narrow ? 18 : 31;
    for (let k=0;k<count;k++) {
      const tilt = .66 + .20*Math.sin(k*.28);
      const rotation = -.48 + .029*k;
      const points = [];
      for (let i=0;i<steps;i++) {
        const [x,y] = point(i/steps*TAU,k,tilt,rotation);
        points.push([cx+x*scale,cy+y*scale]);
      }
      tracks.push(points);
      const pigment = palette[k%palette.length];
      base.beginPath();
      points.forEach(([x,y],i) => i ? base.lineTo(x,y) : base.moveTo(x,y));
      base.closePath();
      base.strokeStyle = color(pigment,.055 + (k%4)*.02);
      base.lineWidth = narrow ? .67 : .86;
      base.stroke();
      if (k%7===0) {
        base.strokeStyle = color(pigment,.049);
        base.lineWidth = narrow ? 3 : 4;
        base.stroke();
      }
      for (let j=0;j<(narrow ? 2 : 3);j++) {
        particles.push({
          track: k, phase: wave(k*.61803398875+j*.347+Math.sin(k*5.57)*.1),
          speed: .039 + (k%7)*.004 + j*.004,
          length: 22 + (k%8)*3 + j*5,
          pigment
        });
      }
    }
    paint();
  }

  function trail(points, head, from, to) {
    ink.beginPath();
    for (let j=from;j>=to;j-=2) {
      const [x,y] = points[wrapped(head-j)];
      if (j===from) ink.moveTo(x,y);
      else ink.lineTo(x,y);
    }
    ink.stroke();
  }

  function paint() {
    ink.clearRect(0,0,w,h);
    ink.drawImage(backdrop,0,0,w,h);
    ink.lineCap = "round";
    for (const item of particles) {
      const points = tracks[item.track];
      const cursor = wave(item.phase+time*item.speed)*steps;
      const head = Math.floor(cursor);
      const shift = cursor-head;
      const [x0,y0] = points[head];
      const [x1,y1] = points[(head+1)%steps];
      const x = x0+(x1-x0)*shift, y = y0+(y1-y0)*shift;
      ink.strokeStyle = color(item.pigment,.075);
      ink.lineWidth = narrow ? 1.4 : 2.1;
      trail(points,head,item.length,0);
      ink.strokeStyle = color(item.pigment,.23);
      ink.lineWidth = narrow ? .78 : 1;
      trail(points,head,Math.round(item.length*.66),0);
      ink.strokeStyle = color(item.pigment,.42);
      ink.lineWidth = narrow ? .83 : 1.02;
      trail(points,head,Math.round(item.length*.24),0);
      ink.fillStyle = color(item.pigment,.12);
      ink.beginPath();
      ink.arc(x,y,narrow ? 2.3 : 2.8,0,TAU);
      ink.fill();
      ink.fillStyle = color(item.pigment,.83);
      ink.beginPath();
      ink.arc(x,y,narrow ? .78 : .94,0,TAU);
      ink.fill();
    }
  }

  function tick(now) {
    frame = 0;
    if (paused || !visible || document.hidden) return;
    if (!last) last = now;
    const elapsed = now-last;
    if (elapsed >= (narrow ? 31 : 16)) {
      time += Math.min(elapsed,65)/1000;
      last = now;
      paint();
    }
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    toggle.textContent = paused ? "播放背景动画" : "暂停背景动画";
    if (paused || !visible || document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
    } else if (!frame) {
      frame = requestAnimationFrame(tick);
    }
  }

  toggle.addEventListener("click", () => {
    paused = !paused;
    sync();
  });
  motion.addEventListener("change", event => {
    paused = event.matches;
    sync();
  });
  document.addEventListener("visibilitychange",sync);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      sync();
    },{threshold: .02}).observe(hero);
  }
  if ("ResizeObserver" in window) {
    new ResizeObserver(() => {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(sizeScene);
    }).observe(hero);
  }
  sizeScene();
  sync();
})();
