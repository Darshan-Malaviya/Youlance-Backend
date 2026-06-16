const Joi = require("joi");
const { getTodayDateString } = require("../../../helper/normalizeDate");
const { sendResponse, messages } = require("../../../helper/handleResponse");
const BodyTemp = require("../../../model/bodyTemp.model");
const bodyTempService = require("../../../service/dbService")({
    model: BodyTemp
});

exports.handler = async (req, res) => {
    const { _id: userId, verifiedAt: verifiedDate, additionalInfo, timeZone } = req.user;
    const cycleType = additionalInfo?.cycleType ?? 2;

    if (cycleType !== 1) {
        return sendResponse(
            res,
            null,
            400,
            messages.badRequest("Invalid request.")
        );
    }

    const { date: inputDate } = req.body;
    const today = getTodayDateString(timeZone);

    if (inputDate < verifiedDate) {
        return sendResponse(
            res,
            null,
            400,
            messages.badRequest("You can only get body temperature from the verification date onward.")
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

    const getBodyTemp = await bodyTempService.getSingleDocumentByQuery({ userId, date: inputDate }, "temperature");

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse("Body temperature fetched successfully.", { bodyTemp: getBodyTemp?.temperature ?? 0 })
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