const express = require("express");
const router = express.Router();
const validator = require("../../helper/validator");
const authToken = require("../../middleware/auth.middleware");

const post = require("./post");
const update = require("./update");
const get = require("./get");
const getByPhase = require("./get/getByPhase");
const getGrocery = require("./get/grocery");
const getById = require("./getById");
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
    validator("query", get.rule),
    get.handler
);

router.post(
    "/get-by-phase",
    authToken,
    validator("query", getByPhase.rule),
    getByPhase.handler
);

router.post(
    "/get-grocery",
    authToken,
    validator("query", getGrocery.rule),
    getGrocery.handler
);

router.post(
    "/get-by-id",
    authToken,
    validator("body", getById.rule),
    getById.handler
);

router.post(
    "/delete",
    authToken,
    validator("body", remove.rule),
    remove.handler
);

module.exports = router;