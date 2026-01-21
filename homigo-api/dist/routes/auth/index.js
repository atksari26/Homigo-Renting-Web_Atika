"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const register_1 = __importDefault(require("./register"));
const login_1 = __importDefault(require("./login"));
const verify_1 = __importDefault(require("./verify"));
const password_1 = __importDefault(require("./password"));
const google_1 = __importDefault(require("./google"));
const router = (0, express_1.Router)();
router.use("/", register_1.default);
router.use("/", login_1.default);
router.use("/", verify_1.default);
router.use("/", password_1.default);
router.use("/google", google_1.default);
exports.default = router;
