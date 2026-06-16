const Joi = require("joi");
const { sendResponse, messages } = require("../../../helper/handleResponse");
const Subscription = require("../../../model/subscription.model");
const { getAppleClient, decodeJWSPayload, asDate, mapStatus } = require("../../../helper/appleIap");

exports.handler = async (req, res) => {
    const { transactionId, productId, signedTransactionInfo } = req.body;

    try {
        const client = getAppleClient();
        const transactionResponse = transactionId
            ? await client.getTransactionInfo(transactionId)
            : { signedTransactionInfo };

        const signedInfo = transactionResponse?.signedTransactionInfo || signedTransactionInfo;
        const decodedTransaction = decodeJWSPayload(signedInfo);

        const resolvedProductId = decodedTransaction?.productId || productId;
        if (!resolvedProductId) {
            return sendResponse(
                res,
                null,
                400,
                messages.badRequest("Product ID could not be resolved from Apple transaction.")
            );
        }

        const resolvedTransactionId = decodedTransaction?.transactionId || transactionId;
        const originalTransactionId = decodedTransaction?.originalTransactionId || resolvedTransactionId;
        if (!resolvedTransactionId || !originalTransactionId) {
            return sendResponse(
                res,
                null,
                400,
                messages.badRequest("Transaction IDs are missing in Apple transaction payload.")
            );
        }

        const expiresDate = asDate(decodedTransaction?.expiresDate);
        const cancellationDate = asDate(decodedTransaction?.revocationDate);
        const inRetry = false;
        const status = mapStatus({ expiresDate, cancellationDate, inRetry });

        const update = {
            userId: req.user._id,
            productId: resolvedProductId,
            originalTransactionId,
            latestTransactionId: resolvedTransactionId,
            status,
            purchaseDate: asDate(decodedTransaction?.purchaseDate),
            expiresDate,
            cancellationDate,
            environment: decodedTransaction?.environment || "UNKNOWN",
            latestSignedTransactionInfo: signedInfo,
            autoRenewStatus: true,
            isInBillingRetryPeriod: inRetry,
            entitlementSource: "verify",
            rawLastAppleTransaction: decodedTransaction,
        };

        await Subscription.updateOne(
            { originalTransactionId },
            { $set: update },
            { upsert: true }
        );

        return sendResponse(
            res,
            null,
            200,
            messages.successResponse("Apple subscription verified successfully.", {
                status,
                productId: resolvedProductId,
                originalTransactionId,
                transactionId: resolvedTransactionId,
                expiresAt: expiresDate,
            })
        );
    } catch (error) {
        console.log(error)
        return sendResponse(
            res,
            null,
            500,
            messages.internalServerError("Apple verification failed.", { error: error.message })
        );
    }
};

exports.rule = Joi.object({
    transactionId: Joi.string().trim().optional(),
    productId: Joi.string().trim().optional(),
    signedTransactionInfo: Joi.string().trim().optional(),
}).or("transactionId", "signedTransactionInfo").messages({
    "object.missing": "Either transactionId or signedTransactionInfo is required.",
});
