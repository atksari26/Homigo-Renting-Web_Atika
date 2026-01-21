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
const express_1 = require("express");
const auth_1 = require("../middlewares/auth");
const prisma_1 = require("../lib/prisma");
const zod_1 = require("zod");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const multer_1 = __importDefault(require("multer"));
const env_1 = require("../config/env");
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
// ==========================================
// GET /users/me - Get current user profile
// ==========================================
router.get("/me", auth_1.requireAuth, async (req, res, next) => {
    try {
        const userId = req.user.id;
        const user = await prisma_1.prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                email: true,
                name: true,
                avatarUrl: true,
                role: true,
                isVerified: true,
                createdAt: true,
                updatedAt: true,
            },
        });
        if (!user) {
            return res.status(404).json({
                code: "USER_NOT_FOUND",
                message: "Pengguna tidak ditemukan",
            });
        }
        console.log(`✅ User profile fetched: ${user.email}`);
        return res.json(user);
    }
    catch (error) {
        console.error("❌ Error fetching user profile:", error);
        next(error);
    }
});
// ==========================================
// POST /users/me/avatar - Upload user avatar
// ==========================================
router.post("/me/avatar", auth_1.requireAuth, upload.single("avatar"), async (req, res, next) => {
    try {
        const userId = req.user.id;
        const file = req.file;
        if (!file) {
            return res.status(400).json({
                code: "NO_FILE",
                message: "File avatar wajib diunggah",
            });
        }
        if (!env_1.env.CLOUDINARY_CLOUD_NAME ||
            !env_1.env.CLOUDINARY_API_KEY ||
            !env_1.env.CLOUDINARY_API_SECRET) {
            return res.status(500).json({
                code: "CLOUDINARY_NOT_CONFIGURED",
                message: "Layanan avatar belum dikonfigurasi. Harap set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, dan CLOUDINARY_API_SECRET di environment.",
            });
        }
        const current = await prisma_1.prisma.user.findUnique({
            where: { id: userId },
            select: { avatarPublicId: true },
        });
        if (current?.avatarPublicId) {
            const { destroyByPublicId } = await Promise.resolve().then(() => __importStar(require("../utils/cloudinary")));
            await destroyByPublicId(current.avatarPublicId);
        }
        const { uploadAvatarBuffer } = await Promise.resolve().then(() => __importStar(require("../utils/cloudinary")));
        let secure_url;
        let public_id;
        try {
            const result = await uploadAvatarBuffer(userId, file.buffer);
            secure_url = result.secure_url;
            public_id = result.public_id;
        }
        catch (e) {
            return res.status(500).json({
                code: "AVATAR_UPLOAD_FAILED",
                message: e?.message || "Gagal mengunggah avatar ke layanan penyimpanan",
            });
        }
        const updated = await prisma_1.prisma.user.update({
            where: { id: userId },
            data: {
                avatarUrl: secure_url,
                avatarPublicId: public_id,
            },
            select: {
                id: true,
                email: true,
                name: true,
                avatarUrl: true,
                role: true,
                isVerified: true,
                createdAt: true,
                updatedAt: true,
            },
        });
        return res.json(updated);
    }
    catch (error) {
        if (error?.message === "INVALID_MIMETYPE") {
            return res.status(400).json({
                code: "INVALID_FILE_TYPE",
                message: "Tipe file harus jpg, png, atau webp",
            });
        }
        if (error?.code === "LIMIT_FILE_SIZE") {
            return res.status(400).json({
                code: "FILE_TOO_LARGE",
                message: "Ukuran file maksimal 2MB",
            });
        }
        return res.status(500).json({
            code: "UNKNOWN_ERROR",
            message: "Terjadi kesalahan saat menyimpan avatar",
        });
    }
});
// ==========================================
// PUT /users/me - Update user profile
// ==========================================
router.put("/me", auth_1.requireAuth, async (req, res, next) => {
    try {
        const userId = req.user.id;
        const schema = zod_1.z.object({
            name: zod_1.z.string().min(1, "Nama minimal 1 karakter").optional(),
            avatarUrl: zod_1.z
                .string()
                .url("URL avatar tidak valid")
                .optional()
                .or(zod_1.z.literal("")),
        });
        const validation = schema.safeParse(req.body);
        if (!validation.success) {
            return res.status(400).json({
                code: "INVALID_DATA",
                message: "Data tidak valid",
                errors: validation.error.issues,
            });
        }
        // Remove empty avatarUrl
        const updateData = { ...validation.data };
        if (updateData.avatarUrl === "") {
            delete updateData.avatarUrl;
        }
        const user = await prisma_1.prisma.user.update({
            where: { id: userId },
            data: updateData,
            select: {
                id: true,
                email: true,
                name: true,
                avatarUrl: true,
                role: true,
                isVerified: true,
                createdAt: true,
                updatedAt: true,
            },
        });
        console.log(`✅ User profile updated: ${user.email}`);
        return res.json(user);
    }
    catch (error) {
        console.error("❌ Error updating user profile:", error);
        next(error);
    }
});
// ==========================================
// POST /users/me/password - Change password
// ==========================================
router.post("/me/password", auth_1.requireAuth, async (req, res, next) => {
    try {
        const userId = req.user.id;
        const schema = zod_1.z.object({
            oldPassword: zod_1.z.string().min(8, "Password minimal 8 karakter"),
            newPassword: zod_1.z.string().min(8, "Password baru minimal 8 karakter"),
        });
        const validation = schema.safeParse(req.body);
        if (!validation.success) {
            return res.status(400).json({
                code: "INVALID_DATA",
                message: "Data tidak valid",
                errors: validation.error.issues,
            });
        }
        const user = await prisma_1.prisma.user.findUnique({
            where: { id: userId },
        });
        if (!user) {
            return res.status(404).json({
                code: "USER_NOT_FOUND",
                message: "Pengguna tidak ditemukan",
            });
        }
        // Verify old password
        if (user.passwordHash) {
            const isValidPassword = await bcryptjs_1.default.compare(validation.data.oldPassword, user.passwordHash);
            if (!isValidPassword) {
                return res.status(401).json({
                    code: "INVALID_OLD_PASSWORD",
                    message: "Password lama salah",
                });
            }
        }
        // Check if new password is different
        if (user.passwordHash) {
            const isSamePassword = await bcryptjs_1.default.compare(validation.data.newPassword, user.passwordHash);
            if (isSamePassword) {
                return res.status(400).json({
                    code: "SAME_PASSWORD",
                    message: "Password baru tidak boleh sama dengan password lama",
                });
            }
        }
        // Hash new password
        const newPasswordHash = await bcryptjs_1.default.hash(validation.data.newPassword, 10);
        // Update password
        await prisma_1.prisma.user.update({
            where: { id: userId },
            data: { passwordHash: newPasswordHash },
        });
        console.log(`✅ Password updated for user: ${user.email}`);
        return res.json({
            code: "OK",
            message: "Password berhasil diperbarui",
        });
    }
    catch (error) {
        console.error("❌ Error changing password:", error);
        next(error);
    }
});
// ==========================================
// GET /users/me/stats - Get user statistics (optional)
// ==========================================
router.get("/me/stats", auth_1.requireAuth, async (req, res, next) => {
    try {
        const userId = req.user.id;
        const stats = await prisma_1.prisma.user.findUnique({
            where: { id: userId },
            select: {
                _count: {
                    select: {
                        bookings: true,
                        reviews: true,
                    },
                },
            },
        });
        return res.json({
            totalBookings: stats?._count.bookings || 0,
            totalReviews: stats?._count.reviews || 0,
        });
    }
    catch (error) {
        console.error("❌ Error fetching user stats:", error);
        next(error);
    }
});
exports.default = router;
