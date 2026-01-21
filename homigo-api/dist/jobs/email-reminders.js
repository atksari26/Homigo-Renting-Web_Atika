"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendCheckInReminders = sendCheckInReminders;
const prisma_1 = require("../lib/prisma");
const dayjs_1 = __importDefault(require("dayjs"));
const email_1 = require("../utils/email");
/**
 * Send H-1 check-in reminder emails
 * Run this job daily at 9:00 AM
 */
async function sendCheckInReminders() {
    try {
        console.log("📧 Running check-in reminder job...");
        const tomorrow = (0, dayjs_1.default)().add(1, "day").startOf("day").toDate();
        const dayAfterTomorrow = (0, dayjs_1.default)().add(2, "day").startOf("day").toDate();
        const bookings = await prisma_1.prisma.booking.findMany({
            where: {
                status: "CONFIRMED",
                paymentStatus: "APPROVED",
                checkInDate: {
                    gte: tomorrow,
                    lt: dayAfterTomorrow,
                },
            },
            include: {
                user: { select: { email: true, name: true } },
                property: { select: { name: true, address: true, city: true } },
                room: { select: { name: true } },
            },
        });
        if (bookings.length === 0) {
            console.log("✅ No check-in reminders to send");
            return;
        }
        console.log(`📨 Sending ${bookings.length} check-in reminders`);
        for (const booking of bookings) {
            if (!booking.user.email)
                continue;
            try {
                await (0, email_1.sendMail)({
                    to: booking.user.email,
                    subject: "Reminder: Check-in Tomorrow 🏨",
                    html: `
            <h2>Check-in Reminder</h2>
            <p>Hi ${booking.user.name || "there"},</p>
            <p>This is a friendly reminder that your check-in is <strong>tomorrow</strong>!</p>
            <hr>
            <h3>Booking Details:</h3>
            <p><strong>Property:</strong> ${booking.property.name}</p>
            <p><strong>Room:</strong> ${booking.room.name}</p>
            <p><strong>Check-in:</strong> ${(0, dayjs_1.default)(booking.checkInDate).format("DD MMMM YYYY")}</p>
            <p><strong>Check-out:</strong> ${(0, dayjs_1.default)(booking.checkOutDate).format("DD MMMM YYYY")}</p>
            <p><strong>Guests:</strong> ${booking.guests} person(s)</p>
            <p><strong>Address:</strong> ${booking.property.address || booking.property.city}</p>
            <hr>
            <p>Have a great stay!</p>
            <p>Best regards,<br>Homigo Team</p>
          `,
                });
                console.log(`✅ Reminder sent to ${booking.user.email} for booking ${booking.id}`);
            }
            catch (emailError) {
                console.error(`⚠️ Failed to send reminder to ${booking.user.email}:`, emailError);
            }
        }
        console.log(`✅ Sent ${bookings.length} check-in reminders`);
    }
    catch (error) {
        console.error("❌ Error in email reminder job:", error);
    }
}
