const Joi = require("joi");
const { sendResponse, messages } = require("../../../helper/handleResponse.js");
const Recipe = require("../../../model/recipe.model.js");
const recipeService = require("../../../service/dbService.js")({
    model: Recipe
});

exports.handler = async (req, res) => {
    const { _id: userId } = req.user;
    const { pageNumber, pageSize, phase, mealType } = req.modifiedQuery;
    const query = { phase };

    if (mealType) {
        query.mealType = { $in: [mealType] };
    }

    const recipeListData = await recipeService.getDocumentByAggregation([
        {
            $match: {
                mealTimes: {
                    $elemMatch: query
                }
            }
        },
        {
            $facet: {
                data: [
                    {
                        $sort: {
                            createdAt: -1
                        }
                    },
                    {
                        $skip: (pageNumber - 1) * pageSize
                    },
                    {
                        $limit: pageSize
                    },
                    {
                        $lookup: {
                            from: "favorites",
                            let: { userId, recipeId: "$_id" },
                            as: "isFavorite",
                            pipeline: [
                                {
                                    $match: {
                                        $expr: {
                                            $and: [
                                                { $eq: ["$userId", "$$userId"] },
                                                { $eq: ["$recipeId", "$$recipeId"] }
                                            ]
                                        }
                                    }
                                }
                            ]
                        }
                    },
                    {
                        $project: {
                            _id: 1,
                            title: 1,
                            image: 1,
                            isFavorite: { $gt: [{ $size: "$isFavorite" }, 0] }
                        }
                    }
                ],
                totalCount: [
                    { $count: "count" }
                ]
            }
        }
    ]);

    const recipeCount = recipeListData[0].totalCount?.[0]?.count || 0;
    const totalPages = Math.ceil(recipeCount / pageSize);
    const meta = {
        pageNumber,
        pageSize,
        totalCount: recipeCount,
        prevPage: pageNumber > 1,
        nextPage: pageNumber < totalPages,
        totalPages
    };

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse("Recipes retrieved successfully.", recipeListData[0].data, meta)
    );
};

exports.rule = Joi.object({
    pageNumber: Joi.number().integer().positive().default(1).messages({
        "number.base": "Page number must be a number.",
        "number.positive": "Page number must be positive number.",
        "number.integer": "Page number must be an integer."
    }),
    pageSize: Joi.number().integer().positive().default(20).messages({
        "number.base": "Page size must be a number.",
        "number.positive": "Page size must be positive number.",
        "number.integer": "Page size must be an integer."
    }),
    phase: Joi.number().valid(1, 2, 3, 4, 5, 6, 7, 8).required().messages({
        "any.required": "Phase is required.",
        "number.base": "Phase must be a number.",
        "any.only": "Phase must be 1 (Restore), 2 (Awaken), 3 (Shine), 4 (Balance), 5 (New Moon), 6 (Waning Moon), 7 (Full Moon), or 8 (Waxing Moon)."
    }),
    mealType: Joi.number().valid(1, 2, 3, 4, 5, 6).optional().messages({
        "number.base": "Meal type must be a number.",
        "any.only": "Meal type must be 1 (Breakfast), 2 (Lunch), 3 (Dinner), 4 (Snack), 5 (Dessert), or 6 (Tonic)."
    })
});