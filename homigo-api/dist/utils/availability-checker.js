"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.checkRoomAvailability = checkRoomAvailability;
const prisma_1 = require("../lib/prisma");
const dayjs_1 = __importDefault(require("dayjs"));
async function checkRoomAvailability(params) {
    const { roomId, checkInDate, checkOutDate, excludeBookingId } = params;
    const room = await prisma_1.prisma.room.findUnique({
        where: { id: roomId },
        include: {
            availabilities: {
                where: {
                    date: {
                        gte: checkInDate,
                        lt: checkOutDate,
                    },
                },
            },
            bookings: {
                where: {
                    id: excludeBookingId ? { not: excludeBookingId } : undefined,
                    status: {
                        in: ["PENDING", "CONFIRMED", "WAITING_CONFIRMATION"],
                    },
                    OR: [
                        {
                            checkInDate: { lt: checkOutDate },
                            checkOutDate: { gt: checkInDate },
                        },
                    ],
                },
            },
        },
    });
    if (!room) {
        return {
            isAvailable: false,
            reason: "Room not found",
        };
    }
    if (room.bookings.length > 0) {
        return {
            isAvailable: false,
            reason: "Room is already booked for selected dates",
            unavailableDates: room.bookings.map((b) => ({
                checkIn: (0, dayjs_1.default)(b.checkInDate).format("YYYY-MM-DD"),
                checkOut: (0, dayjs_1.default)(b.checkOutDate).format("YYYY-MM-DD"),
            })),
        };
    }
    const blockedDates = room.availabilities.filter((a) => !a.isAvailable);
    if (blockedDates.length > 0) {
        return {
            isAvailable: false,
            reason: "Room is not available for some selected dates",
            unavailableDates: blockedDates.map((a) => (0, dayjs_1.default)(a.date).format("YYYY-MM-DD")),
        };
    }
    return {
        isAvailable: true,
    };
}
