document.addEventListener('DOMContentLoaded', function() {
var addonHTML = `



เข้าสู่ระบบ CatfishPro
×


เข้าสู่ระบบ
สร้างบัญชีใหม่


ชื่อผู้ใช้ (Username)
รหัสผ่าน (Password)
เข้าสู่ระบบ


ชื่อ-นามสกุล (ที่จะแสดงหน้าเว็บ)
ตำแหน่ง
เจ้าของฟาร์ม (Owner)
ผู้จัดการฟาร์ม (Manager)
พนักงาน (Staff)


ตั้งชื่อผู้ใช้ (Username)
ตั้งรหัสผ่าน (Password)
บันทึกและเข้าสู่ระบบ


ออกจากระบบ (Lock หน้าจอ)






แก้ไขข้อมูลรายการ
×




ยกเลิก
บันทึกการแก้ไข




`;
document.body.insertAdjacentHTML('beforeend', addonHTML);
var currentUser = JSON.parse(localStorage.getItem('beroh_current_user'));
var authModal = document.getElementById('berohAuthModal');
var closeAuthBtn = document.getElementById('berohCloseModalBtn');
var logoutSec = document.getElementById('berohLogoutSec');
if (!currentUser) {
authModal.style.display = 'flex';
} else {
authModal.style.display = 'none';
closeAuthBtn.style.display = 'block';
logoutSec.style.display = 'block';
document.querySelectorAll('div, span, p, h4, strong').forEach(function(el) {
if (el.children.length === 0 && (el.textContent.includes('คุณสมชาย ใจดี') || el.textContent.includes('น้องเอก พนักงานบ่อ'))) {
el.textContent = currentUser.fullname;
}
if (el.children.length === 0 && (el.textContent.trim() === 'สช' || el.textContent.trim() === 'นอ')) {
var clean = currentUser.fullname.replace(/^(คุณ|น้อง)/, '').trim();
el.textContent = clean.substring(0, 2);
}
if (el.children.length === 0 && (el.textContent.includes('เจ้าของฟาร์ม (Owner)') || el.textContent.includes('พนักงานฟาร์ม (Staff)'))) {
el.textContent = currentUser.role;
}
});
}
document.querySelectorAll('button, a, div').forEach(function(btn) {
if (btn.textContent.includes('สลับบัญชี / เข้าสู่ระบบ')) {
btn.style.cursor = 'pointer';
btn.onclick = function() { authModal.style.display = 'flex'; };
}
});
closeAuthBtn.onclick = function() {
if (localStorage.getItem('beroh_current_user')) authModal.style.display = 'none';
};
document.getElementById('berohTabLogin').onclick = function() {
document.getElementById('berohLoginForm').style.display = 'block';
document.getElementById('berohRegisterForm').style.display = 'none';
document.getElementById('berohAuthTitle').textContent = 'เข้าสู่ระบบ CatfishPro';
this.style.background = '#14532d'; this.style.color = '#fff';
document.getElementById('berohTabRegister').style.background = 'transparent';
document.getElementById('berohTabRegister').style.color = '#374151';
};
document.getElementById('berohTabRegister').onclick = function() {
document.getElementById('berohLoginForm').style.display = 'none';
document.getElementById('berohRegisterForm').style.display = 'block';
document.getElementById('berohAuthTitle').textContent = 'สร้างบัญชีผู้ใช้ใหม่';
this.style.background = '#0284c7'; this.style.color = '#fff';
document.getElementById('berohTabLogin').style.background = 'transparent';
document.getElementById('berohTabLogin').style.color = '#374151';
};
document.getElementById('berohLoginForm').onsubmit = async function(e) {
e.preventDefault();
var btn = document.getElementById('berohBtnLogin');
btn.disabled = true; btn.textContent = 'กำลังตรวจสอบ...';
try {
var res = await fetch('/api/auth', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({
action: 'login',
username: document.getElementById('berohLoginUser').value.trim(),
password: document.getElementById('berohLoginPass').value.trim()
})
});
var data = await res.json();
if (!res.ok) alert(data.error || 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
else {
localStorage.setItem('beroh_current_user', JSON.stringify(data.user));
location.reload();
}
} catch (err) { alert('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้'); }
finally { btn.disabled = false; btn.textContent = 'เข้าสู่ระบบ'; }
};
document.getElementById('berohRegisterForm').onsubmit = async function(e) {
e.preventDefault();
var btn = document.getElementById('berohBtnReg');
btn.disabled = true; btn.textContent = 'กำลังบันทึก...';
try {
var res = await fetch('/api/auth', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({
action: 'register',
fullname: document.getElementById('berohRegFullname').value.trim(),
role: document.getElementById('berohRegRole').value,
username: document.getElementById('berohRegUser').value.trim(),
password: document.getElementById('berohRegPass').value.trim()
})
});
var data = await res.json();
if (!res.ok) alert(data.error || 'สร้างบัญชีไม่สำเร็จ');
else {
localStorage.setItem('beroh_current_user', JSON.stringify(data.user));
location.reload();
}
} catch (err) { alert('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้'); }
finally { btn.disabled = false; btn.textContent = 'บันทึกและเข้าสู่ระบบ'; }
};
document.getElementById('berohBtnLogout').onclick = function() {
localStorage.removeItem('beroh_current_user');
location.reload();
};
var isPulling = false;
function getFarmStateKey() {
return Object.keys(localStorage).find(function(k) {
return !k.startsWith('beroh_') && localStorage.getItem(k) && localStorage.getItem(k).startsWith('{');
});
}
fetch('/api/data').then(function(r) { return r.ok ? r.json() : null; }).then(function(cloud) {
if (cloud && typeof cloud === 'object') {
isPulling = true;
var k = getFarmStateKey() || 'catfish_pro_data';
var str = JSON.stringify(cloud);
if (localStorage.getItem(k) !== str) {
localStorage.setItem(k, str);
location.reload();
}
isPulling = false;
}
}).catch(function() {});
var origSet = localStorage.setItem;
localStorage.setItem = function(key, val) {
origSet.apply(this, arguments);
if (!isPulling && !key.startsWith('beroh_')) {
try {
var obj = JSON.parse(val);
if (obj && typeof obj === 'object') {
fetch('/api/data', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: val }).catch(function() {});
}
} catch (e) {}
}
};
var editCtx = null;
function findRecord(state, type, dateVal, numVal, rowIndex) {
var keys = Object.keys(state).filter(function(k) { return Array.isArray(state[k]); });
for (var i = 0; i < keys.length; i++) {
var kl = keys[i].toLowerCase();
var list = state[keys[i]];
var match = (type === 'harvest' && (kl.includes('harvest') || kl.includes('sale'))) ||
(type === 'feed' && kl.includes('feed')) ||
(type === 'stock' && (kl.includes('stock') || kl.includes('release') || kl.includes('fingerling')));
if (match && list[rowIndex]) return { list: list, idx: rowIndex };
var idx = list.findIndex(function(item) {
var n = Number(item.weight || item.totalWeight || item.amount || item.kg || item.qty || item.count || 0);
return item.date === dateVal && n === Number(numVal);
});
if (idx !== -1) return { list: list, idx: idx };
}
return null;
}
function injectButtons() {
document.querySelectorAll('table').forEach(function(table) {
var hText = table.querySelector('thead') ? table.querySelector('thead').textContent : '';
var type = null;
if (hText.includes('ลูกค้า') && hText.includes('น้ำหนัก')) type = 'harvest';
else if (hText.includes('มื้อ') && hText.includes('ปริมาณ')) type = 'feed';
else if (hText.includes('สายพันธุ์') && hText.includes('แหล่งที่มา')) type = 'stock';
if (!type) return;
var hRow = table.querySelector('thead tr');
if (hRow && !hRow.querySelector('.beroh-col')) {
var th = document.createElement('th');
th.className = 'beroh-col';
th.textContent = 'จัดการ';
th.style.cssText = 'padding:10px; text-align:center; white-space:nowrap;';
hRow.appendChild(th);
}
table.querySelectorAll('tbody tr').forEach(function(tr, idx) {
if (tr.children.length > 2 && !tr.querySelector('.beroh-cell')) {
var td = document.createElement('td');
td.className = 'beroh-cell';
td.style.cssText = 'padding:8px; text-align:center; white-space:nowrap;';
var bEdit = document.createElement('button');
bEdit.type = 'button';
bEdit.textContent = '✏️ แก้ไข';
bEdit.style.cssText = 'padding:4px 8px; margin-right:4px; background:#fef3c7; color:#b45309; border:1px solid #fcd34d; border-radius:6px; font-size:12px; font-weight:bold; cursor:pointer;';
bEdit.onclick = function() { openEdit(type, tr, idx); };
var bDel = document.createElement('button');
bDel.type = 'button';
bDel.textContent = '🗑️ ลบ';
bDel.style.cssText = 'padding:4px 8px; background:#fee2e2; color:#b91c1c; border:1px solid #fca5a5; border-radius:6px; font-size:12px; font-weight:bold; cursor:pointer;';
bDel.onclick = function() { delRow(type, tr, idx); };
td.appendChild(bEdit);
td.appendChild(bDel);
tr.appendChild(td);
}
});
});
}
function delRow(type, tr, idx) {
var cells = tr.querySelectorAll('td');
var d = cells[0] ? cells[0].textContent.trim() : '';
var n = (cells[4] ? cells[4].textContent.trim() : '0').replace(/,/g, '');
if (!confirm('ยืนยันการลบรายการวันที่ ' + d + ' หรือไม่?')) return;
var sk = getFarmStateKey();
if (!sk) return;
var st = JSON.parse(localStorage.getItem(sk));
var f = findRecord(st, type, d, n, idx);
if (f) {
f.list.splice(f.idx, 1);
localStorage.setItem(sk, JSON.stringify(st));
alert('ลบรายการเรียบร้อยแล้ว!');
location.reload();
}
}
function openEdit(type, tr, idx) {
var cells = tr.querySelectorAll('td');
var d = cells[0] ? cells[0].textContent.trim() : '';
var box = document.getElementById('berohEditFields');
box.innerHTML = '';
function addInp(lbl, id, tp, val, stp) {
var div = document.createElement('div'); div.style.marginBottom = '10px';
var l = document.createElement('label'); l.textContent = lbl; l.style.cssText = 'display:block; font-size:13px; margin-bottom:4px; color:#374151;';
var i = document.createElement('input'); i.type = tp; i.id = id; i.value = val; i.required = true;
if (stp) i.step = stp;
i.style.cssText = 'width:100%; padding:8px; border:1px solid #d1d5db; border-radius:8px; box-sizing:border-box;';
div.appendChild(l); div.appendChild(i); box.appendChild(div);
}
if (type === 'harvest') {
var buyer = cells[2] ? cells[2].textContent.trim() : '';
var qty = (cells[3] ? cells[3].textContent.trim() : '0').replace(/,/g, '');
var w = (cells[4] ? cells[4].textContent.trim() : '0').replace(/,/g, '');
var p = (cells ? cells.textContent.trim() : '0').replace(/,/g, '');
editCtx = { type: 'harvest', idx: idx, d: d, n: w };
document.getElementById('berohEditTitle').textContent = 'แก้ไขรายการจับปลาและยอดขาย';
addInp('วันที่จับขาย', 'edDate', 'date', d);
addInp('ลูกค้า / แม่ค้า', 'edBuyer', 'text', buyer);
addInp('จำนวนที่จับ (ตัว)', 'edQty', 'number', qty, '1');
addInp('น้ำหนักรวม (กก.)', 'edWeight', 'number', w, '0.01');
addInp('ราคาขาย/กก. (บาท)', 'edPrice', 'number', p, '0.01');
} else if (type === 'feed') {
var kg = (cells[4] ? cells[4].textContent.trim() : '0').replace(/,/g, '');
var tot = (cells ? cells.textContent.trim() : '0').replace(/[฿]/g, '');
var p = Number(kg) > 0 ? (Number(tot) / Number(kg)).toFixed(2) : 0;
editCtx = { type: 'feed', idx: idx, d: d, n: kg };
document.getElementById('berohEditTitle').textContent = 'แก้ไขประวัติการให้อาหาร';
addInp('วันที่ให้อาหาร', 'edDate', 'date', d);
addInp('ปริมาณอาหาร (กก.)', 'edKg', 'number', kg, '0.01');
addInp('ราคา/กก. (บาท)', 'edPrice', 'number', p, '0.01');
} else if (type === 'stock') {
var qty = (cells[4] ? cells[4].textContent.trim() : '0').replace(/,/g, '');
var p = (cells ? cells.textContent.trim() : '0').replace(/[฿]/g, '');
editCtx = { type: 'stock', idx: idx, d: d, n: qty };
document.getElementById('berohEditTitle').textContent = 'แก้ไขประวัติการปล่อยลูกปลา';
addInp('วันที่ปล่อยปลา', 'edDate', 'date', d);
addInp('จำนวนลูกปลา (ตัว)', 'edQty', 'number', qty, '1');
addInp('ราคา/ตัว (บาท)', 'edPrice', 'number', p, '0.01');
}
document.getElementById('berohEditModal').style.display = 'flex';
}
document.getElementById('berohCloseEditBtn').onclick = function() { document.getElementById('berohEditModal').style.display = 'none'; };
document.getElementById('berohCancelEditBtn').onclick = function() { document.getElementById('berohEditModal').style.display = 'none'; };
document.getElementById('berohEditForm').onsubmit = function(e) {
e.preventDefault();
var sk = getFarmStateKey();
if (!sk) return;
var st = JSON.parse(localStorage.getItem(sk));
var f = findRecord(st, editCtx.type, editCtx.d, editCtx.n, editCtx.idx);
if (f) {
var it = f.list[f.idx];
if ('date' in it) it.date = document.getElementById('edDate').value;
if (editCtx.type === 'harvest') {
var b = document.getElementById('edBuyer').value.trim();
var q = Number(document.getElementById('edQty').value);
var w = Number(document.getElementById('edWeight').value);
var p = Number(document.getElementById('edPrice').value);
if ('buyer' in it) it.buyer = b;
if ('customer' in it) it.customer = b;
if ('qty' in it) it.qty = q;
if ('count' in it) it.count = q;
if ('quantity' in it) it.quantity = q;
if ('weight' in it) it.weight = w;
if ('totalWeight' in it) it.totalWeight = w;
if ('pricePerKg' in it) it.pricePerKg = p;
if ('price' in it) it.price = p;
if ('total' in it) it.total = w * p;
if ('revenue' in it) it.revenue = w * p;
} else if (editCtx.type === 'feed') {
var kg = Number(document.getElementById('edKg').value);
var p = Number(document.getElementById('edPrice').value);
if ('kg' in it) it.kg = kg;
if ('amount' in it) it.amount = kg;
if ('weight' in it) it.weight = kg;
if ('pricePerKg' in it) it.pricePerKg = p;
if ('price' in it) it.price = p;
if ('total' in it) it.total = kg * p;
if ('cost' in it) it.cost = kg * p;
} else if (editCtx.type === 'stock') {
var q = Number(document.getElementById('edQty').value);
var p = Number(document.getElementById('edPrice').value);
if ('qty' in it) it.qty = q;
if ('count' in it) it.count = q;
if ('quantity' in it) it.quantity = q;
if ('pricePerFish' in it) it.pricePerFish = p;
if ('price' in it) it.price = p;
if ('total' in it) it.total = q * p;
if ('cost' in it) it.cost = q * p;
}
localStorage.setItem(sk, JSON.stringify(st));
alert('บันทึกการแก้ไขเรียบร้อยแล้ว!');
document.getElementById('berohEditModal').style.display = 'none';
location.reload();
}
};
injectButtons();
new MutationObserver(injectButtons).observe(document.body, { childList: true, subtree: true });
});
