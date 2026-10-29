
import { Router, Response, NextFunction } from "express";

import { getAnalytics } from "../controllers/analyticsController";
import { authenticateToken, AuthRequest } from "../middleware/auth";
import { authorizeRole } from "../middleware/authorizeRole";

const router = Router();

router.use(authenticateToken);

const authorizeAnalyticsAccess = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.user) {
    return res.status(403).json({
      success: false,
      message: "You do not have permission to access analytics",
    });
  }

  if (req.user.role === "Admin") {
    return next();
  }

  const department = req.user.department
    ?.trim()
    .toLowerCase()
    .replace(/\s+department$/, "");

  if (
    (req.user.role === "Manager" || req.user.role === "Employee") &&
    department === "analytics"
  ) {
    return next();
  }

  return res.status(403).json({
    success: false,
    message: "You do not have permission to access analytics",
  });
};

router.get("/", authorizeAnalyticsAccess, getAnalytics);

export default router;
