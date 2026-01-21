"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prisma_1 = require("../../lib/prisma");
const zod_1 = require("zod");
const auth_1 = require("../../middlewares/auth");
const slugify_1 = __importDefault(require("slugify"));
const router = (0, express_1.Router)();
const propertySchema = zod_1.z.object({
    name: zod_1.z.string().min(1),
    description: zod_1.z.string().optional(),
    address: zod_1.z.string().optional(),
    city: zod_1.z.string().min(1),
    categoryId: zod_1.z.string().optional(),
    images: zod_1.z.array(zod_1.z.string()).default([]),
    facilityIds: zod_1.z.array(zod_1.z.string()).optional(),
});
router.post("/", auth_1.requireAuth, (0, auth_1.requireRole)("TENANT"), async (req, res, next) => {
    try {
        const p = propertySchema.safeParse(req.body);
        if (!p.success) {
            return res.status(400).json({ message: "Invalid data", errors: p.error });
        }
        const user = req.user;
        const tenant = await prisma_1.prisma.tenantProfile.findUnique({
            where: { userId: user.id },
        });
        if (!tenant) {
            return res.status(403).json({ message: "Tenant profile not found" });
        }
        const slug = (0, slugify_1.default)(p.data.name, { lower: true });
        const property = await prisma_1.prisma.property.create({
            data: {
                name: p.data.name,
                description: p.data.description,
                address: p.data.address,
                city: p.data.city,
                slug,
                tenantId: tenant.id,
                categoryId: p.data.categoryId,
                facilities: p.data.facilityIds && p.data.facilityIds.length
                    ? { connect: p.data.facilityIds.map((id) => ({ id })) }
                    : undefined,
            },
        });
        if (p.data.images.length) {
            await prisma_1.prisma.propertyImage.createMany({
                data: p.data.images.map((url) => ({ url, propertyId: property.id })),
            });
        }
        return res.json(property);
    }
    catch (error) {
        console.error("❌ Error creating property:", error);
        next(error);
    }
});
router.put("/:id", auth_1.requireAuth, (0, auth_1.requireRole)("TENANT"), async (req, res, next) => {
    try {
        const id = req.params.id;
        const p = propertySchema.safeParse(req.body);
        if (!p.success) {
            return res.status(400).json({ message: "Invalid data" });
        }
        const updated = await prisma_1.prisma.property.update({
            where: { id },
            data: {
                name: p.data.name,
                description: p.data.description,
                address: p.data.address,
                city: p.data.city,
                categoryId: p.data.categoryId,
                slug: (0, slugify_1.default)(p.data.name, { lower: true }),
                facilities: p.data.facilityIds
                    ? { set: p.data.facilityIds.map((fid) => ({ id: fid })) }
                    : undefined,
            },
        });
        return res.json(updated);
    }
    catch (error) {
        console.error("❌ Error updating property:", error);
        next(error);
    }
});
router.delete("/:id", auth_1.requireAuth, (0, auth_1.requireRole)("TENANT"), async (req, res, next) => {
    try {
        const id = req.params.id;
        await prisma_1.prisma.property.delete({ where: { id } });
        return res.json({ message: "Property deleted" });
    }
    catch (error) {
        console.error("❌ Error deleting property:", error);
        next(error);
    }
});
exports.default = router;
