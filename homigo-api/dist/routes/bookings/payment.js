"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prisma_1 = require("../../lib/prisma");
const auth_1 = require("../../middlewares/auth");
const multer_1 = __importDefault(require("multer"));
const cloudinary_1 = require("../../utils/cloudinary");
const router = (0, express_1.Router)();
const storage = multer_1.default.memoryStorage();
const upload = (0, multer_1.default)({
    storage,
    limits: { fileSize: 2 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
        const allowed = ["image/jpeg", "image/png", "image/webp"];
        if (!allowed.includes(file.mimetype)) {
            const err = new Error("INVALID_MIMETYPE");
            return cb(err);
        }
        cb(null, true);
    },
});
const getAuthUser = (req) => {
    return req.user;
};
router.post("/:id/payment-proof", auth_1.requireAuth, upload.single("paymentProof"), async (req, res, next) => {
    try {
        const { id } = req.params;
        const user = getAuthUser(req);
        const file = req.file;
        if (!file) {
            return res.status(400).json({
                message: "Payment proof image file is required",
            });
        }
        const booking = await prisma_1.prisma.booking.findUnique({ where: { id } });
        if (!booking) {
            return res.status(404).json({ message: "Booking not found" });
        }
        if (booking.userId !== user.id) {
            return res.status(403).json({ message: "Unauthorized" });
        }
        if (booking.paymentStatus !== "PENDING") {
            return res.status(400).json({
                message: "Payment proof already uploaded or booking already processed",
            });
        }
        const { secure_url } = await (0, cloudinary_1.uploadPaymentProofBuffer)(id, file.buffer);
        await prisma_1.prisma.paymentProof.upsert({
            where: { bookingId: id },
            update: { imageUrl: secure_url },
            create: { bookingId: id, imageUrl: secure_url },
        });
        await prisma_1.prisma.booking.update({
            where: { id },
            data: { paymentStatus: "WAITING_CONFIRMATION" },
        });
        console.log(`✅ Payment proof uploaded for booking ${id}`);
        return res.json({
            message: "Payment proof uploaded successfully",
            imageUrl: secure_url,
        });
    }
    catch (error) {
        if (error?.message === "INVALID_MIMETYPE") {
            return res
                .status(400)
                .json({ message: "File must be jpg, png, or webp" });
        }
        if (error?.code === "LIMIT_FILE_SIZE") {
            return res
                .status(400)
                .json({ message: "File size must be less than 2MB" });
        }
        console.error("❌ Error uploading payment proof:", error);
        next(error);
    }
});
exports.default = router;
