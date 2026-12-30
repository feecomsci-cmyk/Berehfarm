const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store"
};

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: JSON_HEADERS });
}

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqual(a, b) {
  const enc = new TextEncoder();
  const ab = enc.encode(String(a));
  const bb = enc.encode(String(b));
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) {
    diff |= ab[i] ^ bb[i];
  }
  return diff === 0;
}

async function sha256Hex(input) {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return bytesToHex(new Uint8Array(hashBuffer));
}

async function hashPassword(password, saltHex) {
  const salt = saltHex || bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
  const digest = await sha256Hex(`${salt}:${password}`);
  return `sha256$${salt}$${digest}`;
}

async function verifyPassword(plainPassword, storedPassword) {
  const stored = String(storedPassword || "");
  if (stored.startsWith("sha256$")) {
    const parts = stored.split("$");
    if (parts.length !== 3) return { ok: false, needsUpgrade: false };
    const [, salt, expectedHash] = parts;
    if (!salt || !expectedHash) return { ok: false, needsUpgrade: false };
    const computedHash = await sha256Hex(`${salt}:${plainPassword}`);
    return { ok: timingSafeEqual(computedHash, expectedHash), needsUpgrade: false };
  }

  // รองรับบัญชีเก่าที่ยังเก็บเป็น plaintext และอัปเกรดเป็น hash อัตโนมัติเมื่อล็อกอินสำเร็จ
  const ok = timingSafeEqual(stored, plainPassword);
  return { ok, needsUpgrade: ok };
}

export async function onRequestPost(context) {
  const { request, env } = context;

  // 1. ตรวจสอบการเชื่อมต่อฐานข้อมูล D1
  if (!env.DB) {
    return jsonResponse(
      { error: "ไม่พบการเชื่อมต่อฐานข้อมูล (env.DB is undefined) กรุณาตรวจสอบ D1 Binding ชื่อ DB ในหน้า Cloudflare Pages" },
      500
    );
  }

  // 2. ตรวจสอบความถูกต้องของ JSON ที่ส่งเข้ามา
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "รูปแบบข้อมูลคำขอ (JSON) ไม่ถูกต้อง" }, 400);
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return jsonResponse({ error: "รูปแบบข้อมูลคำขอไม่ถูกต้อง" }, 400);
  }

  const action = typeof body.action === "string" ? body.action.trim() : "";
  const fullname = typeof body.fullname === "string" ? body.fullname.trim() : "";
  const role = typeof body.role === "string" ? body.role.trim() : "";
  const username = typeof body.username === "string" ? body.username.trim() : "";
  const password = typeof body.password === "string" ? body.password.trim() : "";

  try {
    // 3. กรณีสมัครสมาชิก (สร้างบัญชีใหม่)
    if (action === "register") {
      if (!fullname || !role || !username || !password) {
        return jsonResponse({ error: "กรุณากรอกข้อมูลให้ครบทุกช่อง (ชื่อ-นามสกุล, ตำแหน่ง, ชื่อผู้ใช้ และรหัสผ่าน)" }, 400);
      }
      if (password.length < 4) {
        return jsonResponse({ error: "รหัสผ่านต้องมีอย่างน้อย 4 ตัวอักษร" }, 400);
      }

      const existing = await env.DB.prepare("SELECT id FROM users WHERE username = ?")
        .bind(username)
        .first();

      if (existing) {
        return jsonResponse({ error: "ชื่อผู้ใช้ (Username) นี้มีคนใช้แล้ว" }, 400);
      }

      const passwordHash = await hashPassword(password);

      await env.DB.prepare(
        "INSERT INTO users (fullname, role, username, password) VALUES (?, ?, ?, ?)"
      )
        .bind(fullname, role, username, passwordHash)
        .run();

      return jsonResponse({ success: true, user: { fullname, role, username } });
    }

    // 4. กรณีเข้าสู่ระบบ (Login)
    if (action === "login") {
      if (!username || !password) {
        return jsonResponse({ error: "กรุณากรอกชื่อผู้ใช้และรหัสผ่านให้ครบถ้วน" }, 400);
      }

      const user = await env.DB.prepare(
        "SELECT id, fullname, role, username, password FROM users WHERE username = ?"
      )
        .bind(username)
        .first();

      if (!user) {
        return jsonResponse(
          { error: `ไม่พบชื่อผู้ใช้ "${username}" ในฐานข้อมูล (กรุณากดแท็บ 'สร้างบัญชีใหม่' เพื่อสมัครก่อน)` },
          401
        );
      }

      const check = await verifyPassword(password, user.password);
      if (!check.ok) {
        return jsonResponse({ error: "รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง" }, 401);
      }

      // อัปเกรดรหัสผ่านเก่าที่เป็น plaintext ให้เป็น SHA-256 + salt ทันที
      if (check.needsUpgrade) {
        const upgradedHash = await hashPassword(password);
        await env.DB.prepare("UPDATE users SET password = ? WHERE id = ?")
          .bind(upgradedHash, user.id)
          .run();
      }

      return jsonResponse({
        success: true,
        user: { fullname: user.fullname, role: user.role, username: user.username }
      });
    }

    return jsonResponse({ error: "Invalid action" }, 400);
  } catch (err) {
    if (String(err.message || "").includes("UNIQUE constraint failed")) {
      return jsonResponse({ error: "ชื่อผู้ใช้ (Username) นี้มีคนใช้แล้ว" }, 400);
    }
    return jsonResponse({ error: "Database Error: " + err.message }, 500);
  }
}
