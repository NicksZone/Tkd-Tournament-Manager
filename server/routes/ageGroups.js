import express from "express";
import { listAgeGroups } from "../controllers/ageGroupController.js";

const router = express.Router();

router.get("/", listAgeGroups);

export default router;
