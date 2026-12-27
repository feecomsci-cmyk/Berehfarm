export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const body = await request.json();
    const action = (body.action || "").trim();
    const fullname = (body.fullname || "").trim();
    const role = (body.role || "").trim();
    const username = (body.username || "").trim();
    const password = (body.password || "").trim();

    // 1. ตรวจสอบว่าเชื่อมต่อฐานข้อมูล DB หรือยัง
    if (!env.DB) {
      return new Response(JSON.stringify({ 
        error: "ไม่พบการเชื่อมต่อฐานข้อมูล (env.DB is undefined) กรุณาเช็กไฟล์ wrangler.jsonc หรือหน้า Bindings" 
      }), {
        status: 500,
        headers: { "Content-Type": "application/json" }
      });
    }

    // 2. กรณีสมัครสมาชิก (สร้างบัญชีใหม่)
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

    // 3. กรณีเข้าสู่ระบบ (Login)
    if (action === "login") {
      const user = await env.DB.prepare(
        "SELECT fullname, role, username, password FROM users WHERE username = ?"
      )
        .bind(username)
        .first();

      if (!user) {
        return new Response(JSON.stringify({ 
          error: `ไม่พบชื่อผู้ใช้ "${username}" ในฐานข้อมูล (กรุณากดแท็บ 'สร้างบัญชีใหม่' เพื่อสมัครก่อน)` 
        }), {
          status: 401,
          headers: { "Content-Type": "application/json" }
        });
      }

      if (String(user.password) !== String(password)) {
        return new Response(JSON.stringify({ 
          error: "รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง" 
        }), {
          status: 401,
          headers: { "Content-Type": "application/json" }
        });
      }

      return new Response(
        JSON.stringify({ 
          success: true, 
          user: { fullname: user.fullname, role: user.role, username: user.username } 
        }),
        { headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response(JSON.stringify({ error: "Invalid action" }), { status: 400 });
  } catch (err) {
    return new Response(JSON.stringify({ error: "Database Error: " + err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}
