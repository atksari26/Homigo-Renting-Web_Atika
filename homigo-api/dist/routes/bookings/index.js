"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const create_1 = __importDefault(require("./create"));
const list_1 = __importDefault(require("./list"));
const payment_1 = __importDefault(require("./payment"));
const actions_1 = __importDefault(require("./actions"));
const router = (0, express_1.Router)();
router.use("/", create_1.default);
router.use("/", list_1.default);
router.use("/", payment_1.default);
router.use("/", actions_1.default);
exports.default = router;
