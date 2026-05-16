import { Router, type IRouter } from "express";
import db from "../lib/healdb";

const router: IRouter = Router();

router.post("/consult", async (req, res): Promise<void> => {
  const { name, email, phone, country, treatment, condition, travel_date, budget, notes } = req.body;

  if (!name || !email) {
    res.status(400).json({ success: false, error: "Name and email are required." });
    return;
  }

  try {
    const { data, error } = await db
      .from("consultations")
      .insert({
        name,
        email,
        phone: phone || null,
        country: country || null,
        treatment: treatment || null,
        condition: condition || null,
        travel_date: travel_date || null,
        budget: budget || null,
        notes: notes || null,
      })
      .select("id")
      .single();

    if (error) throw error;

    req.log.info({ id: data.id, name, email, treatment }, "Consultation submitted");
    res.json({ success: true, id: data.id, message: "Thank you! We will contact you within 24 hours." });
  } catch (err) {
    req.log.error({ err }, "Error saving consultation");
    res.status(500).json({ success: false, error: "Failed to save your request. Please try again." });
  }
});

export default router;
