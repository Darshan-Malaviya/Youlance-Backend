const express = require("express");
const router = express.Router();
const validator = require("../../helper/validator");
const authToken = require("../../middleware/auth.middleware");

const getMealAnalysis = require("./get/meal");
const getRecipe = require("./get/recipe");
const getWorkout = require("./get/workout");

router.post(
    "/meal-analysis",
    authToken,
    validator("body", getMealAnalysis.rule),
    getMealAnalysis.handler
);

router.post(
    "/recipe-generate",
    authToken,
    validator("body", getRecipe.rule),
    getRecipe.handler
);

router.post(
    "/workout-generate",
    authToken,
    validator("body", getWorkout.rule),
    getWorkout.handler
);

module.exports = router;