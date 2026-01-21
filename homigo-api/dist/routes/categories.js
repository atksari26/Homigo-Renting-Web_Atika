"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prisma_1 = require("../lib/prisma");
const zod_1 = require("zod");
const auth_1 = require("../middlewares/auth");
const router = (0, express_1.Router)();
const categorySchema = zod_1.z.object({
    name: zod_1.z.string().min(1, "Category name required"),
});
router.get("/", async (req, res, next) => {
    try {
        const categories = await prisma_1.prisma.category.findMany({
            orderBy: { name: "asc" },
        });
        return res.json(categories);
    }
    catch (error) {
        console.error("❌ Error fetching categories:", error);
        next(error);
    }
});
router.post("/", auth_1.requireAuth, (0, auth_1.requireRole)("TENANT"), async (req, res, next) => {
    try {
        const validation = categorySchema.safeParse(req.body);
        if (!validation.success) {
            return res.status(400).json({
                message: "Invalid data",
                errors: validation.error.issues,
            });
        }
        const category = await prisma_1.prisma.category.create({
            data: { name: validation.data.name },
        });
        console.log(`✅ Category created: ${category.id}`);
        return res.status(201).json(category);
    }
    catch (error) {
        console.error("❌ Error creating category:", error);
        next(error);
    }
});
router.put("/:id", auth_1.requireAuth, (0, auth_1.requireRole)("TENANT"), async (req, res, next) => {
    try {
        const { id } = req.params;
        const validation = categorySchema.safeParse(req.body);
        if (!validation.success) {
            return res.status(400).json({
                message: "Invalid data",
                errors: validation.error.issues,
            });
        }
        const category = await prisma_1.prisma.category.update({
            where: { id },
            data: { name: validation.data.name },
        });
        console.log(`✅ Category updated: ${id}`);
        return res.json(category);
    }
    catch (error) {
        console.error("❌ Error updating category:", error);
        next(error);
    }
});
router.delete("/:id", auth_1.requireAuth, (0, auth_1.requireRole)("TENANT"), async (req, res, next) => {
    try {
        const { id } = req.params;
        await prisma_1.prisma.category.delete({ where: { id } });
        console.log(`✅ Category deleted: ${id}`);
        return res.json({ message: "Category deleted successfully" });
    }
    catch (error) {
        console.error("❌ Error deleting category:", error);
        next(error);
    }
});
exports.default = router;
