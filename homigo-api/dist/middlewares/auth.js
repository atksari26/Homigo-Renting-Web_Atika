"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireAuth = requireAuth;
exports.requireRole = requireRole;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_1 = require("../config/env");
function requireAuth(req, res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ message: "Unauthorized" });
    }
    const token = authHeader.split(" ")[1];
    try {
        const payload = jsonwebtoken_1.default.verify(token, env_1.env.JWT_SECRET);
        req.user = payload;
        return next();
    }
    catch (e) {
        if (e?.name === "TokenExpiredError") {
            res.setHeader("WWW-Authenticate", 'Bearer error="invalid_token", error_description="token expired"');
            return res.status(401).json({ code: "TOKEN_EXPIRED", message: "Token expired" });
        }
        res.setHeader("WWW-Authenticate", 'Bearer error="invalid_token"');
        return res.status(401).json({ code: "INVALID_TOKEN", message: "Invalid token" });
    }
}
function requireRole(role) {
    return (req, res, next) => {
        const user = req.user;
        if (!user)
            return res.status(401).json({ message: "Unauthorized" });
        if (user.role !== role)
            return res.status(403).json({ message: "Forbidden" });
        return next();
    };
}
