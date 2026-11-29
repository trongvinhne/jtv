const $ = id => document.getElementById(id);
const KEY = "jtga_groups_v1";
let groups = JSON.parse(localStorage.getItem(KEY) || "[]");
let activeId = null;
let selectedPhotos = [];

function save(){ localStorage.setItem(KEY, JSON.stringify(groups)); render(); }
function norm(s){return (s||"").trim().replace(/\s+/g," ");}
function parseLines(text){
  const lines = text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const out=[];
  for(const line of lines){
    const sep = line.includes("\t") ? "\t" : ",";
    const parts = line.split(sep).map(norm);
    if(parts.length<2) continue;
    const [name, code, reason] = parts;
    if(!name || !code) continue;
    out.push({name,code,reason:reason||$("defaultReason").value});
  }
  return out;
}
function importRows(rows){
  if(!rows.length){alert("Không tìm thấy dòng hợp lệ. Hãy dùng định dạng: Tên khách, mã vận đơn, lý do.");return;}
  const map = new Map();
  rows.forEach(r=>{
    const name=norm(r.name), code=norm(r.code);
    if(!name||!code)return;
    if(!map.has(name)) map.set(name,[]);
    if(!map.get(name).some(o=>o.code===code)) map.get(name).push({code});
  });
  for(const [name,orders] of map){
    let g=groups.find(x=>x.name.toLowerCase()===name.toLowerCase() && !x.done);
    if(g){orders.forEach(o=>{if(!g.orders.some(z=>z.code===o.code))g.orders.push(o);});}
    else groups.unshift({id:crypto.randomUUID(),name,orders,reason:rows.find(r=>r.name===name)?.reason||$("defaultReason").value,smsDone:false,confirmed:false,done:false,created:new Date().toISOString()});
  }
  $("pasteData").value="";
  save();
  alert(`Đã nhập ${rows.length} đơn và gom thành ${map.size} nhóm khách. Hãy kiểm tra lại trước khi xử lý.`);
}
function render(){
  const done=groups.filter(g=>g.done).length;
  $("totalGroups").textContent=groups.length;
  $("doneGroups").textContent=done;
  $("pendingGroups").textContent=groups.length-done;
  const root=$("groups");
  if(!groups.length){root.className="groups empty";root.textContent="Chưa có dữ liệu. Hãy nhập danh sách đơn ở phía trên.";return;}
  root.className="groups";root.innerHTML="";
  groups.forEach(g=>{
    const card=document.createElement("article");card.className="group-card";
    const left=document.createElement("div");
    const h=document.createElement("h3");h.textContent=g.name;
    const p=document.createElement("p");p.textContent=`${g.orders.length} đơn · ${g.reason||"Chưa chọn lý do"}`;
    const b=document.createElement("button");b.className="secondary";b.textContent="Mở nhóm";b.onclick=()=>openGroup(g.id);
    left.append(h,p,b);
    const badge=document.createElement("span");badge.className="status"+(g.done?" done":"");badge.textContent=g.done?"Hoàn tất":"Chưa xong";
    card.append(left,badge);root.append(card);
  });
}
function openGroup(id){
  activeId=id;selectedPhotos=[];
  const g=groups.find(x=>x.id===id);
  $("dialogName").textContent=g.name;
  $("dialogMeta").textContent=`${g.orders.length} đơn hàng · Lý do: ${g.reason}`;
  $("orderList").innerHTML="";
  g.orders.forEach(o=>{const row=document.createElement("div");row.className="order-row";row.textContent=o.code;$("orderList").append(row);});
  $("groupReason").value=g.reason||$("defaultReason").value;
  $("smsDone").checked=!!g.smsDone;
  $("confirmed").checked=!!g.confirmed;
  $("photos").value="";$("photoNames").textContent="Chưa chọn ảnh.";
  $("groupDialog").showModal();
}
$("closeDialog").onclick=()=>$("groupDialog").close();
$("saveGroup").onclick=()=>{
  const g=groups.find(x=>x.id===activeId);if(!g)return;
  g.reason=$("groupReason").value;g.smsDone=$("smsDone").checked;g.confirmed=$("confirmed").checked;
  g.done=g.smsDone&&g.confirmed;
  save();$("groupDialog").close();
};
$("photos").addEventListener("change",e=>{
  selectedPhotos=[...e.target.files];
  $("photoNames").textContent=selectedPhotos.length?selectedPhotos.map(f=>f.name).join(", "):"Chưa chọn ảnh.";
});
$("openJt").onclick=()=>{alert("Hãy quay về Màn hình chính và mở ứng dụng J&T. iOS không cho PWA điều khiển trực tiếp ứng dụng khác.");};
$("importPaste").onclick=()=>importRows(parseLines($("pasteData").value));
$("csvFile").addEventListener("change",async e=>{
  const f=e.target.files[0];if(!f)return;
  const text=await f.text();
  importRows(parseLines(text));e.target.value="";
});
$("defaultReason").onchange=()=>{};
$("exportBtn").onclick=()=>{
  const rows=[["Tên khách","Mã vận đơn","Lý do","Đã gửi SMS","Đã xác nhận","Hoàn tất"]];
  groups.forEach(g=>g.orders.forEach(o=>rows.push([g.name,o.code,g.reason,g.smsDone?"Có":"Không",g.confirmed?"Có":"Không",g.done?"Có":"Không"])));
  const csv="\uFEFF"+rows.map(r=>r.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(",")).join("\r\n");
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download="jt-group-progress.csv";a.click();URL.revokeObjectURL(url);
};
if("serviceWorker" in navigator) window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
render();