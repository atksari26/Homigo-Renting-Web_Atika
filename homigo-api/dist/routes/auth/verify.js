"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const prisma_1 = require("../../lib/prisma");
const dayjs_1 = __importDefault(require("dayjs"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const router = (0, express_1.Router)();
const verifySchema = zod_1.z.object({
    token: zod_1.z.string().min(1, "Token wajib diisi"),
    password: zod_1.z.string().min(8, "Password minimal 8 karakter"),
});
router.post("/verify", async (req, res, next) => {
    try {
        const parse = verifySchema.safeParse(req.body);
        if (!parse.success) {
            return res.status(400).json({
                code: "INVALID_DATA",
                message: "Data tidak valid",
                errors: parse.error.issues,
            });
        }
        const { token, password } = parse.data;
        const vt = await prisma_1.prisma.emailVerificationToken.findUnique({
            where: { token },
        });
        if (!vt) {
            return res.status(404).json({
                code: "TOKEN_NOT_FOUND",
                message: "Token tidak ditemukan atau sudah tidak valid",
            });
        }
        if (vt.usedAt) {
            return res.status(409).json({
                code: "TOKEN_USED",
                message: "Token sudah digunakan. Silakan request email verifikasi baru",
            });
        }
        if ((0, dayjs_1.default)(vt.expiresAt).isBefore((0, dayjs_1.default)())) {
            return res.status(410).json({
                code: "TOKEN_EXPIRED",
                message: "Token kedaluwarsa. Silakan request email verifikasi baru",
            });
        }
        const hash = await bcryptjs_1.default.hash(password, 10);
        await prisma_1.prisma.$transaction([
            prisma_1.prisma.user.update({
                where: { id: vt.userId },
                data: { isVerified: true, passwordHash: hash },
            }),
            prisma_1.prisma.emailVerificationToken.update({
                where: { id: vt.id },
                data: { usedAt: new Date() },
            }),
        ]);
        console.log(`✅ Email verified for user: ${vt.userId}`);
        return res.json({
            code: "OK",
            message: "Email terverifikasi",
        });
    }
    catch (e) {
        console.error("❌ Verify failed:", e?.message || e);
        next(e);
    }
});
exports.default = router;
