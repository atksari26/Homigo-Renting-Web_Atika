"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.applySeasonRates = applySeasonRates;
function applySeasonRates(base, rates) {
    let price = base;
    for (const r of rates) {
        const val = Number(r.value);
        if (r.type === "NOMINAL")
            price = price + val;
        else
            price = price + price * (val / 100);
    }
    return Math.max(0, Math.round(price));
}
