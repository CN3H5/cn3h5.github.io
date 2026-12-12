"use strict";

// Orthographic projection. The camera looks down +Z toward the origin;
// each visible surface is drawn in its own two-dimensional coordinate frame.
function createChanceStage(canvas) {
  const ctx = canvas.getContext("2d");
  const pi = Math.PI, turn = 2 * pi;
  const axes = [[1,0,0], [0,1,0], [0,0,1]];
  const opposite = v => v.map(x => -x);
  const faces = [axes[2], axes[0], axes[1], opposite(axes[1]), opposite(axes[0]), opposite(axes[2])];
  const pips = [[4], [0,8], [0,4,8], [0,2,6,8], [0,2,4,6,8], [0,2,3,5,6,8]];
  const poses = [[0,0], [0,-pi/2], [pi/2,0], [-pi/2,0], [0,pi/2], [pi,0]];
  function rotation([a,b,c]) {
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    const cc = Math.cos(c), sc = Math.sin(c);
    return ([x,y,z]) => {
      const v = y*ca - z*sa, w = y*sa + z*ca;
      const u = x*cb + w*sb;
      return [u*cc - v*sc, u*sc + v*cc, w*cb - x*sb];
    };
  }
  function disc(x, y, radius, color) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, turn);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function polygon(points, color) {
    ctx.beginPath();
    for (const [x,y] of points) ctx.lineTo(x,y);
    ctx.closePath();
    ctx.fillStyle = ctx.strokeStyle = color;
    ctx.lineWidth = .013;
    ctx.fill();
    ctx.stroke();
  }
  function plane(u, v, n, depth) {
    ctx.save();
    ctx.transform(u[0], u[1], v[0], v[1], depth*n[0], depth*n[1]);
  }
  function ivory([x,y,z]) {
    const light = Math.round(196 + 57 * (-.32*x - .57*y + .76*z));
    return "rgb(" + light + "," + (light+3) + "," + (light+8) + ")";
  }

  // Cut the twelve edges and eight corners off a cube to form flat bevels.
  const bevels = [];
  for (const x of [-1,1]) for (const y of [-1,1]) for (const z of [-1,1]) {
    const corner = [x,y,z];
    const tips = corner.map((_,i) => corner.map((s,j) => s * (i === j ? 1 : .88)));
    bevels.push([corner.map(s => s/Math.sqrt(3)), tips]);
    corner.forEach((s,i) => {
      if (s < 0) return;
      const edge = tips.filter((_,j) => j !== i);
      const mirror = v => v.map((q,j) => i === j ? -q : q);
      bevels.push([corner.map((q,j) => i === j ? 0 : q/Math.sqrt(2)),
        [edge[0], edge[1], mirror(edge[1]), mirror(edge[0])]]);
    });
  }
  function die(rot) {
    for (const [normal, points] of bevels) {
      const n = rot(normal);
      if (n[2] > 0) polygon(points.map(rot), ivory(n));
    }
    faces.forEach((normal, index) => {
      const n = rot(normal);
      if (n[2] <= 0) return;
      const [u,v] = axes.filter((_,j) => !normal[j]).map(rot);
      plane(u,v,n,1);
      ctx.fillStyle = ivory(n);
      ctx.fillRect(-.887,-.887,1.774,1.774);
      for (const p of pips[index]) {
        const x = (p%3-1)*.52, y = (Math.floor(p/3)-1)*.52;
        disc(x,y,.168,"#ffffffbc");
        disc(x,y-.018,.155,"#111621");
        disc(x,y+.025,.118,"#272d38");
      }
      ctx.restore();
    });
  }

  // A milled cylinder with two embossed faces and a ridged edge.
  function coin(rot) {
    const [u,v,n] = axes.map(rot);
    const rim = t => [Math.cos(t), Math.sin(t), 0];
    for (let i=0; i<96; i++) {
      const a = rim(i*turn/96), b = rim((i+1)*turn/96);
      const [x,y,z] = rot(rim((i+.5)*turn/96));
      if (z <= 0) continue;
      const shade = 46 - x*12 - y*13 + (i%2)*9;
      polygon([rot([...a.slice(0,2),-.09]), rot([...b.slice(0,2),-.09]),
        rot([...b.slice(0,2),.09]), rot([...a.slice(0,2),.09])], "hsl(38 64% " + shade + "%)");
    }
    const heads = n[2] > 0;
    plane(u, heads ? v : opposite(v), n, heads ? .09 : -.09);
    const gold = ctx.createLinearGradient(-.7,-.7,.7,.7);
    ["#fff2b1","#d69a32","#ffe29a","#b2751d"].forEach((color,i) => gold.addColorStop(i/3,color));
    disc(0,0,1,"#97601b");
    disc(0,0,.98,gold);
    disc(0,0,.88,"#9e671f");
    disc(0,0,.85,gold);
    for (let i=0;i<44;i++) disc(.77*Math.cos(i*turn/44),.77*Math.sin(i*turn/44),.021,"#986319");
    // Raised signs share the face transform, including during a flip.
    for (const [offset,color] of [[.05,"#ffefb4"],[0,"#845118"]]) {
      ctx.fillStyle = color;
      ctx.fillRect(-.46,offset-.085,.92,.17);
      if (heads) ctx.fillRect(-.085,offset-.46,.17,.92);
    }
    ctx.restore();
  }

  let items = [], mode = 0, frame, started, complete;
  function draw(progress) {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const scale = Math.min(devicePixelRatio, 3);
    if (canvas.width !== Math.round(width*scale) || canvas.height !== Math.round(height*scale)) {
      canvas.width = Math.round(width*scale);
      canvas.height = Math.round(height*scale);
    }
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.clearRect(0,0,width,height);
    const isCoin = mode === 2;
    const spacing = Math.min(width/items.length, 112);
    const fit = Math.min(1, height / 164);
    const radius = isCoin ? 38*fit : Math.min(30*fit,spacing/3.55);
    items.forEach(({from,to}, i) => {
      const t = Math.max(0,Math.min(1,progress*1.1 - i*.02));
      // Successive parabolic arcs model energy loss after impact.
      const bounce = (start,end) => {
        const u = (t-start)/(end-start);
        return u > 0 && u < 1 ? 4*u*(1-u) : 0;
      };
      const lift = bounce(0,.68) + .21*bounce(.68,.9) + .04*bounce(.9,1);
      const mix = 1 - (1-t)**2.45;
      const angles = to.map((target,j) => from[j] + (target-from[j])*mix);
      // Rotate in world space, then tilt the camera toward the tabletop.
      const world = rotation(angles);
      const tilt = isCoin ? .56 : .63;
      const camera = rotation([tilt,0,0]);
      const rot = point => camera(world(point));
      const x = width/2 + (i-(items.length-1)/2)*spacing;
      const floor = height - radius * (isCoin ? 1 : 1.18);
      ctx.save();
      ctx.translate(x,floor);
      ctx.save();
      ctx.scale(radius*1.56, radius*1.1);
      const shadow = ctx.createRadialGradient(0,0,0,0,0,1);
      shadow.addColorStop(0,"rgba(32,25,15," + (.28-.17*lift) + ")");
      shadow.addColorStop(1,"rgba(32,25,15,0)");
      disc(0,0,1,shadow);
      ctx.restore();
      const [a,b,c] = axes.map(axis => Math.abs(world(axis)[2]));
      const support = isCoin ? Math.hypot(a,b)+.09*c : .88*(a+b+c)+.12*Math.max(a,b,c);
      ctx.translate(0,-support*radius*Math.sin(tilt) - lift*fit*(isCoin ? 60 : 45));
      ctx.scale(radius,radius);
      if (isCoin) coin(rot); else die(rot);
      ctx.restore();
    });
  }
  function finish() {
    cancelAnimationFrame(frame);
    draw(1);
    complete?.();
    complete = null;
  }
  function step(now) {
    const t = (now-started)/(mode === 2 ? 1080 : 920);
    if (t >= 1) return finish();
    draw(t);
    frame = requestAnimationFrame(step);
  }
  function show(next, values, animate, done) {
    cancelAnimationFrame(frame);
    complete = done;
    canvas.hidden = !next;
    items = next ? values.map((value,i) => {
      const [a,b] = next === 2 ? [(value-1)*pi,0] : poses[value-1];
      const end = [a,b,next === 2 ? 0 : .28*(i%2 ? 1 : -1)];
      const from = next === mode && items[i] ? items[i].end : end;
      const to = [end[0]+turn*(next === 2 ? 3 : 1),end[1]+(next === 2 ? 0 : turn*(i%2 ? -1 : 1)),end[2]];
      return {from,to,end};
    }) : [];
    mode = next;
    if (!animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return finish();
    started = performance.now();
    frame = requestAnimationFrame(step);
  }
  new ResizeObserver(() => { if (!complete) draw(1); }).observe(canvas);
  return {show,finish};
}
