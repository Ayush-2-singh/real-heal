import { Router, type IRouter } from "express";
import db from "../lib/healdb";

const router: IRouter = Router();

router.post("/payment/confirm", async (req, res): Promise<void> => {
  const { consultation_id, utr, amount } = req.body;
  if (!utr || String(utr).trim().length < 6) {
    res.status(400).json({ success: false, error: "Please enter a valid UTR / transaction ID (min 6 characters)." });
    return;
  }
  try {
    const utrClean = String(utr).trim().toUpperCase();
    const note = `UPI Payment UTR: ${utrClean} | Amount: ₹${amount ?? 999} | Confirmed: ${new Date().toISOString()}`;
    if (consultation_id) {
      const { error } = await db
        .from("consultations")
        .update({ notes: note })
        .eq("id", consultation_id);
      if (error) throw error;
    }
    req.log.info({ consultation_id, utr: utrClean }, "UPI payment UTR recorded");
    res.json({ success: true, message: "Payment confirmed! Your priority slot is locked." });
  } catch (err) {
    req.log.error({ err }, "Payment confirm error");
    res.status(500).json({ success: false, error: "Could not record payment. Please contact support." });
  }
});

export default router;
