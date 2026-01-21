"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const axios_1 = __importDefault(require("axios"));
const zod_1 = require("zod");
const env_1 = require("../config/env");
const router = (0, express_1.Router)();
router.get("/cities", async (req, res) => {
    const schema = zod_1.z.object({ q: zod_1.z.string().min(1) });
    const p = schema.safeParse(req.query);
    if (!p.success)
        return res.status(400).json({ message: "Query required" });
    if (!env_1.env.RESEND_API_KEY && !process.env.OPENCAGE_API_KEY) {
        // expecting OPENCAGE_API_KEY set; if not, return empty
    }
    const key = process.env.OPENCAGE_API_KEY || "";
    try {
        const resp = await axios_1.default.get("https://api.opencagedata.com/geocode/v1/json", { params: { q: p.data.q, key, limit: 5 } });
        const cities = (resp.data.results || []).map((r) => ({ city: r.components.city || r.components.town || r.components.village || r.components.state || r.formatted, lat: r.geometry.lat, lng: r.geometry.lng }));
        return res.json({ items: cities });
    }
    catch (e) {
        return res.status(500).json({ message: "Failed to fetch from OpenCage" });
    }
});
exports.default = router;
