const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store"
};

const DATA_KEY = "catfish_state";

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: JSON_HEADERS });
}

export async function onRequestGet(context) {
  const { env } = context;
  try {
    if (!env.DB) {
      return jsonResponse({ error: "ไม่พบการเชื่อมต่อฐานข้อมูล (env.DB is undefined)" }, 500);
    }

    const row = await env.DB.prepare("SELECT data_value FROM farm_data WHERE data_key = ?")
      .bind(DATA_KEY)
      .first();

    if (!row || !row.data_value) {
      return jsonResponse(null);
    }

    // ตรวจสอบว่าข้อมูลที่ดึงออกมาเป็น JSON ที่ถูกต้อง
    try {
      JSON.parse(row.data_value);
      return new Response(row.data_value, { headers: JSON_HEADERS });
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

    const normalizedJson = JSON.stringify(parsed);

    await env.DB.prepare(
      "INSERT INTO farm_data (data_key, data_value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(data_key) DO UPDATE SET data_value = excluded.data_value, updated_at = CURRENT_TIMESTAMP"
    )
      .bind(DATA_KEY, normalizedJson)
      .run();

    return jsonResponse({ success: true });
  } catch (err) {
    return jsonResponse({ error: "Database Error: " + err.message }, 500);
  }
}
