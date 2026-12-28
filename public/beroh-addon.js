document.addEventListener('DOMContentLoaded', function() {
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
  var authTitle = el('h3', 'margin:0; font-size:18px; color:#111827;', { textContent: 'เข้าสู่ระบบ CatfishPro' });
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

  /* ================= 3. การทำงานระบบล็อกอิน & เปลี่ยนชื่อ ================= */
  var currentUser = JSON.parse(localStorage.getItem('beroh_current_user'));
  if (!currentUser) {
    authModal.style.display = 'flex';
  } else {
    authModal.style.display = 'none';
    closeAuthBtn.style.display = 'block';
    logoutSec.style.display = 'block';
    document.querySelectorAll('div, span, p, h4, strong').forEach(function(node) {
      if (node.children.length === 0 && (node.textContent.includes('คุณสมชาย ใจดี') || node.textContent.includes('น้องเอก พนักงานบ่อ'))) {
        node.textContent = currentUser.fullname;
      }
      if (node.children.length === 0 && (node.textContent.trim() === 'สช' || node.textContent.trim() === 'นอ')) {
        var clean = currentUser.fullname.replace(/^(คุณ|น้อง)/, '').trim();
        node.textContent = clean.substring(0, 2);
      }
      if (node.children.length === 0 && (node.textContent.includes('เจ้าของฟาร์ม (Owner)') || node.textContent.includes('พนักงานฟาร์ม (Staff)'))) {
        node.textContent = currentUser.role;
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

  tabLogin.onclick = function() {
    loginForm.style.display = 'block';
    regForm.style.display = 'none';
    authTitle.textContent = 'เข้าสู่ระบบ CatfishPro';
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
