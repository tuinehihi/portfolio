"use strict";
const menu = document.querySelector(".menu");
const nav = document.querySelector("nav");
function toggleMenu(open) {
  nav.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", String(open));
}
menu.onclick = () => toggleMenu(!nav.classList.contains("open"));
document.addEventListener("click", e => {
  if (!menu.contains(e.target)) toggleMenu(false);
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && nav.classList.contains("open")) {
    toggleMenu(false);
    menu.focus();
  }
});

const sky = document.querySelector(".sky");
const model = sky.querySelector(".sculpture");
const lights = sky.querySelector(".lights");
const fx = lights.getContext("2d");
const orbits = [
  [570,570,0,4,34],
  [682,220,-.49,2.94,-19],
  [603,383,.96,4.9,26]
];
const {sin,cos,PI} = Math;
const tau = PI * 2;
const names = ["Neural Flux","Signal Bloom","Orbital Memory"];
let current = 0;

// A seeded field keeps stars stable between views.
// Giữ nguyên vị trí sao khi chuyển hình.
function draw(canvas,mode) {
  const ctx = canvas.getContext("2d");
  let seed = 312;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  ctx.setTransform(1,0,0,1,750,750);
  ctx.clearRect(-750,-750,1500,1500);
  ctx.globalCompositeOperation = "lighter";
  function glow(x,y,r,opacity) {
    const g = ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,"#ffb33d");
    g.addColorStop(.26,"#cb701c68");
    g.addColorStop(1,"#a56a1900");
    ctx.globalAlpha = opacity;
    ctx.fillStyle = g;
    ctx.fillRect(x-r,y-r,2*r,2*r);
  }

  function spark(x,y,s) {
    glow(x,y,s*2,.36);
    ctx.globalAlpha = .94;
    ctx.fillStyle = "#ffdf92";
    ctx.beginPath();
    ctx.moveTo(x,y-s);
    ctx.quadraticCurveTo(x+1,y-1,x+s*.72,y);
    ctx.quadraticCurveTo(x+1,y+1,x,y+s);
    ctx.quadraticCurveTo(x-1,y+1,x-s*.72,y);
    ctx.quadraticCurveTo(x-1,y-1,x,y-s);
    ctx.fill();
  }
  ctx.strokeStyle = "#ebbf72";
  if(mode===undefined){
    glow(0,0,744,.17);
    for(let i=0;i<5300;i++){
      const t = rand()*tau, r = 740*Math.sqrt(rand()), s = rand()**5*2.6+.6;
      ctx.globalAlpha = Math.min(1,rand()*(1-r/740)*1.6);
      ctx.fillStyle = "#f7c369";
      ctx.fillRect(cos(t)*r,sin(t)*r,s,s);
    }
    ctx.globalAlpha = .32;
    for(const [a,b,angle] of orbits){
      ctx.beginPath();
      ctx.ellipse(0,0,a,b,angle,0,tau);
      ctx.stroke();
    }
    return;
  }
  // Project a twisted ring, a rippled flower or a trefoil onto the canvas.
  // Chiếu vành xoắn, cánh hoa gợn sóng hoặc nút ba lá lên canvas.
  function point(t,u,d) {
    let x,y,z;
    if(mode===0){
      const v = u+2*t+.6*sin(3*t);
      const r = 347+64*sin(3*t+.8)+(136+35*cos(3*t))*cos(v)*d;
      x = r*cos(t);
      y = r*sin(t);
      z = 168*sin(2*t+.35)+168*sin(v)*d;
    } else if(mode===1){
      const r = 282+155*cos(u)*d+90*sin(6*t+u);
      x = r*cos(t);
      y = r*sin(t);
      z = 160*sin(u)*d+65*cos(6*t);
    } else {
      const r = 307+131*cos(3*t)+94*cos(u+3*t)*d;
      x = r*cos(2*t);
      y = r*sin(2*t);
      z = 210*sin(3*t)+94*sin(u+3*t)*d;
    }
    const h = .78*y+.62*z;
    return [.9*x+.435*h,.9*h-.435*x,.78*z-.62*y];
  }
  for(let i=0;i<300;i++){
    const u = tau*i/300, d = .95+rand()*.07;
    ctx.beginPath();
    for(let j=0;j<=620;j++){
      const [x,y] = point(tau*j/620,u,d);
      ctx.lineTo(x,y);
    }
    ctx.lineWidth = rand()*.95+.35;
    ctx.globalAlpha = .035+rand()**4*.24;
    ctx.stroke();
  }
  for(let i=0;i<103000;i++){
    const t = rand()*tau, u = rand()*tau;
    const [x,y,z] = point(t,u,1+(rand()-.5)*rand()**4*1.6);
    const s = .85+rand()**5*3;
    ctx.fillStyle = z>0?"#ffd887":"#df902b";
    ctx.globalAlpha = (.35+.22*sin(t*5+u)+.0005*z)*(.3+rand());
    ctx.fillRect(x,y,s,s);
    if(i%330===0) glow(x,y,rand()*55,.12);
    if(i%6300===0) spark(x,y,rand()*14+6);
  }
  return point;
}

const pause = document.querySelector("#motion");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = matchMedia("(pointer:fine)");
let paused = reducedMotion.matches;
let visible = false, frame = 0, last = null, seconds = 0;
draw(sky.querySelector(".field"));
let surfacePoint = draw(model,current);

function star(x,y,size){
  const halo = fx.createRadialGradient(x,y,0,x,y,size*2);
  halo.addColorStop(0,"#ffc966a0");
  halo.addColorStop(.25,"#ffb33546");
  halo.addColorStop(1,"#ff972100");
  fx.fillStyle = halo;
  fx.fillRect(x-size*2,y-size*2,size*4,size*4);
  fx.fillStyle = "#ffedb2";
  fx.beginPath();
  fx.moveTo(x,y-size);
  fx.quadraticCurveTo(x+1,y-1,x+.72*size,y);
  fx.quadraticCurveTo(x+1,y+1,x,y+size);
  fx.quadraticCurveTo(x-1,y+1,x-.72*size,y);
  fx.quadraticCurveTo(x-1,y-1,x,y-size);
  fx.fill();
}

// Draw the moving stars and their trails with the same ellipse parameters as the field.
// Dùng chung tham số elip với lớp nền để sao và đuôi sáng luôn bám quỹ đạo.
function paint(){
  const scale = lights.width/1500;
  fx.setTransform(scale,0,0,scale,lights.width/2,lights.height/2);
  fx.clearRect(-750,-750,1500,1500);
  fx.globalCompositeOperation = "lighter";
  const angle = tau*seconds/[58,-47,64][current];
  model.style.transform = "rotate("+angle+"rad)";
  fx.save();
  fx.rotate(angle);
  fx.fillStyle = "#ffdf92";
  // Trace paths on the original 3D surface without rebuilding the full particle field.
  // Dẫn các hạt theo bề mặt 3D gốc mà không dựng lại toàn bộ khối.
  for(let i=0;i<48;i++){
    const speed = (i%2 ? 1 : -1)*(.24+(i%7)*.043);
    const t = i*2.4+seconds*speed;
    for(let j=0;j<15;j++){
      const [x,y,z] = surfacePoint(t-j*speed*.014,i*1.73,1);
      const intensity = (1-j/15)*(.66+.0007*z);
      fx.globalAlpha = Math.min(1,intensity);
      const r = j ? 2.5 : 5;
      fx.fillRect(x-r/2,y-r/2,r,r);
    }
  }
  fx.restore();
  for(const [a,b,tilt,phase,period] of orbits){
    fx.save();
    fx.rotate(tilt);
    for(const offset of [0,PI]){
      const t = phase+offset+tau*seconds/period;
      for(let j=1;j<=24;j++){
        const u = t-j*.016*Math.sign(period);
        fx.globalAlpha = .65*(1-j/25)**2;
        fx.strokeStyle = "#ffd482";
        fx.lineWidth = 3.2-j*.09;
        fx.beginPath();
        fx.ellipse(0,0,a,b,0,u,u+.017*Math.sign(period),period<0);
        fx.stroke();
      }
      fx.globalAlpha = 1;
      fx.save();
      fx.translate(a*cos(t),b*sin(t));
      fx.rotate(-tilt);
      star(0,0,22+4*sin(2*seconds+t));
      fx.restore();
    }
    fx.restore();
  }
}

function animate(now){
  if(last===null || now-last>=1000/30-1){
    if(last!==null)seconds+=Math.min(now-last,100)/1000;
    last=now;
    paint();
  }
  frame=requestAnimationFrame(animate);
}
function playback(){
  cancelAnimationFrame(frame);
  last=null;
  if(!paused && visible && !document.hidden)frame=requestAnimationFrame(animate);
  const label=paused?"Tiếp tục chuyển động":"Tạm dừng chuyển động";
  pause.setAttribute("aria-label",label);
  pause.title=label;
  pause.querySelector("path").setAttribute("d",paused?"M7 5l11 7-11 7Z":"M8 5v14M16 5v14");
}
pause.onclick=()=>{
  paused=!paused;
  playback();
};
reducedMotion.addEventListener("change",()=>{
  paused=reducedMotion.matches;
  sky.style.transform="";
  playback();
});
document.addEventListener("visibilitychange",playback);
new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting;
  playback();
}).observe(sky);
new ResizeObserver(()=>{
  const size=Math.max(1,Math.min(1200,Math.round(sky.clientWidth*devicePixelRatio)));
  if(lights.width!==size)lights.width=lights.height=size;
  paint();
}).observe(sky);
playback();

document.querySelectorAll("figcaption button:not(#motion)").forEach((button,i)=>{
  button.onclick = ()=>{
    current = (current + (i ? 1 : -1) + names.length) % names.length;
    surfacePoint=draw(model,current);
    seconds=0;
    paint();
    document.querySelector("figcaption span").textContent = "0"+(current+1)+"  /  "+names[current];
  };
});
const hero = document.querySelector(".hero");
hero.onpointermove = e=>{
  if(!paused && finePointer.matches && !reducedMotion.matches){
    const x = e.clientX/innerWidth-.5, y = e.clientY/innerHeight-.5;
    sky.style.transform = "translate("+x*24+"px,"+y*24+"px) rotate("+x*5+"deg)";
  }
};
hero.onpointerleave = ()=> sky.style.transform = "";
