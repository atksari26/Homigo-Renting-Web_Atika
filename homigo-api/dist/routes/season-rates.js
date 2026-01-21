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
const seasonRateSchema = zod_1.z
    .object({
    // Accept Prisma string IDs (cuid) instead of UUID-only
    propertyId: zod_1.z.string().min(1).optional(),
    roomId: zod_1.z.string().min(1).optional(),
    type: zod_1.z.enum(["NOMINAL", "PERCENTAGE"]),
    value: zod_1.z.number().positive("Value must be positive"),
    // Accept both full ISO datetime and date-only (YYYY-MM-DD)
    startDate: zod_1.z.string().min(1),
    endDate: zod_1.z.string().min(1),
})
    .superRefine((data, ctx) => {
    const hasProperty = !!data.propertyId;
    const hasRoom = !!data.roomId;
    if (!hasProperty && !hasRoom) {
        ctx.addIssue({
            code: zod_1.z.ZodIssueCode.custom,
            message: "Either propertyId or roomId must be provided",
            path: ["propertyId"],
        });
    }
    if (hasProperty && hasRoom) {
        ctx.addIssue({
            code: zod_1.z.ZodIssueCode.custom,
            message: "Provide either propertyId or roomId, not both",
            path: ["roomId"],
        });
    }
    // Validate date strings are parseable
    const s = (0, dayjs_1.default)(data.startDate);
    const e = (0, dayjs_1.default)(data.endDate);
    if (!s.isValid()) {
        ctx.addIssue({
            code: zod_1.z.ZodIssueCode.custom,
            message: "Invalid startDate",
            path: ["startDate"],
        });
    }
    if (!e.isValid()) {
        ctx.addIssue({
            code: zod_1.z.ZodIssueCode.custom,
            message: "Invalid endDate",
            path: ["endDate"],
        });
    }
});
router.get("/", auth_1.requireAuth, (0, auth_1.requireRole)("TENANT"), async (req, res, next) => {
    try {
        const { propertyId, roomId } = req.query;
        const where = {};
        if (propertyId)
            where.propertyId = propertyId;
        if (roomId)
            where.roomId = roomId;
        const rates = await prisma_1.prisma.seasonRate.findMany({
            where,
            include: {
                property: { select: { id: true, name: true } },
                room: { select: { id: true, name: true } },
            },
            orderBy: { startDate: "asc" },
        });
        console.log(`✅ Fetched ${rates.length} season rates`);
        return res.json(rates);
    }
    catch (error) {
        console.error("❌ Error fetching season rates:", error);
        next(error);
    }
});
router.post("/", auth_1.requireAuth, (0, auth_1.requireRole)("TENANT"), async (req, res, next) => {
    try {
        const validation = seasonRateSchema.safeParse(req.body);
        if (!validation.success) {
            return res.status(400).json({
                message: "Invalid data",
                errors: validation.error.issues,
            });
        }
        const data = validation.data;
        const user = req.user;
        if (data.propertyId) {
            const property = await prisma_1.prisma.property.findUnique({
                where: { id: data.propertyId },
                include: { tenant: true },
            });
            if (!property || !property.tenant || property.tenant.userId !== user.id) {
                return res.status(403).json({ message: "Unauthorized" });
            }
        }
        if (data.roomId) {
            const room = await prisma_1.prisma.room.findUnique({
                where: { id: data.roomId },
                include: { property: { include: { tenant: true } } },
            });
            if (!room ||
                !room.property ||
                !room.property.tenant ||
                room.property.tenant.userId !== user.id) {
                return res.status(403).json({ message: "Unauthorized" });
            }
        }
        const startDate = (0, dayjs_1.default)(data.startDate);
        const endDate = (0, dayjs_1.default)(data.endDate);
        if (endDate.isBefore(startDate)) {
            return res.status(400).json({
                message: "End date must be after start date",
            });
        }
        const overlapWhere = {};
        if (data.propertyId)
            overlapWhere.propertyId = data.propertyId;
        if (data.roomId)
            overlapWhere.roomId = data.roomId;
        const existing = await prisma_1.prisma.seasonRate.findMany({
            where: overlapWhere,
            select: { id: true, startDate: true, endDate: true },
        });
        const hasOverlap = existing.some((r) => {
            const s1 = startDate;
            const e1 = endDate;
            const s2 = (0, dayjs_1.default)(r.startDate);
            const e2 = (0, dayjs_1.default)(r.endDate);
            return s1.isSame(e2) || e1.isSame(s2) || (s1.isBefore(e2) && e1.isAfter(s2)) || s1.isSame(s2) || e1.isSame(e2);
        });
        if (hasOverlap) {
            return res.status(400).json({
                message: "Season rate dates overlap with existing entries",
            });
        }
        const rate = await prisma_1.prisma.seasonRate.create({
            data: {
                propertyId: data.propertyId,
                roomId: data.roomId,
                type: data.type,
                value: data.value,
                startDate: startDate.toDate(),
                endDate: endDate.toDate(),
            },
        });
        console.log(`✅ Season rate created: ${rate.id}`);
        return res.status(201).json(rate);
    }
    catch (error) {
        console.error("❌ Error creating season rate:", error);
        next(error);
    }
});
router.put("/:id", auth_1.requireAuth, (0, auth_1.requireRole)("TENANT"), async (req, res, next) => {
    try {
        const { id } = req.params;
        const validation = seasonRateSchema.partial().safeParse(req.body);
        if (!validation.success) {
            return res.status(400).json({
                message: "Invalid data",
                errors: validation.error.issues,
            });
        }
        const data = validation.data;
        const existingRate = await prisma_1.prisma.seasonRate.findUnique({
            where: { id },
            include: {
                property: { include: { tenant: true } },
                room: { include: { property: { include: { tenant: true } } } },
            },
        });
        if (!existingRate) {
            return res.status(404).json({ message: "Season rate not found" });
        }
        const user = req.user;
        const ownerUserId = existingRate.room?.property?.tenant.userId ??
            existingRate.property?.tenant.userId;
        if (!ownerUserId || ownerUserId !== user.id) {
            return res.status(403).json({ message: "Unauthorized" });
        }
        const updateData = {
            type: data.type,
            value: data.value,
        };
        if (data.startDate)
            updateData.startDate = (0, dayjs_1.default)(data.startDate).toDate();
        if (data.endDate)
            updateData.endDate = (0, dayjs_1.default)(data.endDate).toDate();
        const newStart = (0, dayjs_1.default)(data.startDate ?? existingRate.startDate);
        const newEnd = (0, dayjs_1.default)(data.endDate ?? existingRate.endDate);
        if (newEnd.isBefore(newStart)) {
            return res.status(400).json({
                message: "End date must be after start date",
            });
        }
        const targetWhere = {};
        if (existingRate.propertyId)
            targetWhere.propertyId = existingRate.propertyId;
        if (existingRate.roomId)
            targetWhere.roomId = existingRate.roomId;
        const siblings = await prisma_1.prisma.seasonRate.findMany({
            where: { ...targetWhere, id: { not: id } },
            select: { id: true, startDate: true, endDate: true },
        });
        const overlapUpdate = siblings.some((r) => {
            const s1 = newStart;
            const e1 = newEnd;
            const s2 = (0, dayjs_1.default)(r.startDate);
            const e2 = (0, dayjs_1.default)(r.endDate);
            return s1.isSame(e2) || e1.isSame(s2) || (s1.isBefore(e2) && e1.isAfter(s2)) || s1.isSame(s2) || e1.isSame(e2);
        });
        if (overlapUpdate) {
            return res.status(400).json({
                message: "Season rate dates overlap with existing entries",
            });
        }
        const rate = await prisma_1.prisma.seasonRate.update({
            where: { id },
            data: updateData,
        });
        console.log(`✅ Season rate updated: ${id}`);
        return res.json(rate);
    }
    catch (error) {
        console.error("❌ Error updating season rate:", error);
        next(error);
    }
});
router.delete("/:id", auth_1.requireAuth, (0, auth_1.requireRole)("TENANT"), async (req, res, next) => {
    try {
        const { id } = req.params;
        const existingRate = await prisma_1.prisma.seasonRate.findUnique({
            where: { id },
            include: {
                property: { include: { tenant: true } },
                room: { include: { property: { include: { tenant: true } } } },
            },
        });
        if (!existingRate) {
            return res.status(404).json({ message: "Season rate not found" });
        }
        const user = req.user;
        const ownerUserId = existingRate.room?.property?.tenant.userId ??
            existingRate.property?.tenant.userId;
        if (!ownerUserId || ownerUserId !== user.id) {
            return res.status(403).json({ message: "Unauthorized" });
        }
        await prisma_1.prisma.seasonRate.delete({ where: { id } });
        console.log(`✅ Season rate deleted: ${id}`);
        return res.json({ message: "Season rate deleted successfully" });
    }
    catch (error) {
        console.error("❌ Error deleting season rate:", error);
        next(error);
    }
});
exports.default = router;
