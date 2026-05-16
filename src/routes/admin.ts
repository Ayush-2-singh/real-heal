import { Router, type IRouter } from "express";
import jwt from "jsonwebtoken";
import db from "../lib/healdb";

const router: IRouter = Router();
const JWT_SECRET = process.env["SESSION_SECRET"] ?? "healdotindia-admin-secret-2026";
const ADMIN_USER = "admin";
const ADMIN_PASS = "admin123";

function requireAuth(req: any, res: any, next: any): void {
  const auth = req.headers["authorization"] as string | undefined;
  if (!auth || !auth.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const token = auth.slice(7);
    jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}

router.post("/admin/login", async (req, res): Promise<void> => {
  const { username, password } = req.body;
  if (username === ADMIN_USER && password === ADMIN_PASS) {
    const token = jwt.sign({ role: "admin" }, JWT_SECRET, { expiresIn: "8h" });
    req.log.info({ username }, "Admin login successful");
    res.json({ success: true, token });
  } else {
    req.log.warn({ username }, "Admin login failed");
    res.status(401).json({ success: false, error: "Invalid credentials" });
  }
});

router.get("/admin/consultations", requireAuth, async (_req, res): Promise<void> => {
  const { data: rows, error } = await db
    .from("consultations")
    .select("*")
    .order("id", { ascending: false });

  if (error) {
    res.status(500).json({ error: "Failed to fetch consultations." });
    return;
  }
  res.json({ success: true, data: rows ?? [] });
});

router.patch("/admin/consultations/:id", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params["id"]) ? req.params["id"][0] : req.params["id"];
  const id = parseInt(raw ?? "0", 10);
  const { status } = req.body;
  const allowed = ["New", "Contacted", "Consultation Booked"];
  if (!allowed.includes(status)) {
    res.status(400).json({ error: "Invalid status" });
    return;
  }

  const { data, error } = await db
    .from("consultations")
    .update({ status })
    .eq("id", id)
    .select("id")
    .single();

  if (error || !data) {
    res.status(404).json({ error: "Consultation not found" });
    return;
  }
  res.json({ success: true });
});

router.get("/admin/export", async (req: any, res: any): Promise<void> => {
  const queryToken = req.query["token"] as string | undefined;
  if (!queryToken) { res.status(401).json({ error: "Unauthorized" }); return; }
  try { jwt.verify(queryToken, JWT_SECRET); } catch { res.status(401).json({ error: "Invalid token" }); return; }

  const { data: rows, error } = await db
    .from("consultations")
    .select("*")
    .order("id", { ascending: false });

  if (error) { res.status(500).json({ error: "Failed to export." }); return; }

  const headers = ["id","name","email","phone","country","treatment","condition","travel_date","budget","status","created_at"];
  const csv = [
    headers.join(","),
    ...(rows ?? []).map((r: any) => headers.map(h => `"${(r[h] ?? "").toString().replace(/"/g, '""')}"`).join(","))
  ].join("\n");
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", "attachment; filename=consultations.csv");
  res.send(csv);
});

export default router;
