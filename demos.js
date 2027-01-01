"use strict";

// All illustrations use local sample data. / Các hình minh họa dùng dữ liệu mẫu cục bộ.
const series = (n, drawItem) => Array.from({length:n}, (_,i) => drawItem(i)).join("");
const label = (x,y,text) => `<text x="${x}" y="${y}">${text}</text>`;
const dot = (x,y,r=3) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor"/>`;
const trace = d => `<path class="trace lit" pathLength="1" d="${d}"/>`;

function box(i) {
  const value = ["50.000", "120.000", "250.000"][i];
  return `<rect x="88" y="24" width="184" height="112" rx="13" fill="#17130e"/>
    <rect x="99" y="39" width="112" height="80" rx="5"/>
    ${label(155,68,"VND")}${label(155,94,"+ " + value)}
    <circle cx="241" cy="80" r="21"/>${dot(241,80,9)}
    <g class="pulse lit">${series(3,j=>`<circle cx="241" cy="80" r="${34+j*14}"/>`)}</g>
    ${trace("M15 80H40l8-15 10 30 8-15H88")}`;
}

function vectors(i) {
  const clusters = [[85,91],[183,47],[268,98]];
  const [x,y] = clusters[i];
  return clusters.map(([cx,cy],k)=>`<g opacity="${k===i?1:.45}">
    ${series(32,j=>dot(cx+Math.cos(j*2.4)*Math.sqrt(j)*7,cy+Math.sin(j*2.4)*Math.sqrt(j)*5,1+j%3*.6))}
    </g>`).join("") + trace(`M180 132L${x} ${y}`) +
    `<circle class="lit" cx="${x}" cy="${y}" r="16"/>` + label(180,151,["Drone","Ngôn ngữ","Robot"][i]);
}

function speech(i) {
  return `<path d="M16 80H344" opacity=".6"/>${series(66,j=>{
    const h = 3+Math.abs(43*Math.sin(j*.137+i)*Math.cos(j*.73+i));
    return `<path class="bar" style="animation-delay:-${j%11*.06}s" stroke-width="2.6" d="M${17+j*5} ${80-h}v${2*h}"/>`;
  })}${label(180,24,["Hello","こんにちは","Xin chào"][i])}${label(180,145,["EN → VI","JA → VI","VI"][i])}`;
}

function robot() {
  return `<path stroke-dasharray="3 6" opacity=".7" d="M64 113H278V44H64Z"/>
    ${dot(64,113)}${dot(278,113)}${dot(278,44)}${dot(64,44)}
    <g class="vehicle">
      <rect x="-22" y="-17" width="44" height="34" rx="8" fill="#211709"/>
      <rect x="-14" y="-23" width="28" height="6" fill="currentColor"/>
      <rect x="-14" y="17" width="28" height="6" fill="currentColor"/>
      <path class="lit" d="M-5-7L6 0-5 7M26-9L39-14M26 9L39 14"/>
    </g>`;
}

function rag(i) {
  const y = 36+i*44;
  return series(3,j=>`<g opacity="${j===i?1:.4}"><rect x="38" y="${19+j*44}" width="66" height="34" rx="4"/>
    ${label(71,41+j*44,"PDF 0"+(j+1))}</g>`)+
    trace(`M104 ${y}C144 ${y} 131 80 166 80H232`)+
    `<circle cx="180" cy="80" r="16" fill="#211709"/><path d="M173 80l5 5 9-10"/>
    <rect x="232" y="45" width="95" height="70" rx="5"/>
    <path d="M246 62h62m-62 10h47"/>${label(279,98,"Trang "+[8,12,31][i])}`;
}

function ocr(i) {
  return `<rect x="98" y="18" width="164" height="124" rx="4" fill="#1b160e"/>
    ${series(6,j=>`<path opacity=".55" d="M118 ${35+j*18}h${j%2?82:121}"/>`)}
    <rect x="111" y="59" width="138" height="25" fill="#1b160e"/>
    ${label(180,76,["Tài liêu","Tài liệu","Tài liệu.docx"][i])}
    <path class="lit scan" stroke-width="2" d="M80 31H280"/>`;
}

const demos = {
  box:[box,["Nhận giao dịch mẫu"]],
  vectors:[vectors,["Đổi truy vấn mẫu"]],
  speech:[speech,["Chuyển sang tiếng Nhật","Chuyển sang tiếng Việt","Chuyển sang tiếng Anh"]],
  robot:[robot,["Đi thẳng","Rẽ trái"]],
  rag:[rag,["Đổi nguồn trích dẫn"]],
  ocr:[ocr,["Sửa chính tả","Xem tên tệp Word","Quét lại"]]
};

// Start short previews only when visible. / Chỉ chạy hiệu ứng ngắn khi hình xuất hiện.
const observer = new IntersectionObserver(entries=>{
  for(const entry of entries){
    if(entry.isIntersecting){
      entry.target.classList.add("visible");
      observer.unobserve(entry.target);
    }
  }
});

document.querySelectorAll("[data-demo]").forEach(article=>{
  const [render,actions] = demos[article.dataset.demo];
  const button = document.createElement("button");
  button.className = "demo";
  button.type = "button";
  button.innerHTML = '<svg viewBox="0 0 360 160" aria-hidden="true"></svg><span></span>';
  const screen = button.querySelector("svg");
  const caption = button.querySelector("span");
  const title = article.querySelector("h3").textContent;
  article.prepend(button);
  let step = 0;
  function update() {
    const index = step % 3;
    if(render===robot){
      if(!step) screen.innerHTML = robot();
      const [x,y] = [[64,113],[278,113],[278,44],[64,44]][Math.ceil(step/2)%4];
      screen.querySelector(".vehicle").style.transform =
        `translate(${x}px,${y}px) rotate(${-90*Math.floor(step/2)}deg)`;
    }else{
      screen.innerHTML = `<g class="stage">${render(index)}</g>`;
    }
    caption.textContent = actions[step%actions.length];
    const state = render===robot ? "Bước "+step : screen.textContent;
    button.setAttribute("aria-label",title+" · "+state+" · "+caption.textContent);
  }
  button.onclick = ()=>{step++;update();};
  update();
  observer.observe(button);
});
