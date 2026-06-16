const Joi = require("joi");
const jwt = require("jsonwebtoken");
const profileCompleted = require("../../../helper/profileComplete");
const { getTodayDateString } = require("../../../helper/normalizeDate");
const { sendResponse, messages } = require("../../../helper/handleResponse");
const User = require("../../../model/user.model");
const userService = require("../../../service/dbService")({
    model: User
});

const decodeAppleIdentityToken = (token) => {
    const tokenParts = token.split(".");
    if (tokenParts.length < 2) {
        throw new Error("Invalid token format.");
    }

    const payload = tokenParts[1];
    const normalizedPayload = payload.replace(/-/g, "+").replace(/_/g, "/");
    const decodedPayload = Buffer.from(normalizedPayload, "base64").toString("utf8");

    return JSON.parse(decodedPayload);
};

exports.handler = async (req, res) => {
    const { identityToken, timeZone } = req.body;

    let applePayload;
    try {
        applePayload = decodeAppleIdentityToken(identityToken);
    } catch {
        return sendResponse(
            res,
            null,
            400,
            messages.badRequest("Invalid Apple access token.")
        );
    }

    const email = applePayload?.email;
    const userName = (applePayload?.name || email?.split("@")?.[0] || "").trim();
    if (!email) {
        return sendResponse(
            res,
            null,
            400,
            messages.badRequest("Email is required in Apple token.")
        );
    }

    let getUser = await userService.getSingleDocumentByQuery({ email: { $regex: `^${email}$`, $options: "i" } }, "additionalInfo");
    if (!getUser) {
        getUser = await userService.createDocument({ name: userName, email, timeZone, isVerified: true, verifiedAt: getTodayDateString(timeZone) });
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
    identityToken: Joi.string().trim().required().messages({
        "any.required": "Identity Token is required.",
        "string.base": "Identity Token must be a text.",
        "string.empty": "Identity Token cannot be empty.",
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
