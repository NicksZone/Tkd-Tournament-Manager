import * as weightCategory from "../models/weightCategoryModel.js"

export const addWeightCategory = async  (req, res) => {
    try {
        const result = await weightCategory.addWeightCategory(req.body);
        res.status(201).json({ id: result.insertId });
    } catch (err) {
        console.error('Error adding category:', err);
        res.status(500).json({ error: "Database error "});
    }
}

export const getAllWeightCategories = async(req, res) => {
    try {
        const categories = await weightCategory.getAllWeightCategories();
        res.json(categories);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Database error" });
    }
}

export const updateWeightCategory = async (req, res) => {
    try {
        await weightCategory.updateWeightCategory(req.params.id, req.body);
        res.json({ message: "Updated" });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Database error" });
    }
}

export const deleteWeightCategory = async (req, res) => {
    try {
        await weightCategory.deleteWeightCategory(req.params.id);
        res.json({ message: "Deleted" });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Database error" });
    }
}