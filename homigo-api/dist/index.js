"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const app_1 = __importDefault(require("./app"));
const prisma_1 = require("./lib/prisma");
const env_1 = require("./config/env");
const port = 4000;
async function main() {
    try {
        if (process.env.NODE_ENV !== "production") {
            process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
        }
        if (env_1.env.DATABASE_URL) {
            await prisma_1.prisma.$connect();
        }
        else {
            console.warn("DATABASE_URL not set; API will start but DB access will fail.");
        }
        app_1.default.listen(port, () => {
            console.log(`API listening on ${env_1.env.API_URL}`);
        });
    }
    catch (e) {
        console.error(e);
        process.exit(1);
    }
}
main();
