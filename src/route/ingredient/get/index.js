const Joi = require("joi");
const { sendResponse, messages } = require("../../../helper/handleResponse.js");
const Ingredient = require("../../../model/ingredient.model.js");
const ingredientService = require("../../../service/dbService.js")({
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

    const { pageNumber, pageSize } = req.modifiedQuery;

    const ingredientListData = await ingredientService.getDocumentByAggregation([
        {
            $facet: {
                data: [
                    {
                        $sort: {
                            name: -1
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
                            name: 1,
                            image: 1,
                            quantityType: 1,
                            ingredientType: 1
                        }
                    }
                ],
                totalCount: [
                    { $count: "count" }
                ]
            }
        }
    ]);

    const ingredientCount = ingredientListData[0].totalCount?.[0]?.count || 0;
    const totalPages = Math.ceil(ingredientCount / pageSize);
    const meta = {
        pageNumber,
        pageSize,
        totalCount: ingredientCount,
        prevPage: pageNumber > 1,
        nextPage: pageNumber < totalPages,
        totalPages
    };

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse("Ingredients retrieved successfully.", ingredientListData[0].data, meta)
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