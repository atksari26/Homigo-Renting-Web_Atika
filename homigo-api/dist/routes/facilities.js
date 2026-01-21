"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prisma_1 = require("../lib/prisma");
const zod_1 = require("zod");
const auth_1 = require("../middlewares/auth");
const router = (0, express_1.Router)();
const facilitySchema = zod_1.z.object({
    name: zod_1.z.string().min(1, "Facility name required"),
});
router.get("/", async (req, res, next) => {
    try {
        const facilities = await prisma_1.prisma.facility.findMany({
            orderBy: { name: "asc" },
        });
        return res.json(facilities);
    }
    catch (error) {
        console.error("❌ Error fetching facilities:", error);
        next(error);
    }
});
router.post("/", auth_1.requireAuth, (0, auth_1.requireRole)("TENANT"), async (req, res, next) => {
    try {
        const validation = facilitySchema.safeParse(req.body);
        if (!validation.success) {
            return res.status(400).json({
                message: "Invalid data",
                errors: validation.error.issues,
            });
        }
        const facility = await prisma_1.prisma.facility.create({
            data: { name: validation.data.name },
        });
        console.log(`✅ Facility created: ${facility.id}`);
        return res.status(201).json(facility);
    }
    catch (error) {
        console.error("❌ Error creating facility:", error);
        next(error);
    }
});
router.delete("/:id", auth_1.requireAuth, (0, auth_1.requireRole)("TENANT"), async (req, res, next) => {
    try {
        const { id } = req.params;
        await prisma_1.prisma.facility.delete({ where: { id } });
        console.log(`✅ Facility deleted: ${id}`);
        return res.json({ message: "Facility deleted successfully" });
    }
    catch (error) {
        console.error("❌ Error deleting facility:", error);
        next(error);
    }
});
exports.default = router;
