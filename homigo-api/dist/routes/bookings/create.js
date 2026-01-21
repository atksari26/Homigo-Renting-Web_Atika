"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prisma_1 = require("../../lib/prisma");
const zod_1 = require("zod");
const auth_1 = require("../../middlewares/auth");
const dayjs_1 = __importDefault(require("dayjs"));
const pricing_1 = require("../../utils/pricing");
const availability_checker_1 = require("../../utils/availability-checker");
const router = (0, express_1.Router)();
const idPattern = /^[A-Za-z0-9\-_]+$/;
const createBookingSchema = zod_1.z.object({
    roomId: zod_1.z.string().min(1).regex(idPattern, "Invalid room ID format"),
    propertyId: zod_1.z.string().min(1).regex(idPattern, "Invalid property ID format"),
    checkInDate: zod_1.z.string().datetime("Invalid check-in date"),
    checkOutDate: zod_1.z.string().datetime("Invalid check-out date"),
    guests: zod_1.z.number().int().min(1).default(1),
});
const getAuthUser = (req) => {
    return req.user;
};
const validateBookingDates = (checkIn, checkOut) => {
    const nights = checkOut.diff(checkIn, "day");
    if (nights <= 0) {
        throw new Error("Check-out date must be after check-in date");
    }
    if (checkIn.isBefore((0, dayjs_1.default)().startOf("day"))) {
        throw new Error("Check-in date cannot be in the past");
    }
    return nights;
};
router.post("/", auth_1.requireAuth, async (req, res, next) => {
    try {
        const validation = createBookingSchema.safeParse(req.body);
        if (!validation.success) {
            return res.status(400).json({
                message: "Invalid data",
                errors: validation.error.issues,
            });
        }
        const user = getAuthUser(req);
        const data = validation.data;
        const checkIn = (0, dayjs_1.default)(data.checkInDate);
        const checkOut = (0, dayjs_1.default)(data.checkOutDate);
        try {
            validateBookingDates(checkIn, checkOut);
        }
        catch (dateError) {
            return res.status(400).json({ message: dateError.message });
        }
        const availabilityCheck = await (0, availability_checker_1.checkRoomAvailability)({
            roomId: data.roomId,
            checkInDate: checkIn.toDate(),
            checkOutDate: checkOut.toDate(),
        });
        if (!availabilityCheck.isAvailable) {
            return res.status(409).json({
                message: availabilityCheck.reason,
                unavailableDates: availabilityCheck.unavailableDates,
            });
        }
        const room = await prisma_1.prisma.room.findUnique({
            where: { id: data.roomId },
            select: { id: true, capacityGuests: true, basePrice: true },
        });
        if (!room) {
            return res.status(404).json({ message: "Room not found" });
        }
        if (data.guests > room.capacityGuests) {
            return res.status(400).json({
                message: `Room capacity is ${room.capacityGuests} guests`,
            });
        }
        const pricing = await (0, pricing_1.calculateDynamicPrice)({
            roomId: data.roomId,
            checkInDate: checkIn.toDate(),
            checkOutDate: checkOut.toDate(),
        });
        const booking = await prisma_1.prisma.booking.create({
            data: {
                userId: user.id,
                propertyId: data.propertyId,
                roomId: room.id,
                checkInDate: checkIn.toDate(),
                checkOutDate: checkOut.toDate(),
                guests: data.guests,
                nightlyPrice: pricing.averageNightlyPrice,
                totalPrice: pricing.totalPrice,
                status: "PENDING",
                paymentStatus: "PENDING",
            },
            include: {
                property: { select: { id: true, name: true, city: true } },
                room: { select: { id: true, name: true, basePrice: true } },
            },
        });
        console.log(`✅ Booking created: ${booking.id} by user ${user.id}`);
        return res.status(201).json({
            booking,
            priceBreakdown: pricing,
        });
    }
    catch (error) {
        console.error("❌ Error creating booking:", error);
        next(error);
    }
});
exports.default = router;
