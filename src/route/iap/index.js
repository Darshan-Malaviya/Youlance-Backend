const express = require("express");
const router = express.Router();
const validator = require("../../helper/validator");
const authToken = require("../../middleware/auth.middleware");

const verify = require("./apple/verify");
const restore = require("./apple/restore");
const webhook = require("./apple/webhook");
const subscriptionStatus = require("./subscription/status");

router.post(
    "/apple/verify",
    authToken,
    validator("body", verify.rule),
    verify.handler
);

router.post(
    "/apple/restore",
    authToken,
    validator("body", restore.rule),
    restore.handler
);

router.get(
    "/subscription/status",
    authToken,
    subscriptionStatus.handler
);

router.post(
    "/apple/webhook",
    validator("body", webhook.rule),
    webhook.handler
);

module.exports = router;
