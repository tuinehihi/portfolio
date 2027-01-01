"use strict";

(() => {
  const panel = document.querySelector(".pilot");
  const surface = panel.querySelector("#drone");
  const render = createDroneRenderer(surface);
  const inputs = [...panel.querySelectorAll("input")];
  const outputs = panel.querySelectorAll("output");
  const cells = panel.querySelectorAll("td");
  // Retain recent samples for each axis. / Giữ các mẫu gần nhất của từng trục.
  const plots = [...cells].map(cell=>{
    const chart=document.createElement("canvas");
    chart.width=240;
    chart.height=40;
    chart.setAttribute("aria-hidden","true");
    cell.append(chart);
    return {ctx:chart.getContext("2d"),samples:[]};
  });
  function plot(i,value) {
    const {ctx,samples}=plots[i];
    samples.push(value);
    if(samples.length>61)samples.shift();
    const factor=i<3?1.2:.17;
    ctx.clearRect(0,0,240,40);
    ctx.fillStyle="#e9c47e30";
    ctx.fillRect(0,20,240,1);
    ctx.strokeStyle=i<3?"#e9c47e":"#fff3d6";
    ctx.lineWidth=2.5;
    ctx.beginPath();
    samples.forEach((v,n)=>ctx.lineTo(240-4*(samples.length-1-n),20-factor*v));
    ctx.stroke();
  }
  const values = panel.querySelectorAll(".telemetry b");
  const power = panel.querySelector("#power");
  const status = panel.querySelector("#flight-state");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const deg = Math.PI/180;
  const clamp = (v,min,max)=>Math.max(min,Math.min(max,v));
  const cam = {};
  const model=createFlightModel();
  const {state,target,gains}=model;
  const tuning=document.querySelector(".tuning");
  const axis=tuning.querySelector("#axis");
  const chart=tuning.querySelector("canvas").getContext("2d");
  const history=[];
  const held=new Set();
  const sticks=[...panel.querySelectorAll(".stick")].map(el=>({el,id:null,x:0,y:0}));
  const [lift,move]=sticks;
  const keys=[...panel.querySelectorAll("kbd")];
  let scenario=null, time=0, sampleTime=0, pending=0;
  const position=panel.querySelector(".position");
  let frame = 0, previous = 0, lastSample = 0, phase = 0, visible = false;
  function resetView() {
    cam.az = .54;
    cam.el = .54;
    draw();
  }
  function draw() {
    render(state,cam,phase);
  }
  function schedule() {
    if(!frame && visible && !document.hidden) frame=requestAnimationFrame(tick);
  }
  function direction(){
    const key=k=>Number(held.has(k));
    const lateral=move.x || key("d")-key("a");
    const longitudinal=move.y || key("s")-key("w");
    target.roll=(lateral?25*lateral:inputs[1].valueAsNumber)*deg;
    target.pitch=(longitudinal?25*longitudinal:inputs[2].valueAsNumber)*deg;
  }
  function sync(){
    target.height=inputs[0].valueAsNumber;
    target.yaw=inputs[3].valueAsNumber*deg;
    direction();
    inputs.forEach((input,i)=>{
      const label=input.value+(i?"°":" m");
      outputs[i].value=label;
      input.setAttribute("aria-valuetext",label);
    });
    power.textContent=height?"Hạ cánh":"Cất cánh";
    keys.forEach(k=>k.classList.toggle("held",held.has(k.textContent.toLowerCase())));
    schedule();
  }
  function clearKeys(){
    held.clear();
    sticks.forEach(releaseStick);
    sync();
  }
  function level(){
    scenario=null;
    inputs[1].value=inputs[2].value=0;
    clearKeys();
  }
  function reset(){
    model.reset();
    inputs.forEach(input=>input.value=0);
    phase=time=sampleTime=pending=0;
    history.length=0;
    plots.forEach(p=>p.samples.length=0);
    level();
    report();
    resetView();
  }
  inputs.forEach((input,i)=>input.oninput=()=>{
    scenario=null;
    if(i===1||i===2)axis.value=input.id;
    if((i===1||i===2)&&input.valueAsNumber&&inputs[0].valueAsNumber<1.1)inputs[0].value=1.5;
    if(i===0){
      const limit=Math.min(35,Math.floor(input.valueAsNumber*32));
      for(const field of [inputs[1],inputs[2]])field.value=clamp(field.valueAsNumber,-limit,limit);
    }
    sync();
  });
  power.onclick=()=>{
    inputs[0].value=target.height?0:1.5;
    level();
  };
  const sliders=[...tuning.querySelectorAll("input")];
  function showGains(){
    sliders.forEach(input=>{
      input.value=gains[input.id];
      input.nextElementSibling.value=input.value;
    });
  }
  sliders.forEach(input=>input.oninput=()=>{
    gains[input.id]=input.valueAsNumber;
    if(input.id==="ki"&&!gains.ki)state.pitchSum=state.rollSum=0;
    showGains();
  });
  tuning.querySelector("#defaults").onclick=()=>{
    model.resetGains();
    showGains();
  };
  tuning.querySelector("#step-test").onclick=()=>{
    reset();
    inputs[0].value=state.height=1.5;
    scenario=axis.value==="roll"?1:2;
    inputs[scenario].value=20;
    sync();
  };
  axis.onchange=drawResponse;
  showGains();

  // Only direct flight commands override a running step test.
  // Chỉ lệnh bay trực tiếp mới ngắt phép thử đáp ứng.
  document.addEventListener("keydown",e=>{
    const k=e.key.toLowerCase();
    if(!visible||e.altKey||e.ctrlKey||e.metaKey||e.target.isContentEditable||
       e.target.matches("textarea,select,input:not([type=range])")||
       !/^[wasdrfqe]$/.test(k))return;
    e.preventDefault();
    if(e.repeat||held.has(k))return;
    if(scenario)level();
    held.add(k);
    if("wasd".includes(k)&&target.height<1.1)inputs[0].value=1.5;
    if(k==="w"||k==="s")axis.value="pitch";
    if(k==="a"||k==="d")axis.value="roll";
    sync();
  });
  document.addEventListener("keyup",e=>{
    if(held.delete(e.key.toLowerCase()))sync();
  });
  window.addEventListener("blur",clearKeys);
  // Capture each thumb separately. The camera keeps its own pointer.
  // Giữ riêng từng điểm chạm để hai cần và camera không giành điều khiển.
  function releaseStick(stick){
    const {el,id}=stick;
    stick.id=null;
    stick.x=stick.y=0;
    el.classList.remove("active");
    el.firstElementChild.style.transform="";
    if(id!==null && el.hasPointerCapture(id))el.releasePointerCapture(id);
  }
  for(const stick of sticks){
    const {el}=stick;
    function steer(e){
      if(e.pointerId!==stick.id)return;
      const rect=el.getBoundingClientRect();
      const radius=rect.width*.32;
      if(!radius)return;
      const x=(e.clientX-rect.left-rect.width/2)/radius;
      const y=(e.clientY-rect.top-rect.height/2)/radius;
      const length=Math.max(1,Math.hypot(x,y));
      // Suppress small thumb drift near either centre line.
      // Lọc lệch nhẹ quanh trục giữa để dễ giữ một hướng.
      const response=v=>Math.sign(v)*Math.max(0,(Math.abs(v)/length-.1)/.9);
      stick.x=response(x);
      stick.y=response(y);
      el.firstElementChild.style.transform="translate("+x/length*radius+"px,"+y/length*radius+"px)";
      if(stick===move && (move.x||move.y)){
        if(!move.started && target.height<1.1){
          inputs[0].value=1.5;
          sync();
        }
        move.started=true;
        axis.value=Math.abs(move.y)>Math.abs(move.x)?"pitch":"roll";
      }
      direction();
      schedule();
    }
    el.onpointerdown=e=>{
      if(e.button!==0 || stick.id!==null)return;
      e.preventDefault();
      if(scenario)level();
      stick.id=e.pointerId;
      stick.started=false;
      el.setPointerCapture(e.pointerId);
      el.classList.add("active");
      steer(e);
    };
    el.onpointermove=steer;
    el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>{
      if(e.pointerId!==stick.id)return;
      releaseStick(stick);
      sync();
    };
    el.oncontextmenu=e=>e.preventDefault();
  }
  window.addEventListener("orientationchange",clearKeys);
  window.addEventListener("pagehide",clearKeys);
  function controlStep(dt){
    const climb=-lift.y || Number(held.has("r"))-Number(held.has("f"));
    const turn=lift.x || Number(held.has("e"))-Number(held.has("q"));
    if(!climb&&!turn)return;
    if(climb){
      target.height=clamp(target.height+climb*dt*1.5,0,3);
      inputs[0].value=target.height;
      if(!target.height)inputs[1].value=inputs[2].value=target.roll=target.pitch=0;
    }
    if(turn){
      target.yaw+=turn*dt*75*deg;
      if(Math.abs(target.yaw)>Math.PI)target.yaw-=Math.sign(target.yaw)*2*Math.PI;
      inputs[3].value=target.yaw/deg;
    }
  }
  panel.querySelector("#level").onclick=level;
  panel.querySelector("#reset-flight").onclick=reset;
  panel.querySelector("#reset-view").onclick=resetView;
  surface.ondblclick=resetView;

  // Camera motion never feeds the IMU. / Chuyển động camera không làm đổi số đo IMU.
  function orbit(dx,dy) {
    cam.az-=dx;
    cam.el=clamp(cam.el+dy,-1.48,1.53);
    draw();
  }
  let drag;
  surface.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0)return;
    surface.setPointerCapture(e.pointerId);
    drag=e;
  };
  surface.onpointermove=e=>{
    if(drag?.pointerId!==e.pointerId)return;
    orbit((e.clientX-drag.clientX)*.012,(e.clientY-drag.clientY)*.012);
    drag=e;
  };
  surface.onlostpointercapture=()=>drag=null;
  surface.onkeydown=e=>{
    const step = {ArrowLeft:[-.15,0],ArrowRight:[.15,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]}[e.key];
    if(step){e.preventDefault();orbit(...step);}
  };

  // Sample by simulation time so display refresh rate cannot stretch the chart.
  // Lấy mẫu theo thời gian mô phỏng để tần số màn hình không làm giãn đồ thị.
  function drawResponse(){
    const index=axis.value==="roll"?0:2;
    const {width:w,height:h}=chart.canvas;
    chart.clearRect(0,0,w,h);
    chart.font="24px Consolas,monospace";
    chart.fillStyle="#c7ba9e";
    chart.strokeStyle="#ffffff24";
    chart.lineWidth=1;
    for(let i=0;i<=6;i++){
      const x=70+i*125;
      chart.beginPath();chart.moveTo(x,6);chart.lineTo(x,213);chart.stroke();
      if(!(i%2))chart.fillText((i-6)+"s",x-20,249);
    }
    for(const angle of [-40,0,40]){
      const y=110-angle*2;
      chart.fillText(angle+"°",0,y+7);
      chart.beginPath();chart.moveTo(70,y);chart.lineTo(820,y);chart.stroke();
    }
    const labels=tuning.querySelectorAll(".legend b");
    for(let j=0;j<2;j++){
      chart.lineWidth=4;
      chart.strokeStyle=j?"#efc16e":"#9ed8d9";
      chart.setLineDash(j?[]:[10,7]);
      chart.beginPath();
      history.forEach((sample,i)=>chart.lineTo(820-(history.length-1-i)*6.25,110-2*sample[index+j]));
      chart.stroke();
      labels[j].textContent=(j?state:target)[axis.value]===0?"0°":
        ((j?state:target)[axis.value]/deg).toFixed(1)+"°";
    }
  }
  function integrate(dt){
    time+=dt;
    if(scenario&&time>=3){
      inputs[scenario].value=0;
      scenario=null;
      sync();
    }
    controlStep(dt);
    model.step(dt);
    if(time>=sampleTime){
      history.push([target.roll/deg,state.roll/deg,target.pitch/deg,state.pitch/deg]);
      if(history.length>121)history.shift();
      sampleTime+=.05;
    }
    if(!reduced.matches && state.height>0)phase=(phase+dt*13)%(Math.PI*2);
  }

  function report(){
    const {height,roll,pitch,yaw,x,z,vx,vz}=state;
    const readings=model.imu();
    position.textContent="Đông "+x.toFixed(1)+" m · Bắc "+(-z).toFixed(1)+" m · "+Math.hypot(vx,vz).toFixed(1)+" m/s";
    drawResponse();
    if(held.size||lift.id!==null){
      outputs[0].value=target.height.toFixed(1)+" m";
      outputs[3].value=Math.round(target.yaw/deg)+"°";
      power.textContent=target.height?"Hạ cánh":"Cất cánh";
    }
    readings.forEach((v,i)=>{
      const formatted=(Math.abs(v)<(i<3 ? .005 : .05)?0:v).toFixed(i<3?2:1);
      if(cells[i].firstChild.data!==formatted)cells[i].firstChild.data=formatted;
      plot(i,v);
    });
    values[0].textContent=height.toFixed(2)+" m";
    values[1].textContent=Math.round(roll/deg)+"°";
    values[2].textContent=Math.round(pitch/deg)+"°";
    values[3].textContent=Math.round(yaw/deg)+"°";
    status.textContent = height===0 ? "Trên mặt đất" : Math.abs(target.height-height)<.01 ?
      "Giữ độ cao" : target.height>height ? "Đang lên" : "Đang xuống";
  }
  function tick(now) {
    frame=0;
    const elapsed=previous?Math.min(.1,(now-previous)/1000):1/60;
    previous=now;
    pending+=elapsed;
    while(pending>=1/120){
      integrate(1/120);
      pending-=1/120;
    }
    draw();
    const moving=held.size||lift.id!==null||state.height>0||target.height>0||state.yaw!==target.yaw;
    if(now-lastSample>=1000/15){
      report();
      lastSample=now;
    }
    if(moving)schedule();
    else {previous=0;report();}
  }
  function refresh() {
    if(document.hidden)clearKeys();
    if(frame)cancelAnimationFrame(frame);
    frame=previous=0;
    schedule();
  }
  // Keep one running simulation when switching between inline and fullscreen views.
  // Giữ nguyên phiên bay khi chuyển giữa giao diện thường và toàn màn hình.
  const expand=panel.querySelector("#expand-flight");
  const flightSection=panel.closest(".flight");
  const hiddenSiblings=[];
  let inlineVisible=false;
  function immersive(on){
    if(panel.classList.contains("immersive")===on)return;
    clearKeys();
    drag=null;
    panel.classList.toggle("immersive",on);
    document.documentElement.classList.toggle("flying",on);
    expand.setAttribute("aria-pressed",String(on));
    expand.setAttribute("aria-label",on?"Thoát toàn màn hình":"Toàn màn hình");
    expand.querySelector("span").textContent=on?"Thoát":"Toàn màn hình";
    expand.querySelector("path").setAttribute("d",on?"M6 6l12 12M6 18L18 6":"M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5");
    if(on){
      for(let current=panel;current!==document.body;current=current.parentElement){
        for(const el of current.parentElement.children){
          if(el===current||el.inert)continue;
          el.inert=true;
          hiddenSiblings.push(el);
        }
      }
    }else{
      for(const el of hiddenSiblings.splice(0))el.inert=false;
      panel.scrollIntoView({block:"start",behavior:"instant"});
    }
    visible=on||inlineVisible;
    expand.focus({preventScroll:true});
    refresh();
  }
  async function toggleScreen(){
    if(panel.classList.contains("immersive")){
      if(document.fullscreenElement===panel){
        await document.exitFullscreen();
      }
      immersive(false);
      return;
    }
    immersive(true);
    // The fixed layout also works when the browser declines native fullscreen.
    // Bố cục phủ màn hình vẫn hoạt động khi trình duyệt từ chối chế độ gốc.
    if(document.fullscreenEnabled && panel.requestFullscreen){
      try{await panel.requestFullscreen({navigationUI:"hide"});}
      catch{ return; }
    }
  }
  expand.onclick=toggleScreen;
  document.addEventListener("fullscreenchange",()=>{
    if(document.fullscreenElement!==panel)immersive(false);
  });
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape" && !e.repeat && panel.classList.contains("immersive")){
      e.preventDefault();
      toggleScreen();
    }
  });
  new IntersectionObserver(([entry])=>{
    inlineVisible=entry.isIntersecting;
    visible=inlineVisible||panel.classList.contains("immersive");
    if(!visible)clearKeys();
    refresh();
  }).observe(flightSection);
  new ResizeObserver(draw).observe(surface);
  document.addEventListener("visibilitychange",refresh);
  reduced.addEventListener("change",refresh);
  reset();
})();
