"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_cron_1 = __importDefault(require("node-cron"));
const dayjs_1 = __importDefault(require("dayjs"));
const prisma_1 = require("../lib/prisma");
const email_1 = require("../utils/email");
async function autoCancelUnpaid() {
    const threshold = (0, dayjs_1.default)().subtract(1, "hour").toDate();
    const toCancel = await prisma_1.prisma.booking.findMany({ where: { paymentStatus: "WAITING_PAYMENT", createdAt: { lt: threshold }, paymentProof: null } });
    for (const b of toCancel) {
        await prisma_1.prisma.booking.update({ where: { id: b.id }, data: { status: "CANCELLED" } });
    }
}
async function sendCheckinReminders() {
    const target = (0, dayjs_1.default)().add(1, "day").startOf("day");
    const nextDay = target.add(1, "day");
    const bookings = await prisma_1.prisma.booking.findMany({ where: { status: "CONFIRMED", checkInDate: { gte: target.toDate(), lt: nextDay.toDate() } }, include: { user: true, property: true } });
    for (const b of bookings) {
        await (0, email_1.sendMail)({ to: b.user.email, subject: "Homigo Check-in Reminder", html: (0, email_1.reminderEmailTemplate)({ property: b.property.name, checkIn: target.format("YYYY-MM-DD") }) });
    }
}
node_cron_1.default.schedule("*/10 * * * *", autoCancelUnpaid); // every 10 minutes
node_cron_1.default.schedule("0 9 * * *", sendCheckinReminders); // every day at 09:00
console.log("Cron jobs scheduled");
