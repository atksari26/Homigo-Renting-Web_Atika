"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.setupCronJobs = setupCronJobs;
const node_cron_1 = __importDefault(require("node-cron"));
const auto_cancel_1 = require("./auto-cancel");
const email_reminders_1 = require("./email-reminders");
/**
 * Setup cron jobs for background tasks
 */
function setupCronJobs() {
    node_cron_1.default.schedule("*/10 * * * *", async () => {
        await (0, auto_cancel_1.autoCancelExpiredBookings)();
    });
    node_cron_1.default.schedule("0 9 * * *", async () => {
        await (0, email_reminders_1.sendCheckInReminders)();
    });
}
