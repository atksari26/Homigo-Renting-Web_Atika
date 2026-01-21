"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const prisma_1 = require("../../lib/prisma");
const env_1 = require("../../config/env");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const router = (0, express_1.Router)();
const loginSchema = zod_1.z.object({
    email: zod_1.z.string().email("Format email tidak valid"),
    password: zod_1.z.string().min(8, "Password minimal 8 karakter"),
});
router.post("/login", async (req, res, next) => {
    try {
        const parse = loginSchema.safeParse(req.body);
        if (!parse.success) {
            return res.status(400).json({
                code: "INVALID_DATA",
                message: "Data tidak valid",
                errors: parse.error.issues,
            });
        }
        const { email, password } = parse.data;
        const user = await prisma_1.prisma.user.findUnique({ where: { email } });
        if (!user) {
            return res.status(401).json({
                code: "INVALID_CREDENTIALS",
                message: "Email atau password salah",
            });
        }
        if (!user.isVerified) {
            return res.status(401).json({
                code: "EMAIL_NOT_VERIFIED",
                message: "Email belum diverifikasi. Silakan cek inbox Anda",
            });
        }
        if (!user.passwordHash) {
            return res.status(401).json({
                code: "INVALID_CREDENTIALS",
                message: "Email atau password salah",
            });
        }
        const ok = await bcryptjs_1.default.compare(password, user.passwordHash);
        if (!ok) {
            return res.status(401).json({
                code: "INVALID_CREDENTIALS",
                message: "Email atau password salah",
            });
        }
        const token = jsonwebtoken_1.default.sign({ id: user.id, role: user.role }, env_1.env.JWT_SECRET, {
            expiresIn: "7d",
        });
        console.log(`✅ User logged in: ${email}`);
        return res.json({ code: "OK", token });
    }
    catch (e) {
        console.error("❌ Login failed:", e?.message || e);
        next(e);
    }
});
exports.default = router;
