"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.calculateDynamicPrice = calculateDynamicPrice;
const prisma_1 = require("../lib/prisma");
const dayjs_1 = __importDefault(require("dayjs"));
const isSameOrBefore_1 = __importDefault(require("dayjs/plugin/isSameOrBefore"));
const isSameOrAfter_1 = __importDefault(require("dayjs/plugin/isSameOrAfter"));
dayjs_1.default.extend(isSameOrBefore_1.default);
dayjs_1.default.extend(isSameOrAfter_1.default);
async function calculateDynamicPrice(params) {
    const { roomId, checkInDate, checkOutDate } = params;
    const room = await prisma_1.prisma.room.findUnique({
        where: { id: roomId },
        include: {
            property: {
                include: {
                    seasonRates: true,
                },
            },
            seasonRates: true,
            availabilities: {
                where: {
                    date: {
                        gte: checkInDate,
                        lt: checkOutDate,
                    },
                },
            },
        },
    });
    if (!room) {
        throw new Error("Room not found");
    }
    const basePrice = Number(room.basePrice);
    const dailyPrices = [];
    let currentDate = (0, dayjs_1.default)(checkInDate);
    const endDate = (0, dayjs_1.default)(checkOutDate);
    while (currentDate.isBefore(endDate)) {
        let finalPrice = basePrice;
        let seasonalAdjustment = 0;
        let type = "base";
        const availability = room.availabilities.find((a) => (0, dayjs_1.default)(a.date).format("YYYY-MM-DD") === currentDate.format("YYYY-MM-DD"));
        if (availability?.overridePrice) {
            finalPrice = Number(availability.overridePrice);
            type = "custom";
        }
        else {
            const roomSeasonRate = room.seasonRates.find((sr) => currentDate.isSameOrAfter((0, dayjs_1.default)(sr.startDate)) &&
                currentDate.isSameOrBefore((0, dayjs_1.default)(sr.endDate)));
            if (roomSeasonRate) {
                type = "peak_season";
                if (roomSeasonRate.type === "NOMINAL") {
                    finalPrice = Number(roomSeasonRate.value);
                    seasonalAdjustment = Math.max(0, finalPrice - basePrice);
                }
                else {
                    seasonalAdjustment = (basePrice * Number(roomSeasonRate.value)) / 100;
                    finalPrice = basePrice + seasonalAdjustment;
                }
            }
            else {
                const propertySeasonRate = room.property.seasonRates.find((sr) => currentDate.isSameOrAfter((0, dayjs_1.default)(sr.startDate)) &&
                    currentDate.isSameOrBefore((0, dayjs_1.default)(sr.endDate)));
                if (propertySeasonRate) {
                    type = "peak_season";
                    if (propertySeasonRate.type === "NOMINAL") {
                        finalPrice = Number(propertySeasonRate.value);
                        seasonalAdjustment = Math.max(0, finalPrice - basePrice);
                    }
                    else {
                        seasonalAdjustment =
                            (basePrice * Number(propertySeasonRate.value)) / 100;
                        finalPrice = basePrice + seasonalAdjustment;
                    }
                }
            }
        }
        dailyPrices.push({
            date: currentDate.format("YYYY-MM-DD"),
            basePrice,
            seasonalAdjustment,
            finalPrice: Math.round(finalPrice),
            type,
        });
        currentDate = currentDate.add(1, "day");
    }
    const totalPrice = dailyPrices.reduce((sum, day) => sum + day.finalPrice, 0);
    const nights = dailyPrices.length;
    const averageNightlyPrice = Math.round(totalPrice / nights);
    return {
        dailyPrices,
        totalPrice,
        averageNightlyPrice,
        nights,
    };
}
