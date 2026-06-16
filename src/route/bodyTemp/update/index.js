const Joi = require("joi");
const { getTodayDateString } = require("../../../helper/normalizeDate");
const { sendResponse, messages } = require("../../../helper/handleResponse");
const BodyTemp = require("../../../model/bodyTemp.model");
const bodyTempService = require("../../../service/dbService")({
    model: BodyTemp
});

exports.handler = async (req, res) => {
    const { _id: userId, additionalInfo, timeZone } = req.user;
    const cycleType = additionalInfo?.cycleType ?? 2;

    if (cycleType !== 1) {
        return sendResponse(
            res,
            null,
            400,
            messages.badRequest("Invalid request.")
        );
    }

    const today = getTodayDateString(timeZone);

    await bodyTempService.updateSingleDocumentByQuery({ userId, date: today }, req.body, { upsert: true });

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse("Body temperature updated successfully.")
    );
};

exports.rule = Joi.object({
    temperature: Joi.number().min(90).max(104).custom((value, helpers) => {
        return Math.floor(value * 10) / 10;
    }).required().messages({
        "any.required": "Temperature is required.",
        "number.base": "Temperature must be a number.",
        "number.min": "Temperature must be greater than 90.",
        "number.max": "Temperature must be less than 104."
    })
});