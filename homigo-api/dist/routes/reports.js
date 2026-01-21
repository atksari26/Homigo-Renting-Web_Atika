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
const reportQuerySchema = zod_1.z.object({
    start: zod_1.z.string().optional(),
    end: zod_1.z.string().optional(),
    sort: zod_1.z.enum(["date", "total"]).default("date"),
    order: zod_1.z.enum(["asc", "desc"]).default("desc"),
    format: zod_1.z.enum(["json", "csv"]).optional().default("json"),
});
router.get("/sales", auth_1.requireAuth, (0, auth_1.requireRole)("TENANT"), async (req, res, next) => {
    try {
        const validation = reportQuerySchema.safeParse(req.query);
        if (!validation.success) {
            return res.status(400).json({
                message: "Invalid query parameters",
                errors: validation.error.issues,
            });
        }
        const { start, end, sort, order, format } = validation.data;
        const user = req.user;
        const tenant = await prisma_1.prisma.tenantProfile.findUnique({
            where: { userId: user.id },
        });
        if (!tenant) {
            return res.status(403).json({ message: "Tenant profile not found" });
        }
        const where = {
            property: { tenantId: tenant.id },
            status: "CONFIRMED",
            paymentStatus: "APPROVED",
        };
        if (start)
            where.checkInDate = { gte: (0, dayjs_1.default)(start).toDate() };
        if (end) {
            where.checkInDate = {
                ...where.checkInDate,
                lte: (0, dayjs_1.default)(end).toDate(),
            };
        }
        const bookings = await prisma_1.prisma.booking.findMany({
            where,
            include: {
                property: { select: { id: true, name: true } },
                room: { select: { id: true, name: true } },
                user: { select: { id: true, name: true, email: true } },
            },
            orderBy: sort === "date" ? { checkInDate: order } : { totalPrice: order },
        });
        const salesByDate = {};
        bookings.forEach((b) => {
            const date = (0, dayjs_1.default)(b.checkInDate).format("YYYY-MM-DD");
            salesByDate[date] = (salesByDate[date] || 0) + Number(b.totalPrice);
        });
        const items = Object.entries(salesByDate).map(([date, total]) => ({
            date,
            total,
        }));
        if (format === "csv") {
            const csv = [
                "Date,Total",
                ...items.map((i) => `${i.date},${i.total}`),
            ].join("\n");
            res.setHeader("Content-Type", "text/csv");
            res.setHeader("Content-Disposition", "attachment; filename=sales-report.csv");
            return res.send(csv);
        }
        console.log(`✅ Sales report generated: ${items.length} records`);
        return res.json({ items, total: items.length });
    }
    catch (error) {
        console.error("❌ Error generating sales report:", error);
        next(error);
    }
});
router.get("/properties", auth_1.requireAuth, (0, auth_1.requireRole)("TENANT"), async (req, res, next) => {
    try {
        const { propertyId, month, year } = req.query;
        const user = req.user;
        const tenant = await prisma_1.prisma.tenantProfile.findUnique({
            where: { userId: user.id },
        });
        if (!tenant) {
            return res.status(403).json({ message: "Tenant profile not found" });
        }
        const where = { tenantId: tenant.id };
        if (propertyId)
            where.id = propertyId;
        const properties = await prisma_1.prisma.property.findMany({
            where,
            include: {
                rooms: {
                    include: {
                        availabilities: {
                            where: month && year
                                ? {
                                    date: {
                                        gte: (0, dayjs_1.default)(`${year}-${month}-01`)
                                            .startOf("month")
                                            .toDate(),
                                        lte: (0, dayjs_1.default)(`${year}-${month}-01`)
                                            .endOf("month")
                                            .toDate(),
                                    },
                                }
                                : undefined,
                        },
                        bookings: {
                            where: month && year
                                ? {
                                    checkInDate: {
                                        gte: (0, dayjs_1.default)(`${year}-${month}-01`)
                                            .startOf("month")
                                            .toDate(),
                                        lte: (0, dayjs_1.default)(`${year}-${month}-01`)
                                            .endOf("month")
                                            .toDate(),
                                    },
                                    status: { in: ["CONFIRMED", "PENDING"] },
                                }
                                : undefined,
                        },
                    },
                },
            },
        });
        console.log(`✅ Property report generated for ${properties.length} properties`);
        return res.json(properties);
    }
    catch (error) {
        console.error("❌ Error generating property report:", error);
        next(error);
    }
});
router.get("/tenant/summary", auth_1.requireAuth, (0, auth_1.requireRole)("TENANT"), async (req, res, next) => {
    try {
        // terima kedua bentuk param tanggal untuk kompatibilitas
        const rawStart = req.query.start || req.query.startDate;
        const rawEnd = req.query.end || req.query.endDate;
        const user = req.user;
        const tenant = await prisma_1.prisma.tenantProfile.findUnique({
            where: { userId: user.id },
        });
        if (!tenant) {
            return res.status(403).json({ message: "Tenant profile not found" });
        }
        // helper buat where date range (gunakan checkInDate; ubah ke createdAt kalau perlu)
        const dateWhere = {};
        if (rawStart)
            dateWhere.gte = (0, dayjs_1.default)(rawStart).startOf("day").toDate();
        if (rawEnd)
            dateWhere.lte = (0, dayjs_1.default)(rawEnd).endOf("day").toDate();
        const baseWhere = {
            property: { tenantId: tenant.id },
        };
        // total bookings (semua status)
        const totalBookings = await prisma_1.prisma.booking.count({
            where: {
                ...baseWhere,
                ...(rawStart || rawEnd ? { checkInDate: dateWhere } : {}),
            },
        });
        // completed and cancelled counts
        const [completedBookings, cancelledBookings] = await Promise.all([
            prisma_1.prisma.booking.count({
                where: {
                    ...baseWhere,
                    status: "CONFIRMED",
                    ...(rawStart || rawEnd ? { createdAt: dateWhere } : {}),
                },
            }),
            prisma_1.prisma.booking.count({
                where: {
                    ...baseWhere,
                    status: "CANCELLED",
                    ...(rawStart || rawEnd ? { checkInDate: dateWhere } : {}),
                },
            }),
        ]);
        // total revenue: sum totalPrice untuk bookings yang dianggap revenue (CONFIRMED + APPROVED)
        const revenueAggregate = await prisma_1.prisma.booking.aggregate({
            _sum: { totalPrice: true },
            where: {
                ...baseWhere,
                status: "CONFIRMED",
                paymentStatus: "APPROVED",
                ...(rawStart || rawEnd ? { checkInDate: dateWhere } : {}),
            },
        });
        const totalRevenue = Number(revenueAggregate._sum.totalPrice ?? 0);
        // ambil bookings revenue untuk dihimpun per bulan (simple & flexible)
        const revenueBookings = await prisma_1.prisma.booking.findMany({
            where: {
                ...baseWhere,
                status: "CONFIRMED",
                paymentStatus: "APPROVED",
                ...(rawStart || rawEnd ? { checkInDate: dateWhere } : {}),
            },
            select: { totalPrice: true, checkInDate: true, property: { select: { id: true, name: true } } },
        });
        // aggregate monthlyRevenue (YYYY-MM)
        const monthlyMap = {};
        revenueBookings.forEach((b) => {
            const m = (0, dayjs_1.default)(b.checkInDate).format("YYYY-MM");
            monthlyMap[m] = (monthlyMap[m] || 0) + Number(b.totalPrice);
        });
        const monthlyRevenue = Object.entries(monthlyMap).map(([month, revenue]) => ({ month, revenue }));
        // topProperties: group by property id
        const propMap = {};
        revenueBookings.forEach((b) => {
            const pid = b.property.id;
            if (!propMap[pid])
                propMap[pid] = { id: pid, name: b.property.name ?? "Unknown", revenue: 0, bookings: 0 };
            propMap[pid].revenue += Number(b.totalPrice);
            propMap[pid].bookings += 1;
        });
        const topProperties = Object.values(propMap).sort((a, b) => b.revenue - a.revenue);
        return res.json({
            totalRevenue,
            totalBookings,
            completedBookings,
            cancelledBookings,
            monthlyRevenue,
            topProperties,
        });
    }
    catch (error) {
        console.error("❌ Error generating tenant summary report:", error);
        next(error);
    }
});
exports.default = router;
