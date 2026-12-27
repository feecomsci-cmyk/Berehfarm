export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const body = await request.json();
    const { action, fullname, role, username, password } = body;

    if (!env.DB) {
      return new Response(JSON.stringify({ error: "ยังไม่ได้เชื่อมต่อฐานข้อมูล DB" }), {
        status: 500,
        headers: { "Content-Type": "application/json" }
      });
    }

    // กรณีสมัครสมาชิก (สร้างบัญชีใหม่)
    if (action === "register") {
      const existing = await env.DB.prepare("SELECT id FROM users WHERE username = ?")
        .bind(username)
        .first();

      if (existing) {
        return new Response(JSON.stringify({ error: "ชื่อผู้ใช้ (Username) นี้มีคนใช้แล้ว" }), {
          status: 400,
          headers: { "Content-Type": "application/json" }
        });
      }

      await env.DB.prepare(
        "INSERT INTO users (fullname, role, username, password) VALUES (?, ?, ?, ?)"
      )
        .bind(fullname, role, username, password)
        .run();

      return new Response(
        JSON.stringify({ success: true, user: { fullname, role, username } }),
        { headers: { "Content-Type": "application/json" } }
      );
    }

    // กรณีเข้าสู่ระบบ (Login)
    if (action === "login") {
      const user = await env.DB.prepare(
        "SELECT fullname, role, username FROM users WHERE username = ? AND password = ?"
      )
        .bind(username, password)
        .first();

      if (!user) {
        return new Response(JSON.stringify({ error: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" }), {
          status: 401,
          headers: { "Content-Type": "application/json" }
        });
      }

      return new Response(
        JSON.stringify({ success: true, user }),
        { headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response(JSON.stringify({ error: "Invalid action" }), { status: 400 });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}
