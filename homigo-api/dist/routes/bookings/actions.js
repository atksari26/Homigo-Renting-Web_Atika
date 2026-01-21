"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prisma_1 = require("../../lib/prisma");
const auth_1 = require("../../middlewares/auth");
const dayjs_1 = __importDefault(require("dayjs"));
const email_1 = require("../../utils/email");
const router = (0, express_1.Router)();
const getAuthUser = (req) => {
    return req.user;
};
router.post("/:id/approve", auth_1.requireAuth, (0, auth_1.requireRole)("TENANT"), async (req, res, next) => {
    try {
        const { id } = req.params;
        const booking = await prisma_1.prisma.booking.update({
            where: { id },
            data: {
                paymentStatus: "APPROVED",
                status: "CONFIRMED",
            },
            include: {
                user: true,
                property: true,
                room: true,
            },
        });
        await prisma_1.prisma.transaction.upsert({
            where: { bookingId: id },
            create: {
                bookingId: id,
                amount: booking.totalPrice,
                paidAt: new Date(),
            },
            update: {
                amount: booking.totalPrice,
                paidAt: new Date(),
            },
        });
        if (booking.user.email) {
            try {
                await (0, email_1.sendMail)({
                    to: booking.user.email,
                    subject: "Homigo - Booking Confirmed ✅",
                    html: (0, email_1.bookingConfirmedTemplate)({
                        property: booking.property.name,
                        room: booking.room.name,
                        checkIn: (0, dayjs_1.default)(booking.checkInDate).format("DD MMMM YYYY"),
                        checkOut: (0, dayjs_1.default)(booking.checkOutDate).format("DD MMMM YYYY"),
                        total: `Rp ${booking.totalPrice.toLocaleString()}`,
                    }),
                });
                console.log(`📧 Confirmation email sent to ${booking.user.email}`);
            }
            catch (emailError) {
                console.error("⚠️ Email sending failed:", emailError);
            }
        }
        console.log(`✅ Booking approved: ${id}`);
        return res.json({
            message: "Booking approved successfully",
            booking,
        });
    }
    catch (error) {
        console.error("❌ Error approving booking:", error);
        next(error);
    }
});
router.post("/:id/reject", auth_1.requireAuth, (0, auth_1.requireRole)("TENANT"), async (req, res, next) => {
    try {
        const { id } = req.params;
        const booking = await prisma_1.prisma.booking.update({
            where: { id },
            data: { paymentStatus: "REJECTED" },
        });
        console.log(`❌ Payment rejected for booking: ${id}`);
        return res.json({
            message: "Payment proof rejected",
            booking,
        });
    }
    catch (error) {
        console.error("❌ Error rejecting booking:", error);
        next(error);
    }
});
router.delete("/:id", auth_1.requireAuth, async (req, res, next) => {
    try {
        const { id } = req.params;
        const user = getAuthUser(req);
        const booking = await prisma_1.prisma.booking.findUnique({
            where: { id },
        });
        if (!booking) {
            return res.status(404).json({ message: "Booking not found" });
        }
        if (booking.userId !== user.id) {
            return res.status(403).json({ message: "Unauthorized" });
        }
        if (booking.status === "CONFIRMED") {
            return res.status(400).json({
                message: "Cannot cancel confirmed bookings",
            });
        }
        await prisma_1.prisma.booking.update({
            where: { id },
            data: { status: "CANCELLED" },
        });
        console.log(`🚫 Booking cancelled: ${id}`);
        return res.json({ message: "Booking cancelled successfully" });
    }
    catch (error) {
        console.error("❌ Error cancelling booking:", error);
        next(error);
    }
});
exports.default = router;
