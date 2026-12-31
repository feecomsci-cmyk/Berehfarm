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

    const updatedAt = row.updated_at || "";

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

    const baseUpdatedAt = (request.headers.get("X-Base-Updated-At") || "").trim();
    const forceOverwrite = request.headers.get("X-Force-Overwrite") === "true";

    if (!forceOverwrite && baseUpdatedAt) {
      const existing = await env.DB.prepare("SELECT data_value, updated_at FROM farm_data WHERE data_key = ?")
        .bind(DATA_KEY)
        .first();

      if (existing && existing.updated_at && existing.updated_at !== baseUpdatedAt) {
        let cloudData = null;
        try {
          cloudData = existing.data_value ? JSON.parse(existing.data_value) : null;
        } catch {
          cloudData = null;
        }
        return jsonResponse(
          {
            error: "ข้อมูลบนคลาวด์มีการอัปเดตจากเครื่องอื่น",
            updatedAt: existing.updated_at,
            cloudData
          },
          409,
          { "X-Farm-Updated-At": existing.updated_at }
        );
      }
    }

    const normalizedJson = JSON.stringify(parsed);

    await env.DB.prepare(
      "INSERT INTO farm_data (data_key, data_value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(data_key) DO UPDATE SET data_value = excluded.data_value, updated_at = CURRENT_TIMESTAMP"
    )
      .bind(DATA_KEY, normalizedJson)
      .run();

    const updatedRow = await env.DB.prepare("SELECT updated_at FROM farm_data WHERE data_key = ?")
      .bind(DATA_KEY)
      .first();
    const updatedAt = (updatedRow && updatedRow.updated_at) ? updatedRow.updated_at : "";

    return jsonResponse(
      { success: true, updatedAt },
      200,
      { "X-Farm-Updated-At": updatedAt }
    );
  } catch (err) {
    return jsonResponse({ error: "Database Error: " + err.message }, 500);
  }
}
