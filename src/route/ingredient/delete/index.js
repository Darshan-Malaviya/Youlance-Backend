const Joi = require("joi");
const mongoose = require("mongoose");
const imageDelete = require("../../../helper/imageDelete");
const { sendResponse, messages } = require("../../../helper/handleResponse");
const Recipe = require("../../../model/recipe.model");
const Ingredient = require("../../../model/ingredient.model");
const recipeService = require("../../../service/dbService")({
    model: Recipe
});
const ingredientService = require("../../../service/dbService")({
    model: Ingredient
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

    const { ingredientId } = req.body;

    const getIngredient = await ingredientService.getDocumentById(ingredientId, "image");
    if (!getIngredient) {
        return sendResponse(
            res,
            null,
            404,
            messages.recordNotFound("Ingredient not found.")
        );
    }

    await ingredientService.deleteDocumentById(ingredientId);
    await recipeService.updateDocumentByQuery({ "ingredients.ingredientId": ingredientId }, { $pull: { ingredients: { ingredientId } } });
    
    if (getIngredient.image) {
        imageDelete([getIngredient.image]);
    }

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse("Ingredient deleted successfully.")
    );
};

exports.rule = Joi.object({
    ingredientId: Joi.string().required()
        .custom((value, helpers) => {
            if (value && !mongoose.Types.ObjectId.isValid(value)) {
                return helpers.message("Invalid Ingredient ID format.");
            }
            return value;
        }).messages({
            "any.required": "Ingredient ID is required.",
            "string.base": "Ingredient ID must be a string.",
            "string.empty": "Ingredient ID cannot be empty."
        })
});