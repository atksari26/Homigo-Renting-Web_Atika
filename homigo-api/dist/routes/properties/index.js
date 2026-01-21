"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const list_1 = __importDefault(require("./list"));
const manage_1 = __importDefault(require("./manage"));
const images_1 = __importDefault(require("./images"));
const router = (0, express_1.Router)();
router.use("/", list_1.default);
router.use("/", manage_1.default);
router.use("/", images_1.default);
exports.default = router;
