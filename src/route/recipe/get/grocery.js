const Joi = require("joi");
const { sendResponse, messages } = require("../../../helper/handleResponse.js");
const Recipe = require("../../../model/recipe.model.js");
const recipeService = require("../../../service/dbService.js")({
    model: Recipe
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

    const { phase } = req.modifiedQuery;

    const recipeListData = await recipeService.getDocumentByAggregation([
        {
            $match: {
                mealTimes: {
                    $elemMatch: { phase }
                }
            }
        },
        {
            $project: {
                _id: 0,
                ingredients: 1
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
                            _id: 0,
                            name: 1,
                            image: 1,
                            ingredientType: 1
                        }
                    }
                ]
            }
        },
        {
            $unwind: "$ingredientsData"
        },
        {
            $group: {
                _id: "$ingredientsData.ingredientType",
                ingredientList: {
                    $addToSet: "$ingredientsData.name"
                }
            }
        },
        {
            $project: {
                _id: 0,
                ingredientType: "$_id",
                ingredientList: 1
            }
        },
        {
            $sort: {
                ingredientType: 1
            }
        }
    ]);

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse("Recipes retrieved successfully.", recipeListData)
    );
};

exports.rule = Joi.object({
    phase: Joi.number().valid(1, 2, 3, 4, 5, 6, 7, 8).required().messages({
        "any.required": "Phase is required.",
        "number.base": "Phase must be a number.",
        "any.only": "Phase must be 1 (Restore), 2 (Awaken), 3 (Shine), 4 (Balance), 5 (New Moon), 6 (Waning Moon), 7 (Full Moon), or 8 (Waxing Moon)."
    })
});