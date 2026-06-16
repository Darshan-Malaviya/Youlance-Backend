const express = require("express");
const router = express.Router();
const validator = require("../../helper/validator");
const authToken = require("../../middleware/auth.middleware");

const login = require("./login");
const adminLogin = require("./login/admin");
const verifyLoginOTP = require("./login/verifyOTP");
const googleLogin = require("./login/google");
const appleLogin = require("./login/apple");

router.post(
    "/login",
    validator("body", login.rule),
    login.handler
);

router.post(
    "/admin-login",
    validator("body", adminLogin.rule),
    adminLogin.handler
);

router.post(
    "/login/verify-otp",
    authToken,
    validator("body", verifyLoginOTP.rule),
    verifyLoginOTP.handler
);

router.post(
    "/login/google",
    validator("body", googleLogin.rule),
    googleLogin.handler
);

router.post(
    "/login/apple",
    validator("body", appleLogin.rule),
    appleLogin.handler
);

module.exports = router;