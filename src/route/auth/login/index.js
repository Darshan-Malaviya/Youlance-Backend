const Joi = require("joi");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { emailHandler } = require("../../../helper/emailHandler");
const { sendResponse, messages } = require("../../../helper/handleResponse");
const User = require("../../../model/user.model");
const userService = require("../../../service/dbService")({
    model: User
});

exports.handler = async (req, res) => {
    const { email, timeZone } = req.body;

    let getUser = await userService.getSingleDocumentByQuery({ email: { $regex: `^${email}$`, $options: "i" } });
    if (!getUser) {
        getUser = await userService.createDocument({ email, timeZone });
    }

    if (timeZone !== getUser.timeZone) {
        getUser.timeZone = timeZone;
        await getUser.save();
    }

    const { attempts, lastAttempt } = getUser.verification || { attempts: 0, lastAttempt: null };

    if (attempts >= 5 && lastAttempt > new Date(Date.now() - 5 * 60 * 1000)) {
        return sendResponse(
            res,
            null,
            400,
            messages.badRequest("You've reached the maximum number of attempts. Please try again after some time.")
        );
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const salt = crypto.randomBytes(16).toString("hex");
    const hashedOtp = crypto.createHash("sha256").update(otp + salt).digest("hex");
    console.log("otp", otp)
    const body = `
        <!DOCTYPE html>
        <html lang="en">
        <head>
        <meta charset="UTF-8" />
        <title>Verification Code</title>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        </head>
        <body style="margin:0; padding:0; background:#ffffff; font-family: Arial, Helvetica, sans-serif; color:#000000;">
        <table width="100%" cellpadding="0" cellspacing="0">
            <tr>
            <td align="center" style="padding: 24px;">
                <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px; width:100%;">
                <tr>
                    <td style="font-size:18px; color:#000000; padding-bottom:20px;">
                    Youlance
                    </td>
                </tr>
                <tr>
                    <td style="font-size:26px; font-weight:bold; padding-bottom:12px;">
                    Verification code
                    </td>
                </tr>
                <tr>
                    <td style="font-size:16px; line-height:24px; padding-bottom:20px;">
                    Enter the following verification code when prompted:
                    </td>
                </tr>
                <tr>
                    <td style="font-size:36px; font-weight:bold; letter-spacing:2px; padding-bottom:20px;">
                    ${otp}
                    </td>
                </tr>
                <tr>
                    <td style="font-size:14px; color:#000000; padding-bottom:32px;">
                    To protect your account, do not share this code.
                    </td>
                </tr>
                <tr>
                    <td style="border-top:1px solid #e0e0e0; padding-top:20px;"></td>
                </tr>
                <tr>
                    <td style="font-size:14px; font-weight:bold; padding-bottom:6px;">
                    Didn't request this?
                    </td>
                </tr>
                <tr>
                    <td style="font-size:13px; color:#000000; line-height:20px;">
                    If you didn't make this request, you can safely ignore this email.
                    </td>
                </tr>
                </table>
            </td>
            </tr>
        </table>
        </body>
        </html>
        `;

    const { success } = await emailHandler(email, "Verification code for login to your Youlance account", body);
    if (!success) {
        return sendResponse(
            res,
            null,
            400,
            messages.emailFailed("Unable to send OTP. Please try again later.")
        );
    }

    getUser.verification = {
        otp: hashedOtp,
        salt: salt,
        otpVerified: false,
        otpExpiry: new Date(Date.now() + 5 * 60 * 1000),
        attempts: 0,
        lastAttempt: null
    };
    await getUser.save();

    const token = jwt.sign(
        {
            id: getUser._id,
            purpose: "verify_account"
        },
        process.env.JWT_SECRET,
        { expiresIn: "10m" }
    );

    return sendResponse(
        res,
        null,
        200,
        messages.emailSuccess("OTP sent successfully.", { token })
    );
};

exports.rule = Joi.object({
    email: Joi.string().trim().lowercase().email({ tlds: { allow: false } }).required().messages({
        "any.required": "Email is required.",
        "string.base": "Email must be a string.",
        "string.empty": "Email cannot be empty.",
        "string.email": "Email must be a valid email address."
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