const Joi = require("joi");
const mongoose = require("mongoose");
const { sendResponse, messages } = require("../../../helper/handleResponse");
const Recipe = require("../../../model/recipe.model");
const recipeService = require("../../../service/dbService")({
    model: Recipe
});

exports.handler = async (req, res) => {
    const { recipeId } = req.body;

    const getRecipe = await recipeService.getDocumentByAggregation([
        {
            $match: {
                _id: mongoose.Types.ObjectId.createFromHexString(recipeId)
            }
        },
        {
            $lookup: {
                from: "ingredients",
                localField: "ingredients.ingredientId",
                foreignField: "_id",
                as: "ingredientsData",
                pipeline: [
                    {
                        $project: {
                            _id: 1,
                            name: 1,
                            image: 1,
                            quantityType: 1
                        }
                    }
                ]
            }
        },
        {
            $addFields: {
                ingredients: {
                    $filter: {
                        input: {
                            $map: {
                                input: "$ingredients",
                                as: "ing",
                                in: {
                                    $let: {
                                        vars: {
                                            data: {
                                                $arrayElemAt: [
                                                    {
                                                        $filter: {
                                                            input: "$ingredientsData",
                                                            as: "d",
                                                            cond: { $eq: ["$$d._id", "$$ing.ingredientId"] }
                                                        }
                                                    },
                                                    0
                                                ]
                                            }
                                        },
                                        in: {
                                            $cond: [
                                                { $ne: ["$$data", null] },
                                                {
                                                    $mergeObjects: [
                                                        "$$data",
                                                        { quantity: "$$ing.quantity" }
                                                    ]
                                                },
                                                null
                                            ]
                                        }
                                    }
                                }
                            }
                        },
                        as: "i",
                        cond: { $ne: ["$$i", null] }
                    }
                }
            }
        },
        {
            $project: {
                userId: 0,
                ingredientsData: 0,
                createdAt: 0,
                updatedAt: 0,
                __v: 0
            }
        }
    ]);

    if (!getRecipe.length) {
        return sendResponse(
            res,
            null,
            404,
            messages.recordNotFound("Recipe not found.")
        );
    }

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse("Recipe retrieved successfully.", getRecipe[0])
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