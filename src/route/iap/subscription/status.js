const { sendResponse, messages } = require("../../../helper/handleResponse");
const { getSubscriptionEntitlement } = require("../../../helper/subscriptionEntitlement");

exports.handler = async (req, res) => {
    const { subscription, isPremium } = await getSubscriptionEntitlement(req.user._id);

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse("Subscription status fetched successfully.", {
            isPremium,
            status: subscription?.status || "expired",
            productId: subscription?.productId || null,
            expiresAt: subscription?.expiresDate || null,
            originalTransactionId: subscription?.originalTransactionId || null,
        })
    );
};
