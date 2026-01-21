"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prisma_1 = require("../lib/prisma");
const zod_1 = require("zod");
const auth_1 = require("../middlewares/auth");
const dayjs_1 = __importDefault(require("dayjs"));
const router = (0, express_1.Router)();
const availabilitySchema = zod_1.z.object({
    roomId: zod_1.z.string().uuid(),
    date: zod_1.z.string().datetime(),
    isAvailable: zod_1.z.boolean(),
    overridePrice: zod_1.z.number().positive().optional(),
});
// Get room availability for date range
router.get("/:roomId", async (req, res, next) => {
    try {
        const { roomId } = req.params;
        const { startDate, endDate } = req.query;
        const where = { roomId };
        if (startDate && endDate) {
            where.date = {
                gte: (0, dayjs_1.default)(startDate).toDate(),
                lte: (0, dayjs_1.default)(endDate).toDate(),
            };
        }
        const availabilities = await prisma_1.prisma.roomAvailability.findMany({
            where,
            orderBy: { date: "asc" },
        });
        console.log(`✅ Fetched ${availabilities.length} availability records for room ${roomId}`);
        return res.json(availabilities);
    }
    catch (error) {
        console.error("❌ Error fetching availability:", error);
        next(error);
    }
});
// Set room availability (single or bulk)
router.post("/", auth_1.requireAuth, (0, auth_1.requireRole)("TENANT"), async (req, res, next) => {
    try {
        const schema = zod_1.z.object({
            items: zod_1.z.array(availabilitySchema),
        });
        const validation = schema.safeParse(req.body);
        if (!validation.success) {
            return res.status(400).json({
                message: "Invalid data",
                errors: validation.error.issues,
            });
        }
        const { items } = validation.data;
        const user = req.user;
        // Verify ownership
        const roomIds = [...new Set(items.map((i) => i.roomId))];
        const rooms = await prisma_1.prisma.room.findMany({
            where: { id: { in: roomIds } },
            include: { property: { include: { tenant: true } } },
        });
        const unauthorized = rooms.some((r) => r.property.tenant.userId !== user.id);
        if (unauthorized) {
            return res.status(403).json({ message: "Unauthorized" });
        }
        // Upsert availabilities
        const results = await Promise.all(items.map((item) => prisma_1.prisma.roomAvailability.upsert({
            where: {
                roomId_date: {
                    roomId: item.roomId,
                    date: (0, dayjs_1.default)(item.date).toDate(),
                },
            },
            update: {
                isAvailable: item.isAvailable,
                overridePrice: item.overridePrice,
            },
            create: {
                roomId: item.roomId,
                date: (0, dayjs_1.default)(item.date).toDate(),
                isAvailable: item.isAvailable,
                overridePrice: item.overridePrice,
            },
        })));
        console.log(`✅ ${results.length} availability records updated`);
        return res.json(results);
    }
    catch (error) {
        console.error("❌ Error setting availability:", error);
        next(error);
    }
});
// Delete availability record
router.delete("/:id", auth_1.requireAuth, (0, auth_1.requireRole)("TENANT"), async (req, res, next) => {
    try {
        const { id } = req.params;
        await prisma_1.prisma.roomAvailability.delete({ where: { id } });
        console.log(`✅ Availability deleted: ${id}`);
        return res.json({ message: "Availability deleted successfully" });
    }
    catch (error) {
        console.error("❌ Error deleting availability:", error);
        next(error);
    }
});
exports.default = router;
