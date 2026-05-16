import { Router, type IRouter } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../lib/healdb";

const router: IRouter = Router();

router.post("/tracking/session", async (req, res): Promise<void> => {
  const { patientName } = req.body;
  if (!patientName) {
    res.status(400).json({ error: "Patient name is required." });
    return;
  }

  const id = uuidv4().substring(0, 8).toUpperCase();
  try {
    const { error: sessionErr } = await db
      .from("tracking_sessions")
      .insert({ id, patient_name: patientName, status: "Landed" });
    if (sessionErr) throw sessionErr;

    const { error: eventErr } = await db
      .from("tracking_events")
      .insert({ session_id: id, status: "Landed" });
    if (eventErr) throw eventErr;

    req.log.info({ id, patientName }, "Tracking session created");
    res.json({ success: true, sessionId: id });
  } catch (err) {
    req.log.error({ err }, "Error creating tracking session");
    res.status(500).json({ error: "Failed to create tracking session." });
  }
});

router.get("/tracking/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params["id"]) ? req.params["id"][0] : req.params["id"];
  const id = raw?.toUpperCase();

  try {
    const { data: session, error: sessionErr } = await db
      .from("tracking_sessions")
      .select("*")
      .eq("id", id)
      .single();

    if (sessionErr || !session) {
      res.status(404).json({ error: "Tracking session not found." });
      return;
    }

    const { data: events, error: eventsErr } = await db
      .from("tracking_events")
      .select("status, created_at")
      .eq("session_id", id)
      .order("id", { ascending: true });

    if (eventsErr) throw eventsErr;

    res.json({ success: true, session, events: events ?? [] });
  } catch (err) {
    req.log.error({ err }, "Error fetching tracking session");
    res.status(500).json({ error: "Failed to fetch tracking data." });
  }
});

export default router;
