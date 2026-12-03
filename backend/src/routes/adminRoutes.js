import express from "express";
import { deleteUser } from "../controllers/adminController.js";
import { protect } from "../middleware/authMiddleware.js";
import { authorize } from "../middleware/rbacMiddleware.js";

const router = express.Router();

// Every admin route requires a valid JWT belonging to an admin account
router.use(protect, authorize("admin"));

// DELETE /api/admin/users/:id: permanently remove a patient or doctor account
router.delete("/users/:id", deleteUser);

export default router;
