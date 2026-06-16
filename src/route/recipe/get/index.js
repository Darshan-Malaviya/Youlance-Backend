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

    const { pageNumber, pageSize } = req.modifiedQuery;

    const recipeListData = await recipeService.getDocumentByAggregation([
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
                        $project: {
                            _id: 1,
                            title: 1,
                            image: 1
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
    })
});