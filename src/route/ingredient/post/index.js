const Joi = require("joi");
const imageExists = require("../../../helper/imageExists");
const { sendResponse, messages } = require("../../../helper/handleResponse");
const Ingredient = require("../../../model/ingredient.model");
const ingredientService = require("../../../service/dbService")({
    model: Ingredient
});

exports.handler = async (req, res) => {
    const { _id: userId, isAdmin } = req.user;
    if (!isAdmin) {
        return sendResponse(
            res,
            null,
            403,
            messages.unAuthorizedRequest("Access denied.")
        );
    }

    const { name, image } = req.body;

    const getIngredient = await ingredientService.getCountDocument({ name: { $regex: `^${name}$`, $options: "i" } });
    if (getIngredient) {
        return sendResponse(
            res,
            null,
            409,
            messages.isAssociated("Ingredient already exists.")
        );
    }

    if (image) {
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

    await ingredientService.createDocument({ userId, ...req.body });

    return sendResponse(
        res,
        null,
        201,
        messages.successResponse("Ingredient added successfully.")
    );
};

exports.rule = Joi.object({
    name: Joi.string().trim().min(2).max(40).required().messages({
        "any.required": "Name is required.",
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
            "string.base": "Image must be a string",
            "string.pattern.base": "Image must be a valid image path (uploads/{number}.jpg|jpeg|png).",
        }),
    quantityType: Joi.valid(1, 2, 3).required().messages({
        "any.required": "Quantity type is required.",
        "any.only": "Quantity type must be 1 (g), 2 (ml), or 3 (unit)."
    }),
    ingredientType: Joi.valid(1, 2, 3, 4, 5).required().messages({
        "any.required": "Ingredient type is required.",
        "any.only": "Ingredient type must be 1 (Protein), 2 (Veggies), 3 (Fats), 4 (Grains), or 5 (Fruits)."
    })
});