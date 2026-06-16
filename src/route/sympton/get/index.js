const Joi = require("joi");
const { getTodayDateString } = require("../../../helper/normalizeDate");
const { sendResponse, messages } = require("../../../helper/handleResponse");
const Sympton = require("../../../model/sympton.model");
const symptonService = require("../../../service/dbService")({
    model: Sympton
});

exports.handler = async (req, res) => {
    const { _id: userId, verifiedAt: verifiedDate, timeZone } = req.user;
    const { date: inputDate } = req.body;
    const today = getTodayDateString(timeZone);

    if (inputDate < verifiedDate) {
        return sendResponse(
            res,
            null,
            400,
            messages.badRequest("You can only get symptoms from the verification date onward.")
        );
    }

    if (inputDate > today) {
        return sendResponse(
            res,
            null,
            400,
            messages.badRequest("Date cannot be in the future.")
        );
    }

    const getSympton = await symptonService.getSingleDocumentByQuery({ userId, date: inputDate }, "-userId -createdAt -updatedAt -__v");

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse("Symptoms fetched successfully.", { startDate: verifiedDate, sympton: getSympton })
    );
};

exports.rule = Joi.object({
    date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).custom((value, helpers) => {
        const [year, month, day] = value.split("-").map(Number);

        const date = new Date(Date.UTC(year, month - 1, day));

        if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
            return helpers.error("date.invalid");
        }

        return value;
    }).required().messages({
        "any.required": "Date is required.",
        "string.base": "Date must be a string.",
        "string.empty": "Date cannot be empty.",
        "string.pattern.base": "Date must be in YYYY-MM-DD format.",
        "date.invalid": "Invalid calendar date."
    })
});