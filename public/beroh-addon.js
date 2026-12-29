document.addEventListener('DOMContentLoaded', function() {
  // ตั้งชื่อฟาร์มของคุณตรงนี้ (จะเปลี่ยนแทนที่ "ฟาร์มปลาดุกเกษตรรุ่งเรือง" อัตโนมัติ)
  var FARM_NAME = 'บือเระฟาร์มปลา (Bereh Farm)';

  function el(tag, styles, props) {
    var node = document.createElement(tag);
    if (styles) node.style.cssText = styles;
    if (props) {
      Object.keys(props).forEach(function(k) { node[k] = props[k]; });
    }
    return node;
  }

  /* ================= 1. สร้างหน้าต่าง ล็อกอิน / สมัครสมาชิก ================= */
  var authModal = el('div', 'display:flex; position:fixed; inset:0; background:rgba(15,23,42,0.92); backdrop-filter:blur(8px); z-index:9999; align-items:center; justify-content:center; padding:16px; font-family:sans-serif;', { id: 'berohAuthModal' });
  var authBox = el('div', 'background:#fff; border-radius:16px; width:100%; max-width:380px; padding:24px; box-shadow:0 20px 35px rgba(0,0,0,0.3);');

  var authHeader = el('div', 'display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;');
  var authTitle = el('h3', 'margin:0; font-size:18px; color:#111827;', { textContent: 'เข้าสู่ระบบ ' + FARM_NAME });
  var closeAuthBtn = el('button', 'display:none; background:none; border:none; font-size:22px; cursor:pointer; color:#6b7280;', { textContent: '×', type: 'button' });
  authHeader.appendChild(authTitle);
  authHeader.appendChild(closeAuthBtn);
  authBox.appendChild(authHeader);

  var tabWrap = el('div', 'display:flex; gap:8px; margin-bottom:16px; background:#f3f4f6; padding:4px; border-radius:8px;');
  var tabLogin = el('button', 'flex:1; padding:8px; border:none; border-radius:6px; background:#14532d; color:#fff; font-weight:bold; cursor:pointer;', { textContent: 'เข้าสู่ระบบ', type: 'button' });
  var tabReg = el('button', 'flex:1; padding:8px; border:none; border-radius:6px; background:transparent; color:#374151; font-weight:bold; cursor:pointer;', { textContent: 'สร้างบัญชีใหม่', type: 'button' });
  tabWrap.appendChild(tabLogin);
  tabWrap.appendChild(tabReg);
  authBox.appendChild(tabWrap);

  function makeInputGroup(labelText, type, placeholder, id) {
    var wrap = el('div', 'margin-bottom:12px;');
    var lbl = el('label', 'display:block; font-size:13px; margin-bottom:4px; color:#374151;', { textContent: labelText });
    var inp = el('input', 'width:100%; padding:10px; border:1px solid #d1d5db; border-radius:8px; box-sizing:border-box;', { type: type, placeholder: placeholder, id: id, required: true });
    wrap.appendChild(lbl);
    wrap.appendChild(inp);
    return wrap;
  }

  var loginForm = el('form', 'display:block;');
  loginForm.appendChild(makeInputGroup('ชื่อผู้ใช้ (Username)', 'text', 'กรอกชื่อผู้ใช้', 'berohLoginUser'));
  loginForm.appendChild(makeInputGroup('รหัสผ่าน (Password)', 'password', 'กรอกรหัสผ่าน', 'berohLoginPass'));
  var btnLogin = el('button', 'width:100%; padding:12px; background:#14532d; color:#fff; border:none; border-radius:8px; font-weight:bold; cursor:pointer; margin-top:4px;', { textContent: 'เข้าสู่ระบบ', type: 'submit' });
  loginForm.appendChild(btnLogin);
  authBox.appendChild(loginForm);

  var regForm = el('form', 'display:none;');
  regForm.appendChild(makeInputGroup('ชื่อ-นามสกุล (ที่จะแสดงหน้าเว็บ)', 'text', 'เช่น คุณซานาฟี', 'berohRegFullname'));
  
  var roleWrap = el('div', 'margin-bottom:12px;');
  roleWrap.appendChild(el('label', 'display:block; font-size:13px; margin-bottom:4px; color:#374151;', { textContent: 'ตำแหน่ง' }));
  var roleSel = el('select', 'width:100%; padding:10px; border:1px solid #d1d5db; border-radius:8px; box-sizing:border-box;', { id: 'berohRegRole' });
  ['เจ้าของฟาร์ม (Owner)', 'ผู้จัดการฟาร์ม (Manager)', 'พนักงาน (Staff)'].forEach(function(r) {
    roleSel.appendChild(el('option', '', { value: r, textContent: r }));
  });
  roleWrap.appendChild(roleSel);
  regForm.appendChild(roleWrap);

  regForm.appendChild(makeInputGroup('ตั้งชื่อผู้ใช้ (Username)', 'text', 'ภาษาอังกฤษหรือตัวเลข', 'berohRegUser'));
  regForm.appendChild(makeInputGroup('ตั้งรหัสผ่าน (Password)', 'password', 'อย่างน้อย 4 ตัวอักษร', 'berohRegPass'));
  var btnReg = el('button', 'width:100%; padding:12px; background:#0284c7; color:#fff; border:none; border-radius:8px; font-weight:bold; cursor:pointer; margin-top:4px;', { textContent: 'บันทึกและเข้าสู่ระบบ', type: 'submit' });
  regForm.appendChild(btnReg);
  authBox.appendChild(regForm);

  var logoutSec = el('div', 'display:none; margin-top:16px; padding-top:12px; border-top:1px solid #e5e7eb; text-align:center;');
  var btnLogout = el('button', 'background:none; border:none; color:#dc2626; font-size:13px; font-weight:bold; cursor:pointer;', { textContent: 'ออกจากระบบ (Lock หน้าจอ)', type: 'button' });
  logoutSec.appendChild(btnLogout);
  authBox.appendChild(logoutSec);

  authModal.appendChild(authBox);
  document.body.appendChild(authModal);

  /* ================= 2. สร้างหน้าต่าง แก้ไขรายการย้อนหลัง ================= */
  var editModal = el('div', 'display:none; position:fixed; inset:0; background:rgba(15,23,42,0.7); backdrop-filter:blur(4px); z-index:9998; align-items:center; justify-content:center; padding:16px; font-family:sans-serif;');
  var editBox = el('div', 'background:#fff; border-radius:16px; width:100%; max-width:400px; padding:24px; box-shadow:0 15px 30px rgba(0,0,0,0.2);');
  var editHeader = el('div', 'display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;');
  var editTitle = el('h3', 'margin:0; font-size:18px; color:#111827;', { textContent: 'แก้ไขข้อมูลรายการ' });
  var closeEditBtn = el('button', 'background:none; border:none; font-size:22px; cursor:pointer; color:#6b7280;', { textContent: '×', type: 'button' });
  editHeader.appendChild(editTitle);
  editHeader.appendChild(closeEditBtn);
  editBox.appendChild(editHeader);

  var editForm = el('form', '');
  var editFields = el('div', '');
  var editBtnRow = el('div', 'display:flex; gap:8px; margin-top:16px;');
  var cancelEditBtn = el('button', 'flex:1; padding:10px; background:#f3f4f6; color:#374151; border:none; border-radius:8px; font-weight:bold; cursor:pointer;', { textContent: 'ยกเลิก', type: 'button' });
  var saveEditBtn = el('button', 'flex:1; padding:10px; background:#0284c7; color:#fff; border:none; border-radius:8px; font-weight:bold; cursor:pointer;', { textContent: 'บันทึกการแก้ไข', type: 'submit' });
  editBtnRow.appendChild(cancelEditBtn);
  editBtnRow.appendChild(saveEditBtn);
  editForm.appendChild(editFields);
  editForm.appendChild(editBtnRow);
  editBox.appendChild(editForm);
  editModal.appendChild(editBox);
  document.body.appendChild(editModal);

  /* ================= 3. เปลี่ยนชื่อฟาร์ม & จัดการสิทธิ์ตามตำแหน่ง ================= */
  var currentUser = null;
  try {
    currentUser = JSON.parse(localStorage.getItem('beroh_current_user'));
  } catch (e) {}
  var isStaff = currentUser && currentUser.role && currentUser.role.includes('Staff');

  function applyBrandingAndPermissions() {
    document.querySelectorAll('div, span, p, h1, h2, h3').forEach(function(node) {
      if (node.children.length === 0 && node.textContent.includes('ฟาร์มปลาดุกเกษตรรุ่งเรือง')) {
        node.textContent = node.textContent.replace('ฟาร์มปลาดุกเกษตรรุ่งเรือง', FARM_NAME);
      }
    });

    if (!currentUser) return;

    document.querySelectorAll('div, span, p, h4, strong, button').forEach(function(node) {
      if (node.children.length === 0) {
        if (node.textContent.includes('คุณสมชาย ใจดี') || node.textContent.includes('น้องเอก พนักงานบ่อ')) {
          node.textContent = currentUser.fullname;
        }
        if (node.textContent.trim() === 'สช' || node.textContent.trim() === 'นอ') {
          var clean = currentUser.fullname.replace(/^(คุณ|น้อง)/, '').trim();
          node.textContent = clean.substring(0, 2);
        }
        if (node.textContent.includes('เจ้าของฟาร์ม (Owner)') || node.textContent.includes('พนักงานฟาร์ม (Staff)')) {
          node.textContent = currentUser.role;
        }
        if (node.textContent.trim() === 'Owner' && isStaff) {
          node.textContent = 'Staff';
        }
      }
    });

    if (isStaff) {
      var restrictedMenus = [
        'การเงินและผู้ดูแล',
        'ต้นทุน & จัดสรรค่าใช้จ่าย',
        'รายงานกำไร–ขาดทุน',
        'รายงานกำไร-ขาดทุน',
        'แจ้งเตือน / ซิงก์ / สิทธิ์'
      ];
      document.querySelectorAll('a, button, div, li, span').forEach(function(item) {
        var txt = item.textContent.trim();
        if (restrictedMenus.indexOf(txt) !== -1) {
          var targetToHide = item.closest('a, button, li') || item;
          if (targetToHide.style.display !== 'none') {
            targetToHide.style.display = 'none';
          }
        }
      });
    }
  }

  if (!currentUser) {
    authModal.style.display = 'flex';
  } else {
    authModal.style.display = 'none';
    closeAuthBtn.style.display = 'block';
    logoutSec.style.display = 'block';
    applyBrandingAndPermissions();
  }

   document.querySelectorAll('button, a, div, span').forEach(function(btn) {
    if (btn.children.length === 0 && btn.textContent.trim() === 'สลับบัญชี / เข้าสู่ระบบ') {
      var targetBtn = btn.closest('button, a') || btn;
      targetBtn.style.cursor = 'pointer';
      targetBtn.onclick = function(e) {
        e.stopPropagation();
        authModal.style.display = 'flex';
      };
    }
  });

  closeAuthBtn.onclick = function() {
    if (localStorage.getItem('beroh_current_user')) authModal.style.display = 'none';
  };

  tabLogin.onclick = function() {
    loginForm.style.display = 'block';
    regForm.style.display = 'none';
    authTitle.textContent = 'เข้าสู่ระบบ ' + FARM_NAME;
    tabLogin.style.background = '#14532d'; tabLogin.style.color = '#fff';
    tabReg.style.background = 'transparent'; tabReg.style.color = '#374151';
  };

  tabReg.onclick = function() {
    loginForm.style.display = 'none';
    regForm.style.display = 'block';
    authTitle.textContent = 'สร้างบัญชีผู้ใช้ใหม่';
    tabReg.style.background = '#0284c7'; tabReg.style.color = '#fff';
    tabLogin.style.background = 'transparent'; tabLogin.style.color = '#374151';

    };
loginForm.onsubmit = async function(e) {
e.preventDefault();
btnLogin.disabled = true; btnLogin.textContent = 'กำลังตรวจสอบ...';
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
finally { btnLogin.disabled = false; btnLogin.textContent = 'เข้าสู่ระบบ'; }
};
regForm.onsubmit = async function(e) {
e.preventDefault();
btnReg.disabled = true; btnReg.textContent = 'กำลังบันทึก...';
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
finally { btnReg.disabled = false; btnReg.textContent = 'บันทึกและเข้าสู่ระบบ'; }
};
btnLogout.onclick = function() {
localStorage.removeItem('beroh_current_user');
location.reload();
};
/* ================= 4. ซิงก์ข้อมูลฟาร์มขึ้นฐานข้อมูล D1 (ป้องกันรีเฟรชวนลูป) ================= */
var isPulling = false;
function getFarmStateKey() {
return Object.keys(localStorage).find(function(k) {
return !k.startsWith('beroh_') && localStorage.getItem(k) && localStorage.getItem(k).startsWith('{');
});
}
fetch('/api/data').then(function(r) { return r.ok ? r.json() : null; }).then(function(cloud) {
if (cloud && typeof cloud === 'object' && Object.keys(cloud).length > 0) {
isPulling = true;
var k = getFarmStateKey() || 'catfish_pro_data';
var str = JSON.stringify(cloud);
var currentLocal = localStorage.getItem(k);
if (currentLocal !== str && !sessionStorage.getItem('beroh_synced_once')) {
sessionStorage.setItem('beroh_synced_once', '1');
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
  /* ================= 5. ปุ่ม แก้ไข และ ลบ ในตารางประวัติ (อัปเดตจริง + อยู่หน้าเดิม) ================= */
  var editCtx = null;

  // ค้นหา Key ของข้อมูลฟาร์มใน localStorage ที่ใหญ่ที่สุดและเป็น JSON Object
  function getFarmStateKey() {
    var bestKey = null;
    var maxLen = 0;
    Object.keys(localStorage).forEach(function(k) {
      if (k.startsWith('beroh_')) return;
      var val = localStorage.getItem(k);
      if (val && val.trim().startsWith('{') && val.length > maxLen) {
        try {
          var parsed = JSON.parse(val);
          if (parsed && typeof parsed === 'object') {
            bestKey = k;
            maxLen = val.length;
          }
        } catch (e) {}
      }
    });
    return bestKey;
  }

  // ค้นหา Array ข้อมูลแบบเจาะลึกทุกชั้นของ Object
  function collectArrays(obj, path, results) {
    if (!obj || typeof obj !== 'object') return;
    if (Array.isArray(obj)) {
      results.push({ key: path, list: obj });
      return;
    }
    Object.keys(obj).forEach(function(k) {
      collectArrays(obj[k], k, results);
    });
  }

  function findRecord(state, type, dateVal, numVal, rowIndex) {
    var allArrays = [];
    collectArrays(state, '', allArrays);
    var targetNum = Number(String(numVal).replace(/,/g, '')) || 0;

    // 1. ค้นหาแบบตรงทั้งวันที่และตัวเลข (แม่นยำที่สุด)
    for (var i = 0; i < allArrays.length; i++) {
      var list = allArrays[i].list;
      var idx = list.findIndex(function(item) {
        if (!item || typeof item !== 'object') return false;
        var d = String(item.date || item.createdAt || item.day || '').trim();
        if (d !== dateVal && !d.includes(dateVal)) return false;
        var vals = Object.values(item).map(function(v) { return Number(v); });
        return vals.indexOf(targetNum) !== -1;
      });
      if (idx !== -1) return { list: list, idx: idx };
    }

    // 2. ค้นหาจากชื่อหมวดหมู่ + ลำดับแถวในตาราง
    for (var j = 0; j < allArrays.length; j++) {
      var kl = allArrays[j].key.toLowerCase();
      var list2 = allArrays[j].list;
      var match = (type === 'harvest' && (kl.includes('harvest') || kl.includes('sale') || kl.includes('catch'))) ||
                  (type === 'feed' && kl.includes('feed')) ||
                  (type === 'stock' && (kl.includes('stock') || kl.includes('release') || kl.includes('fingerling') || kl.includes('fish')));
      if (match && list2[rowIndex]) return { list: list2, idx: rowIndex };
    }

    // 3. ค้นหาเฉพาะวันที่ที่ตรงกัน
    for (var m = 0; m < allArrays.length; m++) {
      var list3 = allArrays[m].list;
      var idx3 = list3.findIndex(function(item) {
        return item && typeof item === 'object' && String(item.date || '').trim() === dateVal;
      });
      if (idx3 !== -1) return { list: list3, idx: idx3 };
    }

    return null;
  }

    // บันทึกข้อมูลลง localStorage + ส่งขึ้น D1 + โหลดข้อมูลใหม่และเปิดหน้าเดิมอัตโนมัติ
  function saveAndStayOnPage(sk, st, tr, newRowValues) {
    var jsonStr = JSON.stringify(st);
    localStorage.setItem(sk, jsonStr);

    // จำชื่อเมนูหน้าที่กำลังเปิดอยู่ปัจจุบันไว้
    var activeBtn = document.querySelector('aside button.active, aside a.active, nav button.active, nav a.active, [aria-current="page"]');
    if (!activeBtn) {
      document.querySelectorAll('aside button, aside a, nav button, nav a').forEach(function(b) {
        var bg = window.getComputedStyle(b).backgroundColor;
        if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent' && !b.textContent.includes('สลับบัญชี')) {
          activeBtn = b;
        }
      });
    }
    if (activeBtn) {
      sessionStorage.setItem('beroh_return_tab', activeBtn.textContent.trim());
    }

    // ส่งข้อมูลขึ้นฐานข้อมูล D1 ก่อนแล้วค่อยรีโหลดหน้าเพื่ออัปเดตตัวแปรใน RAM ของแอปหลัก
    fetch('/api/data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: jsonStr
    }).catch(function() {}).finally(function() {
      location.reload();
    });
  }

  var observer = null;
  var injectTimer = null;

  function injectButtons() {
    if (observer) observer.disconnect();

    applyBrandingAndPermissions();

    document.querySelectorAll('table').forEach(function(table) {
      var firstRow = table.querySelector('tr');
      var hText = firstRow ? firstRow.textContent : '';
      var type = null;

      if (hText.includes('น้ำหนัก') && (hText.includes('ลูกค้า') || hText.includes('ผู้ซื้อ') || hText.includes('ยอดขาย'))) {
        type = 'harvest';
      } else if (hText.includes('ปริมาณ') && (hText.includes('มื้อ') || hText.includes('ประเภท') || hText.includes('อาหาร'))) {
        type = 'feed';
      } else if (hText.includes('สายพันธุ์') || hText.includes('แหล่งที่มา') || hText.includes('ลูกปลา')) {
        type = 'stock';
      }
      if (!type) return;

      if (firstRow && !firstRow.querySelector('.beroh-col')) {
        firstRow.appendChild(el('th', 'padding:10px; text-align:center; white-space:nowrap;', { className: 'beroh-col', textContent: 'จัดการ' }));
      }

      var bodyRows = table.querySelectorAll('tbody tr');
      if (bodyRows.length === 0) {
        bodyRows = Array.from(table.querySelectorAll('tr')).slice(1);
      }

      bodyRows.forEach(function(tr, idx) {
        if (tr.children.length > 2 && !tr.querySelector('.beroh-cell') && !tr.textContent.includes('ยังไม่มีข้อมูล')) {
          var td = el('td', 'padding:8px; text-align:center; white-space:nowrap;', { className: 'beroh-cell' });
          var bEdit = el('button', 'padding:4px 8px; margin-right:4px; background:#fef3c7; color:#b45309; border:1px solid #fcd34d; border-radius:6px; font-size:12px; font-weight:bold; cursor:pointer;', { type: 'button', textContent: '✏️ แก้ไข' });
          bEdit.onclick = function() { openEdit(type, tr, idx); };
          td.appendChild(bEdit);

          if (!isStaff) {
            var bDel = el('button', 'padding:4px 8px; background:#fee2e2; color:#b91c1c; border:1px solid #fca5a5; border-radius:6px; font-size:12px; font-weight:bold; cursor:pointer;', { type: 'button', textContent: '🗑️ ลบ' });
            bDel.onclick = function() { delRow(type, tr, idx); };
            td.appendChild(bDel);
          }

          tr.appendChild(td);
        }
      });
    });

    if (observer) {
      observer.observe(document.body, { childList: true, subtree: true });
    }
  }

  function delRow(type, tr, idx) {
    var cells = tr.querySelectorAll('td');
    var d = cells[0] ? cells[0].textContent.trim() : '';
    var n = (cells[4] ? cells[4].textContent.trim() : '0').replace(/[,฿]/g, '');
    if (!confirm('ยืนยันการลบรายการวันที่ ' + d + ' หรือไม่?')) return;

    var sk = getFarmStateKey();
    if (!sk) { alert('ไม่พบฐานข้อมูลในเครื่อง'); return; }
    var st = JSON.parse(localStorage.getItem(sk));
    var f = findRecord(st, type, d, n, idx);

    if (f) {
      f.list.splice(f.idx, 1);
      tr.remove(); // ลบแถวออกจากหน้าจอทันทีโดยไม่เปลี่ยนหน้า
      saveAndStayOnPage(sk, st, null, null);
    } else {
      alert('ไม่พบข้อมูลรายการนี้ในฐานข้อมูล (วันที่: ' + d + ')');
    }
  }

  function openEdit(type, tr, idx) {
    var cells = tr.querySelectorAll('td');
    var d = cells[0] ? cells[0].textContent.trim() : '';
    editFields.innerHTML = '';

    function addInp(lbl, id, tp, val, stp) {
      var div = el('div', 'margin-bottom:10px;');
      div.appendChild(el('label', 'display:block; font-size:13px; margin-bottom:4px; color:#374151;', { textContent: lbl }));
      var i = el('input', 'width:100%; padding:8px; border:1px solid #d1d5db; border-radius:8px; box-sizing:border-box;', { type: tp, id: id, value: val, required: true });
      if (stp) i.step = stp;
      div.appendChild(i);
      editFields.appendChild(div);
    }

    if (type === 'harvest') {
      var buyer = cells[2] ? cells[2].textContent.trim() : '';
      var qty = (cells[3] ? cells[3].textContent.trim() : '0').replace(/,/g, '');
      var w = (cells[4] ? cells[4].textContent.trim() : '0').replace(/,/g, '');
      var p = (cells[5] ? cells[5].textContent.trim() : '0').replace(/[,฿]/g, '');
      editCtx = { type: 'harvest', tr: tr, idx: idx, d: d, n: w };
      editTitle.textContent = 'แก้ไขรายการจับปลาและยอดขาย';
      addInp('วันที่จับขาย', 'edDate', 'date', d);
      addInp('ลูกค้า / แม่ค้า', 'edBuyer', 'text', buyer);
      addInp('จำนวนที่จับ (ตัว)', 'edQty', 'number', qty, '1');
      addInp('น้ำหนักรวม (กก.)', 'edWeight', 'number', w, '0.01');
      addInp('ราคาขาย/กก. (บาท)', 'edPrice', 'number', p, '0.01');
    } else if (type === 'feed') {
      var kg = (cells[4] ? cells[4].textContent.trim() : '0').replace(/,/g, '');
      var tot = (cells[5] ? cells[5].textContent.trim() : '0').replace(/[,฿]/g, '');
      var p = Number(kg) > 0 ? (Number(tot) / Number(kg)).toFixed(2) : 0;
      editCtx = { type: 'feed', tr: tr, idx: idx, d: d, n: kg };
      editTitle.textContent = 'แก้ไขประวัติการให้อาหาร';
      addInp('วันที่ให้อาหาร', 'edDate', 'date', d);
      addInp('ปริมาณอาหาร (กก.)', 'edKg', 'number', kg, '0.01');
      addInp('ราคา/กก. (บาท)', 'edPrice', 'number', p, '0.01');
    } else if (type === 'stock') {
      var qty = (cells[4] ? cells[4].textContent.trim() : '0').replace(/,/g, '');
      var p = (cells[5] ? cells[5].textContent.trim() : '0').replace(/[,฿]/g, '');
      editCtx = { type: 'stock', tr: tr, idx: idx, d: d, n: qty };
      editTitle.textContent = 'แก้ไขประวัติการปล่อยลูกปลา';
      addInp('วันที่ปล่อยปลา', 'edDate', 'date', d);
      addInp('จำนวนลูกปลา (ตัว)', 'edQty', 'number', qty, '1');
      addInp('ราคา/ตัว (บาท)', 'edPrice', 'number', p, '0.01');
    }
    editModal.style.display = 'flex';
  }

  closeEditBtn.onclick = function() { editModal.style.display = 'none'; };
  cancelEditBtn.onclick = function() { editModal.style.display = 'none'; };

  editForm.onsubmit = function(e) {
    e.preventDefault();
    var sk = getFarmStateKey();
    if (!sk) { alert('ไม่พบฐานข้อมูลในเครื่อง'); return; }
    var st = JSON.parse(localStorage.getItem(sk));
    var f = findRecord(st, editCtx.type, editCtx.d, editCtx.n, editCtx.idx);

    if (f) {
      var it = f.list[f.idx];
      var newDate = document.getElementById('edDate').value;
      if ('date' in it) it.date = newDate;
      var rowUpdates = { 0: newDate };
if (editCtx.type === 'harvest') {
var b = document.getElementById('edBuyer').value.trim();
var q = Number(document.getElementById('edQty').value);
var w = Number(document.getElementById('edWeight').value);
var p = Number(document.getElementById('edPrice').value);
var tot = w * p;
if ('buyer' in it) it.buyer = b;
if ('customer' in it) it.customer = b;
if ('qty' in it) it.qty = q;
if ('count' in it) it.count = q;
if ('quantity' in it) it.quantity = q;
if ('weight' in it) it.weight = w;
if ('totalWeight' in it) it.totalWeight = w;
if ('pricePerKg' in it) it.pricePerKg = p;
if ('price' in it) it.price = p;
if ('total' in it) it.total = tot;
if ('revenue' in it) it.revenue = tot;
rowUpdates[2] = b;
rowUpdates[3] = q.toLocaleString();
rowUpdates[4] = w.toLocaleString();
rowUpdates[5] = p.toLocaleString();
if (editCtx.tr.querySelectorAll('td')[6]) rowUpdates[6] = tot.toLocaleString();
} else if (editCtx.type === 'feed') {
var kg = Number(document.getElementById('edKg').value);
var p = Number(document.getElementById('edPrice').value);
var tot = kg * p;
if ('kg' in it) it.kg = kg;
if ('amount' in it) it.amount = kg;
if ('weight' in it) it.weight = kg;
if ('pricePerKg' in it) it.pricePerKg = p;
if ('price' in it) it.price = p;
if ('total' in it) it.total = tot;
if ('cost' in it) it.cost = tot;
rowUpdates[4] = kg.toLocaleString();
rowUpdates[5] = tot.toLocaleString();
} else if (editCtx.type === 'stock') {
var q = Number(document.getElementById('edQty').value);
var p = Number(document.getElementById('edPrice').value);
var tot = q * p;
if ('qty' in it) it.qty = q;
if ('count' in it) it.count = q;
if ('quantity' in it) it.quantity = q;
if ('pricePerFish' in it) it.pricePerFish = p;
if ('price' in it) it.price = p;
if ('total' in it) it.total = tot;
if ('cost' in it) it.cost = tot;
rowUpdates[4] = q.toLocaleString();
rowUpdates[5] = p.toLocaleString();
if (editCtx.tr.querySelectorAll('td')[6]) rowUpdates[6] = tot.toLocaleString();
}
editModal.style.display = 'none';
saveAndStayOnPage(sk, st, editCtx.tr, rowUpdates);
} else {
alert('ไม่พบข้อมูลรายการนี้ในฐานข้อมูล (วันที่: ' + editCtx.d + ')');
}
};
observer = new MutationObserver(function() {
clearTimeout(injectTimer);
injectTimer = setTimeout(injectButtons, 150);
});
injectButtons();
});

