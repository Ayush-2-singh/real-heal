import { createClient } from "@supabase/supabase-js";
import { logger } from "./logger";

const SUPABASE_URL = process.env["SUPABASE_URL"];
const SUPABASE_ANON_KEY = process.env["SUPABASE_ANON_KEY"];

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error("SUPABASE_URL and SUPABASE_ANON_KEY environment variables are required.");
}

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

logger.info({ url: SUPABASE_URL }, "Supabase client initialized");

export default supabase;
