const Joi = require("joi");
const mongoose = require("mongoose");
const { sendResponse, messages } = require("../../../helper/handleResponse");
const Quote = require("../../../model/quote.model");
const quoteService = require("../../../service/dbService")({
    model: Quote
});

exports.handler = async (req, res) => {
    const { isAdmin } = req.user;
    if (!isAdmin) {
        return sendResponse(
            res,
            null,
            403,
            messages.unAuthorizedRequest("Access denied.")
        );
    }

    const { quoteId, quote } = req.body;

    const getQuote = await quoteService.getDocumentById(quoteId, "quote");
    if (!getQuote) {
        return sendResponse(
            res,
            null,
            404,
            messages.recordNotFound("Quote not found.")
        );
    }

    if (quote !== getQuote.quote) {
        getQuote.quote = quote;
        await getQuote.save();
    }

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse("Quote updated successfully.")
    );
};

exports.rule = Joi.object({
    quoteId: Joi.string().required()
        .custom((value, helpers) => {
            if (value && !mongoose.Types.ObjectId.isValid(value)) {
                return helpers.message("Invalid Quote ID format.");
            }
            return value;
        }).messages({
            "any.required": "Quote ID is required.",
            "string.base": "Quote ID must be a string.",
            "string.empty": "Quote ID cannot be empty."
        }),
    quote: Joi.string().min(30).max(150).required().messages({
        "any.required": "Quote is required.",
        "string.base": "Quote must be a text.",
        "string.empty": "Quote cannot be empty.",
        "string.min": "Quote must be at least 30 characters long.",
        "string.max": "Quote must be at most 150 characters long."
    })
});