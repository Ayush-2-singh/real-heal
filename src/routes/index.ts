import { Router, type IRouter } from "express";
import healthRouter from "./health";
import consultRouter from "./consult";
import aiRouter from "./ai";
import trackingRouter from "./tracking";
import adminRouter from "./admin";
import paymentRouter from "./payment";

const router: IRouter = Router();

router.use(healthRouter);
router.use(consultRouter);
router.use(aiRouter);
router.use(trackingRouter);
router.use(adminRouter);
router.use(paymentRouter);

export default router;
