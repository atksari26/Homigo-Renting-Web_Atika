"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.uploadImage = uploadImage;
exports.uploadAvatarBuffer = uploadAvatarBuffer;
exports.destroyByPublicId = destroyByPublicId;
exports.uploadPaymentProofBuffer = uploadPaymentProofBuffer;
const cloudinary_1 = require("cloudinary");
const env_1 = require("../config/env");
cloudinary_1.v2.config({
    cloud_name: env_1.env.CLOUDINARY_CLOUD_NAME,
    api_key: env_1.env.CLOUDINARY_API_KEY,
    api_secret: env_1.env.CLOUDINARY_API_SECRET,
});
async function uploadImage(base64) {
    const res = await cloudinary_1.v2.uploader.upload(base64, { folder: "homigo/payment-proof" });
    return res.secure_url;
}
async function uploadAvatarBuffer(userId, buffer) {
    return new Promise((resolve, reject) => {
        const stream = cloudinary_1.v2.uploader.upload_stream({
            folder: "avatars",
            public_id: `user-${userId}`,
            overwrite: true,
            invalidate: true,
            resource_type: "image",
            unique_filename: false,
        }, (error, result) => {
            if (error || !result)
                return reject(error);
            resolve({ secure_url: result.secure_url, public_id: result.public_id });
        });
        stream.end(buffer);
    });
}
async function destroyByPublicId(publicId) {
    try {
        await cloudinary_1.v2.uploader.destroy(publicId, { invalidate: true });
    }
    catch (e) {
        // swallow delete errors
    }
}
async function uploadPaymentProofBuffer(bookingId, buffer) {
    return new Promise((resolve, reject) => {
        const stream = cloudinary_1.v2.uploader.upload_stream({
            folder: "payment-proofs",
            public_id: `payment-${bookingId}`,
            overwrite: true,
            invalidate: true,
            resource_type: "image",
            unique_filename: false,
        }, (error, result) => {
            if (error || !result)
                return reject(error);
            resolve({ secure_url: result.secure_url, public_id: result.public_id });
        });
        stream.end(buffer);
    });
}
