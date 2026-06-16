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

    const { quoteId } = req.body;

    const getQuote = await quoteService.getCountDocument({ _id: quoteId });
    if (!getQuote) {
        return sendResponse(
            res,
            null,
            404,
            messages.recordNotFound("Quote not found.")
        );
    }


    await quoteService.deleteDocumentById(quoteId);

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse("Quote deleted successfully.")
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
        })
});