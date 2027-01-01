document.addEventListener('DOMContentLoaded', function() {
  // ตั้งชื่อฟาร์มของคุณตรงนี้ (จะเปลี่ยนแทนที่ "ฟาร์มปลาดุกเกษตรรุ่งเรือง" อัตโนมัติ)
  var FARM_NAME = 'บือเระฟาร์มปลา (Bereh Farm)';
  var FARM_STATE_KEY = 'catfish_farm_pro_v1';
  var USER_STORAGE_KEY = 'beroh_current_user';
  var RETURN_TAB_KEY = 'beroh_return_tab';

  var HISTORY_TBODY_MAP = {
    harvestTableBody: 'harvest',
    feedingTableBody: 'feed',
    stockingTableBody: 'stock'
  };

  var VOLATILE_KEYS = ['currentUser', 'isOnline', 'pendingSyncQueue', 'lastSyncTime', '_isSeedData'];
  var COLLECTION_KEYS = [
    'ponds',
    'cycles',
    'stockings',
    'mortalities',
    'weighings',
    'feedings',
    'expenses',
    'harvests',
    'notifications'
  ];
  var SEED_IDS = {
    ponds: { P1: true, P2: true, P3: true },
    cycles: { CY1: true, CY2: true, CY3: true, CY4: true },
    stockings: { ST1: true, ST2: true, ST3: true, ST4: true },
    mortalities: { MT1: true, MT2: true, MT3: true },
    weighings: { WG1: true, WG2: true, WG3: true, WG4: true, WG5: true, WG6: true, WG7: true },
    feedings: { FD1: true, FD2: true, FD3: true, FD4: true, FD5: true },
    expenses: { EX1: true, EX2: true, EX3: true, EX4: true },
    harvests: { HV1: true, HV2: true }
  };

  function el(tag, styles, props) {
    var node = document.createElement(tag);
    if (styles) node.style.cssText = styles;
    if (props) {
      Object.keys(props).forEach(function(k) { node[k] = props[k]; });
    }
    return node;
  }

  function parseNumber(val) {
    var num = Number(String(val == null ? '' : val).replace(/[,฿\s]/g, ''));
    return isFinite(num) ? num : 0;
  }

  function readFarmState() {
    var raw = localStorage.getItem(FARM_STATE_KEY);
    if (!raw) return null;
    try {
      var parsed = JSON.parse(raw);
      return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function hideOriginalLoginModal() {
    var origModal = document.getElementById('loginModal');
    if (origModal) {
      origModal.classList.add('hidden');
      origModal.classList.remove('flex');
    }
  }

  /* ================= 1. สร้างหน้าต่าง เข้าสู่ระบบ ================= */
  var authModal = el('div', 'display:flex; position:fixed; inset:0; background:rgba(15,23,42,0.92); backdrop-filter:blur(8px); z-index:9999; align-items:center; justify-content:center; padding:16px; font-family:sans-serif;', { id: 'berohAuthModal' });
  var authBox = el('div', 'background:#fff; border-radius:16px; width:100%; max-width:380px; padding:24px; box-shadow:0 20px 35px rgba(0,0,0,0.3);');

  var authHeader = el('div', 'display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;');
  var authTitle = el('h3', 'margin:0; font-size:18px; color:#111827;', { textContent: 'เข้าสู่ระบบ ' + FARM_NAME });
  var closeAuthBtn = el('button', 'display:none; background:none; border:none; font-size:22px; cursor:pointer; color:#6b7280;', { textContent: '×', type: 'button' });
  authHeader.appendChild(authTitle);
  authHeader.appendChild(closeAuthBtn);
  authBox.appendChild(authHeader);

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

  var logoutSec = el('div', 'display:none; margin-top:16px; padding-top:12px; border-top:1px solid #e5e7eb; text-align:center;');
  var btnLogout = el('button', 'background:none; border:none; color:#dc2626; font-size:13px; font-weight:bold; cursor:pointer;', { textContent: 'ออกจากระบบ (Lock หน้าจอ)', type: 'button' });
  logoutSec.appendChild(btnLogout);
  authBox.appendChild(logoutSec);

  authModal.appendChild(authBox);
  document.body.appendChild(authModal);

  /* ================= 1.5 หน้าต่างโหลดข้อมูลเริ่มต้น (กันข้อมูลจำลองทับ Cloud) ================= */
  var syncOverlay = el('div', 'display:none; position:fixed; inset:0; background:rgba(15,23,42,0.55); backdrop-filter:blur(4px); z-index:9997; align-items:center; justify-content:center; padding:16px; font-family:sans-serif;', { id: 'berohSyncOverlay' });
  var syncOverlayBox = el('div', 'background:#fff; border-radius:16px; padding:20px 24px; max-width:320px; width:100%; text-align:center; box-shadow:0 20px 35px rgba(0,0,0,0.2);');
  syncOverlayBox.appendChild(el('div', 'font-size:15px; font-weight:700; color:#174D3B; margin-bottom:6px;', { textContent: 'กำลังดึงข้อมูลฟาร์มล่าสุด...' }));
  syncOverlayBox.appendChild(el('div', 'font-size:12px; color:#64748b;', { textContent: 'โปรดรอสักครู่ เพื่อป้องกันข้อมูลเก่าทับข้อมูลจริงบน Cloud' }));
  syncOverlay.appendChild(syncOverlayBox);
  document.body.appendChild(syncOverlay);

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
    currentUser = JSON.parse(localStorage.getItem(USER_STORAGE_KEY));
  } catch (e) {}
  var isStaff = !!(currentUser && currentUser.role && currentUser.role.indexOf('Staff') !== -1);

  function applyBrandingAndPermissions() {
    document.querySelectorAll('div, span, p, h1, h2, h3').forEach(function(node) {
      if (node.children.length === 0 && node.textContent.indexOf('ฟาร์มปลาดุกเกษตรรุ่งเรือง') !== -1) {
        node.textContent = node.textContent.replace('ฟาร์มปลาดุกเกษตรรุ่งเรือง', FARM_NAME);
      }
    });

    if (!currentUser) return;

    var userNameEl = document.getElementById('sidebarUserName');
    if (userNameEl) userNameEl.textContent = currentUser.fullname;
    var userAvatarEl = document.getElementById('sidebarAvatar');
    if (userAvatarEl) {
      var clean = String(currentUser.fullname || '').replace(/^(คุณ|น้อง)/, '').trim();
      userAvatarEl.textContent = clean.substring(0, 2) || 'ผช';
    }
    var userRoleEl = document.getElementById('sidebarUserRole');
    if (userRoleEl) userRoleEl.textContent = currentUser.role;

    var topRoleBadge = document.getElementById('topRoleBadge');
    if (topRoleBadge && isStaff) {
      var badgeSpan = topRoleBadge.querySelector('span');
      if (badgeSpan) badgeSpan.textContent = 'Staff';
    }

    if (isStaff) {
      document.querySelectorAll('[data-owner-only="true"], [data-manage-pond="true"], [data-delete-pond]').forEach(function(item) {
        item.classList.add('hidden');
      });
      var ownerHeader = document.getElementById('ownerNavHeader');
      if (ownerHeader) ownerHeader.classList.add('hidden');
    }
  }

  hideOriginalLoginModal();

  if (!currentUser) {
    authModal.style.display = 'flex';
  } else {
    authModal.style.display = 'none';
    closeAuthBtn.style.display = 'block';
    logoutSec.style.display = 'block';
    applyBrandingAndPermissions();
  }

  // ดักปุ่มล็อกอินใน capture phase พร้อม stopImmediatePropagation เพื่อไม่ให้ loginModal เดิมเด้งซ้อน
  var openLoginBtn = document.getElementById('openLoginModalBtn');
  if (openLoginBtn) {
    openLoginBtn.addEventListener('click', function(e) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      hideOriginalLoginModal();
      authModal.style.display = 'flex';
    }, true);
  }

  closeAuthBtn.onclick = function() {
    if (localStorage.getItem(USER_STORAGE_KEY)) {
      hideOriginalLoginModal();
      authModal.style.display = 'none';
    }
  };

  loginForm.onsubmit = async function(e) {
    e.preventDefault();
    btnLogin.disabled = true;
    btnLogin.textContent = 'กำลังตรวจสอบ...';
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
      if (!res.ok) {
        alert(data.error || 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
      } else {
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(data.user));
        location.reload();
      }
    } catch (err) {
      alert('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้');
    } finally {
      btnLogin.disabled = false;
      btnLogin.textContent = 'เข้าสู่ระบบ';
    }
  };

  btnLogout.onclick = function() {
    localStorage.removeItem(USER_STORAGE_KEY);
    sessionStorage.removeItem(RETURN_TAB_KEY);
    location.reload();
  };

  /* ================= 4. ซิงก์ข้อมูลฟาร์มขึ้นฐานข้อมูล D1 แบบปลอดภัย (3-Way Merge + Serialized Queue + Conflict Check) ================= */
  var PENDING_SYNC_KEY = 'beroh_pending_sync';
  var PENDING_SYNC_AT_KEY = 'beroh_pending_sync_at';
  var LAST_CLOUD_SYNC_KEY = 'beroh_last_cloud_sync';
  var REMOTE_UPDATED_AT_KEY = 'beroh_remote_updated_at';
  var SYNC_BASE_KEY = 'beroh_sync_base';
  var AUTO_PULL_THROTTLE_MS = 10000;
  var ERROR_TOAST_THROTTLE_MS = 15000;
  var MAX_CONFLICT_RETRIES = 4;

  var origSet = localStorage.setItem;
  var origRemove = localStorage.removeItem;
  var isPulling = false;
  var lastSyncedFingerprint = null;
  var localMutationSeq = 0;
  var pushTimer = null;
  var retryTimer = null;
  var retryAttempt = 0;
  var pushLoopPromise = null;
  var pullInFlight = null;
  var lastAutoPullAt = 0;
  var lastErrorToastAt = 0;
  var lastSyncError = null;
  var isSaving = false;

  function isBrowserOnline() {
    return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  }

  function hasPendingSync() {
    return localStorage.getItem(PENDING_SYNC_KEY) === 'true';
  }

  function getRemoteUpdatedAt() {
    try {
      return localStorage.getItem(REMOTE_UPDATED_AT_KEY) || '';
    } catch (e) {
      return '';
    }
  }

  function setRemoteUpdatedAt(rev) {
    try {
      if (rev) {
        origSet.call(localStorage, REMOTE_UPDATED_AT_KEY, String(rev));
      } else {
        origRemove.call(localStorage, REMOTE_UPDATED_AT_KEY);
      }
    } catch (e) {}
  }

  function stripVolatile(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
    var out = {};
    Object.keys(obj).forEach(function(k) {
      if (VOLATILE_KEYS.indexOf(k) === -1) {
        out[k] = obj[k];
      }
    });
    return out;
  }

  function stableJson(val) {
    try {
      return JSON.stringify(val);
    } catch (e) {
      return '';
    }
  }

  function canonicalFingerprint(obj) {
    return stableJson(stripVolatile(obj));
  }

  function buildCloudPayload(obj) {
    var clean = stripVolatile(obj);
    clean.currentUser = (obj && obj.currentUser && typeof obj.currentUser === 'object')
      ? obj.currentUser
      : { id: 'U1', name: 'เจ้าของฟาร์ม', role: 'Owner', initials: 'จข' };
    clean.isOnline = true;
    clean.pendingSyncQueue = [];
    clean.lastSyncTime = 'ซิงก์แล้ว';
    return clean;
  }

  function mergeLocalVolatile(targetObj, localObj) {
    var res = stripVolatile(targetObj);
    var local = (localObj && typeof localObj === 'object') ? localObj : {};
    res.currentUser = local.currentUser || targetObj.currentUser || { id: 'U1', name: 'เจ้าของฟาร์ม', role: 'Owner', initials: 'จข' };
    res.isOnline = typeof local.isOnline === 'boolean' ? local.isOnline : true;
    res.pendingSyncQueue = Array.isArray(local.pendingSyncQueue) ? local.pendingSyncQueue : [];
    res.lastSyncTime = local.lastSyncTime || 'เมื่อสักครู่';
    return res;
  }

  function readSyncBase() {
    try {
      var raw = localStorage.getItem(SYNC_BASE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function writeSyncBase(obj) {
    try {
      origSet.call(localStorage, SYNC_BASE_KEY, JSON.stringify(stripVolatile(obj)));
    } catch (e) {}
  }

  function emitSyncStatus(extra) {
    try {
      if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
        var detail = {
          online: isBrowserOnline(),
          pending: hasPendingSync(),
          syncing: Boolean(pushLoopPromise || pullInFlight),
          lastSyncAt: localStorage.getItem(LAST_CLOUD_SYNC_KEY) || null,
          error: lastSyncError
        };
        if (extra && typeof extra === 'object') {
          Object.keys(extra).forEach(function(k) { detail[k] = extra[k]; });
        }
        window.dispatchEvent(new CustomEvent('beroh:sync-status', { detail: detail }));
      }
    } catch (e) {}
  }

  function notifyAppToast(msg, type) {
    if (window.berehApp && typeof window.berehApp.showToast === 'function') {
      window.berehApp.showToast(msg, type || 'info');
    }
  }

  function notifySyncError(errMsg) {
    lastSyncError = errMsg || 'เชื่อมต่อ Cloud D1 ไม่สำเร็จ';
    emitSyncStatus({ pending: true, error: lastSyncError });
    var now = Date.now();
    if (now - lastErrorToastAt >= ERROR_TOAST_THROTTLE_MS) {
      lastErrorToastAt = now;
      notifyAppToast('บันทึกไว้ในเครื่องแล้ว แต่ยังส่งขึ้น Cloud ไม่สำเร็จ (' + lastSyncError + ') — ระบบจะลองซิงก์ให้อัตโนมัติ', 'error');
    }
  }

  function markPendingSync() {
    origSet.call(localStorage, PENDING_SYNC_KEY, 'true');
    origSet.call(localStorage, PENDING_SYNC_AT_KEY, new Date().toISOString());
    emitSyncStatus({ pending: true });
  }

  function clearPendingSync() {
    lastSyncError = null;
    retryAttempt = 0;
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    origRemove.call(localStorage, PENDING_SYNC_KEY);
    origRemove.call(localStorage, PENDING_SYNC_AT_KEY);
    origSet.call(localStorage, LAST_CLOUD_SYNC_KEY, new Date().toISOString());
    emitSyncStatus({ pending: false, synced: true, error: null });
  }

  function parseValidState(jsonStr) {
    if (!jsonStr || typeof jsonStr !== 'string') return null;
    try {
      var parsed = JSON.parse(jsonStr);
      return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function indexById(arr) {
    var map = {};
    var order = [];
    if (!Array.isArray(arr)) return { map: map, order: order };
    arr.forEach(function(item, i) {
      if (!item || typeof item !== 'object') return;
      var key = (item.id != null && item.id !== '') ? String(item.id) : ('__idx_' + i);
      if (!map[key]) order.push(key);
      map[key] = item;
    });
    return { map: map, order: order };
  }

  // 3-Way Merge ระดับรายการตาม id: รักษารายการใหม่จากทั้งสองเครื่อง, รองรับการลบจริงไม่เด้งกลับมา, และกันข้อมูลตัวอย่างทับข้อมูลจริง
  function mergeCollection(colKey, baseArr, cloudArr, localArr, isLocalFromSeed) {
    var cloudIdx = indexById(cloudArr);
    var localIdx = indexById(localArr);
    var seedMap = SEED_IDS[colKey] || null;

    if (isLocalFromSeed) {
      var seedMerged = [];
      var seen = {};
      cloudIdx.order.forEach(function(id) {
        seen[id] = true;
        if (localIdx.map[id] && (!seedMap || !seedMap[id])) {
          seedMerged.push(localIdx.map[id]);
        } else {
          seedMerged.push(cloudIdx.map[id]);
        }
      });
      localIdx.order.forEach(function(id) {
        if (seen[id]) return;
        if (seedMap && seedMap[id]) return; // ทิ้งข้อมูลตัวอย่างเมื่อ Cloud มีข้อมูลจริงแล้ว
        seen[id] = true;
        seedMerged.push(localIdx.map[id]);
      });
      return seedMerged;
    }

    var hasBase = Array.isArray(baseArr);
    var baseIdx = hasBase ? indexById(baseArr) : { map: {}, order: [] };
    var merged = [];
    var visited = {};

    function processId(id) {
      if (visited[id]) return;
      visited[id] = true;

      var inBase = hasBase && Object.prototype.hasOwnProperty.call(baseIdx.map, id);
      var inCloud = Object.prototype.hasOwnProperty.call(cloudIdx.map, id);
      var inLocal = Object.prototype.hasOwnProperty.call(localIdx.map, id);
      var baseItem = inBase ? baseIdx.map[id] : null;
      var cloudItem = inCloud ? cloudIdx.map[id] : null;
      var localItem = inLocal ? localIdx.map[id] : null;

      if (!hasBase) {
        // ไม่มี snapshot ตั้งต้น (อัปเกรดจากรุ่นเก่า): รวมรายการจากทั้ง 2 ฝั่งไม่ให้ข้อมูลหาย
        if (inLocal && inCloud) {
          merged.push(localItem);
        } else if (inCloud) {
          merged.push(cloudItem);
        } else if (inLocal) {
          merged.push(localItem);
        }
        return;
      }

      if (inCloud && inLocal) {
        if (!inBase) {
          merged.push(localItem);
          return;
        }
        var baseStr = stableJson(baseItem);
        var cloudStr = stableJson(cloudItem);
        var localStr = stableJson(localItem);
        if (localStr === baseStr) {
          merged.push(cloudItem);
        } else if (cloudStr === baseStr) {
          merged.push(localItem);
        } else {
          merged.push(localItem);
        }
        return;
      }

      if (inLocal && !inCloud) {
        if (!inBase) {
          // เพิ่มใหม่ในเครื่องนี้
          merged.push(localItem);
        } else if (stableJson(localItem) !== stableJson(baseItem)) {
          // เครื่องอื่นลบ แต่เครื่องนี้แก้ไขรายการนี้ไว้ -> เก็บงานที่แก้ไว้
          merged.push(localItem);
        }
        // ถ้ารายการนี้ตรงกับ base แปลว่าเครื่องอื่นลบไปอย่างตั้งใจ -> ไม่ต้องใส่กลับ
        return;
      }

      if (inCloud && !inLocal) {
        if (!inBase) {
          // เครื่องอื่นเพิ่มเข้ามาใหม่
          merged.push(cloudItem);
        } else if (stableJson(cloudItem) !== stableJson(baseItem)) {
          // เครื่องนี้ลบ แต่เครื่องอื่นเพิ่งแก้ไข -> เก็บของ Cloud
          merged.push(cloudItem);
        }
        // ถ้ารายการนี้ตรงกับ base แปลว่าเครื่องนี้ลบไปอย่างตั้งใจ -> เคารพการลบ
      }
    }

    cloudIdx.order.forEach(processId);
    localIdx.order.forEach(processId);
    return merged;
  }

  var SEED_AUDIT_TIMES = {
    '24 ธ.ค. 69 08:10': true,
    '20 ธ.ค. 69 14:25': true,
    '05 ธ.ค. 69 10:00': true
  };

  function mergeAuditLogs(cloudLogs, localLogs, isLocalFromSeed) {
    var result = [];
    var seen = {};
    var filteredLocal = isLocalFromSeed && Array.isArray(localLogs)
      ? localLogs.filter(function(entry) { return entry && !SEED_AUDIT_TIMES[entry.time || '']; })
      : localLogs;
    [filteredLocal, cloudLogs].forEach(function(list) {
      if (!Array.isArray(list)) return;
      list.forEach(function(entry) {
        if (!entry || typeof entry !== 'object') return;
        var sig = [entry.time || '', entry.user || '', entry.module || '', entry.detail || ''].join('|');
        if (seen[sig]) return;
        seen[sig] = true;
        result.push(entry);
      });
    });
    return result.slice(0, 250);
  }

  function mergeFarmStates(baseObj, cloudObj, localObj) {
    var cloud = (cloudObj && typeof cloudObj === 'object') ? cloudObj : {};
    var local = (localObj && typeof localObj === 'object') ? localObj : {};
    var base = (baseObj && typeof baseObj === 'object') ? baseObj : null;
    var isLocalFromSeed = Boolean(local._isSeedData);

    var merged = {};
    // คัดลอกคีย์เสริมอื่นๆ ที่อาจมีในอนาคต
    Object.keys(cloud).forEach(function(k) {
      if (VOLATILE_KEYS.indexOf(k) === -1 && COLLECTION_KEYS.indexOf(k) === -1 && k !== 'auditLogs') {
        merged[k] = cloud[k];
      }
    });
    if (!isLocalFromSeed) {
      Object.keys(local).forEach(function(k) {
        if (VOLATILE_KEYS.indexOf(k) === -1 && COLLECTION_KEYS.indexOf(k) === -1 && k !== 'auditLogs') {
          if (!base || stableJson(local[k]) !== stableJson(base[k])) {
            merged[k] = local[k];
          }
        }
      });
    }

    COLLECTION_KEYS.forEach(function(colKey) {
      var baseArr = (base && Array.isArray(base[colKey])) ? base[colKey] : null;
      var cloudArr = Array.isArray(cloud[colKey]) ? cloud[colKey] : [];
      var localArr = Array.isArray(local[colKey]) ? local[colKey] : [];
      merged[colKey] = mergeCollection(colKey, baseArr, cloudArr, localArr, isLocalFromSeed);
    });

    merged.auditLogs = mergeAuditLogs(cloud.auditLogs, local.auditLogs, isLocalFromSeed);
    return mergeLocalVolatile(merged, local);
  }

  function refreshAppInMemory() {
    if (window.berehApp && typeof window.berehApp.reloadFromStorage === 'function') {
      window.berehApp.reloadFromStorage();
      setTimeout(injectButtons, 50);
      return true;
    }
    return false;
  }

  function writeLocalStateSilently(stateObj) {
    var jsonStr = JSON.stringify(stateObj);
    isPulling = true;
    try {
      origSet.call(localStorage, FARM_STATE_KEY, jsonStr);
    } finally {
      isPulling = false;
    }
    return jsonStr;
  }

  function scheduleRetry() {
    if (retryTimer || !hasPendingSync() || !isBrowserOnline()) return;
    var delays = [5000, 15000, 30000];
    var delay = delays[Math.min(retryAttempt, delays.length - 1)];
    retryAttempt += 1;
    retryTimer = setTimeout(function() {
      retryTimer = null;
      if (hasPendingSync() && isBrowserOnline()) {
        drainPushQueue(false);
      }
    }, delay);
  }

  async function sendPostToCloud(payloadJson, baseRev, forceOverwrite) {
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timeoutId = controller ? setTimeout(function() { controller.abort(); }, 10000) : null;
    var headers = {
      'Content-Type': 'application/json',
      'X-Sync-Client': 'v2',
      'X-Base-Updated-At': baseRev || ''
    };
    if (forceOverwrite) {
      headers['X-Force-Overwrite'] = 'true';
    }
    try {
      var res = await fetch('/api/data', {
        method: 'POST',
        headers: headers,
        body: payloadJson,
        signal: controller ? controller.signal : undefined
      });
      var body = null;
      try { body = await res.json(); } catch (e) {}
      var revHeader = res.headers ? res.headers.get('X-Farm-Updated-At') : null;
      return {
        ok: Boolean(res && res.ok),
        status: res ? res.status : 0,
        body: body,
        updatedAt: revHeader || (body && body.updatedAt) || ''
      };
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  // ส่งข้อมูลขึ้น D1 แบบเรียงคิวทีละคำขอ (ไม่มีคำขอแซงกัน และไม่ล้าง pending จนกว่าจะซิงก์รุ่นล่าสุดครบ)
  function drainPushQueue(forceOverwrite) {
    if (pushLoopPromise) return pushLoopPromise;

    pushLoopPromise = (async function() {
      var conflictCount = 0;
      var mergedAny = false;
      emitSyncStatus({ syncing: true });

      try {
        while (true) {
          if (!isBrowserOnline()) {
            markPendingSync();
            return false;
          }

          var seqAtStart = localMutationSeq;
          var localObj = readFarmState();
          if (!localObj) return false;

          var fp = canonicalFingerprint(localObj);
          if (!hasPendingSync() && fp === lastSyncedFingerprint && !forceOverwrite) {
            return true;
          }

          var cloudPayload = buildCloudPayload(localObj);
          var payloadJson = JSON.stringify(cloudPayload);
          var baseRev = getRemoteUpdatedAt();

          var result;
          try {
            result = await sendPostToCloud(payloadJson, baseRev, Boolean(forceOverwrite));
          } catch (netErr) {
            markPendingSync();
            notifySyncError('ขาดการเชื่อมต่ออินเทอร์เน็ตหรือหมดเวลา');
            scheduleRetry();
            return false;
          }

          if (result.ok) {
            if (result.updatedAt) setRemoteUpdatedAt(result.updatedAt);
            writeSyncBase(cloudPayload);
            lastSyncedFingerprint = canonicalFingerprint(cloudPayload);

            // ถ้าข้อมูลในเครื่องเคยเป็น seed ตอนเริ่ม ให้ล้างธง _isSeedData ออกเมื่อซิงก์สำเร็จ
            if (localObj._isSeedData) {
              var latestAfterOk = readFarmState();
              if (latestAfterOk && latestAfterOk._isSeedData) {
                delete latestAfterOk._isSeedData;
                writeLocalStateSilently(latestAfterOk);
              }
            }

            if (localMutationSeq === seqAtStart) {
              clearPendingSync();
              if (mergedAny) {
                notifyAppToast('รวมข้อมูลจากเครื่องอื่นและซิงก์ขึ้น Cloud เรียบร้อยแล้ว', 'success');
              }
              return true;
            }
            // ผู้ใช้เพิ่งบันทึกข้อมูลเพิ่มระหว่างที่คำขอเดิมกำลังวิ่งอยู่ -> วนส่งรุ่นล่าสุดต่อทันที
            forceOverwrite = false;
            continue;
          }

          if (result.status === 409 && !forceOverwrite && conflictCount < MAX_CONFLICT_RETRIES) {
            conflictCount += 1;
            var conflictData = result.body || {};
            if (conflictData.updatedAt) {
              setRemoteUpdatedAt(conflictData.updatedAt);
            }
            if (conflictData.cloudData && typeof conflictData.cloudData === 'object') {
              var latestLocal = readFarmState() || localObj;
              var baseSnapshot = readSyncBase();
              var mergedObj = mergeFarmStates(baseSnapshot, conflictData.cloudData, latestLocal);
              writeLocalStateSilently(mergedObj);
              writeSyncBase(conflictData.cloudData);
              refreshAppInMemory();
              mergedAny = true;
              continue;
            }
          }

          var serverErr = (result.body && result.body.error)
            ? result.body.error
            : ('HTTP ' + (result.status || 'Error'));
          markPendingSync();
          notifySyncError(serverErr);
          scheduleRetry();
          return false;
        }
      } finally {
        pushLoopPromise = null;
        emitSyncStatus({ syncing: false });
      }
    })();

    return pushLoopPromise;
  }

  function schedulePush(immediate, forceOverwrite) {
    markPendingSync();
    localMutationSeq += 1;

    if (pushTimer) {
      clearTimeout(pushTimer);
      pushTimer = null;
    }

    if (immediate) {
      return drainPushQueue(Boolean(forceOverwrite));
    }

    return new Promise(function(resolve) {
      pushTimer = setTimeout(function() {
        pushTimer = null;
        drainPushQueue(Boolean(forceOverwrite)).then(resolve);
      }, 250);
    });
  }

  function flushPendingSync(force) {
    var localObj = readFarmState();
    if (!localObj || (!force && !hasPendingSync())) {
      return Promise.resolve(false);
    }
    if (!isBrowserOnline()) {
      emitSyncStatus({ online: false, pending: true });
      return Promise.resolve(false);
    }
    if (pushTimer) {
      clearTimeout(pushTimer);
      pushTimer = null;
    }
    return drainPushQueue(false);
  }

  // ส่งแบบ keepalive ตอนปิดหน้าเว็บ/สลับแอป เพื่อให้ข้อมูลที่เพิ่งกดบันทึกไม่หลุดกลางคัน
  function flushOnPageHide() {
    if (!hasPendingSync() || !isBrowserOnline() || pushLoopPromise) return;
    if (pushTimer) {
      clearTimeout(pushTimer);
      pushTimer = null;
    }
    var localObj = readFarmState();
    if (!localObj) return;
    var payloadJson = JSON.stringify(buildCloudPayload(localObj));
    var byteLen = payloadJson.length;
    try {
      fetch('/api/data', {
        method: 'POST',
        keepalive: byteLen < 58000,
        headers: {
          'Content-Type': 'application/json',
          'X-Sync-Client': 'v2',
          'X-Base-Updated-At': getRemoteUpdatedAt() || ''
        },
        body: payloadJson
      }).catch(function() {});
    } catch (e) {}
  }

  function pullLatest(opts) {
    var options = (opts && typeof opts === 'object') ? opts : {};
    var silent = Boolean(options.silent);

    if (!isBrowserOnline()) {
      emitSyncStatus({ online: false, pending: hasPendingSync() });
      return Promise.resolve({ ok: false, reason: 'offline' });
    }

    if (hasPendingSync()) {
      return flushPendingSync(true).then(function(flushed) {
        return { ok: flushed, flushed: flushed, updated: false };
      });
    }

    if (pullInFlight) return pullInFlight;

    pullInFlight = (async function() {
      emitSyncStatus({ syncing: true });
      var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timeoutId = controller ? setTimeout(function() { controller.abort(); }, 10000) : null;
      try {
        var r = await fetch('/api/data', {
          cache: 'no-store',
          signal: controller ? controller.signal : undefined
        });
        if (!r || !r.ok) {
          var errBody = null;
          try { errBody = await r.json(); } catch (e) {}
          lastSyncError = (errBody && errBody.error) || ('HTTP ' + (r ? r.status : 'Error'));
          emitSyncStatus({ error: lastSyncError });
          return { ok: false, reason: 'http', error: lastSyncError };
        }

        var headerUpdatedAt = r.headers ? r.headers.get('X-Farm-Updated-At') : '';
        var cloud = null;
        try { cloud = await r.json(); } catch (e) {}

        if (headerUpdatedAt) setRemoteUpdatedAt(headerUpdatedAt);

        // หากผู้ใช้เพิ่งบันทึกข้อมูลระหว่างที่กำลังโหลด -> ให้เข้าสู่คิวซิงก์+merge แทนการทับข้อมูล
        if (hasPendingSync()) {
          var flushed = await flushPendingSync(true);
          return { ok: flushed, flushed: flushed, updated: false };
        }

        if (!cloud || typeof cloud !== 'object' || Array.isArray(cloud) || Object.keys(cloud).length === 0) {
          lastSyncError = null;
          emitSyncStatus({ online: true, pending: false, error: null });
          return { ok: true, updated: false };
        }

        var currentLocal = readFarmState();
        var cloudFp = canonicalFingerprint(cloud);
        var localFp = currentLocal ? canonicalFingerprint(currentLocal) : '';

        writeSyncBase(cloud);
        lastSyncedFingerprint = cloudFp;
        lastSyncError = null;
        origSet.call(localStorage, LAST_CLOUD_SYNC_KEY, new Date().toISOString());

        if (currentLocal && !currentLocal._isSeedData && localFp === cloudFp) {
          emitSyncStatus({ online: true, pending: false, synced: true, updated: false, error: null });
          if (!silent) notifyAppToast('ข้อมูลเป็นปัจจุบันแล้ว', 'info');
          return { ok: true, updated: false };
        }

        var nextLocalState = mergeLocalVolatile(cloud, currentLocal);
        writeLocalStateSilently(nextLocalState);
        var refreshed = refreshAppInMemory();
        if (!refreshed) {
          location.reload();
        }
        emitSyncStatus({ online: true, pending: false, synced: true, updated: true, error: null });
        if (!silent) notifyAppToast('อัปเดตข้อมูลล่าสุดจาก Cloud แล้ว', 'success');
        return { ok: true, updated: true };
      } catch (e) {
        emitSyncStatus({ online: isBrowserOnline(), pending: hasPendingSync() });
        return { ok: false, reason: 'network' };
      } finally {
        if (timeoutId) clearTimeout(timeoutId);
        pullInFlight = null;
        emitSyncStatus({ syncing: false });
      }
    })();

    return pullInFlight;
  }

  window.berohSync = {
    hasPendingSync: hasPendingSync,
    flushPendingSync: flushPendingSync,
    pullLatest: pullLatest,
    isNavigatorOnline: isBrowserOnline,
    getLastCloudSync: function() { return localStorage.getItem(LAST_CLOUD_SYNC_KEY) || null; },
    getLastSyncError: function() { return lastSyncError; },
    _mergeFarmStates: mergeFarmStates
  };

  // ดักเฉพาะคีย์ข้อมูลหลักของแอป (catfish_farm_pro_v1) ตั้งแต่ต้นก่อนเริ่ม syncOnStartup
  localStorage.setItem = function(key, val) {
    var prevObj = (!isPulling && key === FARM_STATE_KEY) ? readFarmState() : null;
    origSet.apply(this, arguments);
    if (!isPulling && key === FARM_STATE_KEY) {
      var nextObj = parseValidState(val);
      if (!nextObj) return;
      var prevFp = prevObj ? canonicalFingerprint(prevObj) : null;
      var nextFp = canonicalFingerprint(nextObj);
      // ไม่ส่งขึ้น Cloud หากเปลี่ยนเฉพาะสถานะในเครื่อง (เช่น กดสลับปุ่มออนไลน์/ออฟไลน์ หรือเวลาซิงก์)
      if (prevFp !== null && prevFp === nextFp && !hasPendingSync()) {
        return;
      }
      schedulePush(false, false);
    }
  };

  // ดึงข้อมูลจาก D1 เมื่อเปิดหน้าเว็บ พร้อมป้องกันการบันทึกทับด้วยข้อมูลจำลองบนเครื่องใหม่
  function syncOnStartup() {
    var hasLocal = Boolean(readFarmState());
    if (hasLocal) {
      lastSyncedFingerprint = canonicalFingerprint(readFarmState());
    }

    if (hasPendingSync()) {
      if (isBrowserOnline()) {
        flushPendingSync(true);
      } else {
        emitSyncStatus({ online: false, pending: true });
      }
      return;
    }

    if (!isBrowserOnline()) {
      emitSyncStatus({ online: false, pending: false });
      return;
    }

    var showInitialGuard = !hasLocal && Boolean(currentUser);
    var guardTimer = null;
    if (showInitialGuard) {
      syncOverlay.style.display = 'flex';
      guardTimer = setTimeout(function() {
        syncOverlay.style.display = 'none';
      }, 5000);
    }

    pullLatest({ silent: true }).finally(function() {
      if (guardTimer) clearTimeout(guardTimer);
      syncOverlay.style.display = 'none';
    });
  }

  window.addEventListener('online', function() {
    emitSyncStatus({ online: true, pending: hasPendingSync() });
    if (hasPendingSync()) {
      flushPendingSync(true);
    } else {
      pullLatest({ silent: true });
    }
  });

  window.addEventListener('offline', function() {
    emitSyncStatus({ online: false, pending: hasPendingSync() });
  });

  document.addEventListener('visibilitychange', function() {
    if (document.visibilityState === 'hidden') {
      flushOnPageHide();
      return;
    }
    if (document.visibilityState === 'visible' && isBrowserOnline()) {
      if (hasPendingSync()) {
        flushPendingSync(true);
      } else {
        var now = Date.now();
        if (now - lastAutoPullAt >= AUTO_PULL_THROTTLE_MS) {
          lastAutoPullAt = now;
          pullLatest({ silent: true });
        }
      }
    }
  });

  window.addEventListener('pagehide', flushOnPageHide);

  syncOnStartup();

  /* ================= 5. ปุ่ม แก้ไข และ ลบ ในตารางประวัติ (รองรับ .reverse() + อัปเดตทันทีไม่รีโหลดหน้า) ================= */
  var editCtx = null;

  function getActiveViewName() {
    var visible = document.querySelector('.view-section:not(.hidden)');
    if (visible && visible.id && visible.id.indexOf('view-') === 0) {
      return visible.id.slice(5);
    }
    return null;
  }

  function restoreReturnTab() {
    var returnTab = sessionStorage.getItem(RETURN_TAB_KEY);
    if (!returnTab) return;
    sessionStorage.removeItem(RETURN_TAB_KEY);
    if (isStaff && (returnTab === 'expenses' || returnTab === 'pnl')) return;
    var btn = document.querySelector('.nav-btn[data-view="' + returnTab + '"]');
    if (btn && !btn.classList.contains('hidden')) {
      btn.click();
    }
  }

  function getArrayKeyByType(type) {
    if (type === 'harvest') return 'harvests';
    if (type === 'feed') return 'feedings';
    if (type === 'stock') return 'stockings';
    return null;
  }

  // สร้างลิสต์ที่ผ่าน .reverse() และตัวกรองแบบเดียวกับแอปหลัก เพื่อให้ตำแหน่งแถวตรงกับข้อมูลจริง 100%
  function getDisplayEntries(state, type) {
    var arrayKey = getArrayKeyByType(type);
    var source = (arrayKey && Array.isArray(state[arrayKey])) ? state[arrayKey] : [];
    var entries = source.map(function(item, rawIndex) {
      return { item: item, rawIndex: rawIndex };
    }).reverse();

    if (type === 'stock') {
      var stPfEl = document.getElementById('stFilterPond');
      var stPf = stPfEl ? (stPfEl.value || 'all') : 'all';
      entries = entries.filter(function(entry) {
        return entry.item && (stPf === 'all' || entry.item.pondId === stPf);
      });
    } else if (type === 'feed') {
      var fdPfEl = document.getElementById('fdFilterPond');
      var fdPerEl = document.getElementById('fdFilterPeriod');
      var fdPf = fdPfEl ? (fdPfEl.value || 'all') : 'all';
      var fdPer = fdPerEl ? (fdPerEl.value || 'all') : 'all';
      entries = entries.filter(function(entry) {
        return entry.item &&
          (fdPf === 'all' || entry.item.pondId === fdPf) &&
          (fdPer === 'all' || entry.item.period === fdPer);
      });
    }

    return { list: source, entries: entries };
  }

  function recordMatchesRow(item, type, dateVal, primaryNum) {
    if (!item || typeof item !== 'object') return false;
    if (String(item.date || '').trim() !== dateVal) return false;
    if (type === 'harvest') {
      return Math.abs(parseNumber(item.totalWeightKg) - primaryNum) < 0.05;
    }
    if (type === 'feed') {
      return Math.abs(parseNumber(item.qtyKg) - primaryNum) < 0.05;
    }
    if (type === 'stock') {
      return Math.abs(parseNumber(item.qty) - primaryNum) < 0.05;
    }
    return false;
  }

  function findRecord(state, type, tr, rowIndex, expectedId) {
    var display = getDisplayEntries(state, type);
    var list = display.list;
    var entries = display.entries;

    // 1. ค้นหาจาก id โดยตรง (แม่นยำที่สุดตอนกดบันทึกการแก้ไข)
    if (expectedId) {
      var byId = list.findIndex(function(item) { return item && item.id === expectedId; });
      if (byId !== -1) return { list: list, idx: byId, item: list[byId] };
    }

    var cells = tr ? tr.querySelectorAll('td') : [];
    var dateVal = cells[0] ? cells[0].textContent.trim() : '';
    var primaryNum = cells[4] ? parseNumber(cells[4].textContent) : 0;

    // 2. จับคู่ตามลำดับแถวหลัง .reverse() + ตัวกรอง และตรวจซ้ำด้วยวันที่/ตัวเลขหลัก
    if (entries[rowIndex]) {
      var candidate = entries[rowIndex];
      if (!dateVal || recordMatchesRow(candidate.item, type, dateVal, primaryNum)) {
        return { list: list, idx: candidate.rawIndex, item: candidate.item };
      }
    }

    // 3. ค้นหาสำรองจากวันที่และตัวเลขหลักในลิสต์ที่แสดงผลอยู่
    var matched = entries.find(function(entry) {
      return recordMatchesRow(entry.item, type, dateVal, primaryNum);
    });
    if (matched) return { list: list, idx: matched.rawIndex, item: matched.item };

    return null;
  }

  // บันทึกลง localStorage + อัปเดต UI ในหน่วยความจำทันที + ซิงก์ขึ้น D1 ผ่านคิวปลอดภัย (ไม่ต้องรีโหลดหน้า)
  function saveAndStayOnPage(state, successMsg) {
    if (isSaving) return;
    isSaving = true;

    writeLocalStateSilently(state);
    var refreshed = refreshAppInMemory();
    if (!refreshed) {
      var activeView = getActiveViewName();
      if (activeView) sessionStorage.setItem(RETURN_TAB_KEY, activeView);
    }

    var syncPromise = schedulePush(true, false);
    if (successMsg) notifyAppToast(successMsg, 'success');

    syncPromise.finally(function() {
      isSaving = false;
      saveEditBtn.disabled = false;
      saveEditBtn.textContent = 'บันทึกการแก้ไข';
      if (!refreshed) {
        location.reload();
      }
    });
  }

  var observer = null;
  var injectTimer = null;

  function injectButtons() {
    if (observer) observer.disconnect();

    applyBrandingAndPermissions();

    // ผูกปุ่มแก้ไข/ลบเฉพาะ 3 ตารางประวัติจริงเท่านั้น (ไม่ไปยุ่งกับตารางรายงานกำไร–ขาดทุนหรืออื่นๆ)
    Object.keys(HISTORY_TBODY_MAP).forEach(function(tbodyId) {
      var tbody = document.getElementById(tbodyId);
      if (!tbody) return;
      var table = tbody.closest('table');
      if (!table) return;

      var type = HISTORY_TBODY_MAP[tbodyId];
      var headerRow = table.querySelector('thead tr');
      if (headerRow && !headerRow.querySelector('.beroh-col')) {
        headerRow.appendChild(el('th', 'padding:10px; text-align:center; white-space:nowrap;', { className: 'beroh-col', textContent: 'จัดการ' }));
      }

      var bodyRows = tbody.querySelectorAll('tr');
      bodyRows.forEach(function(tr, idx) {
        if (tr.children.length > 2 && !tr.querySelector('.beroh-cell') && tr.textContent.indexOf('ยังไม่มี') === -1 && tr.textContent.indexOf('ไม่พบประวัติ') === -1) {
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
    if (isSaving) return;
    var st = readFarmState();
    if (!st) {
      alert('ไม่พบฐานข้อมูลในเครื่อง');
      return;
    }

    var found = findRecord(st, type, tr, idx, null);
    if (!found) {
      var cells = tr.querySelectorAll('td');
      var fallbackDate = cells[0] ? cells[0].textContent.trim() : '';
      alert('ไม่พบข้อมูลรายการนี้ในฐานข้อมูล (วันที่: ' + fallbackDate + ')');
      return;
    }

    var labelDate = found.item.date || '';
    if (!confirm('ยืนยันการลบรายการวันที่ ' + labelDate + ' หรือไม่?')) return;

    found.list.splice(found.idx, 1);
    tr.remove();
    saveAndStayOnPage(st, 'ลบรายการวันที่ ' + labelDate + ' เรียบร้อยแล้ว');
  }

  function openEdit(type, tr, idx) {
    if (isSaving) return;
    var st = readFarmState();
    if (!st) {
      alert('ไม่พบฐานข้อมูลในเครื่อง');
      return;
    }

    var found = findRecord(st, type, tr, idx, null);
    if (!found) {
      var cells = tr.querySelectorAll('td');
      var fallbackDate = cells[0] ? cells[0].textContent.trim() : '';
      alert('ไม่พบข้อมูลรายการนี้ในฐานข้อมูล (วันที่: ' + fallbackDate + ')');
      return;
    }

    var it = found.item;
    editFields.innerHTML = '';

    function addInp(lbl, id, tp, val, stp) {
      var div = el('div', 'margin-bottom:10px;');
      div.appendChild(el('label', 'display:block; font-size:13px; margin-bottom:4px; color:#374151;', { textContent: lbl }));
      var i = el('input', 'width:100%; padding:8px; border:1px solid #d1d5db; border-radius:8px; box-sizing:border-box;', { type: tp, id: id, value: val == null ? '' : val, required: true });
      if (stp) i.step = stp;
      div.appendChild(i);
      editFields.appendChild(div);
    }

    editCtx = { type: type, tr: tr, idx: idx, id: it.id || null, d: it.date || '' };

    if (type === 'harvest') {
      editTitle.textContent = 'แก้ไขรายการจับปลาและยอดขาย';
      addInp('วันที่จับขาย', 'edDate', 'date', it.date || '');
      addInp('ลูกค้า / แม่ค้า', 'edBuyer', 'text', it.buyer || '');
      addInp('จำนวนที่จับ (ตัว)', 'edQty', 'number', Number(it.qty || 0), '1');
      addInp('น้ำหนักรวม (กก.)', 'edWeight', 'number', Number(it.totalWeightKg || 0), '0.01');
      addInp('ราคาขาย/กก. (บาท)', 'edPrice', 'number', Number(it.pricePerKg || 0), '0.01');
    } else if (type === 'feed') {
      var unitFeedPrice = Number(it.pricePerKg);
      if (!isFinite(unitFeedPrice) || unitFeedPrice <= 0) {
        unitFeedPrice = Number(it.qtyKg) > 0 ? Number(it.totalCost || 0) / Number(it.qtyKg) : 0;
      }
      editTitle.textContent = 'แก้ไขประวัติการให้อาหาร';
      addInp('วันที่ให้อาหาร', 'edDate', 'date', it.date || '');
      addInp('ปริมาณอาหาร (กก.)', 'edKg', 'number', Number(it.qtyKg || 0), '0.01');
      addInp('ราคา/กก. (บาท)', 'edPrice', 'number', Number(unitFeedPrice.toFixed(2)), '0.01');
    } else if (type === 'stock') {
      editTitle.textContent = 'แก้ไขประวัติการปล่อยลูกปลา';
      addInp('วันที่ปล่อยปลา', 'edDate', 'date', it.date || '');
      addInp('จำนวนลูกปลา (ตัว)', 'edQty', 'number', Number(it.qty || 0), '1');
      addInp('ราคา/ตัว (บาท)', 'edPrice', 'number', Number(it.unitPrice || 0), '0.01');
    }

    saveEditBtn.disabled = false;
    saveEditBtn.textContent = 'บันทึกการแก้ไข';
    editModal.style.display = 'flex';
  }

  closeEditBtn.onclick = function() { editModal.style.display = 'none'; };
  cancelEditBtn.onclick = function() { editModal.style.display = 'none'; };

  editForm.onsubmit = function(e) {
    e.preventDefault();
    if (!editCtx || isSaving) return;

    var st = readFarmState();
    if (!st) {
      alert('ไม่พบฐานข้อมูลในเครื่อง');
      return;
    }

    var found = findRecord(st, editCtx.type, editCtx.tr, editCtx.idx, editCtx.id);
    if (!found) {
      alert('ไม่พบข้อมูลรายการนี้ในฐานข้อมูล (วันที่: ' + editCtx.d + ')');
      return;
    }

    var it = found.item;
    var newDate = document.getElementById('edDate').value;
    it.date = newDate;

    if (editCtx.type === 'harvest') {
      var buyer = document.getElementById('edBuyer').value.trim();
      var qty = Number(document.getElementById('edQty').value);
      var totalWeightKg = Number(document.getElementById('edWeight').value);
      var pricePerKg = Number(document.getElementById('edPrice').value);
      it.buyer = buyer;
      it.qty = qty;
      it.totalWeightKg = totalWeightKg;
      it.pricePerKg = pricePerKg;
      it.totalRevenue = Math.round(totalWeightKg * pricePerKg);
    } else if (editCtx.type === 'feed') {
      var qtyKg = Number(document.getElementById('edKg').value);
      var feedPrice = Number(document.getElementById('edPrice').value);
      it.qtyKg = qtyKg;
      it.pricePerKg = feedPrice;
      it.totalCost = Math.round(qtyKg * feedPrice);
    } else if (editCtx.type === 'stock') {
      var stockQty = Number(document.getElementById('edQty').value);
      var unitPrice = Number(document.getElementById('edPrice').value);
      it.qty = stockQty;
      it.unitPrice = unitPrice;
      it.totalCost = Math.round(stockQty * unitPrice);
    }

    saveEditBtn.disabled = true;
    saveEditBtn.textContent = 'กำลังบันทึก...';
    editModal.style.display = 'none';
    saveAndStayOnPage(st, 'บันทึกการแก้ไขรายการเรียบร้อยแล้ว');
  };

  observer = new MutationObserver(function() {
    clearTimeout(injectTimer);
    injectTimer = setTimeout(injectButtons, 150);
  });

  injectButtons();
  setTimeout(restoreReturnTab, 0);
});
