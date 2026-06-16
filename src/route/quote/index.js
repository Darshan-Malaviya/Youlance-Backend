const express = require("express");
const router = express.Router();
const validator = require("../../helper/validator");
const authToken = require("../../middleware/auth.middleware");

const post = require("./post");
const update = require("./update");
const get = require("./get");
const getAll = require("./get/getAll");
const remove = require("./delete");

router.post(
    "/add",
    authToken,
    validator("body", post.rule),
    post.handler
);

router.post(
    "/update",
    authToken,
    validator("body", update.rule),
    update.handler
);

router.post(
    "/get",
    authToken,
    get.handler
);

router.post(
    "/get-all",
    authToken,
    validator("query", getAll.rule),
    getAll.handler
);

router.post(
    "/delete",
    authToken,
    validator("body", remove.rule),
    remove.handler
);

module.exports = router;