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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.autoCancelExpiredBookings = autoCancelExpiredBookings;
const prisma_1 = require("../lib/prisma");
const dayjs_1 = __importDefault(require("dayjs"));
/**
 * Auto-cancel bookings that are PENDING payment for more than 2 hours
 * Run this job every 10 minutes via cron
 */
async function autoCancelExpiredBookings() {
    try {
        console.log("🔄 Running auto-cancel job...");
        const twoHoursAgo = (0, dayjs_1.default)().subtract(2, "hours").toDate();
        const expiredBookings = await prisma_1.prisma.booking.findMany({
            where: {
                status: "PENDING",
                paymentStatus: "PENDING",
                createdAt: {
                    lt: twoHoursAgo,
                },
            },
            include: {
                user: { select: { email: true, name: true } },
                property: { select: { name: true } },
                room: { select: { name: true } },
            },
        });
        if (expiredBookings.length === 0) {
            console.log("✅ No expired bookings to cancel");
            return;
        }
        console.log(`⚠️ Found ${expiredBookings.length} expired bookings`);
        const cancelledIds = expiredBookings.map((b) => b.id);
        await prisma_1.prisma.booking.updateMany({
            where: { id: { in: cancelledIds } },
            data: {
                status: "CANCELLED",
                paymentStatus: "REJECTED",
            },
        });
        const { sendMail } = await Promise.resolve().then(() => __importStar(require("../utils/email")));
        for (const booking of expiredBookings) {
            if (booking.user.email) {
                try {
                    await sendMail({
                        to: booking.user.email,
                        subject: "Booking Cancelled - Payment Timeout",
                        html: `
              <h2>Booking Cancelled</h2>
              <p>Hi ${booking.user.name || "there"},</p>
              <p>Your booking for <strong>${booking.property.name} - ${booking.room.name}</strong> has been automatically cancelled due to payment timeout.</p>
              <p>Check-in: ${(0, dayjs_1.default)(booking.checkInDate).format("DD MMMM YYYY")}</p>
              <p>Please make a new booking if you still want to reserve this room.</p>
              <p>Thank you,<br>Homigo Team</p>
            `,
                    });
                    console.log(`📧 Cancellation email sent to ${booking.user.email}`);
                }
                catch (emailError) {
                    console.error(`⚠️ Failed to send email to ${booking.user.email}:`, emailError);
                }
            }
        }
        console.log(`✅ Auto-cancelled ${cancelledIds.length} bookings`);
    }
    catch (error) {
        console.error("❌ Error in auto-cancel job:", error);
    }
}
