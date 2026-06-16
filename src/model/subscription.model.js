const mongoose = require("mongoose");

const subscriptionSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true,
    },
    productId: {
        type: String,
        required: true,
        trim: true,
    },
    originalTransactionId: {
        type: String,
        required: true,
        trim: true,
        index: true,
    },
    latestTransactionId: {
        type: String,
        required: true,
        trim: true,
    },
    status: {
        type: String,
        enum: ["active", "expired", "cancelled", "billing_retry", "refunded"],
        default: "expired",
        index: true,
    },
    purchaseDate: {
        type: Date,
        required: false,
    },
    expiresDate: {
        type: Date,
        required: false,
        index: true,
    },
    cancellationDate: {
        type: Date,
        required: false,
    },
    environment: {
        type: String,
        enum: ["Sandbox", "Production", "UNKNOWN"],
        default: "UNKNOWN",
    },
    latestSignedTransactionInfo: {
        type: String,
        required: false,
    },
    latestSignedRenewalInfo: {
        type: String,
        required: false,
    },
    autoRenewStatus: {
        type: Boolean,
        default: false,
    },
    isInBillingRetryPeriod: {
        type: Boolean,
        default: false,
    },
    entitlementSource: {
        type: String,
        enum: ["verify", "restore", "webhook"],
        default: "verify",
    },
    rawLastAppleTransaction: {
        type: Object,
        required: false,
    },
    rawLastAppleRenewal: {
        type: Object,
        required: false,
    },
}, { timestamps: true });

subscriptionSchema.index({ originalTransactionId: 1 }, { unique: true });
subscriptionSchema.index({ userId: 1, purchaseDate: -1 });
subscriptionSchema.index({ userId: 1, status: 1, expiresDate: -1 });

const Subscription = mongoose.model("Subscription", subscriptionSchema);

module.exports = Subscription;
