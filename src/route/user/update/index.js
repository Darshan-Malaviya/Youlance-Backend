const Joi = require("joi");
const { DateTime } = require("luxon");
const imageExists = require("../../../helper/imageExists");
const imageDelete = require("../../../helper/imageDelete");
const { getTodayDateString } = require("../../../helper/normalizeDate");
const calculatePhases = require("../../../helper/calculatePhases");
const { sendResponse, messages } = require("../../../helper/handleResponse");
const User = require("../../../model/user.model");
const userService = require("../../../service/dbService")({
    model: User
});

exports.handler = async (req, res) => {
    const { _id: userId, avatar: userAvatar, timeZone: userTimeZone, fcmToken: userFcmToken } = req.user;

    const { avatar } = req.body;

    if (avatar && avatar !== userAvatar) {
        const { success } = await imageExists([avatar]);
        if (!success) {
            return sendResponse(
                res,
                null,
                404,
                messages.recordNotFound("Avatar not found.")
            );
        }
    }

    const { name, phone, firstDayOfLastPeriod, cycleType, cycleLength, periodLength, menstrualPain, bodyType, age, height, weight, hormoneImbalance, symptoms, nutritionGoals, fitnessGoals, birthControlMethod, changeInPeriod, timeZone, fcmToken } = req.body;

    let dataToUpdate = {};
    const dataToRemove = {};
    if (avatar && avatar !== userAvatar) {
        dataToUpdate["avatar"] = avatar;
    }
    if (name) {
        dataToUpdate["name"] = name;
    }
    if (phone) {
        dataToUpdate["phone"] = phone;
    }
    if (cycleType !== 1) {
        dataToUpdate["additionalInfo.cycleType"] = cycleType;
        dataToRemove["additionalInfo.phaseDetails"] = 1;
    }
    if (cycleType === 1) {
        const today = getTodayDateString(timeZone);
        if (firstDayOfLastPeriod > today) {
            return sendResponse(
                res,
                null,
                400,
                messages.badRequest("First day of last period cannot be in the future.")
            );
        }

        const past40Days = DateTime.fromISO(today, { zone: timeZone }).minus({ days: 40 }).toISODate();
        if (firstDayOfLastPeriod < past40Days) {
            return sendResponse(
                res,
                null,
                400,
                messages.badRequest("First day of last period must be within the last 40 days.")
            );
        }

        const phaseDetails = calculatePhases(firstDayOfLastPeriod, cycleLength, periodLength, timeZone);

        dataToUpdate["additionalInfo.cycleType"] = cycleType;
        dataToUpdate["additionalInfo.menstrualCycle"] = { cycleLength, periodLength, ...phaseDetails };
    }
    if (menstrualPain) {
        dataToUpdate["additionalInfo.menstrualPain"] = menstrualPain;
    }
    if (bodyType) {
        dataToUpdate["additionalInfo.bodyType"] = bodyType;
    }
    if (age) {
        dataToUpdate["additionalInfo.age"] = age;
    }
    if (height) {
        dataToUpdate["additionalInfo.height"] = height;
    }
    if (weight) {
        dataToUpdate["additionalInfo.weight"] = weight;
    }
    if (hormoneImbalance) {
        dataToUpdate["additionalInfo.hormoneImbalance"] = hormoneImbalance;
    }
    if (symptoms) {
        dataToUpdate["additionalInfo.symptoms"] = symptoms;
    }
    if (nutritionGoals) {
        dataToUpdate["additionalInfo.nutritionGoals"] = nutritionGoals;
    }
    if (fitnessGoals) {
        dataToUpdate["additionalInfo.fitnessGoals"] = fitnessGoals;
    }
    if (birthControlMethod) {
        dataToUpdate["additionalInfo.birthControlMethod"] = birthControlMethod;
    }
    if (changeInPeriod) {
        dataToUpdate["additionalInfo.changeInPeriod"] = changeInPeriod;
    }
    if (timeZone && timeZone !== userTimeZone) {
        dataToUpdate["timeZone"] = timeZone;
    }
    if (fcmToken && fcmToken !== userFcmToken) {
        dataToUpdate["fcmToken"] = fcmToken;
    }

    if (Object.keys(dataToUpdate).length) {
        dataToUpdate = { $set: dataToUpdate };

        if (Object.keys(dataToRemove).length) {
            dataToUpdate["$unset"] = dataToRemove;
        }

        await userService.updateDocumentById(userId, dataToUpdate);

        if (userAvatar && avatar !== undefined && avatar !== userAvatar) {
            imageDelete([userAvatar]);
        }
    }

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse("Profile updated successfully.")
    );
};

exports.rule = Joi.object({
    avatar: Joi.alternatives()
        .try(
            Joi.string().trim().pattern(/^uploads\/\d+\.(jpg|jpeg|png)$/i),
            Joi.string().valid("")
        ).optional().messages({
            "string.base": "Avatar must be a string.",
            "string.pattern.base": "Avatar must be a valid image path (uploads/{number}.jpg|jpeg|png)."
        }),
    name: Joi.string().trim().min(2).max(50).optional().messages({
        "string.base": "Name must be text.",
        "string.empty": "Name cannot be empty.",
        "string.min": "Name must be at least 2 characters.",
        "string.max": "Name cannot exceed 50 characters."
    }),
    phone: Joi.string().trim().pattern(/^\+[1-9]\d{7,14}$/).optional().messages({
        "string.base": "Phone number must be a string.",
        "string.empty": "Phone number cannot be empty.",
        "string.pattern.base": "Phone number must be a valid phone number."
    }),
    cycleType: Joi.number().valid(1, 2, 3).optional().messages({
        "number.base": "Cycle type must be a number.",
        "any.only": "Cycle type must be 1 (Regular), 2 (Irregular), or 3 (No Period)."
    }),
    firstDayOfLastPeriod: Joi.when("cycleType", {
        is: 1,
        then: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).custom((value, helpers) => {
            const [year, month, day] = value.split("-").map(Number);

            const date = new Date(Date.UTC(year, month - 1, day));

            if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
                return helpers.error("date.invalid");
            }

            return value;
        }).required().messages({
            "any.required": "First day of last period is required for regular cycles.",
            "string.base": "First day of last period must be a string.",
            "string.empty": "First day of last period cannot be empty.",
            "string.pattern.base": "Date must be in YYYY-MM-DD format.",
            "date.invalid": "Invalid calendar date."
        }),
        otherwise: Joi.forbidden().messages({
            "any.unknown": "First day of last period is only allowed when cycle type is Regular."
        })
    }),
    cycleLength: Joi.when("cycleType", {
        is: 1,
        then: Joi.number().integer().min(21).max(40).required().messages({
            "any.required": "Cycle length is required for regular cycles.",
            "number.base": "Cycle length must be a number.",
            "number.integer": "Cycle length must be an integer.",
            "number.min": "Cycle length must be at least 21 days.",
            "number.max": "Cycle length cannot exceed 40 days."
        }),
        otherwise: Joi.forbidden().messages({
            "any.unknown": "Cycle length is only allowed when cycle type is Regular."
        })
    }),
    periodLength: Joi.when("cycleType", {
        is: 1,
        then: Joi.number().integer().min(1).max(10).required().messages({
            "any.required": "Period length is required for regular cycles.",
            "number.base": "Period length must be a number.",
            "number.integer": "Period length must be an integer.",
            "number.min": "Period length must be at least 1 day.",
            "number.max": "Period length cannot exceed 10 days."
        }),
        otherwise: Joi.forbidden().messages({
            "any.unknown": "Period length is only allowed when cycle type is Regular."
        })
    }),
    menstrualPain: Joi.number().integer().min(1).max(10).optional().messages({
        "number.base": "Menstrual pain must be a number.",
        "number.integer": "Menstrual pain must be an integer.",
        "number.min": "Menstrual pain must be between 1 and 10.",
        "number.max": "Menstrual pain must be between 1 and 10."
    }),
    bodyType: Joi.number().valid(1, 2, 3).optional().messages({
        "number.base": "Body type must be a number.",
        "any.only": "Body type must be 1 (Ectomorph), 2 (Mesomorph), or 3 (Endomorph)."
    }),
    age: Joi.number().integer().min(13).max(99).optional().messages({
        "number.base": "Age must be a number.",
        "number.integer": "Age must be an integer.",
        "number.min": "Age must be at least 13 years.",
        "number.max": "Age cannot exceed 99 years."
    }),
    height: Joi.number().integer().min(90).max(214).optional().messages({
        "number.base": "Height must be a number.",
        "number.integer": "Height must be an integer.",
        "number.min": "Height must be at least 90 cm.",
        "number.max": "Height cannot exceed 214 cm."
    }),
    weight: Joi.number().integer().min(31).max(181).optional().messages({
        "number.base": "Weight must be a number.",
        "number.integer": "Weight must be an integer.",
        "number.min": "Weight must be at least 31 kg.",
        "number.max": "Weight cannot exceed 181 kg."
    }),
    hormoneImbalance: Joi.array().items(
        Joi.valid(0, 1, 2, 3, 4, 5, 6).messages({
            "any.only": "Hormone imbalance values must be: 0 (None), 1 (Other), 2 (PCOS), 3 (PMDD), 4 (Endometriosis), 5 (PMS), 6 (Hypothyroidism)."
        })
    ).min(1).optional().custom((value, helpers) => {
        const unique = [...new Set(value)];
        return unique.includes(0) ? [0] : unique;
    }).messages({
        "array.base": "Hormone imbalance must be an array.",
        "array.min": "Hormone imbalance must contain at least one value."
    }),
    symptoms: Joi.array().items(
        Joi.valid(0, 1, 2, 3, 4, 5, 6, 7).messages({
            "any.only": "Symptoms values must be: 0 (None), 1 (Other), 2 (Bloating), 3 (Fatigue), 4 (Cramps), 5 (Mood Swings), 6 (Insomnia), 7 (Cravings)."
        })
    ).min(1).optional().custom((value, helpers) => {
        const unique = [...new Set(value)];
        return unique.includes(0) ? [0] : unique;
    }).messages({
        "array.base": "Symptoms must be an array.",
        "array.min": "Symptoms must contain at least one value."
    }),
    nutritionGoals: Joi.array().items(
        Joi.valid(0, 1, 2, 3, 4, 5, 6).messages({
            "any.only": "Nutrition goals values must be: 0 (I don’t Know), 1 (Other), 2 (Develop healthier eating habits), 3 (Balance my hormones), 4 (Learn how nutrition affects my cycle), 5 (Loose excess weight), 6 (Gain healthy weight)."
        })
    ).min(1).optional().custom((value, helpers) => {
        const unique = [...new Set(value)];
        return unique.includes(0) ? [0] : unique;
    }).messages({
        "array.base": "Nutrition goals must be an array.",
        "array.min": "Nutrition goals must contain at least one value."
    }),
    fitnessGoals: Joi.array().items(
        Joi.valid(0, 1, 2, 3, 4, 5, 6, 7).messages({
            "any.only": "Fitness goals values must be: 0 (I don’t Know), 1 (Other), 2 (Lose weight), 3 (Increase flexibility), 4 (Build strength), 5 (Tone muscle), 6 (Strengthen pelvic floor), 7 (Increase confidence)."
        })
    ).min(1).optional().custom((value, helpers) => {
        const unique = [...new Set(value)];
        return unique.includes(0) ? [0] : unique;
    }).messages({
        "array.base": "Fitness goals must be an array.",
        "array.min": "Fitness goals must contain at least one value."
    }),
    birthControlMethod: Joi.array().items(
        Joi.valid(0, 1, 2, 3, 4, 5).messages({
            "any.only": "Birth control method values must be: 0 (None), 1 (Other), 2 (The Pill), 3 (Copper IUD), 4 (Implant), 5 (Non-hormonal)."
        })
    ).min(1).optional().custom((value, helpers) => {
        const unique = [...new Set(value)];
        return unique.includes(0) ? [0] : unique;
    }).messages({
        "array.base": "Birth control method must be an array.",
        "array.min": "Birth control method must contain at least one value."
    }),
    changeInPeriod: Joi.array().items(
        Joi.valid(0, 1, 2, 3, 4, 5).messages({
            "any.only": "Change in period values must be: 0 (None), 1 (Energy Crashes), 2 (Mood Swings), 3 (PMS), 4 (Bloating), 5 (Body Aches)."
        })
    ).min(1).optional().custom((value, helpers) => {
        const unique = [...new Set(value)];
        return unique.includes(0) ? [0] : unique;
    }).messages({
        "array.base": "Change in period must be an array.",
        "array.min": "Change in period must contain at least one value."
    }),
    timeZone: Joi.string().trim().optional().custom((value, helpers) => {
        try {
            new Intl.DateTimeFormat("en-US", { timeZone: value });

            return value;
        } catch {
            return helpers.error("timezone.invalid");
        }
    }).messages({
        "string.base": "Time zone must be a string.",
        "string.empty": "Time zone cannot be empty.",
        "timezone.invalid": "Invalid time zone."
    }),
    fcmToken: Joi.string().trim().optional().messages({
        "string.base": "FCM token must be a string.",
        "string.empty": "FCM token cannot be empty."
    })
}).or("avatar", "name", "phone", "firstDayOfLastPeriod", "cycleType", "cycleLength", "periodLength", "menstrualPain", "bodyType", "age", "height", "weight", "hormoneImbalance", "symptoms", "nutritionGoals", "fitnessGoals", "birthControlMethod", "changeInPeriod", "timeZone", "fcmToken").messages({
    "object.missing": "At least one profile field must be provided for update."
});