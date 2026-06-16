const Joi = require("joi");
const mongoose = require("mongoose");
const imageDelete = require("../../../helper/imageDelete");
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
    const { isAdmin } = req.user;
    if (!isAdmin) {
        return sendResponse(
            res,
            null,
            403,
            messages.unAuthorizedRequest("Access denied.")
        );
    }

    const { recipeId } = req.body;

    const getRecipe = await recipeService.getDocumentById(recipeId, "image instructions");
    if (!getRecipe) {
        return sendResponse(
            res,
            null,
            404,
            messages.recordNotFound("Recipe not found.")
        );
    }

    const imagesToDelete = [];

    if (getRecipe.image) {
        imagesToDelete.push(getRecipe.image);
    }

    if (Array.isArray(getRecipe.instructions) && getRecipe.instructions.length) {
        const instructionsImages = getRecipe.instructions.map(instruction => instruction.image);
        if (instructionsImages.length) {
            imagesToDelete.push(...instructionsImages);
        }
    }

    await recipeService.deleteDocumentById(recipeId);
    await favoriteService.deleteDocumentByQuery({ recipeId });

    if (imagesToDelete.length) {
        imageDelete(imagesToDelete);
    }

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse("Recipe deleted successfully.")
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