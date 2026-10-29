import { Router } from "express";

import {
  create,
  getById,
  list,
  remove,
  update,
} from "../controllers/customerController";

import { authenticateToken } from "../middleware/auth";
import {
  authorizeSalesManagement,
  authorizeSalesOperations,
} from "../middleware/authorizeSales";

const router = Router();

router.use(authenticateToken);

router.get("/", authorizeSalesOperations, list);

router.get("/:id", authorizeSalesOperations, getById);

router.post("/", authorizeSalesOperations, create);

router.put("/:id", authorizeSalesOperations, update);

router.delete("/:id", authorizeSalesManagement, remove);

export default router;
