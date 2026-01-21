"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.transporter = void 0;
exports.sendMail = sendMail;
exports.verificationEmailTemplate = verificationEmailTemplate;
exports.resetPasswordTemplate = resetPasswordTemplate;
exports.bookingConfirmedTemplate = bookingConfirmedTemplate;
exports.reminderEmailTemplate = reminderEmailTemplate;
exports.sendVerificationEmail = sendVerificationEmail;
exports.sendPasswordResetEmail = sendPasswordResetEmail;
exports.sendBookingConfirmation = sendBookingConfirmation;
exports.sendBookingReminder = sendBookingReminder;
const nodemailer_1 = __importDefault(require("nodemailer"));
const fs_1 = require("fs");
const path_1 = require("path");
const env_1 = require("../config/env");
exports.transporter = nodemailer_1.default.createTransport({
    host: env_1.env.SMTP_HOST,
    port: env_1.env.SMTP_PORT,
    secure: false,
    requireTLS: true,
    auth: env_1.env.SMTP_USER
        ? {
            user: env_1.env.SMTP_USER,
            pass: env_1.env.SMTP_PASS,
        }
        : undefined,
});
const templatesDir = (0, path_1.join)(__dirname, "../../emails");
function loadTemplate(filename) {
    try {
        return (0, fs_1.readFileSync)((0, path_1.join)(templatesDir, filename), "utf-8");
    }
    catch (error) {
        console.error(`Failed to load template: ${filename}`, error);
        return "";
    }
}
const templates = {
    verification: loadTemplate("verification.html"),
    reset: loadTemplate("reset.html"),
    bookingConfirmed: loadTemplate("booking-confirmed.html"),
    reminder: loadTemplate("reminder.html"),
};
async function sendMail({ to, subject, html, }) {
    try {
        return await exports.transporter.sendMail({
            from: `Homigo <${env_1.env.SMTP_USER || "no-reply@homigo.local"}>`,
            to,
            subject,
            html,
        });
    }
    catch (e) {
        if (env_1.env.RESEND_API_KEY) {
            const response = await fetch("https://api.resend.com/emails", {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${env_1.env.RESEND_API_KEY}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    from: env_1.env.SMTP_USER || "no-reply@homigo.local",
                    to,
                    subject,
                    html,
                }),
            });
            if (!response.ok) {
                throw new Error(`Resend API failed: ${response.statusText}`);
            }
            return { messageId: "resend" };
        }
        throw e;
    }
}
function replaceVars(template, vars) {
    let result = template;
    for (const [key, value] of Object.entries(vars)) {
        result = result.replace(new RegExp(`{{${key}}}`, "g"), value);
    }
    return result;
}
function verificationEmailTemplate(link) {
    if (!templates.verification) {
        return `Click the link below to verify and set your password (valid 1 hour):\n\n${link}`;
    }
    return replaceVars(templates.verification, { link });
}
function resetPasswordTemplate(link) {
    if (!templates.reset) {
        return `Click the link below to set a new password:\n\n${link}`;
    }
    return replaceVars(templates.reset, { link });
}
function bookingConfirmedTemplate(details) {
    if (!templates.bookingConfirmed) {
        return `Your booking is confirmed.\n\nProperty: ${details.property}\nRoom: ${details.room}\nCheck-in: ${details.checkIn}\nCheck-out: ${details.checkOut}\nTotal: ${details.total}`;
    }
    return replaceVars(templates.bookingConfirmed, {
        property: details.property,
        room: details.room,
        checkIn: details.checkIn,
        checkOut: details.checkOut,
        total: details.total,
    });
}
function reminderEmailTemplate(details) {
    if (!templates.reminder) {
        return `Reminder: check-in tomorrow for ${details.property} on ${details.checkIn}.`;
    }
    return replaceVars(templates.reminder, {
        property: details.property,
        checkIn: details.checkIn,
    });
}
async function sendVerificationEmail(to, link) {
    return sendMail({
        to,
        subject: "Verify Your Email - Homigo",
        html: verificationEmailTemplate(link),
    });
}
async function sendPasswordResetEmail(to, link) {
    return sendMail({
        to,
        subject: "Reset Your Password - Homigo",
        html: resetPasswordTemplate(link),
    });
}
async function sendBookingConfirmation(to, details) {
    return sendMail({
        to,
        subject: "Booking Confirmed - Homigo",
        html: bookingConfirmedTemplate(details),
    });
}
async function sendBookingReminder(to, details) {
    return sendMail({
        to,
        subject: "Check-in Reminder - Homigo",
        html: reminderEmailTemplate(details),
    });
}
