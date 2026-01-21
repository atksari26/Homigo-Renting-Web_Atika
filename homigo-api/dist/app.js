"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const morgan_1 = __importDefault(require("morgan"));
const express_2 = require("express");
const scheduler_1 = require("./jobs/scheduler");
// Routes
const auth_1 = __importDefault(require("./routes/auth"));
const properties_1 = __importDefault(require("./routes/properties"));
const bookings_1 = __importDefault(require("./routes/bookings"));
const reviews_1 = __importDefault(require("./routes/reviews"));
const reports_1 = __importDefault(require("./routes/reports"));
const categories_1 = __importDefault(require("./routes/categories"));
const facilities_1 = __importDefault(require("./routes/facilities"));
const rooms_1 = __importDefault(require("./routes/rooms"));
const geo_1 = __importDefault(require("./routes/geo"));
const user_1 = __importDefault(require("./routes/user"));
const upload_1 = __importDefault(require("./routes/upload"));
const season_rates_1 = __importDefault(require("./routes/season-rates"));
const availability_1 = __importDefault(require("./routes/availability"));
const tenant_1 = __importDefault(require("./routes/tenant"));
if (process.env.NODE_ENV === "production" ||
    process.env.ENABLE_CRON === "true") {
    (0, scheduler_1.setupCronJobs)();
}
const app = (0, express_1.default)();
// Middlewares
app.use((0, helmet_1.default)());
app.use((0, cors_1.default)({
    origin: [
        "http://localhost:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3000",
        process.env.FRONTEND_URL || "",
    ],
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
}));
app.use((0, morgan_1.default)("dev"));
app.use((0, express_2.json)({ limit: "2mb" }));
app.use((0, express_2.urlencoded)({ extended: true }));
// Health check
app.get("/health", (_req, res) => res.json({ status: "ok", timestamp: new Date().toISOString() }));
// Routes
app.use("/auth", auth_1.default);
app.use("/properties", properties_1.default);
app.use("/bookings", bookings_1.default);
app.use("/reviews", reviews_1.default);
app.use("/season-rates", season_rates_1.default);
app.use("/availability", availability_1.default);
app.use("/reports", reports_1.default);
app.use("/categories", categories_1.default);
app.use("/facilities", facilities_1.default);
app.use("/users", user_1.default);
app.use("/upload", upload_1.default);
app.use("/geo", geo_1.default);
app.use("/tenant", tenant_1.default);
app.use("/rooms", rooms_1.default);
app.use("/tenant/properties", tenant_1.default);
exports.default = app;
