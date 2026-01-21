"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prisma_1 = require("../lib/prisma");
const zod_1 = require("zod");
const auth_1 = require("../middlewares/auth");
const router = (0, express_1.Router)();
const roomSchema = zod_1.z.object({
    name: zod_1.z.string().min(1, "Room name required"),
    description: zod_1.z.string().optional(),
    basePrice: zod_1.z.number().positive("Price must be positive"),
    capacityGuests: zod_1.z.number().int().min(1, "At least 1 guest capacity"),
    beds: zod_1.z.number().int().min(0).default(1),
    baths: zod_1.z.number().int().min(0).default(1),
});
router.get("/property/:propertyId", async (req, res, next) => {
    try {
        const { propertyId } = req.params;
        const rooms = await prisma_1.prisma.room.findMany({
            where: { propertyId },
            include: {
                images: true,
                availabilities: {
                    where: { date: { gte: new Date() } },
                    orderBy: { date: "asc" },
                },
                seasonRates: {
                    where: {
                        startDate: { lte: new Date() },
                        endDate: { gte: new Date() },
                    },
                },
            },
            orderBy: { basePrice: "asc" },
        });
        console.log(`✅ Fetched ${rooms.length} rooms for property ${propertyId}`);
        return res.json(rooms);
    }
    catch (error) {
        console.error("❌ Error fetching rooms:", error);
        next(error);
    }
});
router.get("/:id", async (req, res, next) => {
    try {
        const { id } = req.params;
        const room = await prisma_1.prisma.room.findUnique({
            where: { id },
            include: {
                images: true,
                property: {
                    select: {
                        id: true,
                        name: true,
                        city: true,
                        address: true,
                    },
                },
                availabilities: true,
                seasonRates: true,
            },
        });
        if (!room) {
            return res.status(404).json({ message: "Room not found" });
        }
        return res.json(room);
    }
    catch (error) {
        console.error("❌ Error fetching room:", error);
        next(error);
    }
});
router.post("/tenant/properties/:propertyId/rooms", auth_1.requireAuth, (0, auth_1.requireRole)("TENANT"), async (req, res, next) => {
    try {
        const { propertyId } = req.params;
        const validation = roomSchema.safeParse(req.body);
        if (!validation.success) {
            return res.status(400).json({ message: "Invalid data", errors: validation.error.issues });
        }
        const data = validation.data;
        const user = req.user;
        const property = await prisma_1.prisma.property.findUnique({
            where: { id: propertyId },
            include: { tenant: true },
        });
        if (!property || property.tenant.userId !== user.id) {
            return res.status(403).json({ message: "Unauthorized" });
        }
        const room = await prisma_1.prisma.room.create({
            data: { ...data, propertyId },
            include: { images: true },
        });
        return res.status(201).json(room);
    }
    catch (error) {
        next(error);
    }
});
router.put("/:id", auth_1.requireAuth, (0, auth_1.requireRole)("TENANT"), async (req, res, next) => {
    try {
        const { id } = req.params;
        const validation = roomSchema.partial().safeParse(req.body);
        if (!validation.success) {
            return res.status(400).json({
                message: "Invalid data",
                errors: validation.error.issues,
            });
        }
        const data = validation.data;
        const room = await prisma_1.prisma.room.update({
            where: { id },
            data: {
                name: data.name,
                description: data.description,
                basePrice: data.basePrice,
                capacityGuests: data.capacityGuests,
                beds: data.beds,
                baths: data.baths,
            },
        });
        console.log(`✅ Room updated: ${id}`);
        return res.json(room);
    }
    catch (error) {
        console.error("❌ Error updating room:", error);
        next(error);
    }
});
router.delete("/:id", auth_1.requireAuth, (0, auth_1.requireRole)("TENANT"), async (req, res, next) => {
    try {
        const { id } = req.params;
        await prisma_1.prisma.room.delete({ where: { id } });
        console.log(`✅ Room deleted: ${id}`);
        return res.json({ message: "Room deleted successfully" });
    }
    catch (error) {
        console.error("❌ Error deleting room:", error);
        next(error);
    }
});
router.post("/:id/images", auth_1.requireAuth, (0, auth_1.requireRole)("TENANT"), async (req, res, next) => {
    try {
        const { id } = req.params;
        const schema = zod_1.z.object({ base64: zod_1.z.string().min(1) });
        const validation = schema.safeParse(req.body);
        if (!validation.success) {
            return res.status(400).json({ message: "Invalid data" });
        }
        const { uploadImage } = await Promise.resolve().then(() => __importStar(require("../utils/cloudinary")));
        const url = await uploadImage(validation.data.base64);
        const image = await prisma_1.prisma.roomImage.create({
            data: { roomId: id, url },
        });
        console.log(`✅ Room image uploaded: ${image.id}`);
        return res.json(image);
    }
    catch (error) {
        console.error("❌ Error uploading room image:", error);
        next(error);
    }
});
router.delete("/images/:imageId", auth_1.requireAuth, (0, auth_1.requireRole)("TENANT"), async (req, res, next) => {
    try {
        const { imageId } = req.params;
        await prisma_1.prisma.roomImage.delete({ where: { id: imageId } });
        console.log(`✅ Room image deleted: ${imageId}`);
        return res.json({ message: "Image deleted successfully" });
    }
    catch (error) {
        console.error("❌ Error deleting room image:", error);
        next(error);
    }
});
exports.default = router;
