const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store"
};

const DATA_KEY = "catfish_state";

function jsonResponse(payload, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...JSON_HEADERS, ...extraHeaders }
  });
}

function makeRevision() {
  let suffix = "";
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      suffix = crypto.randomUUID().slice(0, 8);
    } else if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
      const bytes = new Uint8Array(4);
      crypto.getRandomValues(bytes);
      suffix = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    }
  } catch {
    suffix = "";
  }
  if (!suffix) {
    suffix = Math.random().toString(16).slice(2, 10);
  }
  return `${new Date().toISOString()}#${suffix}`;
}

function safeParseJson(text) {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function conflictResponse(existingRow) {
  const updatedAt = (existingRow && existingRow.updated_at) ? String(existingRow.updated_at) : "";
  const cloudData = existingRow ? safeParseJson(existingRow.data_value) : null;
  return jsonResponse(
    {
      error: "ข้อมูลบนคลาวด์มีการอัปเดตจากเครื่องอื่น",
      updatedAt,
      cloudData
    },
    409,
    { "X-Farm-Updated-At": updatedAt }
  );
}

export async function onRequestGet(context) {
  const { env } = context;
  try {
    if (!env.DB) {
      return jsonResponse({ error: "ไม่พบการเชื่อมต่อฐานข้อมูล (env.DB is undefined)" }, 500);
    }

    const row = await env.DB.prepare("SELECT data_value, updated_at FROM farm_data WHERE data_key = ?")
      .bind(DATA_KEY)
      .first();

    if (!row || !row.data_value) {
      return jsonResponse(null, 200, { "X-Farm-Updated-At": "" });
    }

    const updatedAt = row.updated_at ? String(row.updated_at) : "";

    // ตรวจสอบว่าข้อมูลที่ดึงออกมาเป็น JSON ที่ถูกต้อง
    try {
      JSON.parse(row.data_value);
      return new Response(row.data_value, {
        headers: { ...JSON_HEADERS, "X-Farm-Updated-At": updatedAt }
      });
    } catch {
      return jsonResponse({ error: "Stored farm data is corrupted JSON" }, 500);
    }
  } catch (err) {
    return jsonResponse({ error: "Database Error: " + err.message }, 500);
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    if (!env.DB) {
      return jsonResponse({ error: "ไม่พบการเชื่อมต่อฐานข้อมูล (env.DB is undefined)" }, 500);
    }

    const bodyText = await request.text();
    if (!bodyText || !bodyText.trim()) {
      return jsonResponse({ error: "ข้อมูลที่ส่งมาว่างเปล่า" }, 400);
    }

    let parsed;
    try {
      parsed = JSON.parse(bodyText);
    } catch {
      return jsonResponse({ error: "รูปแบบข้อมูลไม่ถูกต้อง (Invalid JSON)" }, 400);
    }

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonResponse({ error: "ข้อมูลฟาร์มต้องเป็น JSON Object เท่านั้น" }, 400);
    }

    // ลบธงภายในฝั่ง client เพื่อไม่ให้บันทึกค้างไว้ใน D1
    if ("_isSeedData" in parsed) {
      delete parsed._isSeedData;
    }

    const syncClient = (request.headers.get("X-Sync-Client") || "").trim();
    const baseUpdatedAt = (request.headers.get("X-Base-Updated-At") || "").trim();
    const forceOverwrite = request.headers.get("X-Force-Overwrite") === "true";
    const enforceVersion = !forceOverwrite && (syncClient === "v2" || baseUpdatedAt !== "");

    const normalizedJson = JSON.stringify(parsed);
    const nextRevision = makeRevision();

    if (enforceVersion) {
      const existing = await env.DB.prepare("SELECT data_value, updated_at FROM farm_data WHERE data_key = ?")
        .bind(DATA_KEY)
        .first();

      if (existing && existing.data_value) {
        const currentUpdatedAt = existing.updated_at ? String(existing.updated_at) : "";
        if (currentUpdatedAt !== baseUpdatedAt) {
          return conflictResponse(existing);
        }

        // Atomic compare-and-swap เพื่อกัน 2 เครื่องบันทึกพร้อมกันในเสี้ยววินาทีเดียวกัน
        const updateRes = await env.DB.prepare(
          "UPDATE farm_data SET data_value = ?, updated_at = ? WHERE data_key = ? AND COALESCE(updated_at, '') = ?"
        )
          .bind(normalizedJson, nextRevision, DATA_KEY, currentUpdatedAt)
          .run();

        const changed = updateRes && updateRes.meta && typeof updateRes.meta.changes === "number"
          ? updateRes.meta.changes
          : 1;

        if (changed === 0) {
          const latest = await env.DB.prepare("SELECT data_value, updated_at FROM farm_data WHERE data_key = ?")
            .bind(DATA_KEY)
            .first();
          return conflictResponse(latest);
        }

        return jsonResponse(
          { success: true, updatedAt: nextRevision },
          200,
          { "X-Farm-Updated-At": nextRevision }
        );
      }

      // กรณีฐานข้อมูลยังว่าง (เขียนครั้งแรก): ใช้ INSERT ... ON CONFLICT DO NOTHING เพื่อกัน race
      const insertRes = await env.DB.prepare(
        "INSERT INTO farm_data (data_key, data_value, updated_at) VALUES (?, ?, ?) ON CONFLICT(data_key) DO NOTHING"
      )
        .bind(DATA_KEY, normalizedJson, nextRevision)
        .run();

      const inserted = insertRes && insertRes.meta && typeof insertRes.meta.changes === "number"
        ? insertRes.meta.changes
        : 1;

      if (inserted === 0) {
        const latest = await env.DB.prepare("SELECT data_value, updated_at FROM farm_data WHERE data_key = ?")
          .bind(DATA_KEY)
          .first();
        return conflictResponse(latest);
      }

      return jsonResponse(
        { success: true, updatedAt: nextRevision },
        200,
        { "X-Farm-Updated-At": nextRevision }
      );
    }

    // กรณี forceOverwrite หรือ client รุ่นเก่าที่ยังไม่ส่ง X-Sync-Client
    await env.DB.prepare(
      "INSERT INTO farm_data (data_key, data_value, updated_at) VALUES (?, ?, ?) ON CONFLICT(data_key) DO UPDATE SET data_value = excluded.data_value, updated_at = excluded.updated_at"
    )
      .bind(DATA_KEY, normalizedJson, nextRevision)
      .run();

    return jsonResponse(
      { success: true, updatedAt: nextRevision },
      200,
      { "X-Farm-Updated-At": nextRevision }
    );
  } catch (err) {
    return jsonResponse({ error: "Database Error: " + err.message }, 500);
  }
}
