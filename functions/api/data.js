export async function onRequestGet(context) {
  const { env } = context;
  try {
    if (!env.DB) {
      return new Response(JSON.stringify({ error: "DB not bound" }), {
        status: 500,
        headers: { "Content-Type": "application/json" }
      });
    }

    const row = await env.DB.prepare("SELECT data_value FROM farm_data WHERE data_key = ?")
      .bind("catfish_state")
      .first();

    return new Response(row ? row.data_value : JSON.stringify(null), {
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    if (!env.DB) {
      return new Response(JSON.stringify({ error: "DB not bound" }), {
        status: 500,
        headers: { "Content-Type": "application/json" }
      });
    }

    const bodyText = await request.text();
    await env.DB.prepare(
      "INSERT INTO farm_data (data_key, data_value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(data_key) DO UPDATE SET data_value = excluded.data_value, updated_at = CURRENT_TIMESTAMP"
    )
      .bind("catfish_state", bodyText)
      .run();

    return new Response(JSON.stringify({ success: true }), {
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}
