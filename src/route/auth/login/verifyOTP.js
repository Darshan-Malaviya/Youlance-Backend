const Joi = require("joi");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { getTodayDateString } = require("../../../helper/normalizeDate");
const profileCompleted = require("../../../helper/profileComplete");
const { sendResponse, messages } = require("../../../helper/handleResponse");

exports.handler = async (req, res) => {
  const { _id: id, isVerified, verification, timeZone } = req.user;
  const { otp: userOtp, salt, otpExpiry, attempts, lastAttempt } = verification;
  const { otp } = req.body;

  if (attempts >= 5 && lastAttempt > new Date(Date.now() - 5 * 60 * 1000)) {
    return sendResponse(
      res,
      null,
      400,
      messages.badRequest("You've reached the maximum number of attempts. Please try again after some time.")
    );
  }

  if (otpExpiry < new Date()) {
    return sendResponse(
      res,
      null,
      400,
      messages.badRequest("OTP expired.")
    );
  }

  const hashedOtp = crypto.createHash("sha256").update(otp + salt).digest("hex");;
  const isOtpValid = crypto.timingSafeEqual(
    Buffer.from(hashedOtp),
    Buffer.from(userOtp)
  );

  if (!isOtpValid) {
    if (attempts >= 5) {
      req.user.verification.attempts = 1;
    } else {
      req.user.verification.attempts++;
    }
    req.user.verification.lastAttempt = new Date();
    await req.user.save();

    return sendResponse(
      res,
      null,
      400,
      messages.badRequest(`${req.user.verification.attempts === 5 ? "You've reached the maximum number of attempts. Please try again after some time." : "Invalid OTP."}`)
    );
  }

  if (!isVerified) {
    req.user.isVerified = true;
    req.user.verifiedAt = getTodayDateString(timeZone);
  }

  req.user.verification = {
    otp: "",
    salt: "",
    otpVerified: true,
    otpExpiry: null,
    attempts: 0,
    lastAttempt: null
  };
  await req.user.save();

  const token = jwt.sign(
    {
      id,
    },
    process.env.JWT_SECRET,
    { expiresIn: "90d" }
  );

  const additionalInfo = req.user?.additionalInfo || {};
  const isProfileCompleted = profileCompleted(additionalInfo);

  return sendResponse(
    res,
    null,
    200,
    messages.successResponse("Login successfully.", { token, user: { additionalInfo, isProfileCompleted } })
  );
};

exports.rule = Joi.object({
  otp: Joi.string().trim().pattern(/^[0-9]{6}$/).required().messages({
    "any.required": "OTP is required.",
    "string.base": "OTP must be a string.",
    "string.empty": "OTP cannot be empty.",
    "string.pattern.base": "OTP must be exactly 6 digits and contain only numbers."
  })
});