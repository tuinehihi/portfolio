"use strict";

// Perspective projection of a rigid mesh. / Chiếu phối cảnh mô hình khối cứng.
function createDroneRenderer(surface) {
  const ctx = surface.getContext("2d");
  const {cos, sin, PI} = Math;
  const gold = "#f3c675", dark = "#161719";
  const ring = (x,y,z,r,n=24) => Array.from({length:n},(_,i)=>{
    const a = i*2*PI/n;
    return [x+r*cos(a),y,z+r*sin(a)];
  });
  const faces = [];
  const face = (points,fill,edge) => faces.push({points,fill,edge});
  function solid(base,h,top,sides,edge) {
    const lid = base.map(([x,y,z])=>[x,y+h,z]);
    face(base,dark,edge);
    face(lid,top,edge);
    base.forEach((p,i)=>{
      const j = (i+1)%base.length;
      face([p,base[j],lid[j],lid[i]],sides[i%sides.length]);
    });
  }
  function block(x,y,z,w,h,d,color,edge) {
    solid([[x-w,y,z-d],[x+w,y,z-d],[x+w,y,z+d],[x-w,y,z+d]],h,color,
      ["#292a2c","#121214","#383635","#1b1a1c"],edge);
  }
  const motors = [];
  const brass = ["#82562a","#ad7942","#dfac59","#83501e","#58351b","#b98449"];
  for(const sx of [-1,1]) for(const sz of [-1,1]){
    const x = sx*86,z = sz*86;
    motors.push([x,z,sx*sz]);
    const arm = (s,w,y)=>[sx*s+sz*w,y,sz*s-sx*w];
    for(let t=12;t<84;t+=18){
      solid([arm(t,-8,-7),arm(t,8,-7),arm(t+18,8,-7),arm(t+18,-8,-7)],
        14,"#383636",["#171617","#996930"]);
      face([arm(t,-1,7.3),arm(t,1,7.3),arm(t+18,1,7.3),arm(t+18,-1,7.3)],gold);
    }
    solid(ring(x,-28,z,7,12),24,"#333",["#34302c","#544a3d"]);
    solid(ring(x,-30,z,9,12),4,dark,brass);
    solid(ring(x,-10,z,18,24),17,dark,brass,gold);
    solid(ring(x,7,z,16,24),13,"#292624",["#292727","#443933","#151517"]);
    solid(ring(x,20,z,14,20),3,"#805325",brass,gold);
    solid(ring(x,23,z,5,12),10,gold,brass);
  }
  block(0,-16,0,32,26,46,"#51402d",gold);
  block(0,11,0,29,11,40,"#262629","#937343");
  block(0,23,0,17,4,22,"#111216",gold);
  for(let i=-2;i<=2;i++) block(0,27,i*7,11,1,1,"#c09a56");
  for(const x of [-23,23]) for(const z of [-33,33]){
    solid(ring(x,22,z,2.8,8),2,gold,brass);
  }
  block(0,-8,-47,19,12,2,"#ffe797",gold);
  face([[0,23,-38],[-7,23,-29],[7,23,-29]],"#ffdc89");

  return function render(state,cam,phase) {
    const w = surface.clientWidth, h = surface.clientHeight;
    if(!w || !h) return;
    const pixel = Math.min(devicePixelRatio,2);
    if(surface.width!==Math.round(w*pixel)||surface.height!==Math.round(h*pixel)){
      surface.width = Math.round(w*pixel);
      surface.height = Math.round(h*pixel);
    }
    ctx.setTransform(pixel,0,0,pixel,0,0);
    ctx.clearRect(0,0,w,h);
    const ca = cos(cam.az), sa = sin(cam.az), ce = cos(cam.el), se = sin(cam.el);
    const cr = cos(state.roll), sr = sin(state.roll), cy = cos(state.yaw), sy = sin(state.yaw);
    const cp=cos(state.pitch), sp=sin(state.pitch);
    const scale = Math.min(w/440,(h-52)/(330+100*Math.abs(se)+90*Math.abs(sr)+85*Math.abs(sp)));
    const center = 25+(h-25)*(.57-state.height*.048);
    function project([x,y,z],body=true) {
      if(body){
        const right = x*cr+y*sr;
        const up = y*cr-x*sr;
        y = up*cp-z*sp;
        z = up*sp+z*cp;
        x = right*cy-z*sy;
        z = right*sy+z*cy;
      }
      const distance = z*ca+x*sa;
      const depth = distance*ce+y*se;
      const k = scale*820/(820-depth);
      return [w/2+(x*ca-z*sa)*k,center-(y*ce-distance*se)*k,depth];
    }
    function path(points,fill,edge,closed=true) {
      ctx.beginPath();
      for(const [x,y] of points) ctx.lineTo(x,y);
      if(closed)ctx.closePath();
      if(fill){ctx.fillStyle=fill;ctx.fill();}
      if(edge){ctx.strokeStyle=edge;ctx.stroke();}
    }
    // The grid stays fixed in world space. / Lưới tham chiếu đứng yên trong không gian.
    const ground = -30-state.height*58;
    const world = p=>project(p,false);
    ctx.lineWidth=.8;
    const dx=-state.x*58,dz=-state.z*58;
    for(let n=-8;n<=8;n++){
      const x=n*58+dx%58,z=n*58+dz%58;
      path([[x,ground,-440],[x,ground,440]].map(world),null,"#ebbc6c38",false);
      path([[-440,ground,z],[440,ground,z]].map(world),null,"#ebbc6c38",false);
    }
    if(Math.hypot(dx,dz)<480){
      path(ring(dx,ground,dz,155,80).map(world),"#05040277","#cf9e4f85");
      ctx.setLineDash([2,6]);
      path(ring(dx,ground,dz,142,80).map(world),null,gold);
      ctx.setLineDash([]);
    }
    const queue = [];
    function submit({points,fill,edge}) {
      const poly = points.map(p=>project(p));
      const depth = poly.reduce((sum,p)=>sum+p[2],0)/poly.length;
      queue.push({poly,fill,edge,depth});
    }
    faces.forEach(submit);
    for(const [x,z,sign] of motors){
      const spin = sign*phase+.45*sign;
      const bladePoint = ([a,b])=>[x+a*cos(spin)-b*sin(spin),29,z+a*sin(spin)+b*cos(spin)];
      for(const dir of [-1,1]){
        const shape = [[4,-3],[25,-8],[56,-6],[65,-2],[63,4],[23,6],[4,3]];
        submit({points:shape.map(([a,b])=>bladePoint([dir*a,dir*b])),fill:"#b98842",edge:"#ffdb92"});
      }
      path(ring(x,29,z,66,48).map(p=>project(p)),state.height>0?"#efbb5121":null,"#ffd98a55");
    }
    queue.sort((a,b)=>a.depth-b.depth);
    for(const {poly,fill,edge,depth} of queue){
      if(depth<820) path(poly,fill,edge);
    }
  };
}
