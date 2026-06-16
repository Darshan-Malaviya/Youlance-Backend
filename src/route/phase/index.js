const express = require("express");
const router = express.Router();
const authToken = require("../../middleware/auth.middleware");

const updatePhase = require("./update/index");
const updateBleeding = require("./update/bleeding");
const getCalendar = require("./get/calendar");

router.post(
    "/update",
    authToken,
    updatePhase.handler
);

router.post(
    "/update-bleeding",
    authToken,
    updateBleeding.handler
);

router.post(
    "/lunar-calendar",
    authToken,
    getCalendar.handler
);

module.exports = router;