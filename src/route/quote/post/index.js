const Joi = require("joi");
const { sendResponse, messages } = require("../../../helper/handleResponse");
const Quote = require("../../../model/quote.model");
const quoteService = require("../../../service/dbService")({
    model: Quote
});

exports.handler = async (req, res) => {
    const { _id: userId, isAdmin } = req.user;
    if (!isAdmin) {
        return sendResponse(
            res,
            null,
            403,
            messages.unAuthorizedRequest("Access denied.")
        );
    }

    const { quote } = req.body;

    await quoteService.createDocument({ userId, quote });

    return sendResponse(
        res,
        null,
        201,
        messages.successResponse("Quote added successfully.")
    );
};

exports.rule = Joi.object({
    quote: Joi.string().min(30).max(150).required().messages({
        "any.required": "Quote is required.",
        "string.base": "Quote must be a text.",
        "string.empty": "Quote cannot be empty.",
        "string.min": "Quote must be at least 30 characters long.",
        "string.max": "Quote must be at most 150 characters long."
    })
});