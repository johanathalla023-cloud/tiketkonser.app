import "../env.js";
import bcrypt from "bcryptjs";
import { pool } from "../db.js";

const name = process.env.BOOTSTRAP_ADMIN_NAME?.trim();
const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;

if (!name || !email || !password || password.length < 12) {
  throw new Error(
    "Set BOOTSTRAP_ADMIN_NAME, BOOTSTRAP_ADMIN_EMAIL, and BOOTSTRAP_ADMIN_PASSWORD (12+ characters) before running.",
  );
}

try {
  const hash = await bcrypt.hash(password, 12);
  await pool.execute("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'super_admin')", [
    name,
    email,
    hash,
  ]);
  console.log(`Super Admin ${email} berhasil dibuat.`);
} finally {
  await pool.end();
}
