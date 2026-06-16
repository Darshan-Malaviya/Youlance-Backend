const Joi = require("joi");
const { sendResponse, messages } = require("../../../helper/handleResponse");
const Subscription = require("../../../model/subscription.model");
const SubscriptionWebhookEvent = require("../../../model/subscriptionWebhookEvent.model");
const { decodeJWSPayload, asDate, mapStatus } = require("../../../helper/appleIap");

const resolveRenewalDetails = (signedRenewalInfo) => {
    if (!signedRenewalInfo) {
        return { decodedRenewal: null, autoRenewStatus: false, inRetry: false };
    }

    const decodedRenewal = decodeJWSPayload(signedRenewalInfo);
    const autoRenewStatus = Number(decodedRenewal?.autoRenewStatus) === 1;
    const inRetry = Number(decodedRenewal?.isInBillingRetryPeriod) === 1;

    return { decodedRenewal, autoRenewStatus, inRetry };
};

exports.handler = async (req, res) => {
    const { signedPayload } = req.body;

    try {
        const notification = decodeJWSPayload(signedPayload);
        const notificationUUID = notification?.notificationUUID;
        const notificationType = notification?.notificationType;
        const subtype = notification?.subtype || null;

        if (!notificationUUID) {
            return sendResponse(
                res,
                null,
                400,
                messages.badRequest("notificationUUID missing from Apple webhook payload.")
            );
        }

        const existingEvent = await SubscriptionWebhookEvent.findOne({ notificationUUID });
        if (existingEvent?.processed) {
            return res.sendStatus(200);
        }

        const savedEvent = await SubscriptionWebhookEvent.findOneAndUpdate(
            { notificationUUID },
            {
                $set: {
                    notificationUUID,
                    notificationType,
                    subtype,
                    signedPayload,
                    payload: notification,
                }
            },
            { upsert: true, new: true }
        );

        const signedTransactionInfo = notification?.data?.signedTransactionInfo || null;
        if (signedTransactionInfo) {
            const decodedTransaction = decodeJWSPayload(signedTransactionInfo);
            const transactionId = decodedTransaction?.transactionId;
            const originalTransactionId = decodedTransaction?.originalTransactionId || transactionId;
            const productId = decodedTransaction?.productId;
            const cancellationDate = asDate(decodedTransaction?.revocationDate);
            const expiresDate = asDate(decodedTransaction?.expiresDate);
            const purchaseDate = asDate(decodedTransaction?.purchaseDate);

            const signedRenewalInfo = notification?.data?.signedRenewalInfo || null;
            const { decodedRenewal, autoRenewStatus, inRetry } = resolveRenewalDetails(signedRenewalInfo);

            if (transactionId && originalTransactionId && productId) {
                const status = mapStatus({
                    notificationType,
                    expiresDate,
                    cancellationDate,
                    inRetry,
                });

                await Subscription.updateOne(
                    { originalTransactionId },
                    {
                        $set: {
                            productId,
                            originalTransactionId,
                            latestTransactionId: transactionId,
                            status,
                            purchaseDate,
                            expiresDate,
                            cancellationDate,
                            environment: decodedTransaction?.environment || "UNKNOWN",
                            latestSignedTransactionInfo: signedTransactionInfo,
                            latestSignedRenewalInfo: signedRenewalInfo,
                            autoRenewStatus,
                            isInBillingRetryPeriod: inRetry,
                            entitlementSource: "webhook",
                            rawLastAppleTransaction: decodedTransaction,
                            rawLastAppleRenewal: decodedRenewal,
                        }
                    },
                    { upsert: false }
                );
            }
        }

        savedEvent.processed = true;
        savedEvent.processingError = "";
        await savedEvent.save();

        return res.sendStatus(200);
    } catch (error) {
        await SubscriptionWebhookEvent.findOneAndUpdate(
            { notificationUUID: req.body?.notificationUUID || `failed-${Date.now()}` },
            {
                $set: {
                    signedPayload: req.body?.signedPayload || "",
                    processed: false,
                    processingError: error.message,
                }
            },
            { upsert: true }
        );

        return sendResponse(
            res,
            null,
            500,
            messages.internalServerError("Failed to process Apple webhook.", { error: error.message })
        );
    }
};

exports.rule = Joi.object({
    signedPayload: Joi.string().trim().required().messages({
        "any.required": "signedPayload is required.",
        "string.base": "signedPayload must be a string.",
        "string.empty": "signedPayload cannot be empty.",
    }),
});
