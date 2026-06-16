const Joi = require("joi");
const mongoose = require("mongoose");
const { sendResponse, messages } = require("../../../helper/handleResponse");
const Recipe = require("../../../model/recipe.model");
const Favorite = require("../../../model/favorite.model");
const recipeService = require("../../../service/dbService")({
    model: Recipe
});
const favoriteService = require("../../../service/dbService")({
    model: Favorite
});

exports.handler = async (req, res) => {
    const { _id: userId } = req.user;

    const { recipeId } = req.body;

    const getRecipe = await recipeService.getCountDocument({ _id: recipeId });
    if (!getRecipe) {
        return sendResponse(
            res,
            null,
            404,
            messages.recordNotFound("Recipe not found.")
        );
    }

    let message = "";

    const getFavorite = await favoriteService.getSingleDocumentByQuery({ userId, recipeId }, "_id");
    if (getFavorite) {
        await favoriteService.deleteDocumentById(getFavorite._id);
        message = "Recipe removed from favorites successfully.";
    } else {
        await favoriteService.createDocument({ userId, recipeId });
        message = "Recipe added to favorites successfully.";
    }

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse(message)
    );
};

exports.rule = Joi.object({
    recipeId: Joi.string().required()
        .custom((value, helpers) => {
            if (value && !mongoose.Types.ObjectId.isValid(value)) {
                return helpers.message("Invalid Recipe ID format.");
            }
            return value;
        }).messages({
            "any.required": "Recipe ID is required.",
            "string.base": "Recipe ID must be a string.",
            "string.empty": "Recipe ID cannot be empty."
        })
});