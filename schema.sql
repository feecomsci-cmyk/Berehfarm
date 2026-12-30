-- โครงสร้างฐานข้อมูล Cloudflare D1 สำหรับ BerehFarm (CatfishPro)
-- สอดคล้องกับ functions/api/auth.js และ functions/api/data.js

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  fullname TEXT NOT NULL,
  role TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS farm_data (
  data_key TEXT PRIMARY KEY,
  data_value TEXT NOT NULL,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
