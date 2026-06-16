const Joi = require("joi");
const updateStreak = require("../../../helper/updateStreak");
const { getTodayDateString } = require("../../../helper/normalizeDate");
const { sendResponse, messages } = require("../../../helper/handleResponse");
const Sync = require("../../../model/sync.model");
const Sympton = require("../../../model/sympton.model");
const syncService = require("../../../service/dbService")({
    model: Sync
});
const symptonService = require("../../../service/dbService")({
    model: Sympton
});

exports.handler = async (req, res) => {
    const { _id: userId, verifiedAt: verifiedDate, currentStreak, lastStreakDate, timeZone } = req.user;
    const { date: inputDate } = req.body;
    const today = getTodayDateString(timeZone);

    if (inputDate < verifiedDate) {
        return sendResponse(
            res,
            null,
            400,
            messages.badRequest("You can only update symptoms from the verification date onward.")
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

    if (inputDate === today) {
        const getSympton = await symptonService.updateSingleDocumentByQuery({ userId, date: inputDate }, req.body, { upsert: true, new: true }, true);

        const { goingOnDownThere, feelPhysicallyRating, feelPhysically, feelEmotionallyRating, feelEmotionally, sexDriveRating, sexDrive, cycleDisruptor } = getSympton;

        if ((Array.isArray(goingOnDownThere) && goingOnDownThere.length) || (Array.isArray(feelPhysically) && feelPhysically.length) || (Array.isArray(feelEmotionally) && feelEmotionally.length) || (Array.isArray(sexDrive) && sexDrive.length) || (Array.isArray(cycleDisruptor) && cycleDisruptor.length) || feelPhysicallyRating || feelEmotionallyRating || sexDriveRating) {
            const getSync = await syncService.updateSingleDocumentByQuery({ userId, date: inputDate }, { dailyCheckIn: true }, { upsert: true, new: true }, true);

            const { dailyCheckIn, insight, nutrition, workout } = getSync;
            if (dailyCheckIn && insight && nutrition && workout) {
                await updateStreak(userId, currentStreak ?? 0, lastStreakDate ?? null, timeZone);
            }
        }
    } else {
        await symptonService.updateSingleDocumentByQuery({ userId, date: inputDate }, req.body, { upsert: true });
    }

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse("Symptoms updated successfully.")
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
    }),
    goingOnDownThere: Joi.array().items(
        Joi.valid(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14).messages({
            "any.only": "Going on down there values must be: 1 (Light), 2 (Medium), 3 (Heavy), 4 (Spotting), 5 (Blood Clots), 6 (Creamy), 7 (Watery), 8 (Sticky), 9 (Egg White), 10 (Clumpy), 11 (Unusual), 12 (Strong Odor), 13 (White), 14 (Gray)."
        })
    ).optional().custom((value, helpers) => {
        const unique = [...new Set(value)];
        return unique;
    }).messages({
        "array.base": "Going on down there must be an array."
    }),
    feelPhysicallyRating: Joi.number().integer().min(1).max(10).optional().messages({
        "number.base": "Feel physically rating must be a number.",
        "number.integer": "Feel physically rating must be an integer.",
        "number.min": "Feel physically rating must be between 1 and 10.",
        "number.max": "Feel physically rating must be between 1 and 10."
    }),
    feelPhysically: Joi.array().items(
        Joi.valid(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14).messages({
            "any.only": "Feel physically values must be: 1 (Cramps), 2 (Tender breasts), 3 (Insomnia), 4 (Acne), 5 (Headache), 6 (Bloating), 7 (Joint Pain), 8 (Backache), 9 (Energetic), 10 (Pelvic Pain), 11 (Fatigue), 12 (Cravings), 13 (Constipation), 14 (Diarrhea)."
        })
    ).optional().custom((value, helpers) => {
        const unique = [...new Set(value)];
        return unique;
    }).messages({
        "array.base": "Feel physically must be an array."
    }),
    feelEmotionallyRating: Joi.number().integer().min(1).max(10).optional().messages({
        "number.base": "Feel emotionally rating must be a number.",
        "number.integer": "Feel emotionally rating must be an integer.",
        "number.min": "Feel emotionally rating must be between 1 and 10.",
        "number.max": "Feel emotionally rating must be between 1 and 10."
    }),
    feelEmotionally: Joi.array().items(
        Joi.valid(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11).messages({
            "any.only": "Feel emotionally values must be: 1 (Anxiety), 2 (Depression), 3 (Mood Swings), 4 (Happy), 5 (Relaxed), 6 (Stressed), 7 (Angry), 8 (Sad), 9 (Indifferent), 10 (Tired), 11 (Irritated)."
        })
    ).optional().custom((value, helpers) => {
        const unique = [...new Set(value)];
        return unique;
    }).messages({
        "array.base": "Feel emotionally must be an array."
    }),
    sexDriveRating: Joi.number().integer().min(1).max(10).optional().messages({
        "number.base": "Sex drive rating must be a number.",
        "number.integer": "Sex drive rating must be an integer.",
        "number.min": "Sex drive rating must be between 1 and 10.",
        "number.max": "Sex drive rating must be between 1 and 10."
    }),
    sexDrive: Joi.array().items(
        Joi.valid(1, 2, 3, 4, 5, 6, 7, 8, 9).messages({
            "any.only": "Sex drive values must be: 1 (Orgasm), 2 (Unprotected), 3 (Protected), 4 (Makeout Sesh), 5 (I Initiated Sex), 6 (Partner Initiated Sex), 7 (Masturbation), 8 (Sexual Fantasies), 9 (Sexy)."
        })
    ).optional().custom((value, helpers) => {
        const unique = [...new Set(value)];
        return unique;
    }).messages({
        "array.base": "Sex drive must be an array."
    }),
    cycleDisruptor: Joi.array().items(
        Joi.valid(1, 2, 3, 4, 5).messages({
            "any.only": "Cycle disruptor values must be: 1 (Drugs), 2 (Alcohol), 3 (Trauma), 4 (Travel), 5 (Illness)."
        })
    ).optional().custom((value, helpers) => {
        const unique = [...new Set(value)];
        return unique;
    }).messages({
        "array.base": "Cycle disruptor must be an array."
    })
}).or("goingOnDownThere", "feelPhysicallyRating", "feelPhysically", "feelEmotionallyRating", "feelEmotionally", "sexDriveRating", "sexDrive", "cycleDisruptor").messages({
    "object.missing": "At least one symptom field must be provided for update."
});