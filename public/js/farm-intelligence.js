(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.BerehIntel = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  const THAI_MONTHS_SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const BANGKOK_TZ = 'Asia/Bangkok';

  function toValidDate(input) {
    if (input instanceof Date) {
      return isNaN(input.getTime()) ? null : input;
    }
    if (input == null || input === '') return null;
    const d = new Date(input);
    return isNaN(d.getTime()) ? null : d;
  }

  function todayBangkokISO(now) {
    const d = now === undefined ? new Date() : toValidDate(now);
    const target = d || new Date();
    try {
      const formatted = new Intl.DateTimeFormat('en-CA', {
        timeZone: BANGKOK_TZ,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(target);
      if (/^\d{4}-\d{2}-\d{2}$/.test(formatted)) {
        return formatted;
      }
    } catch (e) {}
    const bkk = new Date(target.getTime() + 7 * 3600000);
    return bkk.toISOString().slice(0, 10);
  }

  function parseUTCDate(isoStr) {
    if (!isoStr) return null;
    const s = String(isoStr).trim().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    const parts = s.split('-').map(Number);
    return Date.UTC(parts[0], parts[1] - 1, parts[2]);
  }

  function daysBetween(startISO, endISO) {
    const s = parseUTCDate(startISO);
    const e = parseUTCDate(endISO);
    if (s == null || e == null) return 0;
    return Math.max(0, Math.round((e - s) / 86400000));
  }

  function formatSyncTimeThai(isoStr) {
    if (!isoStr) return 'ยังไม่มีประวัติซิงก์คลาวด์';
    const d = toValidDate(isoStr);
    if (!d) return 'ยังไม่มีประวัติซิงก์คลาวด์';

    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: BANGKOK_TZ,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).formatToParts(d);

      const map = {};
      parts.forEach(p => {
        if (p.type !== 'literal') map[p.type] = p.value;
      });

      const hour = map.hour === '24' ? '00' : map.hour;
      const minute = map.minute;
      const dateISO = `${map.year}-${map.month}-${map.day}`;
      const today = todayBangkokISO();

      if (dateISO === today) {
        return `วันนี้ ${hour}:${minute} น.`;
      }
      const dayNum = Number(map.day);
      const monthIdx = Number(map.month) - 1;
      const monthShort = THAI_MONTHS_SHORT[monthIdx] || map.month;
      return `${dayNum} ${monthShort} ${hour}:${minute} น.`;
    } catch (e) {
      const bkk = new Date(d.getTime() + 7 * 3600000);
      const hh = String(bkk.getUTCHours()).padStart(2, '0');
      const mm = String(bkk.getUTCMinutes()).padStart(2, '0');
      const dateISO = bkk.toISOString().slice(0, 10);
      if (dateISO === todayBangkokISO()) {
        return `วันนี้ ${hh}:${mm} น.`;
      }
      const dayNum = bkk.getUTCDate();
      const monthShort = THAI_MONTHS_SHORT[bkk.getUTCMonth()] || '';
      return `${dayNum} ${monthShort} ${hh}:${mm} น.`;
    }
  }

  function evaluateWaterLog(log) {
    const issues = [];
    let severity = 0; // 0 = normal, 1 = warning, 2 = critical

    if (log && typeof log === 'object') {
      const doVal = log.doMgL !== '' && log.doMgL != null ? Number(log.doMgL) : null;
      const phVal = log.ph !== '' && log.ph != null ? Number(log.ph) : null;
      const tempVal = log.tempC !== '' && log.tempC != null ? Number(log.tempC) : null;
      const nh3Val = log.ammoniaMgL !== '' && log.ammoniaMgL != null ? Number(log.ammoniaMgL) : null;

      if (doVal != null && isFinite(doVal)) {
        if (doVal < 3.0) {
          severity = Math.max(severity, 2);
          issues.push(`DO ต่ำวิกฤต (${doVal.toFixed(1)} mg/L < 3.0)`);
        } else if (doVal < 4.0) {
          severity = Math.max(severity, 1);
          issues.push(`DO ต่ำกว่าเกณฑ์ (${doVal.toFixed(1)} mg/L < 4.0)`);
        }
      }

      if (nh3Val != null && isFinite(nh3Val)) {
        if (nh3Val >= 0.5) {
          severity = Math.max(severity, 2);
          issues.push(`แอมโมเนียสูงวิกฤต (${nh3Val.toFixed(2)} mg/L >= 0.50)`);
        } else if (nh3Val > 0.25) {
          severity = Math.max(severity, 1);
          issues.push(`แอมโมเนียเกินเกณฑ์ (${nh3Val.toFixed(2)} mg/L > 0.25)`);
        }
      }

      if (phVal != null && isFinite(phVal)) {
        if (phVal < 6.0 || phVal > 9.0) {
          severity = Math.max(severity, 2);
          issues.push(`pH วิกฤต (${phVal.toFixed(1)})`);
        } else if (phVal < 6.5 || phVal > 8.5) {
          severity = Math.max(severity, 1);
          issues.push(`pH นอกช่วง 6.5–8.5 (${phVal.toFixed(1)})`);
        }
      }

      if (tempVal != null && isFinite(tempVal)) {
        if (tempVal < 22 || tempVal > 35) {
          severity = Math.max(severity, 2);
          issues.push(`อุณหภูมิน้ำวิกฤต (${tempVal.toFixed(1)} °C)`);
        } else if (tempVal < 25 || tempVal > 33) {
          severity = Math.max(severity, 1);
          issues.push(`อุณหภูมินอกช่วง 25–33 °C (${tempVal.toFixed(1)} °C)`);
        }
      }
    }

    if (severity === 2) {
      return {
        status: 'critical',
        label: 'คุณภาพน้ำวิกฤต',
        badgeCls: 'bg-rose-100 text-rose-800 border border-rose-200',
        issues
      };
    }
    if (severity === 1) {
      return {
        status: 'warning',
        label: 'เฝ้าระวังคุณภาพน้ำ',
        badgeCls: 'bg-amber-100 text-amber-800',
        issues
      };
    }
    return {
      status: 'normal',
      label: 'น้ำปกติ',
      badgeCls: 'bg-emerald-100 text-emerald-800',
      issues
    };
  }

  function getGrowthStage(ageDays) {
    if (ageDays <= 30) return { label: 'เดือนที่ 1 • ระยะอนุบาล', cls: 'bg-sky-100 text-sky-800', barCls: 'bg-farm-aqua' };
    if (ageDays <= 60) return { label: 'เดือนที่ 2 • ระยะเร่งโต', cls: 'bg-cyan-100 text-cyan-800', barCls: 'bg-farm-aqua' };
    if (ageDays <= 90) return { label: 'เดือนที่ 3 • ระยะขุน', cls: 'bg-emerald-100 text-emerald-800', barCls: 'bg-emerald-500' };
    if (ageDays <= 120) return { label: 'เดือนที่ 4 • พร้อมจับขาย', cls: 'bg-amber-100 text-amber-800', barCls: 'bg-amber-500' };
    return { label: 'ครบกำหนด 4 เดือน+ • ควรจับขาย', cls: 'bg-rose-100 text-rose-700 border border-rose-200', barCls: 'bg-rose-500' };
  }

  function buildAgeInfo(cycle, stockingList, today) {
    let earliestStockDate = '';
    for (let i = 0; i < stockingList.length; i++) {
      const d = stockingList[i] && stockingList[i].date ? String(stockingList[i].date).slice(0, 10) : '';
      if (d && (!earliestStockDate || d < earliestStockDate)) {
        earliestStockDate = d;
      }
    }
    const isStockingStart = Boolean(earliestStockDate);
    const startDate = isStockingStart ? earliestStockDate : (cycle.startDate ? String(cycle.startDate).slice(0, 10) : '');
    const endDateRef = (cycle.status === 'closed' && cycle.endDate) ? String(cycle.endDate).slice(0, 10) : today;
    const ageDays = startDate ? daysBetween(startDate, endDateRef) : 0;
    const safeDays = Math.max(0, Math.round(ageDays));
    const monthsDecimal = (safeDays / 30).toFixed(1);
    const wholeMonths = Math.floor(safeDays / 30);
    const remDays = safeDays % 30;
    let monthsText;
    if (wholeMonths === 0) monthsText = `${remDays} วัน`;
    else if (remDays === 0) monthsText = `${wholeMonths} เดือน`;
    else monthsText = `${wholeMonths} เดือน ${remDays} วัน`;

    const progressPct = Math.min(100, Math.round((safeDays / 120) * 100));
    const daysRemaining120 = Math.max(0, 120 - safeDays);
    const overdueDays120 = Math.max(0, safeDays - 120);
    const isOverdue = safeDays > 120;
    const isHarvestReady = safeDays >= 105 && safeDays <= 120;

    return {
      startDate: startDate || '-',
      isStockingStart,
      ageDays: safeDays,
      monthsDecimal,
      wholeMonths,
      remDays,
      monthsText,
      progressPct,
      daysRemaining120,
      overdueDays120,
      isOverdue,
      isHarvestReady,
      stage: getGrowthStage(safeDays)
    };
  }

  function pushToGroupMap(map, key, item) {
    if (!key) return;
    let arr = map.get(key);
    if (!arr) {
      arr = [];
      map.set(key, arr);
    }
    arr.push(item);
  }

  function aggregateCycleTotals(metricsList) {
    let initialFish = 0;
    let deadFish = 0;
    let harvestedFish = 0;
    let remainingFish = 0;
    let estBiomassKg = 0;
    let totalHarvestWeightKg = 0;
    let totalFeedKg = 0;
    let regularFeedCost = 0;
    let fishHeadFeedCost = 0;
    let fingerlingCost = 0;
    let medicineAndPondCost = 0;
    let allocatedSharedCost = 0;
    let totalCost = 0;
    let totalRevenue = 0;
    let weighedFishSum = 0;
    let weightedWeightSumG = 0;
    let weighedCount = 0;
    let recommendedFeedSumKg = 0;
    let recent7dFeedSumKg = 0;

    for (let i = 0; i < metricsList.length; i++) {
      const m = metricsList[i];
      initialFish += m.initialFish;
      deadFish += m.deadFish;
      harvestedFish += m.harvestedFish;
      remainingFish += m.remainingFish;
      if (m.cycle.status === 'active') {
        estBiomassKg += m.estBiomassKg;
        recommendedFeedSumKg += m.recommendedFeedKg;
        recent7dFeedSumKg += m.recent7dFeedAvgKg;
      }
      totalHarvestWeightKg += m.totalHarvestWeightKg;
      totalFeedKg += m.totalFeedKg;
      regularFeedCost += m.regularFeedCost;
      fishHeadFeedCost += m.fishHeadFeedCost;
      fingerlingCost += m.fingerlingCost;
      medicineAndPondCost += m.medicineCost + m.otherPondCost;
      allocatedSharedCost += m.allocatedSharedCost;
      totalCost += m.totalCost;
      totalRevenue += m.totalRevenue;

      if (m.avgWeightG > 0) {
        weighedCount += 1;
        if (m.remainingFish > 0) {
          weighedFishSum += m.remainingFish;
          weightedWeightSumG += m.remainingFish * m.avgWeightG;
        }
      }
    }

    const overallSurvivalRate = initialFish > 0
      ? Math.max(0, Math.min(100, ((initialFish - deadFish) / initialFish) * 100))
      : null;

    let weightedAvgWeightG = 0;
    if (weighedFishSum > 0) {
      weightedAvgWeightG = Math.round(weightedWeightSumG / weighedFishSum);
    } else if (weighedCount > 0) {
      const weighedItems = metricsList.filter(m => m.avgWeightG > 0);
      weightedAvgWeightG = Math.round(weighedItems.reduce((s, m) => s + m.avgWeightG, 0) / weighedItems.length);
    }

    const feedCost = regularFeedCost + fishHeadFeedCost;
    const nonFeedCost = fingerlingCost + medicineAndPondCost + allocatedSharedCost;
    const totalOutputKg = totalHarvestWeightKg + estBiomassKg;
    const netProfit = totalRevenue - totalCost;
    const farmFcr = totalOutputKg > 0 ? totalFeedKg / totalOutputKg : null;
    const farmBreakEvenPerKg = totalOutputKg > 0 ? totalCost / totalOutputKg : null;
    const dailyFeedBurnKg = recommendedFeedSumKg > 0 ? recommendedFeedSumKg : recent7dFeedSumKg;

    return {
      cycleCount: metricsList.length,
      initialFish,
      deadFish,
      harvestedFish,
      remainingFish,
      overallSurvivalRate,
      weightedAvgWeightG,
      weighedCount,
      estBiomassKg,
      totalHarvestWeightKg,
      totalOutputKg,
      totalFeedKg,
      regularFeedCost,
      fishHeadFeedCost,
      feedCost,
      fingerlingCost,
      medicineAndPondCost,
      allocatedSharedCost,
      nonFeedCost,
      totalCost,
      totalRevenue,
      netProfit,
      farmFcr,
      farmBreakEvenPerKg,
      dailyFeedBurnKg
    };
  }

  function computeFarmSnapshot(db, options) {
    const opts = options || {};
    const scope = opts.scope === 'closed' || opts.scope === 'all' ? opts.scope : 'active';
    const today = opts.today ? String(opts.today).slice(0, 10) : todayBangkokISO();
    const state = db || {};

    const ponds = Array.isArray(state.ponds) ? state.ponds : [];
    const cycles = Array.isArray(state.cycles) ? state.cycles : [];
    const stockings = Array.isArray(state.stockings) ? state.stockings : [];
    const mortalities = Array.isArray(state.mortalities) ? state.mortalities : [];
    const weighings = Array.isArray(state.weighings) ? state.weighings : [];
    const feedings = Array.isArray(state.feedings) ? state.feedings : [];
    const harvests = Array.isArray(state.harvests) ? state.harvests : [];
    const expenses = Array.isArray(state.expenses) ? state.expenses : [];
    const waterLogs = Array.isArray(state.waterLogs) ? state.waterLogs : [];
    const feedInventory = state.feedInventory && typeof state.feedInventory === 'object' ? state.feedInventory : {};

    const pondMap = new Map();
    for (let i = 0; i < ponds.length; i++) {
      if (ponds[i] && ponds[i].id) pondMap.set(ponds[i].id, ponds[i]);
    }

    const stockByCycle = new Map();
    for (let i = 0; i < stockings.length; i++) pushToGroupMap(stockByCycle, stockings[i] && stockings[i].cycleId, stockings[i]);

    const mortByCycle = new Map();
    for (let i = 0; i < mortalities.length; i++) pushToGroupMap(mortByCycle, mortalities[i] && mortalities[i].cycleId, mortalities[i]);

    const weighByCycle = new Map();
    for (let i = 0; i < weighings.length; i++) pushToGroupMap(weighByCycle, weighings[i] && weighings[i].cycleId, weighings[i]);

    const feedByCycle = new Map();
    for (let i = 0; i < feedings.length; i++) pushToGroupMap(feedByCycle, feedings[i] && feedings[i].cycleId, feedings[i]);

    const harvestByCycle = new Map();
    for (let i = 0; i < harvests.length; i++) pushToGroupMap(harvestByCycle, harvests[i] && harvests[i].cycleId, harvests[i]);

    const pondExpByCycle = new Map();
    const sharedAllocByCycle = new Map();
    for (let i = 0; i < expenses.length; i++) {
      const ex = expenses[i];
      if (!ex) continue;
      if (ex.scope === 'pond') {
        pushToGroupMap(pondExpByCycle, ex.cycleId, ex);
      } else if (ex.scope === 'shared' && Array.isArray(ex.allocations)) {
        for (let j = 0; j < ex.allocations.length; j++) {
          const alloc = ex.allocations[j];
          if (alloc && alloc.cycleId) {
            sharedAllocByCycle.set(alloc.cycleId, (sharedAllocByCycle.get(alloc.cycleId) || 0) + Number(alloc.amount || 0));
          }
        }
      }
    }

    const waterByCycle = new Map();
    const waterByPond = new Map();
    for (let i = 0; i < waterLogs.length; i++) {
      const wl = waterLogs[i];
      if (!wl) continue;
      if (wl.cycleId) pushToGroupMap(waterByCycle, wl.cycleId, wl);
      if (wl.pondId) pushToGroupMap(waterByPond, wl.pondId, wl);
    }

    const allMetrics = cycles.map(cy => {
      const pond = pondMap.get(cy.pondId) || { id: cy.pondId, code: '-', name: '-' };
      const stList = stockByCycle.get(cy.id) || [];
      const mtList = mortByCycle.get(cy.id) || [];
      const wgList = (weighByCycle.get(cy.id) || []).slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
      const fdList = feedByCycle.get(cy.id) || [];
      const hvList = harvestByCycle.get(cy.id) || [];
      const pondExps = pondExpByCycle.get(cy.id) || [];

      const initialFish = stList.reduce((s, x) => s + Number(x.qty || 0), 0);
      const deadFish = mtList.reduce((s, x) => s + Number(x.qty || 0), 0);
      const harvestedFish = hvList.reduce((s, x) => s + Number(x.qty || 0), 0);
      const remainingFish = Math.max(0, initialFish - deadFish - harvestedFish);
      const hasStocking = initialFish > 0;
      const survivalRate = hasStocking
        ? Math.max(0, Math.min(100, ((initialFish - deadFish) / initialFish) * 100))
        : null;

      const latestWeigh = wgList.length ? wgList[wgList.length - 1] : null;
      const avgWeightG = latestWeigh ? Number(latestWeigh.avgWeightG || 0) : 0;
      const estBiomassKg = (remainingFish * avgWeightG) / 1000;

      const fingerlingCost = stList.reduce((s, x) => s + Number(x.totalCost || 0), 0);
      let regularFeedKg = 0;
      let regularFeedCost = 0;
      let fishHeadFeedKg = 0;
      let fishHeadFeedCost = 0;
      const todayMeals = { 'เช้า': 0, 'กลางวัน': 0, 'เย็น': 0 };
      let todayFedKg = 0;
      let recent7dFeedKg = 0;

      for (let i = 0; i < fdList.length; i++) {
        const f = fdList[i];
        const qty = Number(f.qtyKg || 0);
        const cost = Number(f.totalCost || 0);
        if (f.feedCategory === 'อาหารหัวปลา') {
          fishHeadFeedKg += qty;
          fishHeadFeedCost += cost;
        } else {
          regularFeedKg += qty;
          regularFeedCost += cost;
        }
        const fDate = f.date ? String(f.date).slice(0, 10) : '';
        if (fDate === today) {
          todayFedKg += qty;
          if (f.period && Object.prototype.hasOwnProperty.call(todayMeals, f.period)) {
            todayMeals[f.period] += qty;
          }
        }
        if (fDate && fDate <= today && daysBetween(fDate, today) <= 6) {
          recent7dFeedKg += qty;
        }
      }

      const medicineCost = pondExps
        .filter(e => e.category === 'ค่ายาและเวชภัณฑ์')
        .reduce((s, x) => s + Number(x.amount || 0), 0);
      const otherPondCost = pondExps
        .filter(e => e.category !== 'ค่ายาและเวชภัณฑ์')
        .reduce((s, x) => s + Number(x.amount || 0), 0);
      const allocatedSharedCost = sharedAllocByCycle.get(cy.id) || 0;

      const totalFeedKg = regularFeedKg + fishHeadFeedKg;
      const feedCost = regularFeedCost + fishHeadFeedCost;
      const nonFeedCost = fingerlingCost + medicineCost + otherPondCost + allocatedSharedCost;
      const totalCost = feedCost + nonFeedCost;
      const feedCostPct = totalCost > 0 ? (feedCost / totalCost) * 100 : 0;

      const totalHarvestWeightKg = hvList.reduce((s, x) => s + Number(x.totalWeightKg || 0), 0);
      const totalRevenue = hvList.reduce((s, x) => s + Number(x.totalRevenue || 0), 0);
      const netProfit = totalRevenue - totalCost;
      const costPerKg = totalHarvestWeightKg > 0
        ? totalCost / totalHarvestWeightKg
        : (estBiomassKg > 0 ? totalCost / estBiomassKg : 0);

      const totalOutputKg = totalHarvestWeightKg + (cy.status === 'active' ? estBiomassKg : 0);
      const fcr = totalOutputKg > 0 ? totalFeedKg / totalOutputKg : null;
      const breakEvenPerKg = totalOutputKg > 0 ? totalCost / totalOutputKg : null;

      const ageInfo = buildAgeInfo(cy, stList, today);

      let adgGPerDay = null;
      if (wgList.length >= 2) {
        const wPrev = wgList[wgList.length - 2];
        const wCurr = wgList[wgList.length - 1];
        const dDiff = daysBetween(wPrev.date, wCurr.date);
        if (dDiff > 0) {
          adgGPerDay = (Number(wCurr.avgWeightG || 0) - Number(wPrev.avgWeightG || 0)) / dDiff;
        }
      }

      const latestWeighDate = latestWeigh && latestWeigh.date ? String(latestWeigh.date).slice(0, 10) : null;
      const daysSinceLastWeigh = latestWeighDate
        ? daysBetween(latestWeighDate, today)
        : (hasStocking ? ageInfo.ageDays : null);
      const isWeighOverdue = cy.status === 'active' && hasStocking && daysSinceLastWeigh != null && daysSinceLastWeigh > 7;

      const sizeSqm = Number(pond.sizeSqm) || 0;
      const densityFishPerSqm = sizeSqm > 0 ? remainingFish / sizeSqm : null;
      const densityKgPerSqm = sizeSqm > 0 ? estBiomassKg / sizeSqm : null;
      const capacityPct = Number(pond.capacity) > 0
        ? Math.min(100, Math.round((remainingFish / Number(pond.capacity)) * 100))
        : null;

      const recommendedFeedKg = (cy.status === 'active' && estBiomassKg > 0) ? estBiomassKg * 0.03 : 0;

      let recentDead7d = 0;
      for (let i = 0; i < mtList.length; i++) {
        const mItem = mtList[i];
        const mDate = mItem.date ? String(mItem.date).slice(0, 10) : '';
        if (mDate && mDate <= today && daysBetween(mDate, today) <= 6) {
          recentDead7d += Number(mItem.qty || 0);
        }
      }
      const recentDeadPct = remainingFish > 0
        ? (recentDead7d / remainingFish) * 100
        : (recentDead7d > 0 ? 100 : 0);
      const hasMortalitySpike = recentDead7d > 0 && (recentDeadPct >= 2 || recentDead7d >= 100);

      const cycleWater = waterByCycle.get(cy.id) || waterByPond.get(cy.pondId) || [];
      let latestWater = null;
      if (cycleWater.length > 0) {
        const sortedWater = cycleWater.slice().sort((a, b) => {
          const dCmp = String(a.date || '').localeCompare(String(b.date || ''));
          if (dCmp !== 0) return dCmp;
          return String(a.time || '').localeCompare(String(b.time || ''));
        });
        const rawLatest = sortedWater[sortedWater.length - 1];
        latestWater = Object.assign({}, rawLatest, { evaluation: evaluateWaterLog(rawLatest) });
      }

      return {
        cycle: cy,
        pond,
        initialFish,
        deadFish,
        harvestedFish,
        remainingFish,
        hasStocking,
        survivalRate,
        avgWeightG,
        estBiomassKg,
        fingerlingCost,
        regularFeedKg,
        regularFeedCost,
        fishHeadFeedKg,
        fishHeadFeedCost,
        totalFeedKg,
        feedCost,
        nonFeedCost,
        feedCostPct,
        medicineCost,
        otherPondCost,
        allocatedSharedCost,
        totalCost,
        totalHarvestWeightKg,
        totalRevenue,
        netProfit,
        costPerKg,
        totalOutputKg,
        fcr,
        breakEvenPerKg,
        weighings: wgList,
        ageInfo,
        adgGPerDay,
        latestWeighDate,
        daysSinceLastWeigh,
        isWeighOverdue,
        sizeSqm,
        densityFishPerSqm,
        densityKgPerSqm,
        capacityPct,
        recommendedFeedKg,
        recent7dFeedAvgKg: recent7dFeedKg / 7,
        todayMeals,
        todayFedKg,
        recentDead7d,
        recentDeadPct,
        hasMortalitySpike,
        latestWater
      };
    });

    const activeMetrics = allMetrics.filter(m => m.cycle.status === 'active');
    const scopedMetrics = scope === 'all'
      ? allMetrics
      : (scope === 'closed' ? allMetrics.filter(m => m.cycle.status === 'closed') : activeMetrics);

    const totals = aggregateCycleTotals(scopedMetrics);
    const activeTotals = aggregateCycleTotals(activeMetrics);

    const todayRows = activeMetrics.map(m => {
      const isFedAny = m.todayFedKg > 0;
      return {
        cycleId: m.cycle.id,
        pondId: m.pond.id,
        pondCode: m.pond.code,
        pondName: m.pond.name,
        cycleName: m.cycle.name,
        hasStocking: m.hasStocking,
        remainingFish: m.remainingFish,
        todayMeals: m.todayMeals,
        todayFedKg: m.todayFedKg,
        recommendedFeedKg: m.recommendedFeedKg,
        isFedAny
      };
    });

    const fedAnyCount = todayRows.filter(r => r.isFedAny).length;
    const unfedPonds = todayRows.filter(r => !r.isFedAny && r.hasStocking);
    const totalTodayKg = todayRows.reduce((s, r) => s + r.todayFedKg, 0);
    const totalRecommendedKg = todayRows.reduce((s, r) => s + r.recommendedFeedKg, 0);
    const progressPct = totalRecommendedKg > 0
      ? Math.min(100, Math.round((totalTodayKg / totalRecommendedKg) * 100))
      : 0;

    const todayFeeding = {
      rows: todayRows,
      activeCount: activeMetrics.length,
      fedAnyCount,
      unfedPonds,
      totalTodayKg,
      totalRecommendedKg,
      progressPct
    };

    const invInitialized = Boolean(
      feedInventory.initialized ||
      feedInventory.regularKg != null ||
      feedInventory.fishHeadKg != null
    );
    const invRegularKg = Number(feedInventory.regularKg) || 0;
    const invFishHeadKg = Number(feedInventory.fishHeadKg) || 0;
    const invTotalKg = invRegularKg + invFishHeadKg;
    const invBagSizeKg = Number(feedInventory.bagSizeKg) || 20;
    const invLowAlertDays = Number(feedInventory.lowAlertDays) || 5;
    const dailyBurnKg = activeTotals.dailyFeedBurnKg;
    const invDaysRemaining = (invInitialized && dailyBurnKg > 0)
      ? Math.floor(invTotalKg / dailyBurnKg)
      : null;
    const invIsLow = invInitialized && invDaysRemaining != null && invDaysRemaining <= invLowAlertDays;

    const feedStock = {
      initialized: invInitialized,
      regularKg: invRegularKg,
      fishHeadKg: invFishHeadKg,
      totalKg: invTotalKg,
      bagSizeKg: invBagSizeKg,
      lowAlertDays: invLowAlertDays,
      dailyBurnKg,
      daysRemaining: invDaysRemaining,
      isLow: invIsLow,
      updatedAt: feedInventory.updatedAt || null
    };

    const alerts = [];

    for (let i = 0; i < activeMetrics.length; i++) {
      const m = activeMetrics[i];
      if (m.latestWater && m.latestWater.evaluation && m.latestWater.evaluation.status !== 'normal') {
        const ev = m.latestWater.evaluation;
        alerts.push({
          id: `water-${m.cycle.id}`,
          severity: ev.status === 'critical' ? 'critical' : 'warning',
          type: 'water',
          pondId: m.pond.id,
          cycleId: m.cycle.id,
          pondCode: m.pond.code,
          title: `${m.pond.code}: ${ev.label}`,
          detail: ev.issues.join(' • ') || 'ตรวจพบค่าคุณภาพน้ำผิดปกติ',
          actionView: 'dashboard',
          actionModal: 'waterQualityModal'
        });
      }

      if (m.hasMortalitySpike) {
        alerts.push({
          id: `mort-${m.cycle.id}`,
          severity: m.recentDeadPct >= 5 ? 'critical' : 'warning',
          type: 'mortality',
          pondId: m.pond.id,
          cycleId: m.cycle.id,
          pondCode: m.pond.code,
          title: `${m.pond.code}: อัตราการตาย 7 วันสูง (${m.recentDead7d} ตัว)`,
          detail: `คิดเป็น ${m.recentDeadPct.toFixed(1)}% ของปลาคงเหลือ ควรตรวจน้ำและสุขภาพปลา`,
          actionView: 'ponds',
          actionModal: 'mortalityModal'
        });
      }

      if (m.ageInfo.isOverdue) {
        alerts.push({
          id: `overdue-${m.cycle.id}`,
          severity: 'warning',
          type: 'harvest_overdue',
          pondId: m.pond.id,
          cycleId: m.cycle.id,
          pondCode: m.pond.code,
          title: `${m.pond.code}: อายุเลี้ยงเกินเป้า 120 วัน (${m.ageInfo.ageDays} วัน)`,
          detail: `เกินกำหนด ${m.ageInfo.overdueDays120} วัน ประมาณน้ำหนักจับ ${m.estBiomassKg.toFixed(1)} กก.`,
          actionView: 'harvest'
        });
      } else if (m.ageInfo.isHarvestReady) {
        alerts.push({
          id: `ready-${m.cycle.id}`,
          severity: 'info',
          type: 'harvest_ready',
          pondId: m.pond.id,
          cycleId: m.cycle.id,
          pondCode: m.pond.code,
          title: `${m.pond.code}: ใกล้ครบกำหนดจับขาย (${m.ageInfo.ageDays}/120 วัน)`,
          detail: `อีก ${m.ageInfo.daysRemaining120} วันครบ 4 เดือน เฉลี่ย ${m.avgWeightG} ก./ตัว`,
          actionView: 'harvest'
        });
      }

      if (m.isWeighOverdue) {
        alerts.push({
          id: `weigh-${m.cycle.id}`,
          severity: 'info',
          type: 'weigh_overdue',
          pondId: m.pond.id,
          cycleId: m.cycle.id,
          pondCode: m.pond.code,
          title: `${m.pond.code}: เกินกำหนดชั่งน้ำหนักทุก 7 วัน`,
          detail: m.latestWeighDate
            ? `ชั่งล่าสุดเมื่อ ${m.daysSinceLastWeigh} วันที่แล้ว (${m.latestWeighDate})`
            : `ปล่อยปลามาแล้ว ${m.daysSinceLastWeigh} วัน ยังไม่เคยสุ่มชั่งน้ำหนัก`,
          actionView: 'ponds',
          actionModal: 'weighModal'
        });
      }

      if (!m.hasStocking) {
        alerts.push({
          id: `unstocked-${m.cycle.id}`,
          severity: 'info',
          type: 'unstocked',
          pondId: m.pond.id,
          cycleId: m.cycle.id,
          pondCode: m.pond.code,
          title: `${m.pond.code}: เปิดรอบแล้วแต่ยังไม่มีบันทึกปล่อยปลา`,
          detail: `รอบ ${m.cycle.name} รอบันทึกการปล่อยลูกปลา`,
          actionView: 'stocking'
        });
      }
    }

    if (feedStock.isLow) {
      alerts.push({
        id: 'feed-stock-low',
        severity: feedStock.daysRemaining <= 2 ? 'critical' : 'warning',
        type: 'feed_stock',
        pondId: null,
        cycleId: null,
        pondCode: 'สต็อกอาหาร',
        title: `สต็อกอาหารใกล้หมด (เหลือใช้ได้ ~${feedStock.daysRemaining} วัน)`,
        detail: `คงเหลือรวม ${feedStock.totalKg.toFixed(1)} กก. (อัตราใช้เฉลี่ย ${feedStock.dailyBurnKg.toFixed(1)} กก./วัน)`,
        actionView: 'dashboard',
        actionModal: 'feedInventoryModal'
      });
    }

    if (unfedPonds.length > 0) {
      alerts.push({
        id: 'unfed-today',
        severity: 'warning',
        type: 'unfed_today',
        pondId: unfedPonds[0].pondId,
        cycleId: unfedPonds[0].cycleId,
        pondCode: unfedPonds.map(p => p.pondCode).join(', '),
        title: `วันนี้ยังไม่ได้บันทึกให้อาหาร ${unfedPonds.length} บ่อ`,
        detail: `บ่อที่ยังไม่บันทึก: ${unfedPonds.map(p => p.pondCode).join(', ')}`,
        actionView: 'feeding'
      });
    }

    const sevRank = { critical: 0, warning: 1, info: 2 };
    alerts.sort((a, b) => (sevRank[a.severity] ?? 9) - (sevRank[b.severity] ?? 9));

    return {
      today,
      scope,
      cycles: scopedMetrics,
      allMetrics,
      activeMetrics,
      totals,
      activeTotals,
      todayFeeding,
      feedStock,
      alerts
    };
  }

  function simulateHarvest(snapshot, params) {
    const p = Object.assign({
      pricePerKg: 52,
      extraDays: 14,
      assumedFcr: 1.45,
      feedPricePerKg: 26,
      defaultAdg: 2.8
    }, params || {});

    const pricePerKg = Number(p.pricePerKg) || 0;
    const extraDays = Math.max(0, Number(p.extraDays) || 0);
    const assumedFcr = Number(p.assumedFcr) || 0;
    const feedPricePerKg = Number(p.feedPricePerKg) || 0;
    const defaultAdg = Number(p.defaultAdg) || 0;

    const activeList = snapshot && Array.isArray(snapshot.activeMetrics)
      ? snapshot.activeMetrics
      : (snapshot && Array.isArray(snapshot.cycles) ? snapshot.cycles.filter(m => m.cycle && m.cycle.status === 'active') : []);

    let nowBiomassKg = 0;
    let nowRevenue = 0;
    let nowCost = 0;
    let projBiomassKg = 0;
    let extraFeedKg = 0;
    let extraFeedCost = 0;
    let projRevenue = 0;
    let projCost = 0;

    const cycles = activeList.map(m => {
      const adg = (m.adgGPerDay != null && m.adgGPerDay > 0) ? m.adgGPerDay : defaultAdg;
      const cNowBiomass = Number(m.estBiomassKg || 0);
      const cNowRev = Number(m.totalRevenue || 0) + cNowBiomass * pricePerKg;
      const cNowCost = Number(m.totalCost || 0);
      const cNowProfit = cNowRev - cNowCost;

      const cExtraWeightKg = (Number(m.remainingFish || 0) * adg * extraDays) / 1000;
      const cProjBiomass = cNowBiomass + cExtraWeightKg;
      const cExtraFeedKg = cExtraWeightKg * assumedFcr;
      const cExtraFeedCost = cExtraFeedKg * feedPricePerKg;
      const cProjRev = Number(m.totalRevenue || 0) + cProjBiomass * pricePerKg;
      const cProjCost = cNowCost + cExtraFeedCost;
      const cProjProfit = cProjRev - cProjCost;
      const cDelta = cProjProfit - cNowProfit;

      nowBiomassKg += cNowBiomass;
      nowRevenue += cNowRev;
      nowCost += cNowCost;
      projBiomassKg += cProjBiomass;
      extraFeedKg += cExtraFeedKg;
      extraFeedCost += cExtraFeedCost;
      projRevenue += cProjRev;
      projCost += cProjCost;

      return {
        cycleId: m.cycle.id,
        pondId: m.pond.id,
        pondCode: m.pond.code,
        cycleName: m.cycle.name,
        adgUsed: adg,
        nowBiomassKg: cNowBiomass,
        nowRevenue: cNowRev,
        nowProfit: cNowProfit,
        projBiomassKg: cProjBiomass,
        extraFeedKg: cExtraFeedKg,
        extraFeedCost: cExtraFeedCost,
        projRevenue: cProjRev,
        projCost: cProjCost,
        projProfit: cProjProfit,
        profitDelta: cDelta
      };
    });

    const nowProfit = nowRevenue - nowCost;
    const projProfit = projRevenue - projCost;
    const profitDelta = projProfit - nowProfit;

    return {
      params: { pricePerKg, extraDays, assumedFcr, feedPricePerKg, defaultAdg },
      nowBiomassKg,
      nowRevenue,
      nowCost,
      nowProfit,
      projBiomassKg,
      extraFeedKg,
      extraFeedCost,
      projRevenue,
      projCost,
      projProfit,
      profitDelta,
      cycles
    };
  }

  return {
    todayBangkokISO,
    daysBetween,
    formatSyncTimeThai,
    evaluateWaterLog,
    getGrowthStage,
    computeFarmSnapshot,
    simulateHarvest
  };
});
