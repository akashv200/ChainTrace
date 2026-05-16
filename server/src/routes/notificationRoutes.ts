import { Router } from "express";
import { listNotificationsHandler, markNotificationReadHandler } from "../controllers/notificationController.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

router.get("/", authenticate, listNotificationsHandler);
router.post("/:id/read", authenticate, markNotificationReadHandler);

export default router;
