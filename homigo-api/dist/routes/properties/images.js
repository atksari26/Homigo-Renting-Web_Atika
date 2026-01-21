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
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prisma_1 = require("../../lib/prisma");
const zod_1 = require("zod");
const auth_1 = require("../../middlewares/auth");
const router = (0, express_1.Router)();
router.post("/:id/images", auth_1.requireAuth, (0, auth_1.requireRole)("TENANT"), async (req, res, next) => {
    try {
        const id = req.params.id;
        const schema = zod_1.z.object({ base64: zod_1.z.string() });
        const p = schema.safeParse(req.body);
        if (!p.success) {
            return res.status(400).json({ message: "Invalid data" });
        }
        const { uploadImage } = await Promise.resolve().then(() => __importStar(require("../../utils/cloudinary")));
        const url = await uploadImage(p.data.base64);
        const img = await prisma_1.prisma.propertyImage.create({
            data: { propertyId: id, url },
        });
        return res.json(img);
    }
    catch (error) {
        console.error("❌ Error uploading image:", error);
        next(error);
    }
});
router.delete("/images/:imageId", auth_1.requireAuth, (0, auth_1.requireRole)("TENANT"), async (req, res, next) => {
    try {
        const imageId = req.params.imageId;
        await prisma_1.prisma.propertyImage.delete({ where: { id: imageId } });
        return res.json({ message: "Image deleted" });
    }
    catch (error) {
        console.error("❌ Error deleting image:", error);
        next(error);
    }
});
exports.default = router;
