const jwt = require("jsonwebtoken");
const { sendResponse, messages, } = require("../helper/handleResponse");
const User = require("../model/user.model");
const userService = require("../service/dbService")({
    model: User,
});

const authToken = (req, res, next) => {
    const authHeader = req.headers["authorization"];
    const token = authHeader && authHeader.split(" ")[1];

    if (!token) {
        return sendResponse(
            res,
            null,
            401,
            messages.unAuthorizedRequest("Please login again.")
        );
    }

    jwt.verify(token, process.env.JWT_SECRET, async (err, decoded) => {
        if (err) {
            if (err.name === "TokenExpiredError") {
                return sendResponse(
                    res,
                    null,
                    400,
                    messages.badRequest("Session expired. Please login again.")
                );
            }
            return sendResponse(
                res,
                null,
                500,
                messages.internalServerError("Something went wrong. Please try again later.")
            );
        }

        const getUser = await userService.getSingleDocumentByQuery({ _id: decoded.id });
        if (!getUser) {
            return sendResponse(
                res,
                null,
                401,
                messages.unAuthorizedRequest("Invalid credentials.")
            );
        }

        req.user = getUser;

        if (req.originalUrl.endsWith("/login/verify-otp")) {
            if (decoded.purpose !== "verify_account") {
                return sendResponse(
                    res,
                    null,
                    400,
                    messages.badRequest("Invalid token.")
                );
            }
            if (getUser.verification.otpVerified) {
                return sendResponse(
                    res,
                    null,
                    400,
                    messages.badRequest("Invalid request.")
                );
            }
            return next();
        }

        if (!getUser.isVerified) {
            return sendResponse(
                res,
                null,
                403,
                messages.forbiddenRequest("Please verify your email to continue.")
            );
        }

        return next();
    });
};

module.exports = authToken;