import express from "express";
import { getAthletes, getAthlete, addAthlete, updateAthlete, deleteAthlete, importExcel, getRankings, confirmImport } from "../controllers/athleteController.js";
import { requireStaff } from "../middleware/auth.js";
import multer from "multer";

const ALLOWED_EXCEL_TYPES = [
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", // .xlsx
  "application/vnd.ms-excel", // .xls
];

const upload = multer({
  dest: "uploads/",
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB cap
  fileFilter: (req, file, cb) => {
    if (ALLOWED_EXCEL_TYPES.includes(file.mimetype)) return cb(null, true);
    cb(new Error("Only .xlsx or .xls files are allowed"));
  },
});

// Wrap multer so size/type rejections return 400 instead of a 500 from the global handler
const uploadExcel = (req, res, next) =>
  upload.single("file")(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    next();
  });

const router = express.Router();

router.get("/", getAthletes);
router.get("/rankings", getRankings);
router.get("/:id", getAthlete);
router.post("/", requireStaff, addAthlete);
router.put("/:id", requireStaff, updateAthlete);
router.delete("/:id", requireStaff, deleteAthlete);
router.post("/import-excel", requireStaff, uploadExcel, importExcel);
router.post("/import-excel/confirm", requireStaff, confirmImport);

export default router;
