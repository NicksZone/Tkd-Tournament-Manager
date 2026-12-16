import express from "express";
import {
    addWeightCategory,
    getAllWeightCategories,
    updateWeightCategory,
    deleteWeightCategory
} from "../controllers/weightCategoryController.js";
import { requireStaff } from "../middleware/auth.js";

const router = express.Router();

router.get("/", getAllWeightCategories)
router.post("/", requireStaff, addWeightCategory)
router.put("/:id", requireStaff, updateWeightCategory);
router.delete("/:id", requireStaff, deleteWeightCategory);

export default router;