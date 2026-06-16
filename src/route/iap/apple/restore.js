const Joi = require("joi");
const { sendResponse, messages } = require("../../../helper/handleResponse");
const Subscription = require("../../../model/subscription.model");
const { decodeJWSPayload, asDate, mapStatus } = require("../../../helper/appleIap");

exports.handler = async (req, res) => {
    const { signedTransactions } = req.body;

    try {
        const operations = signedTransactions.map((signedInfo) => {
            const decodedTransaction = decodeJWSPayload(signedInfo);
            const transactionId = decodedTransaction?.transactionId;
            const originalTransactionId = decodedTransaction?.originalTransactionId || transactionId;
            const productId = decodedTransaction?.productId;

            if (!transactionId || !originalTransactionId || !productId) {
                throw new Error("One of the restored transactions is missing required fields.");
            }

            const expiresDate = asDate(decodedTransaction?.expiresDate);
            const cancellationDate = asDate(decodedTransaction?.revocationDate);
            const status = mapStatus({ expiresDate, cancellationDate, inRetry: false });

            return {
                updateOne: {
                    filter: { originalTransactionId },
                    update: {
                        $set: {
                            userId: req.user._id,
                            productId,
                            originalTransactionId,
                            latestTransactionId: transactionId,
                            status,
                            purchaseDate: asDate(decodedTransaction?.purchaseDate),
                            expiresDate,
                            cancellationDate,
                            environment: decodedTransaction?.environment || "UNKNOWN",
                            latestSignedTransactionInfo: signedInfo,
                            entitlementSource: "restore",
                            rawLastAppleTransaction: decodedTransaction,
                        }
                    },
                    upsert: true,
                }
            };
        });

        if (operations.length) {
            await Subscription.bulkWrite(operations);
        }

        return sendResponse(
            res,
            null,
            200,
            messages.successResponse("Restored subscriptions processed successfully.", {
                restoredCount: operations.length,
            })
        );
    } catch (error) {
        return sendResponse(
            res,
            null,
            400,
            messages.badRequest("Failed to process restored subscriptions.", { error: error.message })
        );
    }
};

exports.rule = Joi.object({
    signedTransactions: Joi.array().items(Joi.string().trim().required()).min(1).required().messages({
        "array.base": "signedTransactions must be an array.",
        "array.min": "signedTransactions must include at least one transaction.",
        "any.required": "signedTransactions is required.",
    }),
});
