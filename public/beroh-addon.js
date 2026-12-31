document.addEventListener('DOMContentLoaded', function() {
  // ตั้งชื่อฟาร์มของคุณตรงนี้ (จะเปลี่ยนแทนที่ "ฟาร์มปลาดุกเกษตรรุ่งเรือง" อัตโนมัติ)
  var FARM_NAME = 'บือเระฟาร์มปลา (Bereh Farm)';
  var FARM_STATE_KEY = 'catfish_farm_pro_v1';
  var USER_STORAGE_KEY = 'beroh_current_user';
  var SYNC_RELOADED_KEY = 'beroh_sync_reloaded';
  var RETURN_TAB_KEY = 'beroh_return_tab';

  var HISTORY_TBODY_MAP = {
    harvestTableBody: 'harvest',
    feedingTableBody: 'feed',
    stockingTableBody: 'stock'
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
        sessionStorage.removeItem(SYNC_RELOADED_KEY);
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
    sessionStorage.removeItem(SYNC_RELOADED_KEY);
    sessionStorage.removeItem(RETURN_TAB_KEY);
    location.reload();
  };

  /* ================= 4. ซิงก์ข้อมูลฟาร์มขึ้นฐานข้อมูล D1 (รองรับออฟไลน์ + กันข้อมูลเก่าทับข้อมูลใหม่) ================= */
  var PENDING_SYNC_KEY = 'beroh_pending_sync';
  var PENDING_SYNC_AT_KEY = 'beroh_pending_sync_at';
  var LAST_CLOUD_SYNC_KEY = 'beroh_last_cloud_sync';
  var REMOTE_UPDATED_AT_KEY = 'beroh_remote_updated_at';
  var AUTO_PULL_THROTTLE_MS = 15000;

  var origSet = localStorage.setItem;
  var origRemove = localStorage.removeItem;
  var isPulling = false;
  var lastPushedJson = null;
  var pushTimer = null;
  var pushInFlight = null;
  var pushInFlightJson = null;
  var pullInFlight = null;
  var lastAutoPullAt = 0;
  var isSaving = false;

  function isBrowserOnline() {
    return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  }

  function hasPendingSync() {
    return localStorage.getItem(PENDING_SYNC_KEY) === 'true';
  }

  function getRemoteUpdatedAt() {
    return localStorage.getItem(REMOTE_UPDATED_AT_KEY) || null;
  }

  function setRemoteUpdatedAt(val) {
    if (val && typeof val === 'string') {
      origSet.call(localStorage, REMOTE_UPDATED_AT_KEY, val);
    }
  }

  function getSyncState() {
    return {
      online: isBrowserOnline(),
      pending: hasPendingSync(),
      pendingAt: localStorage.getItem(PENDING_SYNC_AT_KEY) || null,
      lastSyncAt: localStorage.getItem(LAST_CLOUD_SYNC_KEY) || null,
      remoteUpdatedAt: getRemoteUpdatedAt()
    };
  }

  function emitSyncStatus(extra) {
    try {
      if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
        var detail = getSyncState();
        if (extra && typeof extra === 'object') {
          Object.keys(extra).forEach(function(k) { detail[k] = extra[k]; });
        }
        window.dispatchEvent(new CustomEvent('beroh:sync-status', { detail: detail }));
      }
    } catch (e) {}
  }

  function markPendingSync() {
    origSet.call(localStorage, PENDING_SYNC_KEY, 'true');
    origSet.call(localStorage, PENDING_SYNC_AT_KEY, new Date().toISOString());
    emitSyncStatus({ pending: true });
  }

  function clearPendingSync() {
    origRemove.call(localStorage, PENDING_SYNC_KEY);
    origRemove.call(localStorage, PENDING_SYNC_AT_KEY);
    origSet.call(localStorage, LAST_CLOUD_SYNC_KEY, new Date().toISOString());
    emitSyncStatus({ pending: false, synced: true });
  }

  function isValidStateJson(jsonStr) {
    if (!jsonStr || typeof jsonStr !== 'string') return false;
    try {
      var check = JSON.parse(jsonStr);
      return !!(check && typeof check === 'object' && !Array.isArray(check));
    } catch (e) {
      return false;
    }
  }

  function reloadAppInMemoryOrPage() {
    if (window.berehApp && typeof window.berehApp.reloadFromStorage === 'function') {
      window.berehApp.reloadFromStorage();
      return true;
    }
    if (sessionStorage.getItem(SYNC_RELOADED_KEY) !== '1') {
      sessionStorage.setItem(SYNC_RELOADED_KEY, '1');
      location.reload();
    }
    return false;
  }

  function mergeById(cloudArr, localArr) {
    var cList = Array.isArray(cloudArr) ? cloudArr : [];
    var lList = Array.isArray(localArr) ? localArr : [];
    var merged = [];
    var indexByKey = {};

    function itemKey(item, idx, prefix) {
      if (item && typeof item === 'object' && item.id != null && item.id !== '') {
        return 'id:' + String(item.id);
      }
      return prefix + ':' + idx + ':' + JSON.stringify(item);
    }

    cList.forEach(function(item, idx) {
      var k = itemKey(item, idx, 'c');
      if (indexByKey[k] == null) {
        indexByKey[k] = merged.length;
        merged.push(item);
      }
    });

    lList.forEach(function(item, idx) {
      var k = itemKey(item, idx, 'l');
      if (indexByKey[k] != null) {
        merged[indexByKey[k]] = item;
      } else {
        indexByKey[k] = merged.length;
        merged.push(item);
      }
    });

    return merged;
  }

  function mergeAuditLogs(localLogs, cloudLogs) {
    var combined = (Array.isArray(localLogs) ? localLogs : []).concat(Array.isArray(cloudLogs) ? cloudLogs : []);
    var seen = {};
    var out = [];
    combined.forEach(function(log) {
      if (!log || typeof log !== 'object') return;
      var k = [log.time || '', log.user || '', log.module || '', log.detail || ''].join('|');
      if (!seen[k]) {
        seen[k] = true;
        out.push(log);
      }
    });
    return out.slice(0, 100);
  }

  function mergeFeedInventory(cloudInv, localInv) {
    var c = (cloudInv && typeof cloudInv === 'object') ? cloudInv : null;
    var l = (localInv && typeof localInv === 'object') ? localInv : null;
    if (!c) return l || { initialized: false, regularKg: 0, fishHeadKg: 0, bagSizeKg: 20, lowAlertDays: 7, updatedAt: null, logs: [] };
    if (!l) return c;
    var cTime = c.updatedAt ? Date.parse(c.updatedAt) : 0;
    var lTime = l.updatedAt ? Date.parse(l.updatedAt) : 0;
    var base = (l.initialized && !c.initialized) || (lTime >= cTime && l.initialized) ? l : c;
    return {
      initialized: !!(c.initialized || l.initialized),
      regularKg: Number(base.regularKg || 0),
      fishHeadKg: Number(base.fishHeadKg || 0),
      bagSizeKg: Number(base.bagSizeKg || 20),
      lowAlertDays: Number(base.lowAlertDays || 7),
      updatedAt: base.updatedAt || null,
      logs: mergeById(c.logs, l.logs)
    };
  }

  function mergeFarmStates(cloudState, localState) {
    if (!cloudState || typeof cloudState !== 'object') return localState;
    if (!localState || typeof localState !== 'object') return cloudState;

    var merged = {};
    Object.keys(cloudState).forEach(function(k) { merged[k] = cloudState[k]; });
    Object.keys(localState).forEach(function(k) { merged[k] = localState[k]; });

    var collectionKeys = [
      'ponds', 'cycles', 'stockings', 'mortalities', 'weighings',
      'feedings', 'expenses', 'harvests', 'waterLogs', 'notifications'
    ];
    collectionKeys.forEach(function(key) {
      merged[key] = mergeById(cloudState[key], localState[key]);
    });

    merged.feedInventory = mergeFeedInventory(cloudState.feedInventory, localState.feedInventory);
    merged.auditLogs = mergeAuditLogs(localState.auditLogs, cloudState.auditLogs);
    merged.pendingSyncQueue = [];
    return merged;
  }

  function pushFarmData(jsonStr, immediate, forcePush, forceOverwrite) {
    if (!isValidStateJson(jsonStr)) return Promise.resolve(false);
    if (!forcePush && !forceOverwrite && jsonStr === lastPushedJson && !hasPendingSync()) return Promise.resolve(true);

    // บันทึกสถานะรอซิงก์ทันทีถ้าข้อมูลเปลี่ยน เพื่อให้กู้คืนและซิงก์ต่อได้แม้ปิดแอปหรือเน็ตหลุดกลางคัน
    if (jsonStr !== lastPushedJson || forcePush || forceOverwrite) {
      markPendingSync();
    }

    if (pushTimer) {
      clearTimeout(pushTimer);
      pushTimer = null;
    }

    function sendNow() {
      if (!forcePush && !forceOverwrite && jsonStr === lastPushedJson && !hasPendingSync()) return Promise.resolve(true);
      if (!isBrowserOnline()) {
        markPendingSync();
        return Promise.resolve(false);
      }
      if (pushInFlight && pushInFlightJson === jsonStr && !forceOverwrite) return pushInFlight;

      var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timeoutId = controller ? setTimeout(function() { controller.abort(); }, 8000) : null;

      var headers = { 'Content-Type': 'application/json' };
      var baseUpdatedAt = getRemoteUpdatedAt();
      if (forceOverwrite) {
        headers['X-Force-Overwrite'] = 'true';
      } else if (baseUpdatedAt) {
        headers['X-Base-Updated-At'] = baseUpdatedAt;
      }

      pushInFlightJson = jsonStr;
      pushInFlight = fetch('/api/data', {
        method: 'POST',
        headers: headers,
        body: jsonStr,
        signal: controller ? controller.signal : undefined
      })
        .then(async function(res) {
          if (res && res.ok) {
            var headerUpdatedAt = res.headers ? res.headers.get('X-Farm-Updated-At') : null;
            var body = null;
            try { body = await res.json(); } catch (e) {}
            setRemoteUpdatedAt(headerUpdatedAt || (body && body.updatedAt) || null);
            lastPushedJson = jsonStr;
            clearPendingSync();
            return true;
          }

          if (res && res.status === 409 && !forceOverwrite) {
            var conflict = null;
            try { conflict = await res.json(); } catch (e) {}
            if (conflict && conflict.updatedAt) {
              setRemoteUpdatedAt(conflict.updatedAt);
            }
            if (conflict && conflict.cloudData && typeof conflict.cloudData === 'object') {
              var localObj = null;
              try { localObj = JSON.parse(jsonStr); } catch (e) {}
              if (localObj) {
                var mergedObj = mergeFarmStates(conflict.cloudData, localObj);
                var mergedJson = JSON.stringify(mergedObj);
                isPulling = true;
                origSet.call(localStorage, FARM_STATE_KEY, mergedJson);
                isPulling = false;
                reloadAppInMemoryOrPage();
                return pushFarmData(mergedJson, true, true, true);
              }
            }
          }

          markPendingSync();
          return false;
        })
        .catch(function() {
          markPendingSync();
          return false;
        })
        .finally(function() {
          if (timeoutId) clearTimeout(timeoutId);
          if (pushInFlightJson === jsonStr) {
            pushInFlight = null;
            pushInFlightJson = null;
          }
        });

      return pushInFlight;
    }

    if (immediate) return sendNow();

    return new Promise(function(resolve) {
      pushTimer = setTimeout(function() {
        pushTimer = null;
        sendNow().then(resolve);
      }, 300);
    });
  }

  function flushPendingSync(force) {
    var localJson = localStorage.getItem(FARM_STATE_KEY);
    if (!localJson || (!force && !hasPendingSync())) {
      return Promise.resolve(false);
    }
    if (!isBrowserOnline()) {
      emitSyncStatus({ online: false, pending: true });
      return Promise.resolve(false);
    }
    return pushFarmData(localJson, true, !!force, false);
  }

  function pullLatest(opts) {
    var options = (opts && typeof opts === 'object') ? opts : {};
    var silent = !!options.silent;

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

    pullInFlight = fetch('/api/data', { cache: 'no-store' })
      .then(async function(r) {
        if (!r || !r.ok) return { ok: false, reason: 'http' };
        var headerUpdatedAt = r.headers ? r.headers.get('X-Farm-Updated-At') : null;
        var cloud = null;
        try { cloud = await r.json(); } catch (e) {}

        if (headerUpdatedAt) setRemoteUpdatedAt(headerUpdatedAt);

        // ตรวจสอบซ้ำอีกครั้งเผื่อผู้ใช้เพิ่งแก้ไขข้อมูลระหว่างรอดาวน์โหลด
        if (hasPendingSync()) {
          return flushPendingSync(true).then(function(flushed) {
            return { ok: flushed, flushed: flushed, updated: false };
          });
        }

        if (!cloud || typeof cloud !== 'object' || Array.isArray(cloud) || Object.keys(cloud).length === 0) {
          emitSyncStatus({ online: true, pending: false });
          return { ok: true, updated: false };
        }

        var cloudStr = JSON.stringify(cloud);
        var currentLocal = localStorage.getItem(FARM_STATE_KEY);
        var normalizedLocal = currentLocal;
        if (currentLocal) {
          try {
            normalizedLocal = JSON.stringify(JSON.parse(currentLocal));
          } catch (e) {}
        }

        lastPushedJson = cloudStr;
        origSet.call(localStorage, LAST_CLOUD_SYNC_KEY, new Date().toISOString());

        if (normalizedLocal === cloudStr) {
          emitSyncStatus({ online: true, pending: false, synced: true, updated: false });
          if (!silent && window.berehApp && typeof window.berehApp.showToast === 'function') {
            window.berehApp.showToast('ข้อมูลเป็นปัจจุบันแล้ว', 'info');
          }
          return { ok: true, updated: false };
        }

        isPulling = true;
        origSet.call(localStorage, FARM_STATE_KEY, cloudStr);
        isPulling = false;

        reloadAppInMemoryOrPage();
        emitSyncStatus({ online: true, pending: false, synced: true, updated: true });

        if (!silent && window.berehApp && typeof window.berehApp.showToast === 'function') {
          window.berehApp.showToast('อัปเดตข้อมูลล่าสุดจาก Cloud แล้ว', 'success');
        }
        return { ok: true, updated: true };
      })
      .catch(function() {
        emitSyncStatus({ online: isBrowserOnline(), pending: hasPendingSync() });
        return { ok: false, reason: 'network' };
      })
      .finally(function() {
        pullInFlight = null;
      });

    return pullInFlight;
  }

  window.berohSync = {
    hasPendingSync: hasPendingSync,
    flushPendingSync: flushPendingSync,
    pullLatest: pullLatest,
    getSyncState: getSyncState,
    isNavigatorOnline: isBrowserOnline,
    getLastCloudSync: function() { return localStorage.getItem(LAST_CLOUD_SYNC_KEY) || null; }
  };

  // ดึงข้อมูลจาก D1 เมื่อเปิดหน้าเว็บ — หากมีข้อมูลออฟไลน์ค้างซิงก์อยู่ ห้ามเอาข้อมูลเก่าจาก Cloud มาทับ!
  function syncOnStartup() {
    pullLatest({ silent: true });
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
    if (document.visibilityState === 'visible' && isBrowserOnline() && !hasPendingSync()) {
      var now = Date.now();
      if (now - lastAutoPullAt >= AUTO_PULL_THROTTLE_MS) {
        lastAutoPullAt = now;
        pullLatest({ silent: true });
      }
    }
  });

  syncOnStartup();

  // ดักเฉพาะคีย์ข้อมูลหลักของแอป (catfish_farm_pro_v1) และ debounce กันยิงซ้ำ
  localStorage.setItem = function(key, val) {
    origSet.apply(this, arguments);
    if (!isPulling && key === FARM_STATE_KEY) {
      pushFarmData(val, false, false);
    }
  };

  /* ================= 5. ปุ่ม แก้ไข และ ลบ ในตารางประวัติ (รองรับ .reverse() + กลับแท็บเดิม) ================= */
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

  // บันทึกลง localStorage (ไม่ผ่านตัวดักซ้ำ) + ส่ง POST /api/data ครั้งเดียว + จำแท็บเดิมไว้กลับมาหลังรีโหลด
  function saveAndStayOnPage(state) {
    if (isSaving) return;
    isSaving = true;

    var jsonStr = JSON.stringify(state);
    var activeView = getActiveViewName();
    if (activeView) {
      sessionStorage.setItem(RETURN_TAB_KEY, activeView);
    }

    // เขียนด้วย origSet โดยตรง เพื่อป้องกันการยิง POST /api/data ซ้ำ 2 รอบ
    origSet.call(localStorage, FARM_STATE_KEY, jsonStr);
    markPendingSync();
    sessionStorage.setItem(SYNC_RELOADED_KEY, '1');

    if (!isBrowserOnline()) {
      isSaving = false;
      location.reload();
      return;
    }

    pushFarmData(jsonStr, true, true).finally(function() {
      isSaving = false;
      location.reload();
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
    saveAndStayOnPage(st);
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
    saveAndStayOnPage(st);
  };

  observer = new MutationObserver(function() {
    clearTimeout(injectTimer);
    injectTimer = setTimeout(injectButtons, 150);
  });

  injectButtons();
  setTimeout(restoreReturnTab, 0);
});
