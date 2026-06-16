const express = require("express");
const router = express.Router();
const validator = require("../../helper/validator");
const authToken = require("../../middleware/auth.middleware");

const getProfile = require("./get/profile");
const getSummary = require("./get/summary");
const updateProfile = require("./update/index");
const deleteAccount = require("./delete/index");

router.post(
    "/profile",
    authToken,
    getProfile.handler
);

router.post(
    "/summary",
    authToken,
    getSummary.handler
);

router.post(
    "/update-profile",
    authToken,
    validator("body", updateProfile.rule),
    updateProfile.handler
);

router.post(
    "/delete-account",
    authToken,
    deleteAccount.handler
);

module.exports = router;