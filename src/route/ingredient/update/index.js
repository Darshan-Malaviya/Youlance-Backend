const Joi = require("joi");
const mongoose = require("mongoose");
const imageExists = require("../../../helper/imageExists");
const imageDelete = require("../../../helper/imageDelete");
const { sendResponse, messages } = require("../../../helper/handleResponse");
const Ingredient = require("../../../model/ingredient.model");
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

    const { ingredientId, image } = req.body;

    const getIngredient = await ingredientService.getDocumentById(ingredientId, "image");
    if (!getIngredient) {
        return sendResponse(
            res,
            null,
            404,
            messages.recordNotFound("Ingredient not found.")
        );
    }

    const oldImage = getIngredient.image || null;

    if (image && image !== oldImage) {
        const { success } = await imageExists([image]);
        if (!success) {
            return sendResponse(
                res,
                null,
                404,
                messages.recordNotFound("Image not found.")
            );
        }
    }

    const dataToUpdate = { ...req.body };
    delete dataToUpdate["ingredientId"];

    await ingredientService.updateDocumentById(ingredientId, dataToUpdate);

    if (oldImage && image !== undefined && image !== oldImage) {
        imageDelete([oldImage]);
    }

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse("Ingredient updated successfully.")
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
        }),
    name: Joi.string().trim().min(2).max(40).optional().messages({
        "string.base": "Name must be a text.",
        "string.empty": "Name cannot be empty.",
        "string.min": "Name must be at least 2 characters.",
        "string.max": "Name cannot exceed 40 characters."
    }),
    image: Joi.alternatives()
        .try(
            Joi.string().trim().pattern(/^uploads\/\d+\.(jpg|jpeg|png)$/i),
            Joi.string().valid("")
        ).optional().messages({
            "string.base": "Image must be a string.",
            "string.pattern.base": "Image must be a valid image path (uploads/{number}.jpg|jpeg|png)."
        }),
    quantityType: Joi.valid(1, 2, 3).optional().messages({
        "any.only": "Quantity type must be 1 (g), 2 (ml), or 3 (unit)."
    }),
    ingredientType: Joi.valid(1, 2, 3, 4, 5).optional().messages({
        "any.only": "Ingredient type must be 1 (Protein), 2 (Veggies), 3 (Fats), 4 (Grains), or 5 (Fruits)."
    })
}).or("name", "image", "quantityType", "ingredientType").messages({
    "object.missing": "At least one ingredient field must be provided for update."
});