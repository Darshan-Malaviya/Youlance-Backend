const mongoose = require("mongoose");

const subscriptionWebhookEventSchema = new mongoose.Schema({
    notificationUUID: {
        type: String,
        required: true,
        unique: true,
        index: true,
    },
    notificationType: {
        type: String,
        required: false,
    },
    subtype: {
        type: String,
        required: false,
    },
    signedPayload: {
        type: String,
        required: true,
    },
    payload: {
        type: Object,
        required: false,
    },
    processed: {
        type: Boolean,
        default: false,
    },
    processingError: {
        type: String,
        required: false,
    },
}, { timestamps: true });

const SubscriptionWebhookEvent = mongoose.model("SubscriptionWebhookEvent", subscriptionWebhookEventSchema);

module.exports = SubscriptionWebhookEvent;
