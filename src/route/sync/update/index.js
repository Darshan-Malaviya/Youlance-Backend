const Joi = require("joi");
const updateStreak = require("../../../helper/updateStreak");
const { getTodayDateString } = require("../../../helper/normalizeDate");
const { sendResponse, messages } = require("../../../helper/handleResponse");
const Sync = require("../../../model/sync.model");
const syncService = require("../../../service/dbService")({
    model: Sync
});

exports.handler = async (req, res) => {
    const { _id: userId, currentStreak, lastStreakDate, timeZone } = req.user;
    const { pointType } = req.body;
    const dataToUpdate = {};

    switch (pointType) {
        case 1:
            dataToUpdate.insight = true;
            break;
        case 2:
            dataToUpdate.nutrition = true;
            break;
        case 3:
            dataToUpdate.workout = true;
            break;
    }

    const today = getTodayDateString(timeZone);

    const getSync = await syncService.updateSingleDocumentByQuery({ userId, date: today }, dataToUpdate, { upsert: true, new: true }, true);
    const { dailyCheckIn, insight, nutrition, workout } = getSync;

    if (dailyCheckIn && insight && nutrition && workout) {
        await updateStreak(userId, currentStreak ?? 0, lastStreakDate ?? null, timeZone);
    }

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse("Sync data updated successfully.")
    );
};

exports.rule = Joi.object({
    pointType: Joi.valid(1, 2, 3).messages({
        "any.only": "Point type must be: 1 (Insight), 2 (Nutrition), 3 (Workout)."
    })
});