/**
 * Creates or updates a staff user in Supabase.
 *
 * Usage:
 *   node utils/seedStaff.js <username> <password> [role]
 *
 * Role defaults to "staff" if omitted. Valid values: staff, coach
 */

import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import { supabase } from "../config/supabase.js";

dotenv.config();

const username = process.argv[2];
const password = process.argv[3];
const role = process.argv[4] || "staff";

const VALID_ROLES = ["staff", "coach"];

if (!username || !password) {
  console.error("Usage: node utils/seedStaff.js <username> <password> [role]");
  process.exit(1);
}

if (!VALID_ROLES.includes(role)) {
  console.error(`Invalid role '${role}'. Must be one of: ${VALID_ROLES.join(", ")}`);
  process.exit(1);
}

const hashedPassword = await bcrypt.hash(password, 10);

const { error } = await supabase.from("staff_users").upsert(
  {
    username,
    password: hashedPassword,
    role,
  },
  { onConflict: "username" }
);

if (error) {
  console.error("Error creating staff user:", error.message);
  process.exit(1);
}

console.log(`User '${username}' saved with role '${role}'.`);
process.exit(0);
