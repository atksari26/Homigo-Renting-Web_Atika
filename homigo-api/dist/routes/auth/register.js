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
const crypto_1 = __importDefault(require("crypto"));
const router = (0, express_1.Router)();
function cryptoRandomString() {
    return crypto_1.default.randomBytes(32).toString("hex");
}
const registerSchema = zod_1.z.object({
    email: zod_1.z.string().email("Format email tidak valid"),
    name: zod_1.z.string().min(1, "Nama wajib diisi"),
    role: zod_1.z.enum(["USER", "TENANT"]),
});
router.post("/register", async (req, res, next) => {
    try {
        const parse = registerSchema.safeParse(req.body);
        if (!parse.success) {
            return res.status(400).json({
                code: "INVALID_DATA",
                message: "Data tidak valid",
                errors: parse.error.flatten(),
            });
        }
        const { email, name, role } = parse.data;
        const exist = await prisma_1.prisma.user.findUnique({ where: { email } });
        if (exist) {
            if (exist.isVerified) {
                return res.status(409).json({
                    code: "EMAIL_EXISTS",
                    message: "Email sudah terdaftar dan terverifikasi",
                });
            }
            console.log(`⚠️ User exists but not verified: ${email}. Resending...`);
            await prisma_1.prisma.emailVerificationToken.deleteMany({
                where: { userId: exist.id, usedAt: null },
            });
            const token = cryptoRandomString();
            await prisma_1.prisma.emailVerificationToken.create({
                data: {
                    userId: exist.id,
                    token,
                    expiresAt: (0, dayjs_1.default)().add(1, "hour").toDate(),
                },
            });
            const link = `${env_1.env.APP_URL}/verify?token=${token}`;
            await (0, email_1.sendMail)({
                to: email,
                subject: "Verify your Homigo account",
                html: (0, email_1.verificationEmailTemplate)(link),
            });
            console.log(`✅ Verification email resent to: ${email}`);
            return res.json({
                code: "OK",
                message: "Email verifikasi telah dikirim ulang",
            });
        }
        const user = await prisma_1.prisma.user.create({
            data: { email, name, role },
        });
        if (role === "TENANT") {
            await prisma_1.prisma.tenantProfile.create({ data: { userId: user.id } });
        }
        const token = cryptoRandomString();
        await prisma_1.prisma.emailVerificationToken.create({
            data: {
                userId: user.id,
                token,
                expiresAt: (0, dayjs_1.default)().add(1, "hour").toDate(),
            },
        });
        const link = `${env_1.env.APP_URL}/verify?token=${token}`;
        await (0, email_1.sendMail)({
            to: email,
            subject: "Verify your Homigo account",
            html: (0, email_1.verificationEmailTemplate)(link),
        });
        console.log(`✅ User registered: ${email}`);
        return res.json({
            code: "OK",
            message: "Email verifikasi telah dikirim",
        });
    }
    catch (e) {
        console.error("❌ Register failed:", e?.message || e);
        next(e);
    }
});
exports.default = router;
