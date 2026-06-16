const Joi = require("joi");
const axios = require("axios");
const jwt = require("jsonwebtoken");
const profileCompleted = require("../../../helper/profileComplete");
const { getTodayDateString } = require("../../../helper/normalizeDate");
const { sendResponse, messages } = require("../../../helper/handleResponse");
const User = require("../../../model/user.model");
const userService = require("../../../service/dbService")({
    model: User
});

exports.handler = async (req, res) => {
    const { accessToken, timeZone } = req.body;

    const googleRes = await axios.get(
        `https://www.googleapis.com/oauth2/v3/userinfo?access_token=${accessToken}`
    );

    const { email, name } = googleRes.data;

    let getUser = await userService.getSingleDocumentByQuery({ email: { $regex: `^${email}$`, $options: "i" } }, "additionalInfo");
    if (!getUser) {
        getUser = await userService.createDocument({ name, email, timeZone, isVerified: true, verifiedAt: getTodayDateString(timeZone) });
    }

    if (timeZone !== getUser.timeZone) {
        getUser.timeZone = timeZone;
        await getUser.save();
    }

    if (!getUser.isVerified) {
        getUser.isVerified = true;
        getUser.verifiedAt = getTodayDateString(timeZone);
        await getUser.save();
    }

    const token = jwt.sign(
        {
            id: getUser._id,
        },
        process.env.JWT_SECRET,
        { expiresIn: "90d" }
    );

    const additionalInfo = getUser?.additionalInfo || {};
    const isProfileCompleted = profileCompleted(additionalInfo);

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse("Login successfully.", { token, user: { additionalInfo, isProfileCompleted } })
    );
};

exports.rule = Joi.object({
    accessToken: Joi.string().trim().required().messages({
        "any.required": "Access Token is required.",
        "string.base": "Access Token must be a text.",
        "string.empty": "Access Token cannot be empty.",
    }),
    timeZone: Joi.string().trim().required().custom((value, helpers) => {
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
    })
});