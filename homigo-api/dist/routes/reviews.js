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
router.post("/", auth_1.requireAuth, async (req, res) => {
    const schema = zod_1.z.object({ bookingId: zod_1.z.string(), rating: zod_1.z.number().min(1).max(5), comment: zod_1.z.string().optional() });
    const p = schema.safeParse(req.body);
    if (!p.success)
        return res.status(400).json({ message: "Invalid data" });
    const booking = await prisma_1.prisma.booking.findUnique({ where: { id: p.data.bookingId } });
    if (!booking)
        return res.status(404).json({ message: "Booking not found" });
    if ((0, dayjs_1.default)(booking.checkOutDate).isAfter((0, dayjs_1.default)()))
        return res.status(400).json({ message: "Can review after check-out" });
    const exist = await prisma_1.prisma.review.findUnique({ where: { bookingId: p.data.bookingId } });
    if (exist)
        return res.status(409).json({ message: "Already reviewed" });
    const user = req.user;
    const review = await prisma_1.prisma.review.create({ data: { bookingId: p.data.bookingId, userId: user.id, rating: p.data.rating, comment: p.data.comment } });
    return res.json(review);
});
router.post("/:id/reply", auth_1.requireAuth, (0, auth_1.requireRole)("TENANT"), async (req, res) => {
    const id = req.params.id;
    const schema = zod_1.z.object({ reply: zod_1.z.string().min(1) });
    const p = schema.safeParse(req.body);
    if (!p.success)
        return res.status(400).json({ message: "Invalid data" });
    const updated = await prisma_1.prisma.review.update({ where: { id }, data: { reply: p.data.reply, repliedAt: new Date() } });
    return res.json(updated);
});
exports.default = router;
router.get("/property/:id", async (req, res) => {
    const id = req.params.id;
    const reviews = await prisma_1.prisma.review.findMany({
        where: { booking: { propertyId: id } },
        include: { user: true },
        orderBy: { createdAt: "desc" },
    });
    const items = reviews.map((r) => ({ id: r.id, userName: r.user.name || r.user.email, rating: r.rating, comment: r.comment, reply: r.reply }));
    return res.json({ items });
});
