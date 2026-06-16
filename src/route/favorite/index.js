const express = require("express");
const router = express.Router();
const validator = require("../../helper/validator");
const authToken = require("../../middleware/auth.middleware");

const update = require("./update");
const get = require("./get");

router.post(
    "/update",
    authToken,
    validator("body", update.rule),
    update.handler
);

router.post(
    "/get",
    authToken,
    validator("query", get.rule),
    get.handler
);

module.exports = router;