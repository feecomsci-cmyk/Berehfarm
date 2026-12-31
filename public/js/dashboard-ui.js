(function (global) {
  'use strict';

  const GROWTH_PALETTE = ['#168AAD', '#174D3B', '#10b981', '#f59e0b', '#6366f1', '#ec4899', '#0ea5e9', '#84cc16'];
  const PIE_COLORS = ['#174D3B', '#168AAD', '#10b981', '#f59e0b', '#6366f1'];

  const state = {
    scope: 'active', // 'active' | 'closed' | 'all'
    growthMode: 'all', // 'all' | 'single'
    simPrice: 52,
    simDays: 14,
    modalsMounted: false,
    eventsBound: false,
    lastApp: null,
    lastSnapshot: null
  };

  const _charts = {
    costRev: null,
    pie: null,
    growth: null
  };

  function $(id) {
    return document.getElementById(id);
  }

  function esc(app, val) {
    if (app && typeof app.escapeHTML === 'function') return app.escapeHTML(val);
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtNum(app, n, dec) {
    if (app && typeof app.fmtNum === 'function') return app.fmtNum(n, dec);
    const num = Number(n) || 0;
    return num.toLocaleString('th-TH', {
      minimumFractionDigits: dec || 0,
      maximumFractionDigits: dec || 0
    });
  }

  function fmtTHB(app, n) {
    if (app && typeof app.fmtTHB === 'function') return app.fmtTHB(n);
    const num = Math.round(Number(n) || 0);
    return (num < 0 ? '-' : '') + '฿' + Math.abs(num).toLocaleString('th-TH');
  }

  function getToday(app) {
    if (global.BerehIntel && typeof global.BerehIntel.todayBangkokISO === 'function') {
      return global.BerehIntel.todayBangkokISO();
    }
    if (app && typeof app.todayISO === 'function') return app.todayISO();
    return new Date().toISOString().slice(0, 10);
  }

  function getSyncInfo(app) {
    const beroh = (global.berohSync && typeof global.berohSync.getSyncState === 'function')
      ? global.berohSync.getSyncState()
      : null;
    const appSync = (app && typeof app.getSyncUIState === 'function')
      ? app.getSyncUIState()
      : { online: navigator.onLine !== false, pending: false, queueCount: 0, lastSyncText: '' };

    const online = beroh ? Boolean(beroh.online) : Boolean(appSync.online);
    const pending = beroh ? Boolean(beroh.pending || appSync.pending) : Boolean(appSync.pending);
    const lastSyncAt = (beroh && (beroh.lastSyncAt || beroh.remoteUpdatedAt)) || null;
    let timeText = '';
    if (lastSyncAt && global.BerehIntel && typeof global.BerehIntel.formatSyncTimeThai === 'function') {
      timeText = global.BerehIntel.formatSyncTimeThai(lastSyncAt);
    } else if (appSync.lastSyncText) {
      timeText = appSync.lastSyncText;
    } else {
      timeText = 'ยังไม่มีประวัติซิงก์คลาวด์';
    }
    return {
      online,
      pending,
      queueCount: appSync.queueCount || 0,
      timeText
    };
  }

  function triggerSyncPull(app) {
    const syncInfo = getSyncInfo(app);
    if (syncInfo.pending && global.berohSync && typeof global.berohSync.flushPendingSync === 'function') {
      global.berohSync.flushPendingSync(true);
      return;
    }
    if (global.berohSync && typeof global.berohSync.pullLatest === 'function') {
      global.berohSync.pullLatest({ silent: false });
      return;
    }
    const btn = $('syncNowBtn');
    if (btn) btn.click();
    else if (app && app.showToast) app.showToast('ข้อมูลเป็นปัจจุบันแล้ว', 'info');
  }

  function triggerQuickAction(app, action, cycleId) {
    if (action === 'water') {
      openWaterQualityModal(app, cycleId);
      return;
    }
    if (action === 'feed-stock') {
      openFeedInventoryModal(app);
      return;
    }
    if (app && typeof app.openQuickAction === 'function') {
      app.openQuickAction(action, cycleId);
      return;
    }
    const viewMap = { feeding: 'feeding', mortality: 'ponds', weigh: 'ponds', harvest: 'harvest', stocking: 'stocking' };
    if (app && typeof app.switchView === 'function') {
      app.switchView(viewMap[action] || 'dashboard');
    }
  }

  // ==================== MODALS ====================
  function ensureModalsMounted() {
    if (state.modalsMounted || typeof document === 'undefined') return;
    state.modalsMounted = true;

    const wrapper = document.createElement('div');
    wrapper.id = 'berehDashModals';
    wrapper.innerHTML = `
      <!-- Water Quality Modal -->
      <div id="waterQualityModal" class="fixed inset-0 z-50 hidden items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
        <div class="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-emerald-900/10 max-h-[92vh] overflow-y-auto space-y-4">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="font-heading font-bold text-lg text-farm-dark">บันทึกคุณภาพน้ำ (Water Quality)</h3>
              <p class="text-xs text-slate-600">ตรวจค่า DO, pH, อุณหภูมิ และแอมโมเนีย เพื่อป้องกันปลาน็อคน้ำ</p>
            </div>
            <button type="button" data-dash-close-modal="waterQualityModal" class="min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold flex items-center justify-center" aria-label="ปิดหน้าต่าง">✕</button>
          </div>

          <form id="waterQualityForm" class="space-y-3">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label for="wqCycle" class="block text-xs font-heading font-semibold text-farm-dark mb-1">บ่อ / รอบที่กำลังเลี้ยง</label>
                <select id="wqCycle" required class="w-full min-h-[44px] px-3 py-2 rounded-xl border border-emerald-900/15 bg-farm-bg text-sm text-farm-dark"></select>
              </div>
              <div>
                <label for="wqDate" class="block text-xs font-heading font-semibold text-farm-dark mb-1">วันที่ตรวจ</label>
                <input id="wqDate" type="date" required class="w-full min-h-[44px] px-3 py-2 rounded-xl border border-emerald-900/15 bg-farm-bg text-sm text-farm-dark" />
              </div>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label for="wqPh" class="block text-xs font-heading font-semibold text-farm-dark mb-1">pH</label>
                <input id="wqPh" type="number" step="0.1" min="0" max="14" value="7.2" required class="w-full min-h-[44px] px-3 py-2 rounded-xl border border-emerald-900/15 text-sm text-farm-dark" />
              </div>
              <div>
                <label for="wqDo" class="block text-xs font-heading font-semibold text-farm-dark mb-1">DO (mg/L)</label>
                <input id="wqDo" type="number" step="0.1" min="0" max="20" value="5.0" required class="w-full min-h-[44px] px-3 py-2 rounded-xl border border-emerald-900/15 text-sm text-farm-dark" />
              </div>
              <div>
                <label for="wqTemp" class="block text-xs font-heading font-semibold text-farm-dark mb-1">อุณหภูมิ (°C)</label>
                <input id="wqTemp" type="number" step="0.1" min="0" max="50" value="29.0" required class="w-full min-h-[44px] px-3 py-2 rounded-xl border border-emerald-900/15 text-sm text-farm-dark" />
              </div>
              <div>
                <label for="wqAmmonia" class="block text-xs font-heading font-semibold text-farm-dark mb-1">แอมโมเนีย</label>
                <input id="wqAmmonia" type="number" step="0.01" min="0" max="10" value="0.10" required class="w-full min-h-[44px] px-3 py-2 rounded-xl border border-emerald-900/15 text-sm text-farm-dark" />
              </div>
            </div>

            <div id="wqLivePreview" class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800"></div>

            <div>
              <label for="wqNote" class="block text-xs font-heading font-semibold text-farm-dark mb-1">หมายเหตุ (เช่น สีน้ำ / กลิ่น / อาการปลา)</label>
              <input id="wqNote" type="text" placeholder="เช่น น้ำเขียวใส ปลาขึ้นกินอาหารดี" class="w-full min-h-[44px] px-3 py-2 rounded-xl border border-emerald-900/15 text-sm text-farm-dark" />
            </div>

            <div class="flex justify-end gap-2 pt-1">
              <button type="button" data-dash-close-modal="waterQualityModal" class="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-heading font-semibold">ยกเลิก</button>
              <button type="submit" class="min-h-[44px] px-5 py-2 rounded-xl btn-farm text-white text-xs font-heading font-semibold">บันทึกผลตรวจน้ำ</button>
            </div>
          </form>

          <div class="pt-3 border-t border-slate-100 space-y-2">
            <h4 class="font-heading font-bold text-xs text-farm-dark">ประวัติตรวจน้ำล่าสุด (5 รายการ)</h4>
            <div id="wqRecentList" class="space-y-1.5"></div>
          </div>
        </div>
      </div>

      <!-- Feed Inventory Modal -->
      <div id="feedInventoryModal" class="fixed inset-0 z-50 hidden items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
        <div class="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-emerald-900/10 max-h-[92vh] overflow-y-auto space-y-4">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="font-heading font-bold text-lg text-farm-dark">สต็อกอาหารปลา (Feed Inventory)</h3>
              <p class="text-xs text-slate-600">ระบบจะหักสต็อกอัตโนมัติเมื่อบันทึกให้อาหาร และแจ้งเตือนเมื่อใกล้หมด</p>
            </div>
            <button type="button" data-dash-close-modal="feedInventoryModal" class="min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold flex items-center justify-center" aria-label="ปิดหน้าต่าง">✕</button>
          </div>

          <div id="fiCurrentSummary" class="grid grid-cols-2 gap-3"></div>

          <form id="feedInventoryForm" class="space-y-3">
            <div class="grid grid-cols-2 gap-2">
              <label class="flex items-center gap-2 p-2.5 rounded-xl border border-emerald-900/15 bg-farm-bg cursor-pointer min-h-[44px]">
                <input type="radio" name="fiMode" value="add" checked class="accent-farm-dark" />
                <span class="text-xs font-heading font-semibold text-farm-dark">+ รับเข้าสต็อกเพิ่ม</span>
              </label>
              <label class="flex items-center gap-2 p-2.5 rounded-xl border border-emerald-900/15 bg-farm-bg cursor-pointer min-h-[44px]">
                <input type="radio" name="fiMode" value="set" class="accent-farm-dark" />
                <span class="text-xs font-heading font-semibold text-farm-dark">ตั้งค่ายอดคงเหลือจริง</span>
              </label>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label for="fiRegularKg" class="block text-xs font-heading font-semibold text-farm-dark mb-1">อาหารเม็ดทั่วไป (กก.)</label>
                <input id="fiRegularKg" type="number" step="0.5" min="0" value="0" required class="w-full min-h-[44px] px-3 py-2 rounded-xl border border-emerald-900/15 text-sm text-farm-dark" />
              </div>
              <div>
                <label for="fiFishHeadKg" class="block text-xs font-heading font-semibold text-farm-dark mb-1">อาหารหัวปลา / สด (กก.)</label>
                <input id="fiFishHeadKg" type="number" step="0.5" min="0" value="0" required class="w-full min-h-[44px] px-3 py-2 rounded-xl border border-emerald-900/15 text-sm text-farm-dark" />
              </div>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label for="fiBagSizeKg" class="block text-xs font-heading font-semibold text-farm-dark mb-1">ขนาดต่อกระสอบ (กก.)</label>
                <input id="fiBagSizeKg" type="number" step="1" min="1" value="20" required class="w-full min-h-[44px] px-3 py-2 rounded-xl border border-emerald-900/15 text-sm text-farm-dark" />
              </div>
              <div>
                <label for="fiLowDays" class="block text-xs font-heading font-semibold text-farm-dark mb-1">แจ้งเตือนล่วงหน้า (วัน)</label>
                <input id="fiLowDays" type="number" step="1" min="1" max="60" value="7" required class="w-full min-h-[44px] px-3 py-2 rounded-xl border border-emerald-900/15 text-sm text-farm-dark" />
              </div>
            </div>

            <div class="flex flex-wrap gap-2">
              <button type="button" data-fi-preset="200" class="min-h-[38px] px-3 py-1.5 rounded-lg bg-emerald-50 text-farm-dark border border-emerald-200 text-xs font-heading font-semibold">+10 กระสอบ (200 กก.)</button>
              <button type="button" data-fi-preset="500" class="min-h-[38px] px-3 py-1.5 rounded-lg bg-emerald-50 text-farm-dark border border-emerald-200 text-xs font-heading font-semibold">+25 กระสอบ (500 กก.)</button>
            </div>

            <div class="flex justify-end gap-2 pt-1">
              <button type="button" data-dash-close-modal="feedInventoryModal" class="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-heading font-semibold">ยกเลิก</button>
              <button type="submit" class="min-h-[44px] px-5 py-2 rounded-xl btn-farm text-white text-xs font-heading font-semibold">บันทึกสต็อกอาหาร</button>
            </div>
          </form>
        </div>
      </div>

      <!-- Quick Feed Meal Modal -->
      <div id="quickFeedModal" class="fixed inset-0 z-50 hidden items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
        <div class="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-emerald-900/10 space-y-4">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="font-heading font-bold text-lg text-farm-dark">บันทึกให้อาหารด่วน</h3>
              <p id="qfSubtitle" class="text-xs text-slate-600"></p>
            </div>
            <button type="button" data-dash-close-modal="quickFeedModal" class="min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold flex items-center justify-center" aria-label="ปิดหน้าต่าง">✕</button>
          </div>
          <form id="quickFeedForm" class="space-y-3">
            <input id="qfCycleId" type="hidden" />
            <input id="qfPeriod" type="hidden" />
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label for="qfCategory" class="block text-xs font-heading font-semibold text-farm-dark mb-1">ประเภทอาหาร</label>
                <select id="qfCategory" class="w-full min-h-[44px] px-3 py-2 rounded-xl border border-emerald-900/15 bg-farm-bg text-sm text-farm-dark">
                  <option value="อาหารทั่วไป">อาหารทั่วไป (เม็ด)</option>
                  <option value="อาหารหัวปลา">อาหารหัวปลา / สด</option>
                </select>
              </div>
              <div>
                <label for="qfQtyKg" class="block text-xs font-heading font-semibold text-farm-dark mb-1">ปริมาณ (กก.)</label>
                <input id="qfQtyKg" type="number" step="0.5" min="0.5" required class="w-full min-h-[44px] px-3 py-2 rounded-xl border border-emerald-900/15 text-sm text-farm-dark font-bold" />
              </div>
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label for="qfType" class="block text-xs font-heading font-semibold text-farm-dark mb-1">สูตร / ขนาดเม็ด</label>
                <input id="qfType" type="text" value="อาหารเม็ดปลาดุก" class="w-full min-h-[44px] px-3 py-2 rounded-xl border border-emerald-900/15 text-sm text-farm-dark" />
              </div>
              <div>
                <label for="qfCost" class="block text-xs font-heading font-semibold text-farm-dark mb-1">ต้นทุนอาหาร (บาท)</label>
                <input id="qfCost" type="number" step="1" min="0" value="0" class="w-full min-h-[44px] px-3 py-2 rounded-xl border border-emerald-900/15 text-sm text-farm-dark" />
              </div>
            </div>
            <div class="flex justify-end gap-2 pt-1">
              <button type="button" data-dash-close-modal="quickFeedModal" class="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-heading font-semibold">ยกเลิก</button>
              <button type="submit" class="min-h-[44px] px-5 py-2 rounded-xl btn-farm text-white text-xs font-heading font-semibold">บันทึกมื้อนี้ทันที</button>
            </div>
          </form>
        </div>
      </div>
    `;
    document.body.appendChild(wrapper);
  }

  function showModal(id) {
    const el = $(id);
    if (!el) return;
    el.classList.remove('hidden');
    el.classList.add('flex');
  }

  function hideModal(id) {
    const el = $(id);
    if (!el) return;
    el.classList.add('hidden');
    el.classList.remove('flex');
  }

  function updateWaterLivePreview() {
    const prev = $('wqLivePreview');
    if (!prev) return;
    const log = {
      ph: parseFloat($('wqPh').value),
      doMgL: parseFloat($('wqDo').value),
      tempC: parseFloat($('wqTemp').value),
      ammoniaMgL: parseFloat($('wqAmmonia').value)
    };
    const ev = (global.BerehIntel && typeof global.BerehIntel.evaluateWaterLog === 'function')
      ? global.BerehIntel.evaluateWaterLog(log)
      : { status: 'normal', label: 'ปกติ', badgeCls: 'bg-emerald-100 text-emerald-800', issues: [] };

    const wrapCls = ev.status === 'critical'
      ? 'bg-rose-50 border-rose-200 text-rose-800'
      : ev.status === 'warning'
        ? 'bg-amber-50 border-amber-200 text-amber-800'
        : 'bg-emerald-50 border-emerald-200 text-emerald-800';
    prev.className = `p-3 rounded-xl border text-xs ${wrapCls}`;
    prev.innerHTML = `<div class="font-heading font-bold">ผลประเมินเบื้องต้น: ${esc(state.lastApp, ev.label)}</div>` +
      (ev.issues && ev.issues.length
        ? `<ul class="mt-1 list-disc list-inside space-y-0.5">${ev.issues.map(i => `<li>${esc(state.lastApp, i)}</li>`).join('')}</ul>`
        : '<div class="mt-0.5">ค่าคุณภาพน้ำอยู่ในเกณฑ์ปลอดภัยสำหรับปลาดุก</div>');
  }

  function renderWaterRecentList(app) {
    const listEl = $('wqRecentList');
    if (!listEl || !app) return;
    const db = app.getDb();
    const logs = (db.waterLogs || []).slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).slice(0, 5);
    if (!logs.length) {
      listEl.innerHTML = '<div class="text-xs text-slate-500 py-2">ยังไม่มีประวัติการตรวจคุณภาพน้ำ</div>';
      return;
    }
    listEl.innerHTML = logs.map(l => {
      const pond = (db.ponds || []).find(p => p.id === l.pondId);
      const ev = (global.BerehIntel && global.BerehIntel.evaluateWaterLog)
        ? global.BerehIntel.evaluateWaterLog(l)
        : { label: 'ปกติ', badgeCls: 'bg-emerald-100 text-emerald-800' };
      return `
        <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-farm-bg border border-emerald-900/10 text-xs">
          <div class="min-w-0">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="font-heading font-bold text-farm-dark">${esc(app, pond ? `${pond.code} ${pond.name}` : (l.pondId || '-'))}</span>
              <span class="px-1.5 py-0.5 rounded-full text-[11px] font-semibold ${ev.badgeCls}">${esc(app, ev.label)}</span>
              <span class="text-slate-600">${esc(app, l.date)}</span>
            </div>
            <div class="text-slate-600 mt-0.5">DO ${esc(app, l.doMgL)} • pH ${esc(app, l.ph)} • ${esc(app, l.tempC)}°C • NH₃ ${esc(app, l.ammoniaMgL)}${l.note ? ` • ${esc(app, l.note)}` : ''}</div>
          </div>
          <button type="button" data-wq-delete="${esc(app, l.id)}" class="min-h-[36px] px-2.5 py-1 rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200 text-xs font-heading font-semibold shrink-0">ลบ</button>
        </div>
      `;
    }).join('');
  }

  function openWaterQualityModal(app, cycleId) {
    ensureModalsMounted();
    const db = app.getDb();
    const activeCycles = (db.cycles || []).filter(c => c.status === 'active');
    const sel = $('wqCycle');
    if (sel) {
      sel.innerHTML = activeCycles.map(c => {
        const p = (db.ponds || []).find(pp => pp.id === c.pondId);
        const label = p ? `${p.code} - ${p.name} (${c.name})` : c.name;
        return `<option value="${esc(app, c.id)}">${esc(app, label)}</option>`;
      }).join('') || '<option value="">ไม่มีบ่อที่กำลังเลี้ยง</option>';
      if (cycleId && activeCycles.some(c => c.id === cycleId)) sel.value = cycleId;
    }
    if ($('wqDate')) $('wqDate').value = getToday(app);
    if ($('wqNote')) $('wqNote').value = '';
    updateWaterLivePreview();
    renderWaterRecentList(app);
    showModal('waterQualityModal');
  }

  function openFeedInventoryModal(app) {
    ensureModalsMounted();
    const db = app.getDb();
    const inv = db.feedInventory || { initialized: false, regularKg: 0, fishHeadKg: 0, bagSizeKg: 20, lowAlertDays: 7 };
    const bagSize = Math.max(1, Number(inv.bagSizeKg) || 20);
    const regKg = Math.max(0, Number(inv.regularKg) || 0);
    const headKg = Math.max(0, Number(inv.fishHeadKg) || 0);

    const sumEl = $('fiCurrentSummary');
    if (sumEl) {
      sumEl.innerHTML = `
        <div class="p-3 rounded-2xl bg-farm-bg border border-emerald-900/10">
          <div class="text-xs text-slate-600 font-medium">อาหารเม็ดทั่วไป</div>
          <div class="font-heading font-bold text-lg text-farm-dark mt-0.5">${fmtNum(app, regKg, 1)} กก.</div>
          <div class="text-xs text-slate-600">ประมาณ ${fmtNum(app, Math.floor(regKg / bagSize))} กระสอบ (${bagSize} กก.)</div>
        </div>
        <div class="p-3 rounded-2xl bg-farm-bg border border-emerald-900/10">
          <div class="text-xs text-slate-600 font-medium">อาหารหัวปลา / สด</div>
          <div class="font-heading font-bold text-lg text-farm-aqua mt-0.5">${fmtNum(app, headKg, 1)} กก.</div>
          <div class="text-xs text-slate-600">รวมทั้งหมด ${fmtNum(app, regKg + headKg, 1)} กก.</div>
        </div>
      `;
    }

    const addRadio = document.querySelector('input[name="fiMode"][value="add"]');
    if (addRadio) addRadio.checked = true;
    if ($('fiRegularKg')) $('fiRegularKg').value = '0';
    if ($('fiFishHeadKg')) $('fiFishHeadKg').value = '0';
    if ($('fiBagSizeKg')) $('fiBagSizeKg').value = String(bagSize);
    if ($('fiLowDays')) $('fiLowDays').value = String(inv.lowAlertDays || 7);
    showModal('feedInventoryModal');
  }

  function openQuickFeedModal(app, cycleId, period) {
    ensureModalsMounted();
    const db = app.getDb();
    const cy = (db.cycles || []).find(c => c.id === cycleId);
    const pond = cy ? (db.ponds || []).find(p => p.id === cy.pondId) : null;
    const snap = state.lastSnapshot;
    const m = snap && snap.cycles ? snap.cycles.find(x => x.cycle.id === cycleId) : null;
    const recMeal = m && m.recommendedFeedKg > 0 ? Math.max(0.5, Math.round((m.recommendedFeedKg / 3) * 2) / 2) : 5;

    if ($('qfCycleId')) $('qfCycleId').value = cycleId;
    if ($('qfPeriod')) $('qfPeriod').value = period;
    if ($('qfSubtitle')) {
      $('qfSubtitle').textContent = `${pond ? `${pond.code} ${pond.name}` : ''} • มื้อ${period} (แนะนำ ~${fmtNum(app, recMeal, 1)} กก./มื้อ)`;
    }
    if ($('qfQtyKg')) $('qfQtyKg').value = String(recMeal);
    if ($('qfCost')) $('qfCost').value = String(Math.round(recMeal * 26));
    showModal('quickFeedModal');
  }

  function bindGlobalEvents() {
    if (state.eventsBound || typeof document === 'undefined') return;
    state.eventsBound = true;

    document.addEventListener('input', (e) => {
      if (['wqPh', 'wqDo', 'wqTemp', 'wqAmmonia'].includes(e.target.id)) {
        updateWaterLivePreview();
      }
      if (e.target.id === 'dashSimPriceInput') {
        const val = parseFloat(e.target.value);
        if (val > 0) {
          state.simPrice = val;
          renderHarvestSimulator(state.lastApp, state.lastSnapshot);
        }
      }
    });

    document.addEventListener('change', (e) => {
      if (e.target.name === 'fiMode' && state.lastApp) {
        const db = state.lastApp.getDb();
        const inv = db.feedInventory || {};
        if (e.target.value === 'set') {
          if ($('fiRegularKg')) $('fiRegularKg').value = String(Number(inv.regularKg) || 0);
          if ($('fiFishHeadKg')) $('fiFishHeadKg').value = String(Number(inv.fishHeadKg) || 0);
        } else {
          if ($('fiRegularKg')) $('fiRegularKg').value = '0';
          if ($('fiFishHeadKg')) $('fiFishHeadKg').value = '0';
        }
      }
    });

    document.addEventListener('click', (e) => {
      const app = state.lastApp || global.berehApp;
      if (!app) return;

      const closeModalBtn = e.target.closest('[data-dash-close-modal]');
      if (closeModalBtn) {
        hideModal(closeModalBtn.dataset.dashCloseModal);
        return;
      }

      const syncBtn = e.target.closest('[data-dash-sync]');
      if (syncBtn) {
        triggerSyncPull(app);
        return;
      }

      const lineBtn = e.target.closest('[data-dash-copy-line]');
      if (lineBtn) {
        if (typeof app.copyLineSummary === 'function') app.copyLineSummary();
        return;
      }

      const qaBtn = e.target.closest('[data-dash-action]');
      if (qaBtn) {
        triggerQuickAction(app, qaBtn.dataset.dashAction, qaBtn.dataset.cycleId || '');
        return;
      }

      const mealBtn = e.target.closest('[data-dash-meal]');
      if (mealBtn) {
        openQuickFeedModal(app, mealBtn.dataset.cycleId, mealBtn.dataset.dashMeal);
        return;
      }

      const scopeBtn = e.target.closest('[data-dash-scope]');
      if (scopeBtn) {
        state.scope = scopeBtn.dataset.dashScope;
        render(app);
        return;
      }

      const growthModeBtn = e.target.closest('[data-dash-growth-mode]');
      if (growthModeBtn) {
        state.growthMode = growthModeBtn.dataset.dashGrowthMode;
        if (state.lastSnapshot) {
          renderGrowthChartSection(app, state.lastSnapshot);
        }
        return;
      }

      const drillBtn = e.target.closest('[data-dash-drill]');
      if (drillBtn) {
        const view = drillBtn.dataset.dashDrill;
        const pondId = drillBtn.dataset.pondId;
        if (typeof app.drillDownPond === 'function') app.drillDownPond(view, pondId);
        return;
      }

      const presetPriceBtn = e.target.closest('[data-sim-price]');
      if (presetPriceBtn) {
        state.simPrice = Number(presetPriceBtn.dataset.simPrice) || 52;
        renderHarvestSimulator(app, state.lastSnapshot);
        return;
      }

      const simDaysBtn = e.target.closest('[data-sim-days]');
      if (simDaysBtn) {
        state.simDays = Number(simDaysBtn.dataset.simDays) || 14;
        renderHarvestSimulator(app, state.lastSnapshot);
        return;
      }

      const fiPresetBtn = e.target.closest('[data-fi-preset]');
      if (fiPresetBtn) {
        const addKg = Number(fiPresetBtn.dataset.fiPreset) || 0;
        const inp = $('fiRegularKg');
        if (inp) inp.value = String((Number(inp.value) || 0) + addKg);
        return;
      }

      const delWqBtn = e.target.closest('[data-wq-delete]');
      if (delWqBtn) {
        const id = delWqBtn.dataset.wqDelete;
        const db = app.getDb();
        db.waterLogs = (db.waterLogs || []).filter(l => l.id !== id);
        app.saveAndRefresh('คุณภาพน้ำ', 'ลบรายการตรวจคุณภาพน้ำ');
        renderWaterRecentList(app);
        if (app.showToast) app.showToast('ลบรายการตรวจน้ำเรียบร้อย', 'info');
      }
    });

    document.addEventListener('submit', (e) => {
      const app = state.lastApp || global.berehApp;
      if (!app) return;

      if (e.target.id === 'waterQualityForm') {
        e.preventDefault();
        const db = app.getDb();
        const cycleId = $('wqCycle').value;
        const cy = (db.cycles || []).find(c => c.id === cycleId);
        if (!cy) {
          if (app.showToast) app.showToast('กรุณาเลือกบ่อที่กำลังเลี้ยงก่อน', 'error');
          return;
        }
        if (!Array.isArray(db.waterLogs)) db.waterLogs = [];
        const log = {
          id: 'WQ' + Date.now(),
          date: $('wqDate').value || getToday(app),
          cycleId: cy.id,
          pondId: cy.pondId,
          ph: parseFloat($('wqPh').value) || 7.0,
          doMgL: parseFloat($('wqDo').value) || 0,
          tempC: parseFloat($('wqTemp').value) || 28,
          ammoniaMgL: parseFloat($('wqAmmonia').value) || 0,
          note: ($('wqNote').value || '').trim(),
          recordedBy: (db.currentUser && db.currentUser.name) || 'ผู้ใช้งาน'
        };
        db.waterLogs.push(log);
        hideModal('waterQualityModal');
        app.saveAndRefresh('คุณภาพน้ำ', `บันทึกค่าน้ำ ${log.date} (DO ${log.doMgL}, pH ${log.ph})`);
        if (app.showToast) app.showToast('บันทึกผลตรวจคุณภาพน้ำเรียบร้อย', 'success');
        return;
      }

      if (e.target.id === 'feedInventoryForm') {
        e.preventDefault();
        const db = app.getDb();
        const modeEl = document.querySelector('input[name="fiMode"]:checked');
        const mode = modeEl ? modeEl.value : 'add';
        const regInput = Math.max(0, parseFloat($('fiRegularKg').value) || 0);
        const headInput = Math.max(0, parseFloat($('fiFishHeadKg').value) || 0);
        const bagSizeKg = Math.max(1, parseFloat($('fiBagSizeKg').value) || 20);
        const lowAlertDays = Math.max(1, parseInt($('fiLowDays').value, 10) || 7);

        const prev = db.feedInventory || { regularKg: 0, fishHeadKg: 0, logs: [] };
        const nextReg = mode === 'set' ? regInput : (Number(prev.regularKg) || 0) + regInput;
        const nextHead = mode === 'set' ? headInput : (Number(prev.fishHeadKg) || 0) + headInput;
        const logs = Array.isArray(prev.logs) ? prev.logs.slice(-29) : [];
        logs.push({
          id: 'FI' + Date.now(),
          date: getToday(app),
          mode,
          regularKg: regInput,
          fishHeadKg: headInput,
          by: (db.currentUser && db.currentUser.name) || 'ผู้ใช้งาน'
        });

        db.feedInventory = {
          initialized: true,
          regularKg: Math.round(nextReg * 100) / 100,
          fishHeadKg: Math.round(nextHead * 100) / 100,
          bagSizeKg,
          lowAlertDays,
          updatedAt: new Date().toISOString(),
          logs
        };

        const n6 = (db.notifications || []).find(n => n.id === 'N6');
        if (n6) n6.enabled = true;

        hideModal('feedInventoryModal');
        app.saveAndRefresh('สต็อกอาหาร', `อัปเดตสต็อกอาหาร (ทั่วไป ${db.feedInventory.regularKg} กก., หัวปลา ${db.feedInventory.fishHeadKg} กก.)`);
        if (app.showToast) app.showToast('อัปเดตสต็อกอาหารเรียบร้อย และเปิดแจ้งเตือนสต็อกใกล้หมดแล้ว', 'success');
        return;
      }

      if (e.target.id === 'quickFeedForm') {
        e.preventDefault();
        const db = app.getDb();
        const cycleId = $('qfCycleId').value;
        const period = $('qfPeriod').value || 'เช้า';
        const feedCategory = $('qfCategory').value || 'อาหารทั่วไป';
        const feedType = ($('qfType').value || 'อาหารเม็ดปลาดุก').trim();
        const qtyKg = Math.max(0.1, parseFloat($('qfQtyKg').value) || 0);
        const cost = Math.max(0, parseFloat($('qfCost').value) || 0);
        const cy = (db.cycles || []).find(c => c.id === cycleId);
        if (!cy) return;

        if (!Array.isArray(db.feedings)) db.feedings = [];
        db.feedings.push({
          id: 'FD' + Date.now(),
          date: getToday(app),
          cycleId: cy.id,
          period,
          feedCategory,
          feedType,
          qtyKg,
          cost,
          note: 'บันทึกด่วนจากแดชบอร์ด',
          recordedBy: (db.currentUser && db.currentUser.name) || 'ผู้ใช้งาน'
        });

        if (db.feedInventory && db.feedInventory.initialized) {
          if (feedCategory === 'อาหารหัวปลา') {
            db.feedInventory.fishHeadKg = Math.max(0, Math.round(((Number(db.feedInventory.fishHeadKg) || 0) - qtyKg) * 100) / 100);
          } else {
            db.feedInventory.regularKg = Math.max(0, Math.round(((Number(db.feedInventory.regularKg) || 0) - qtyKg) * 100) / 100);
          }
          db.feedInventory.updatedAt = new Date().toISOString();
        }

        hideModal('quickFeedModal');
        app.saveAndRefresh('ให้อาหาร', `ให้อาหารมื้อ${period} ${qtyKg} กก.`);
        if (app.showToast) app.showToast(`บันทึกให้อาหารมื้อ${period} (${qtyKg} กก.) เรียบร้อย`, 'success');
      }
    });
  }

  // ==================== SECTIONS RENDERERS ====================
  function renderSyncAndQuickActions(app) {
    const el = $('dashSyncBar');
    if (!el) return;
    const sync = getSyncInfo(app);
    const canFinance = app.canViewFinance ? app.canViewFinance() : true;

    const statusBadge = sync.online
      ? (sync.pending
        ? `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-heading font-semibold"><span class="w-2 h-2 rounded-full bg-amber-500"></span>รอซิงก์ ${sync.queueCount || ''}</span>`
        : `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-heading font-semibold"><span class="w-2 h-2 rounded-full bg-emerald-500"></span>ออนไลน์ • ซิงก์ล่าสุด: ${esc(app, sync.timeText)}</span>`)
      : `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 text-xs font-heading font-semibold"><span class="w-2 h-2 rounded-full bg-rose-500"></span>ออฟไลน์ • บันทึกในเครื่อง</span>`;

    el.innerHTML = `
      <div class="bg-white rounded-2xl p-3.5 sm:p-4 shadow-card border border-emerald-900/10 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">${statusBadge}</div>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" data-dash-sync="true" class="min-h-[40px] px-3.5 py-2 rounded-xl bg-farm-tint hover:bg-emerald-100 text-farm-dark text-xs font-heading font-semibold inline-flex items-center gap-1.5 transition-colors">
              <span>🔄</span><span>ดึงข้อมูลล่าสุด / ซิงก์</span>
            </button>
            <button type="button" data-dash-copy-line="true" class="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-heading font-semibold inline-flex items-center gap-1.5 transition-colors">
              <span>📋</span><span>คัดลอกสรุปส่ง LINE</span>
            </button>
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          <button type="button" data-dash-action="feeding" class="min-h-[44px] px-3.5 py-2 rounded-xl btn-farm text-white text-xs sm:text-sm font-heading font-semibold inline-flex items-center gap-1.5 shadow-sm">
            <span>🍽️</span><span>ให้อาหาร</span>
          </button>
          <button type="button" data-dash-action="mortality" class="min-h-[44px] px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-heading font-semibold inline-flex items-center gap-1.5 shadow-sm">
            <span>⚠️</span><span>บันทึกปลาตาย</span>
          </button>
          <button type="button" data-dash-action="weigh" class="min-h-[44px] px-3.5 py-2 rounded-xl btn-aqua text-white text-xs sm:text-sm font-heading font-semibold inline-flex items-center gap-1.5 shadow-sm">
            <span>⚖️</span><span>ชั่งน้ำหนัก</span>
          </button>
          <button type="button" data-dash-action="water" class="min-h-[44px] px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-heading font-semibold inline-flex items-center gap-1.5 shadow-sm">
            <span>💧</span><span>ค่าน้ำ</span>
          </button>
          <button type="button" data-dash-action="feed-stock" class="min-h-[44px] px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-heading font-semibold inline-flex items-center gap-1.5 shadow-sm">
            <span>📦</span><span>สต็อกอาหาร</span>
          </button>
          <button type="button" data-dash-action="harvest" class="min-h-[44px] px-3.5 py-2 rounded-xl bg-farm-dark hover:bg-farm-mid text-white text-xs sm:text-sm font-heading font-semibold inline-flex items-center gap-1.5 shadow-sm">
            <span>🐟</span><span>จับขาย</span>
          </button>
          ${canFinance ? `
          <button type="button" data-go-view="pnl" class="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-emerald-900/20 hover:bg-farm-bg text-farm-dark text-xs sm:text-sm font-heading font-semibold inline-flex items-center gap-1.5">
            <span>📊</span><span>รายงานกำไร–ขาดทุน</span>
          </button>` : ''}
        </div>
      </div>
    `;
  }

  function resolveAlertAction(a) {
    const type = a.type || a.kind || '';
    if (type.includes('water')) return { action: 'water', label: 'ตรวจ/แก้น้ำ' };
    if (type.includes('stock') || type.includes('feedStock')) return { action: 'feed-stock', label: 'เติมสต็อก' };
    if (type.includes('mortality')) return { action: 'mortality', label: 'ดู/บันทึกปลาตาย' };
    if (type.includes('weigh')) return { action: 'weigh', label: 'ชั่งน้ำหนัก' };
    if (type.includes('overdue') || type.includes('harvest')) return { action: 'harvest', label: 'วางแผนจับขาย' };
    if (type.includes('unstocked')) return { action: 'stocking', label: 'ปล่อยลูกปลา' };
    return { action: 'feeding', label: 'ให้อาหาร' };
  }

  function renderAlertBanner(app, snapshot) {
    const el = $('dashAlertBanner');
    if (!el) return;
    const alerts = (snapshot && snapshot.alerts) || [];
    if (!alerts.length) {
      el.innerHTML = `
        <div class="rounded-2xl px-4 py-3 bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center justify-between gap-2 text-xs sm:text-sm font-heading font-semibold">
          <span>✅ ทุกบ่อปกติ • ไม่มีรายการแจ้งเตือนเร่งด่วนวันนี้</span>
        </div>
      `;
      return;
    }

    el.innerHTML = `
      <div class="space-y-2">
        ${alerts.slice(0, 5).map(a => {
          const isCrit = a.severity === 'critical';
          const isWarn = a.severity === 'warning';
          const boxCls = isCrit
            ? 'bg-rose-50 border-rose-300 text-rose-900'
            : isWarn
              ? 'bg-amber-50 border-amber-300 text-amber-900'
              : 'bg-sky-50 border-sky-200 text-sky-900';
          const btnCls = isCrit
            ? 'bg-rose-600 hover:bg-rose-700 text-white'
            : isWarn
              ? 'bg-amber-600 hover:bg-amber-700 text-white'
              : 'bg-sky-600 hover:bg-sky-700 text-white';
          const icon = isCrit ? '🚨' : isWarn ? '⚠️' : 'ℹ️';
          const act = resolveAlertAction(a);
          return `
            <div class="rounded-2xl px-4 py-3 border ${boxCls} flex flex-wrap items-center justify-between gap-2.5">
              <div class="min-w-0 flex-1">
                <div class="font-heading font-bold text-xs sm:text-sm">${icon} ${esc(app, a.title || a.message)}</div>
                ${a.title && a.message ? `<div class="text-xs opacity-90 mt-0.5">${esc(app, a.message)}</div>` : ''}
              </div>
              <button type="button" data-dash-action="${esc(app, act.action)}" data-cycle-id="${esc(app, a.cycleId || '')}" class="min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-heading font-semibold ${btnCls} shrink-0 transition-colors">
                ${esc(app, a.actionLabel || act.label)}
              </button>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderTodayOps(app, snapshot) {
    const el = $('dashTodayOps');
    if (!el) return;
    const tf = snapshot.todayFeeding || { rows: [], activeCount: 0, fedAnyCount: 0, totalTodayKg: 0, totalRecommendedKg: 0, progressPct: 0 };
    const fs = snapshot.feedStock || { initialized: false, totalKg: 0, bagSizeKg: 20, daysRemaining: null, isLow: false };
    const bagSize = Math.max(1, Number(fs.bagSizeKg) || 20);

    const stockBadge = fs.initialized
      ? `<span class="px-2.5 py-1 rounded-full text-xs font-heading font-semibold ${fs.isLow ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'}">สต็อกคงเหลือ ${fmtNum(app, fs.totalKg, 1)} กก. (~${fmtNum(app, Math.floor(fs.totalKg / bagSize))} กระสอบ)${fs.daysRemaining != null ? ` • ใช้ได้อีก ${fmtNum(app, fs.daysRemaining, 1)} วัน` : ''}</span>`
      : `<span class="px-2.5 py-1 rounded-full text-xs font-heading font-semibold bg-slate-100 text-slate-700">ยังไม่ตั้งค่าสต็อกอาหาร</span>`;

    const rowsHtml = tf.rows.length
      ? tf.rows.map(r => {
          const meals = ['เช้า', 'กลางวัน', 'เย็น'].map(period => {
            const fedKg = Number((r.todayMeals && r.todayMeals[period]) || 0);
            if (fedKg > 0) {
              return `<button type="button" data-dash-meal="${period}" data-cycle-id="${esc(app, r.cycleId)}" class="min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-heading font-semibold hover:bg-emerald-200 transition-colors">✓ ${period} (${fmtNum(app, fedKg, 1)} กก.)</button>`;
            }
            return `<button type="button" data-dash-meal="${period}" data-cycle-id="${esc(app, r.cycleId)}" class="min-h-[40px] px-3 py-1.5 rounded-xl bg-white text-farm-dark border border-emerald-900/20 text-xs font-heading font-semibold hover:bg-farm-tint transition-colors">+ ${period}</button>`;
          }).join('');

          return `
            <div class="p-3 rounded-2xl bg-farm-bg border border-emerald-900/10 flex flex-col md:flex-row md:items-center justify-between gap-2.5">
              <div class="min-w-0">
                <div class="font-heading font-bold text-sm text-farm-dark truncate">${esc(app, r.pondCode)} ${esc(app, r.pondName)} <span class="text-xs font-normal text-slate-600">(${esc(app, r.cycleName)})</span></div>
                <div class="text-xs text-slate-600 mt-0.5">วันนี้ให้แล้ว <strong>${fmtNum(app, r.todayFedKg, 1)}</strong> กก. / เป้า 3% BW: <strong>${fmtNum(app, r.recommendedFeedKg, 1)}</strong> กก.</div>
              </div>
              <div class="flex flex-wrap gap-1.5 shrink-0">${meals}</div>
            </div>
          `;
        }).join('')
      : '<div class="text-xs text-slate-600 py-2">ยังไม่มีบ่อที่กำลังเลี้ยงสำหรับเช็กลิสต์ให้อาหารวันนี้</div>';

    el.innerHTML = `
      <div class="bg-white rounded-2xl p-4 sm:p-5 shadow-card border border-emerald-900/10 space-y-3.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="font-heading font-bold text-base text-farm-dark">เช็กลิสต์ให้อาหารวันนี้ (เช้า • กลางวัน • เย็น)</h3>
            <p class="text-xs text-slate-600">ให้อาหารแล้ว ${tf.fedAnyCount}/${tf.activeCount} บ่อ • รวม ${fmtNum(app, tf.totalTodayKg, 1)} / ${fmtNum(app, tf.totalRecommendedKg, 1)} กก. (${tf.progressPct}%)</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            ${stockBadge}
            <button type="button" data-dash-action="feed-stock" class="min-h-[40px] px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-heading font-semibold transition-colors">จัดการสต็อก</button>
          </div>
        </div>
        <div class="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
          <div class="h-full rounded-full bg-farm-aqua transition-all" style="width:${Math.min(100, tf.progressPct || 0)}%"></div>
        </div>
        <div class="space-y-2">${rowsHtml}</div>
      </div>
    `;
  }

  function renderScopeBar(app) {
    const el = $('dashScopeBar');
    if (!el) return;
    const scopes = [
      { id: 'active', label: 'กำลังเลี้ยง' },
      { id: 'closed', label: 'ปิดรอบแล้ว' },
      { id: 'all', label: 'ทั้งหมด' }
    ];
    el.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="text-xs font-heading font-semibold text-slate-700">ขอบเขตข้อมูล KPI & กราฟการเงิน:</div>
        <div class="inline-flex rounded-xl bg-white p-1 border border-emerald-900/15 shadow-xs">
          ${scopes.map(s => {
            const active = state.scope === s.id;
            return `<button type="button" data-dash-scope="${s.id}" class="min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-heading font-semibold transition-colors ${active ? 'bg-farm-dark text-white shadow-xs' : 'text-slate-700 hover:bg-farm-bg'}">${s.label}</button>`;
          }).join('')}
        </div>
      </div>
    `;
  }

  function renderKpis(app, snapshot) {
    const el = $('dashboardKpiGrid');
    if (!el) return;
    const db = app.getDb();
    const canFinance = app.canViewFinance ? app.canViewFinance() : true;
    const t = snapshot.totals;
    const totalPonds = (db.ponds || []).length;
    const activePonds = (db.ponds || []).filter(p => p.status === 'กำลังเลี้ยง').length;
    const restingPonds = (db.ponds || []).filter(p => p.status === 'พักบ่อ').length;
    const emptyPonds = Math.max(0, totalPonds - activePonds - restingPonds);

    const kpis = [
      {
        label: 'บ่อทั้งหมด / กำลังเลี้ยง',
        val: `${totalPonds} / ${activePonds} บ่อ`,
        sub: `พักบ่อ ${restingPonds} • ว่าง ${emptyPonds} บ่อ (กดเพื่อจัดการ)`,
        icon: 'waves',
        color: 'bg-farm-dark text-white',
        goView: 'ponds'
      },
      {
        label: state.scope === 'closed' ? 'ผลผลิตที่จับขายแล้ว' : 'ปลาคงเหลือในขอบเขต',
        val: state.scope === 'closed' ? `${fmtNum(app, t.totalHarvestWeightKg, 1)} กก.` : `${fmtNum(app, t.remainingFish)} ตัว`,
        sub: `ปล่อย ${fmtNum(app, t.initialFish)} • ตาย ${fmtNum(app, t.deadFish)}`,
        icon: 'fish',
        color: 'bg-farm-aqua text-white',
        goView: 'farming-summary'
      },
      {
        label: 'อาหารที่ใช้สะสม',
        val: `${fmtNum(app, t.totalFeedKg, 1)} กก.`,
        sub: `FCR ${t.farmFcr != null ? t.farmFcr.toFixed(2) : '-'} • เฉลี่ย ${fmtNum(app, t.weightedAvgWeightG)} กรัม/ตัว`,
        icon: 'utensils',
        color: 'bg-emerald-600 text-white',
        goView: 'feeding'
      },
      canFinance
        ? {
            label: 'กำไรสุทธิ',
            val: fmtTHB(app, t.netProfit),
            sub: `รับ ${fmtTHB(app, t.totalRevenue)} • ทุน ${fmtTHB(app, t.totalCost)}${t.farmBreakEvenPerKg != null ? ` • คุ้มทุน ฿${t.farmBreakEvenPerKg.toFixed(1)}/กก.` : ''}`,
            icon: 'trending-up',
            color: t.netProfit >= 0 ? 'bg-teal-600 text-white' : 'bg-rose-600 text-white',
            goView: 'pnl'
          }
        : {
            label: 'น้ำหนักเฉลี่ยถ่วงน้ำหนัก',
            val: `${fmtNum(app, t.weightedAvgWeightG)} กรัม/ตัว`,
            sub: t.weighedCount > 0 ? `จาก ${t.weighedCount} รอบที่สุ่มชั่งแล้ว` : 'ยังไม่มีข้อมูลสุ่มชั่ง',
            icon: 'ruler',
            color: 'bg-cyan-600 text-white',
            goView: null
          }
    ];

    el.innerHTML = kpis.map(k => `
      <div ${k.goView ? `data-go-view="${k.goView}"` : ''} class="${k.goView ? 'card-hover cursor-pointer' : ''} bg-white rounded-2xl p-4 sm:p-5 shadow-card border border-emerald-900/10">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <div class="text-xs text-slate-600 font-medium truncate">${esc(app, k.label)}</div>
            <div class="font-heading font-bold text-lg sm:text-2xl text-farm-dark mt-1 truncate">${esc(app, k.val)}</div>
          </div>
          <div class="w-10 h-10 rounded-xl ${k.color} flex items-center justify-center shrink-0 shadow-sm">
            <i data-lucide="${k.icon}" class="w-5 h-5"></i>
          </div>
        </div>
        <div class="text-xs text-slate-600 mt-2.5 truncate">${esc(app, k.sub)}</div>
      </div>
    `).join('');
  }

  function renderPondCards(app, snapshot) {
    const el = $('dashboardPondCards');
    if (!el) return;
    const canFinance = app.canViewFinance ? app.canViewFinance() : true;
    const allowManage = app.canManagePonds ? app.canManagePonds() : false;
    const list = snapshot.cycles || [];

    if (!list.length) {
      el.innerHTML = `
        <div class="col-span-full text-center py-8 px-4 rounded-2xl bg-farm-bg border border-dashed border-emerald-900/20 space-y-3">
          <div class="text-sm font-heading font-semibold text-farm-dark">ไม่พบบ่อปลาในขอบเขตที่เลือก</div>
          <p class="text-xs text-slate-600">เพิ่มบ่อใหม่หรือสลับขอบเขตเป็น "ทั้งหมด" เพื่อดูประวัติรอบที่ผ่านมา</p>
          ${allowManage ? `<button type="button" data-go-view="ponds" class="min-h-[44px] px-4 py-2 rounded-xl btn-farm text-white text-xs font-heading font-semibold">ไปที่หน้าจัดการบ่อ</button>` : ''}
        </div>
      `;
      return;
    }

    el.innerHTML = list.map(m => {
      const age = m.ageInfo || { monthsDecimal: '0.0', monthsText: '0 วัน', ageDays: 0, progressPct: 0, isOverdue: false, overdueDays120: 0, daysRemaining120: 120, stage: { label: 'ระยะอนุบาล', cls: 'bg-sky-100 text-sky-800', barCls: 'bg-farm-aqua' } };
      const survText = m.survivalRate == null ? 'รอปล่อยปลา' : `${m.survivalRate.toFixed(1)}%`;
      const weightText = m.avgWeightG > 0 ? `${fmtNum(app, m.avgWeightG)} กรัม/ตัว` : 'ยังไม่ชั่ง';
      const adgText = m.adgGPerDay != null ? `${m.adgGPerDay.toFixed(1)} ก./วัน` : '-';
      const fcrText = m.fcr != null ? m.fcr.toFixed(2) : '-';
      const densText = m.densityFishPerSqm != null ? `${m.densityFishPerSqm.toFixed(1)} ตัว/ตร.ม.` : '-';

      const weighBadge = m.isWeighOverdue
        ? `<span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">ชั่งเกิน ${m.daysSinceLastWeigh} วัน</span>`
        : (m.latestWeighDate
          ? `<span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">ชั่ง ${m.daysSinceLastWeigh} วันก่อน</span>`
          : `<span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">ยังไม่เคยชั่ง</span>`);

      let waterBadge = '<span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">ยังไม่ตรวจน้ำ</span>';
      if (m.latestWater && global.BerehIntel && global.BerehIntel.evaluateWaterLog) {
        const wEv = global.BerehIntel.evaluateWaterLog(m.latestWater);
        waterBadge = `<span class="px-2 py-0.5 rounded-full text-xs font-semibold ${wEv.badgeCls}">น้ำ: ${esc(app, wEv.label)} (DO ${esc(app, m.latestWater.doMgL)})</span>`;
      }

      const countdownText = age.isOverdue
        ? `เกินเป้า ${age.overdueDays120} วัน`
        : `เหลือ ${age.daysRemaining120} วันถึง 4 เดือน`;

      return `
        <div class="p-4 rounded-2xl bg-farm-bg border border-emerald-900/15 space-y-3">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <div class="flex items-center flex-wrap gap-1.5">
                <span class="px-2 py-0.5 rounded-md bg-farm-dark text-white text-xs font-heading font-bold">${esc(app, m.pond.code)}</span>
                <span class="font-heading font-bold text-sm text-farm-dark truncate">${esc(app, m.pond.name)}</span>
              </div>
              <div class="text-xs text-slate-600 mt-1">${esc(app, m.pond.type || 'บ่อดิน')}${m.sizeSqm ? ` • ${fmtNum(app, m.sizeSqm)} ตร.ม.` : ''}</div>
            </div>
            <span class="text-xs font-heading font-semibold text-farm-aqua shrink-0">${esc(app, m.cycle.name)}</span>
          </div>

          <div class="p-2.5 rounded-xl bg-white border border-emerald-900/10 space-y-1.5">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <span class="text-xs font-heading font-semibold text-farm-dark">อายุ ${esc(app, age.monthsDecimal)} เดือน <span class="text-slate-600 font-normal">/ เป้า 4 เดือน</span></span>
              <span class="px-2 py-0.5 rounded-full text-xs font-heading font-semibold ${age.stage.cls}">${esc(app, age.stage.label)}</span>
            </div>
            <div class="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
              <div class="h-full rounded-full ${age.stage.barCls}" style="width:${age.progressPct}%"></div>
            </div>
            <div class="flex items-center justify-between text-xs text-slate-600">
              <span>${esc(app, age.monthsText)} (${age.ageDays} วัน)</span>
              <span class="font-heading font-semibold ${age.isOverdue ? 'text-rose-700' : 'text-farm-dark'}">${esc(app, countdownText)}</span>
            </div>
          </div>

          <div class="grid grid-cols-3 gap-2 text-center">
            <div class="bg-white rounded-xl p-2 border border-emerald-900/5">
              <div class="text-xs text-slate-600">คงเหลือ</div>
              <div class="font-heading font-bold text-xs sm:text-sm text-farm-dark">${fmtNum(app, m.remainingFish)}</div>
            </div>
            <div class="bg-white rounded-xl p-2 border border-emerald-900/5">
              <div class="text-xs text-slate-600">อัตรารอด</div>
              <div class="font-heading font-bold text-xs sm:text-sm text-emerald-700">${esc(app, survText)}</div>
            </div>
            <div class="bg-white rounded-xl p-2 border border-emerald-900/5">
              <div class="text-xs text-slate-600">เฉลี่ย/ตัว</div>
              <div class="font-heading font-bold text-xs sm:text-sm text-farm-aqua">${esc(app, weightText)}</div>
            </div>
          </div>

          <div class="grid grid-cols-3 gap-2 text-center text-xs">
            <div class="bg-white/80 rounded-lg p-1.5">
              <span class="text-slate-600">ADG:</span> <strong class="text-farm-dark">${esc(app, adgText)}</strong>
            </div>
            <div class="bg-white/80 rounded-lg p-1.5">
              <span class="text-slate-600">FCR:</span> <strong class="text-farm-dark">${esc(app, fcrText)}</strong>
            </div>
            <div class="bg-white/80 rounded-lg p-1.5 truncate">
              <span class="text-slate-600">หนาแน่น:</span> <strong class="text-farm-dark">${esc(app, densText)}</strong>
            </div>
          </div>

          <div class="flex flex-wrap gap-1.5">${weighBadge}${waterBadge}</div>

          <div class="flex flex-wrap items-center justify-between gap-1 text-xs text-slate-700">
            <span>มวลชีวภาพ: <strong class="text-farm-dark">${fmtNum(app, m.estBiomassKg, 1)} กก.</strong></span>
            ${canFinance ? `<span>ทุนสะสม: <strong class="text-farm-dark">${fmtTHB(app, m.totalCost)}</strong> (อาหาร ${Math.round(m.feedCostPct || 0)}%)</span>` : ''}
          </div>
          ${canFinance && m.breakEvenPerKg != null ? `<div class="text-xs text-slate-700">จุดคุ้มทุน: <strong class="text-farm-dark">฿${m.breakEvenPerKg.toFixed(1)}/กก.</strong></div>` : ''}

          ${m.cycle.status === 'active' ? `
          <div class="flex flex-wrap gap-1.5 pt-1">
            <button type="button" data-dash-action="feeding" data-cycle-id="${esc(app, m.cycle.id)}" class="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-white border border-emerald-900/15 text-xs font-heading font-semibold text-farm-dark hover:bg-farm-tint">🍽️ ให้อาหาร</button>
            <button type="button" data-dash-action="mortality" data-cycle-id="${esc(app, m.cycle.id)}" class="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-white border border-rose-200 text-xs font-heading font-semibold text-rose-700 hover:bg-rose-50">⚠️ ปลาตาย</button>
            <button type="button" data-dash-action="weigh" data-cycle-id="${esc(app, m.cycle.id)}" class="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-white border border-sky-200 text-xs font-heading font-semibold text-sky-800 hover:bg-sky-50">⚖️ ชั่งปลา</button>
            <button type="button" data-dash-action="water" data-cycle-id="${esc(app, m.cycle.id)}" class="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-white border border-cyan-200 text-xs font-heading font-semibold text-cyan-800 hover:bg-cyan-50">💧 ค่าน้ำ</button>
            <button type="button" data-dash-drill="farming-summary" data-pond-id="${esc(app, m.pond.id)}" class="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-heading font-semibold text-slate-700 hover:bg-slate-50">📋 ดูสรุปบ่อ</button>
          </div>` : ''}

          ${allowManage ? `
          <div class="flex items-center justify-end gap-2 pt-2 border-t border-emerald-900/10">
            <button type="button" data-edit-pond="${esc(app, m.pond.id)}" class="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-heading font-semibold bg-amber-100 text-amber-900 hover:bg-amber-200 transition-colors">✏️ แก้ไขบ่อ</button>
            <button type="button" data-delete-pond="${esc(app, m.pond.id)}" class="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-heading font-semibold bg-rose-100 text-rose-800 hover:bg-rose-200 transition-colors">🗑️ ลบบ่อ</button>
          </div>` : ''}
        </div>
      `;
    }).join('');
  }

  // ==================== CHARTS (IN-PLACE) ====================
  function upsertChart(key, canvas, config) {
    if (typeof global.Chart === 'undefined' || !canvas) return;
    const existing = _charts[key];
    if (existing && existing.canvas === canvas && existing.config.type === config.type) {
      existing.data.labels = config.data.labels;
      existing.data.datasets = config.data.datasets;
      existing.options = config.options;
      existing.update('none');
      return;
    }
    if (existing) existing.destroy();
    _charts[key] = new global.Chart(canvas.getContext('2d'), config);
  }

  function renderFinanceCharts(app, snapshot) {
    const wrap = $('dashFinanceChartsWrap');
    const canFinance = app.canViewFinance ? app.canViewFinance() : true;
    if (wrap) wrap.classList.toggle('hidden', !canFinance);
    if (!canFinance) return;

    const c1 = $('dashCostRevChart');
    if (c1) {
      const cycles = snapshot.cycles || [];
      const labels = cycles.length ? cycles.map(m => `${m.pond.code} (${m.cycle.name})`) : ['ไม่มีข้อมูล'];
      const costData = cycles.length ? cycles.map(m => Math.round(m.totalCost)) : [0];
      const revData = cycles.length ? cycles.map(m => Math.round(m.totalRevenue)) : [0];
      const profData = cycles.length ? cycles.map(m => Math.round(m.netProfit)) : [0];

      upsertChart('costRev', c1, {
        type: 'bar',
        data: {
          labels,
          datasets: [
            { label: 'ต้นทุนรวม (บาท)', data: costData, backgroundColor: '#174D3B', borderRadius: 6 },
            { label: 'รายได้ขายปลา (บาท)', data: revData, backgroundColor: '#168AAD', borderRadius: 6 },
            { label: 'กำไรสุทธิ (บาท)', data: profData, backgroundColor: '#10b981', borderRadius: 6 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'top', labels: { font: { family: 'Sarabun', size: 12 } } },
            tooltip: {
              callbacks: {
                label: (ctx) => `${ctx.dataset.label}: ${fmtTHB(app, ctx.parsed.y)}`
              }
            }
          },
          scales: {
            y: {
              ticks: {
                callback: v => {
                  const num = Number(v) || 0;
                  if (Math.abs(num) >= 1000) return '฿' + (num / 1000).toLocaleString('th-TH', { maximumFractionDigits: 1 }) + 'k';
                  return '฿' + num.toLocaleString('th-TH');
                }
              }
            }
          }
        }
      });
    }

    const c2 = $('dashCostPieChart');
    const legendEl = $('dashCostPieLegend');
    if (c2) {
      const t = snapshot.totals || {};
      const items = [
        { label: 'อาหารทั่วไป', value: t.regularFeedCost || 0, color: PIE_COLORS[0] },
        { label: 'อาหารหัวปลา', value: t.fishHeadFeedCost || 0, color: PIE_COLORS[1] },
        { label: 'ค่าลูกปลา', value: t.fingerlingCost || 0, color: PIE_COLORS[2] },
        { label: 'ค่ายา/เฉพาะบ่อ', value: t.medicineAndPondCost || 0, color: PIE_COLORS[3] },
        { label: 'ส่วนกลางจัดสรร', value: t.allocatedSharedCost || 0, color: PIE_COLORS[4] }
      ];
      const total = items.reduce((s, i) => s + i.value, 0);

      if (total <= 0) {
        c2.classList.add('hidden');
        if (legendEl) {
          legendEl.innerHTML = '<div class="text-xs text-slate-600 text-center py-4">ยังไม่มีรายการต้นทุนในขอบเขตนี้</div>';
        }
      } else {
        c2.classList.remove('hidden');
        upsertChart('pie', c2, {
          type: 'doughnut',
          data: {
            labels: items.map(i => i.label),
            datasets: [{
              data: items.map(i => Math.round(i.value)),
              backgroundColor: PIE_COLORS,
              borderWidth: 0
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '62%',
            plugins: {
              legend: { display: false },
              tooltip: {
                callbacks: {
                  label: (ctx) => {
                    const val = Number(ctx.parsed) || 0;
                    const pct = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';
                    return `${ctx.label}: ${fmtTHB(app, val)} (${pct}%)`;
                  }
                }
              }
            }
          }
        });
        if (legendEl) {
          legendEl.innerHTML = items.map(i => {
            const pct = ((i.value / total) * 100).toFixed(1);
            return `
              <div class="flex items-center justify-between gap-2 text-xs py-1">
                <span class="inline-flex items-center gap-1.5 text-slate-700 truncate">
                  <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${i.color}"></span>
                  <span class="truncate">${esc(app, i.label)}</span>
                </span>
                <span class="font-heading font-semibold text-farm-dark shrink-0">${fmtTHB(app, i.value)} (${pct}%)</span>
              </div>
            `;
          }).join('');
        }
      }
    }
  }

  function ensureGrowthModeToggle() {
    const sel = $('dashGrowthPondSelect');
    if (!sel || !sel.parentElement) return;
    let bar = $('dashGrowthModeToggle');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'dashGrowthModeToggle';
      bar.className = 'inline-flex rounded-xl bg-farm-bg p-1 border border-emerald-900/15';
      sel.parentElement.insertBefore(bar, sel);
    }
    bar.innerHTML = `
      <button type="button" data-dash-growth-mode="all" class="min-h-[36px] px-3 py-1 rounded-lg text-xs font-heading font-semibold transition-colors ${state.growthMode === 'all' ? 'bg-farm-dark text-white' : 'text-slate-700'}">เทียบทุกบ่อที่กำลังเลี้ยง</button>
      <button type="button" data-dash-growth-mode="single" class="min-h-[36px] px-3 py-1 rounded-lg text-xs font-heading font-semibold transition-colors ${state.growthMode === 'single' ? 'bg-farm-dark text-white' : 'text-slate-700'}">รายบ่อ</button>
    `;
    sel.classList.toggle('hidden', state.growthMode !== 'single');
  }

  function renderGrowthChartSection(app, snapshot) {
    ensureGrowthModeToggle();
    const c3 = $('dashGrowthChart');
    const emptyEl = $('dashGrowthEmptyState');
    const sel = $('dashGrowthPondSelect');
    if (!c3) return;

    const activeCycles = (snapshot && snapshot.activeCycles) || [];
    let labels = [];
    let datasets = [];

    if (state.growthMode === 'single') {
      const selId = sel ? sel.value : '';
      const m = activeCycles.find(x => x.cycle.id === selId) || activeCycles[0];
      const weighings = m && m.weighings ? m.weighings : [];
      if (!m || !weighings.length) {
        c3.classList.add('hidden');
        if (emptyEl) {
          emptyEl.classList.remove('hidden');
          emptyEl.innerHTML = '<span>ยังไม่มีข้อมูลสุ่มชั่งน้ำหนักสำหรับบ่อนี้ — กด <strong>⚖️ ชั่งน้ำหนัก</strong> เพื่อเริ่มติดตามการเจริญเติบโต</span>';
        }
        return;
      }
      labels = weighings.map(w => w.date);
      datasets = [
        {
          label: `${m.pond.code} (${m.cycle.name})`,
          data: weighings.map(w => w.avgWeightG),
          borderColor: '#168AAD',
          backgroundColor: 'rgba(22, 138, 173, 0.15)',
          borderWidth: 3,
          fill: true,
          tension: 0.35,
          pointRadius: 5,
          pointBackgroundColor: '#174D3B'
        }
      ];
    } else {
      const weighedCycles = activeCycles.filter(m => m.weighings && m.weighings.length > 0);
      if (!weighedCycles.length) {
        c3.classList.add('hidden');
        if (emptyEl) {
          emptyEl.classList.remove('hidden');
          emptyEl.innerHTML = '<span>ยังไม่มีข้อมูลสุ่มชั่งน้ำหนักในบ่อที่กำลังเลี้ยง — กด <strong>⚖️ ชั่งน้ำหนัก</strong> เพื่อเริ่มติดตามกราฟ</span>';
        }
        return;
      }
      const dateSet = new Set();
      weighedCycles.forEach(m => m.weighings.forEach(w => dateSet.add(w.date)));
      labels = Array.from(dateSet).sort();
      datasets = weighedCycles.map((m, idx) => {
        const byDate = new Map(m.weighings.map(w => [w.date, w.avgWeightG]));
        const color = GROWTH_PALETTE[idx % GROWTH_PALETTE.length];
        return {
          label: `${m.pond.code} ${m.pond.name}`,
          data: labels.map(d => (byDate.has(d) ? byDate.get(d) : null)),
          borderColor: color,
          backgroundColor: color,
          borderWidth: 2.5,
          spanGaps: true,
          tension: 0.3,
          pointRadius: 4
        };
      });
    }

    // Add 300g target market weight benchmark line
    datasets.push({
      label: 'เป้าหมายจับขาย (300 กรัม/ตัว)',
      data: labels.map(() => 300),
      borderColor: '#e11d48',
      borderDash: [6, 6],
      borderWidth: 2,
      pointRadius: 0,
      fill: false
    });

    c3.classList.remove('hidden');
    if (emptyEl) emptyEl.classList.add('hidden');

    upsertChart('growth', c3, {
      type: 'line',
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top', labels: { font: { family: 'Sarabun', size: 12 } } }
        },
        scales: {
          y: {
            beginAtZero: true,
            title: { display: true, text: 'กรัม / ตัว' }
          }
        }
      }
    });
  }

  function renderHarvestSimulator(app, snapshot) {
    const el = $('dashHarvestSimCard');
    if (!el) return;
    const canFinance = app.canViewFinance ? app.canViewFinance() : true;
    el.classList.toggle('hidden', !canFinance);
    if (!canFinance || !snapshot) return;

    const sim = (global.BerehIntel && typeof global.BerehIntel.simulateHarvest === 'function')
      ? global.BerehIntel.simulateHarvest(snapshot, { pricePerKg: state.simPrice, extraDays: state.simDays })
      : null;

    if (!sim) {
      el.innerHTML = '';
      return;
    }

    const presets = [48, 52, 55, 60];
    const deltaCls = sim.profitDelta >= 0 ? 'text-emerald-700' : 'text-rose-700';

    el.innerHTML = `
      <div class="bg-white rounded-2xl p-4 sm:p-5 shadow-card border border-emerald-900/10 space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 class="font-heading font-bold text-base text-farm-dark">จำลองราคาขาย & จังหวะจับปลา (Owner)</h3>
            <p class="text-xs text-slate-600">เปรียบเทียบกำไรสุทธิหากจับขายวันนี้ กับเลี้ยงต่ออีก ${state.simDays} วัน</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <label for="dashSimPriceInput" class="text-xs font-heading font-semibold text-slate-700">ราคา (฿/กก.):</label>
            <input id="dashSimPriceInput" type="number" min="1" step="1" value="${state.simPrice}" class="w-20 min-h-[38px] px-2.5 py-1 rounded-lg border border-emerald-900/20 text-sm font-heading font-bold text-farm-dark" />
            ${presets.map(p => `<button type="button" data-sim-price="${p}" class="min-h-[38px] px-2.5 py-1 rounded-lg text-xs font-heading font-semibold ${state.simPrice === p ? 'bg-farm-dark text-white' : 'bg-farm-bg text-farm-dark border border-emerald-900/15'}">${p}</button>`).join('')}
            <div class="inline-flex rounded-lg bg-farm-bg p-0.5 border border-emerald-900/15">
              <button type="button" data-sim-days="14" class="min-h-[36px] px-2.5 py-1 rounded-md text-xs font-heading font-semibold ${state.simDays === 14 ? 'bg-farm-aqua text-white' : 'text-slate-700'}">+14 วัน</button>
              <button type="button" data-sim-days="30" class="min-h-[36px] px-2.5 py-1 rounded-md text-xs font-heading font-semibold ${state.simDays === 30 ? 'bg-farm-aqua text-white' : 'text-slate-700'}">+30 วัน</button>
            </div>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div class="p-3.5 rounded-xl bg-farm-bg border border-emerald-900/10">
            <div class="text-xs text-slate-600">จับขายตอนนี้ (${fmtNum(app, sim.nowBiomassKg, 1)} กก.)</div>
            <div class="font-heading font-bold text-lg text-farm-dark mt-1">กำไร ${fmtTHB(app, sim.nowProfit)}</div>
            <div class="text-xs text-slate-600 mt-0.5">รายได้คาดการณ์ ${fmtTHB(app, sim.nowRevenue)}</div>
          </div>
          <div class="p-3.5 rounded-xl bg-farm-bg border border-emerald-900/10">
            <div class="text-xs text-slate-600">เลี้ยงต่อ +${state.simDays} วัน (${fmtNum(app, sim.projBiomassKg, 1)} กก.)</div>
            <div class="font-heading font-bold text-lg text-farm-aqua mt-1">กำไร ${fmtTHB(app, sim.projProfit)}</div>
            <div class="text-xs text-slate-600 mt-0.5">อาหารเพิ่ม ${fmtNum(app, sim.extraFeedKg, 1)} กก. (${fmtTHB(app, sim.extraFeedCost)})</div>
          </div>
          <div class="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
            <div class="text-xs text-slate-700">ส่วนต่างกำไรสุทธิ</div>
            <div class="font-heading font-bold text-lg ${deltaCls} mt-1">${sim.profitDelta >= 0 ? '+' : ''}${fmtTHB(app, sim.profitDelta)}</div>
            <div class="text-xs text-slate-700 mt-0.5">${sim.profitDelta >= 0 ? 'คุ้มค่าในการขุนต่อ' : 'ควรพิจารณาทยอยจับขาย'}</div>
          </div>
        </div>
      </div>
    `;
  }

  // ==================== PUBLIC API ====================
  function render(app) {
    if (!app) app = global.berehApp;
    if (!app || !global.BerehIntel) return;

    state.lastApp = app;
    ensureModalsMounted();
    bindGlobalEvents();

    const db = app.getDb();
    const snapshot = global.BerehIntel.computeFarmSnapshot(db, {
      scope: state.scope,
      today: getToday(app)
    });
    state.lastSnapshot = snapshot;

    const heroSub = $('dashHeroSubtitle');
    if (heroSub) {
      const at = snapshot.activeTotals;
      const activeCount = (snapshot.activeCycles || []).length;
      const totalPonds = (db.ponds || []).length;
      heroSub.textContent = `บ่อที่กำลังเลี้ยง ${activeCount} จาก ${totalPonds} บ่อ • ปลาคงเหลือ ${fmtNum(app, at.remainingFish)} ตัว • อาหารสะสมรอบนี้ ${fmtNum(app, at.totalFeedKg, 1)} กก.`;
    }

    renderSyncAndQuickActions(app);
    renderAlertBanner(app, snapshot);
    renderTodayOps(app, snapshot);
    renderScopeBar(app);
    renderKpis(app, snapshot);
    renderPondCards(app, snapshot);
    renderHarvestSimulator(app, snapshot);

    const viewEl = $('view-dashboard');
    const isHidden = viewEl && viewEl.classList.contains('hidden');
    if (!isHidden) {
      renderFinanceCharts(app, snapshot);
      renderGrowthChartSection(app, snapshot);
    }

    if (global.lucide && viewEl) {
      global.lucide.createIcons({ nodes: [viewEl] });
    }
  }

  function onGrowthPondChange(app) {
    if (!app) app = global.berehApp || state.lastApp;
    if (!app || !global.BerehIntel) return;
    const viewEl = $('view-dashboard');
    if (viewEl && viewEl.classList.contains('hidden')) return;
    const db = app.getDb();
    const snapshot = state.lastSnapshot || global.BerehIntel.computeFarmSnapshot(db, { scope: state.scope, today: getToday(app) });
    renderGrowthChartSection(app, snapshot);
  }

  const BerehDashboard = {
    render,
    onGrowthPondChange,
    _charts
  };

  global.BerehDashboard = BerehDashboard;
})(typeof window !== 'undefined' ? window : globalThis);
