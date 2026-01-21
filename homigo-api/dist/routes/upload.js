"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middlewares/auth");
const cloudinary_1 = require("../utils/cloudinary");
const zod_1 = require("zod");
const router = (0, express_1.Router)();
router.post("/image", auth_1.requireAuth, async (req, res) => {
    const schema = zod_1.z.object({ base64: zod_1.z.string() });
    const p = schema.safeParse(req.body);
    if (!p.success)
        return res.status(400).json({ message: "Invalid data" });
    const url = await (0, cloudinary_1.uploadImage)(p.data.base64);
    return res.json({ url });
});
exports.default = router;
