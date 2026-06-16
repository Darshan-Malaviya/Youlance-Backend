const Joi = require("joi");
const mongoose = require("mongoose");
const imageExists = require("../../../helper/imageExists");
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

    const { recipeId, image, ingredients, instructions } = req.body;
    const imagesToDelete = [];

    const getRecipe = await recipeService.getDocumentById(recipeId, "image instructions");
    if (!getRecipe) {
        return sendResponse(
            res,
            null,
            404,
            messages.recordNotFound("Recipe not found.")
        );
    }

    const oldRecipeImage = getRecipe.image || null;

    if (image && image !== oldRecipeImage) {
        const { success: recipeImageSuccess } = await imageExists([image]);
        if (!recipeImageSuccess) {
            return sendResponse(
                res,
                null,
                404,
                messages.recordNotFound("Recipe image not found.")
            );
        }

        if (oldRecipeImage) {
            imagesToDelete.push(oldRecipeImage);
        }
    }

    if (Array.isArray(ingredients) && ingredients.length) {
        const ingredientIds = ingredients.map(ingredient => ingredient.ingredientId);
        const getIngredients = await ingredientService.getCountDocument({ _id: { $in: ingredientIds } });
        if (getIngredients !== ingredientIds.length) {
            return sendResponse(
                res,
                null,
                404,
                messages.recordNotFound("Some ingredients are not found.")
            );
        }
    }

    if (Array.isArray(instructions) && instructions.length) {
        const instructionsImages = instructions.filter(instruction => instruction.image).map(instruction => instruction.image);
        const { success: instructionsImagesSuccess } = await imageExists(instructionsImages);
        if (!instructionsImagesSuccess) {
            return sendResponse(
                res,
                null,
                404,
                messages.recordNotFound("Some instructions images are not found.")
            );
        }

        if (Array.isArray(getRecipe.instructions) && getRecipe.instructions.length) {
            const oldInstructionsImages = getRecipe.instructions.filter(instruction => instruction.image).map(instruction => instruction.image);
            if (oldInstructionsImages.length) {
                imagesToDelete.push(...oldInstructionsImages.filter(image => !instructionsImages.includes(image)));
            }
        }
    }

    const dataToUpdate = { ...req.body };
    delete dataToUpdate["recipeId"];

    await recipeService.updateDocumentById(recipeId, dataToUpdate);

    if (imagesToDelete.length) {
        imageDelete(imagesToDelete);
    }

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse("Recipe updated successfully.")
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
        }),
    mealTimes: Joi.array().items(
        Joi.object({
            phase: Joi.valid(1, 2, 3, 4, 5, 6, 7, 8).required().messages({
                "any.required": "Phase is required.",
                "any.only": "Phase must be 1 (Restore), 2 (Awaken), 3 (Shine), 4 (Balance), 5 (New Moon), 6 (Waning Moon), 7 (Full Moon), or 8 (Waxing Moon)."
            }),
            mealType: Joi.array().items(
                Joi.valid(1, 2, 3, 4, 5, 6).messages({
                    "any.only": "Meal type must be 1 (Breakfast), 2 (Lunch), 3 (Dinner), 4 (Snack), 5 (Dessert), or 6 (Tonic)."
                })
            ).min(1).required().messages({
                "any.required": "Meal type is required.",
                "array.base": "Meal type must be an array.",
                "array.min": "At least one meal type is required."
            })
        }).messages({
            "object.base": "Meal time must be an object."
        })
    ).min(1).optional().custom((value, helpers) => {
        const mealTimes = value.map(mealTime => mealTime.phase);
        const uniqueMealTimes = [...new Set(mealTimes)];

        if (uniqueMealTimes.length !== mealTimes.length) {
            return helpers.error("mealTimes.unique");
        }

        return value;
    }).messages({
        "array.base": "Meal times must be an array.",
        "array.min": "At least one meal time is required.",
        "mealTimes.unique": "Cannot have the same phase more than once."
    }),
    title: Joi.string().trim().min(5).max(80).optional().messages({
        "string.base": "Title must be a text.",
        "string.empty": "Title cannot be empty.",
        "string.min": "Title must be at least 5 characters.",
        "string.max": "Title cannot exceed 80 characters."
    }),
    description: Joi.string().trim().min(20).max(300).optional().messages({
        "string.base": "Description must be a text.",
        "string.empty": "Description cannot be empty.",
        "string.min": "Description must be at least 20 characters.",
        "string.max": "Description cannot exceed 300 characters."
    }),
    image: Joi.string().trim().pattern(/^uploads\/\d+\.(jpg|jpeg|png|gif)$/i).optional().messages({
        "string.base": "Image must be a string.",
        "string.empty": "Image cannot be empty.",
        "string.pattern.base": "Image must be a valid image path (uploads/{number}.jpg|jpeg|png|gif)."
    }),
    timeToPrepare: Joi.number().integer().min(10).max(180).optional().messages({
        "number.base": "Time to prepare must be a number.",
        "number.integer": "Time to prepare must be an integer.",
        "number.min": "Time to prepare must be at least 10 minutes.",
        "number.max": "Time to prepare cannot exceed 180 minutes."
    }),
    nutritionInfo: Joi.object({
        calories: Joi.number().integer().min(0).max(900).required().messages({
            "any.required": "Calories is required.",
            "number.base": "Calories must be a number.",
            "number.integer": "Calories must be an integer.",
            "number.min": "Calories must be at least 0 calories.",
            "number.max": "Calories cannot exceed 900 calories."
        }),
        protein: Joi.number().integer().min(0).max(100).required().messages({
            "any.required": "Protein is required.",
            "number.base": "Protein must be a number.",
            "number.integer": "Protein must be an integer.",
            "number.min": "Protein must be at least 0 grams.",
            "number.max": "Protein cannot exceed 100 grams."
        }),
        carbohydrates: Joi.number().integer().min(0).max(100).required().messages({
            "any.required": "Carbohydrates is required.",
            "number.base": "Carbohydrates must be a number.",
            "number.integer": "Carbohydrates must be an integer.",
            "number.min": "Carbohydrates must be at least 0 grams.",
            "number.max": "Carbohydrates cannot exceed 100 grams."
        }),
        fat: Joi.number().integer().min(0).max(100).required().messages({
            "any.required": "Fat is required.",
            "number.base": "Fat must be a number.",
            "number.integer": "Fat must be an integer.",
            "number.min": "Fat must be at least 0 grams.",
            "number.max": "Fat cannot exceed 100 grams."
        })
    }).optional().custom((value, helpers) => {
        const { protein, carbohydrates, fat, calories } = value;
        const macrosTotal = protein + carbohydrates + fat;
        const calculatedCalories = (protein * 4) + (carbohydrates * 4) + (fat * 9);
        const TOLERANCE = 20;
        const MIN_RATIO = 0.8;

        if (macrosTotal > 100) {
            return helpers.error("nutrition.macros.total.exceeds");
        }

        if (macrosTotal === 0) {
            if (calories !== 0) {
                return helpers.error("nutrition.calories.mustBeZero");
            }
            return value;
        }

        if (calories === 0) {
            return helpers.error("nutrition.calories.cannotBeZero");
        }

        const minAllowed = Math.max(calculatedCalories * MIN_RATIO, calculatedCalories - TOLERANCE);
        const maxAllowed = calculatedCalories + TOLERANCE;

        if (calories < minAllowed || calories > maxAllowed) {
            return helpers.error("nutrition.calories.mismatch", { calculatedCalories });
        }

        return value;
    }).messages({
        "object.base": "Nutrition info must be an object.",
        "nutrition.macros.total.exceeds": "Macros total cannot exceed 100.",
        "nutrition.calories.mustBeZero": "Calories must be 0 when protein, carbohydrates, and fat are all 0.",
        "nutrition.calories.cannotBeZero": "Calories cannot be 0 when protein, carbohydrates, or fat are provided.",
        "nutrition.calories.mismatch": "Calories do not match macros. Expected approximately {{#calculatedCalories}} kcal based on protein, carbs, and fat."
    }),
    ingredients: Joi.array().items(
        Joi.object({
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
            quantity: Joi.number().integer().min(1).max(1000).required().messages({
                "any.required": "Quantity is required.",
                "number.base": "Quantity must be a number.",
                "number.integer": "Quantity must be an integer.",
                "number.min": "Quantity must be at least 1.",
                "number.max": "Quantity cannot exceed 1000."
            })
        }).messages({
            "object.base": "Ingredient must be an object."
        })
    ).min(1).optional().custom((value, helpers) => {
        const ingredientIds = value.map(ingredient => ingredient.ingredientId);
        const uniqueIngredientIds = [...new Set(ingredientIds)];

        if (uniqueIngredientIds.length !== ingredientIds.length) {
            return helpers.error("ingredients.unique");
        }

        return value;
    }).messages({
        "array.base": "Ingredients must be an array.",
        "array.min": "At least one ingredient is required.",
        "ingredients.unique": "Ingredients must be unique."
    }),
    instructions: Joi.array().items(
        Joi.object({
            description: Joi.string().trim().min(10).max(300).required().messages({
                "any.required": "Description is required.",
                "string.base": "Description must be a text.",
                "string.empty": "Description cannot be empty.",
                "string.min": "Description must be at least 10 characters.",
                "string.max": "Description cannot exceed 300 characters."
            }),
            image: Joi.alternatives()
                .try(
                    Joi.string().trim().pattern(/^uploads\/\d+\.(jpg|jpeg|png)$/i),
                    Joi.string().valid("")
                ).optional().messages({
                    "string.base": "Image must be a string.",
                    "string.pattern.base": "Image must be a valid image path (uploads/{number}.jpg|jpeg|png)."
                })
        }).messages({
            "object.base": "Instruction must be an object."
        })
    ).min(1).optional().messages({
        "array.base": "Instructions must be an array.",
        "array.min": "At least one instruction is required."
    })
}).or("mealTimes", "title", "description", "image", "timeToPrepare", "nutritionInfo", "ingredients", "instructions").messages({
    "object.missing": "At least one recipe field must be provided for update."
});