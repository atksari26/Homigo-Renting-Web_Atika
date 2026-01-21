"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const prisma_1 = require("../../lib/prisma");
const env_1 = require("../../config/env");
const email_1 = require("../../utils/email");
const dayjs_1 = __importDefault(require("dayjs"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const crypto_1 = __importDefault(require("crypto"));
const router = (0, express_1.Router)();
function cryptoRandomString() {
    return crypto_1.default.randomBytes(32).toString("hex");
}
router.post("/forgot-password", async (req, res, next) => {
    try {
        const schema = zod_1.z.object({
            email: zod_1.z.string().email("Format email tidak valid"),
        });
        const parse = schema.safeParse(req.body);
        if (!parse.success) {
            return res.status(400).json({
                code: "INVALID_DATA",
                message: "Format email tidak valid",
                errors: parse.error.issues,
            });
        }
        const { email } = parse.data;
        const user = await prisma_1.prisma.user.findUnique({ where: { email } });
        if (user) {
            await prisma_1.prisma.passwordResetToken.deleteMany({
                where: { userId: user.id, usedAt: null },
            });
            const token = cryptoRandomString();
            await prisma_1.prisma.passwordResetToken.create({
                data: {
                    userId: user.id,
                    token,
                    expiresAt: (0, dayjs_1.default)().add(1, "hour").toDate(),
                },
            });
            const link = `${env_1.env.APP_URL}/reset-password?token=${token}`;
            try {
                await (0, email_1.sendMail)({
                    to: email,
                    subject: "Reset Password - Homigo",
                    html: (0, email_1.resetPasswordTemplate)(link),
                });
                console.log(`✅ Reset password email sent to: ${email}`);
            }
            catch (emailError) {
                console.error("❌ Failed to send reset email:", emailError);
                return res.status(500).json({
                    code: "EMAIL_FAILED",
                    message: "Gagal mengirim email. Silakan coba lagi.",
                });
            }
        }
        else {
            console.log(`⚠️ Reset requested for non-existent email: ${email}`);
        }
        return res.json({
            code: "OK",
            message: "Jika email terdaftar, link reset password telah dikirim",
        });
    }
    catch (e) {
        console.error("❌ Forgot password failed:", e?.message || e);
        next(e);
    }
});
router.post("/reset-password", async (req, res, next) => {
    try {
        const schema = zod_1.z.object({
            token: zod_1.z.string().min(1, "Token wajib diisi"),
            password: zod_1.z.string().min(8, "Password minimal 8 karakter"),
        });
        const parse = schema.safeParse(req.body);
        if (!parse.success) {
            return res.status(400).json({
                code: "INVALID_DATA",
                message: "Data tidak valid",
                errors: parse.error.issues,
            });
        }
        const { token, password } = parse.data;
        const rt = await prisma_1.prisma.passwordResetToken.findUnique({
            where: { token },
            include: { user: true },
        });
        if (!rt) {
            return res.status(404).json({
                code: "TOKEN_NOT_FOUND",
                message: "Token tidak valid atau sudah kedaluwarsa",
            });
        }
        if (rt.usedAt) {
            return res.status(409).json({
                code: "TOKEN_USED",
                message: "Token sudah digunakan. Silakan request link reset baru",
            });
        }
        if ((0, dayjs_1.default)(rt.expiresAt).isBefore((0, dayjs_1.default)())) {
            return res.status(410).json({
                code: "TOKEN_EXPIRED",
                message: "Token kedaluwarsa. Silakan request link baru",
            });
        }
        if (rt.user.passwordHash) {
            const isSame = await bcryptjs_1.default.compare(password, rt.user.passwordHash);
            if (isSame) {
                return res.status(400).json({
                    code: "SAME_PASSWORD",
                    message: "Password baru tidak boleh sama dengan password lama",
                });
            }
        }
        const hash = await bcryptjs_1.default.hash(password, 10);
        await prisma_1.prisma.$transaction([
            prisma_1.prisma.user.update({
                where: { id: rt.userId },
                data: { passwordHash: hash },
            }),
            prisma_1.prisma.passwordResetToken.update({
                where: { id: rt.id },
                data: { usedAt: new Date() },
            }),
        ]);
        console.log(`✅ Password reset successful for user: ${rt.user.email}`);
        return res.json({
            code: "OK",
            message: "Password berhasil diperbarui",
        });
    }
    catch (e) {
        console.error("❌ Reset password failed:", e?.message || e);
        next(e);
    }
});
exports.default = router;
