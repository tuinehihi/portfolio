"use strict";

// Local flight model in metres, seconds and radians. / Mô hình bay dùng mét, giây và radian.
function createFlightModel(){
  const {sin,cos,PI}=Math;
  const deg=PI/180;
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const state={},target={},gains={};
  function resetGains(){
    Object.assign(gains,{kp:36,ki:2,kd:9});
    state.rollSum=state.pitchSum=0;
  }
  function reset(){
    Object.assign(target,{height:0,roll:0,pitch:0,yaw:0});
    Object.assign(state,target,{x:0,z:0,vx:0,vz:0,v:0,ax:0,az:0,acc:0,
      rollRate:0,pitchRate:0,yawRate:0,rollSum:0,pitchSum:0});
  }

  // Differentiate the measured angle to avoid a kick on setpoint changes.
  // Lấy đạo hàm góc đo để tránh xung khi thay đổi góc đặt.
  function attitude(axis,limit,dt){
    const rate=axis+"Rate",sum=axis+"Sum";
    const error=clamp(target[axis],-limit,limit)-state[axis];
    const {kp,ki,kd}=gains;
    const integral=ki?clamp(state[sum]+error*dt,-.6,.6):0;
    const torque=kp*error+ki*integral-kd*state[rate];
    if(Math.abs(torque)<24||torque*error<=0)state[sum]=integral;
    state[rate]+=dt*(clamp(torque,-24,24)-.65*state[rate]);
    const angle=state[axis]+state[rate]*dt;
    state[axis]=clamp(angle,-limit,limit);
    if(angle!==state[axis]){
      state[rate]=0;
      state[sum]=0;
    }
  }

  function step(dt){
    const error=target.height-state.height;
    state.acc=clamp(16*error-8*state.v,-5,5);
    state.v+=state.acc*dt;
    state.height+=state.v*dt;
    if(Math.abs(error)<.001 && Math.abs(state.v)<.005){
      state.height=target.height;
      state.acc=state.v=0;
    }
    const limit=Math.min(52,state.height*32)*deg;
    attitude("roll",limit,dt);
    attitude("pitch",limit,dt);
    // Cross the heading seam along the shorter arc. / Qua mốc 180° theo cung ngắn hơn.
    const diff=target.yaw-state.yaw;
    const delta=Math.atan2(sin(diff),cos(diff));
    state.yawRate=clamp(delta*6,-1.8,1.8);
    state.yaw+=state.yawRate*dt;
    if(Math.abs(state.yaw)>PI)state.yaw-=Math.sign(state.yaw)*2*PI;
    if(Math.abs(delta)<.0001){
      state.yaw=target.yaw;
      state.yawRate=0;
    }

    // Compensate vertical thrust and integrate horizontal motion with drag.
    // Bù lực nâng theo phương đứng và tích phân chuyển động ngang có lực cản.
    const {roll,pitch,yaw,acc}=state;
    const right=(9.81+acc)*Math.tan(roll)/cos(pitch);
    const forward=-(9.81+acc)*Math.tan(pitch);
    state.ax=right*cos(yaw)+forward*sin(yaw)-1.25*state.vx;
    state.az=right*sin(yaw)-forward*cos(yaw)-1.25*state.vz;
    if(state.height===0)state.vx=state.vz=state.ax=state.az=0;
    state.vx+=state.ax*dt;
    state.vz+=state.az*dt;
    state.x+=state.vx*dt;
    state.z+=state.vz*dt;
  }

  // Body axes point forward, left and up. / Các trục thân hướng trước, trái và lên.
  function imu(){
    const {roll,pitch,yaw,ax,az,acc,rollRate,pitchRate,yawRate}=state;
    const f=ax*sin(yaw)-az*cos(yaw),l=-ax*cos(yaw)-az*sin(yaw);
    const up=9.81+acc,vertical=up*cos(pitch)-f*sin(pitch);
    return [
      f*cos(pitch)+up*sin(pitch), l*cos(roll)+vertical*sin(roll),
      vertical*cos(roll)-l*sin(roll),
      (rollRate-yawRate*sin(pitch))/deg,
      (-pitchRate*cos(roll)-yawRate*cos(pitch)*sin(roll))/deg,
      (pitchRate*sin(roll)-yawRate*cos(pitch)*cos(roll))/deg
    ];
  }
  reset();
  resetGains();
  return {state,target,gains,step,imu,reset,resetGains};
}
