const Joi = require("joi");
const { sendResponse, messages } = require("../../../helper/handleResponse.js");
const Favorite = require("../../../model/favorite.model.js");
const favoriteService = require("../../../service/dbService.js")({
    model: Favorite
});

exports.handler = async (req, res) => {
    const { _id: userId } = req.user;

    const { pageNumber, pageSize } = req.modifiedQuery;

    const favoriteListData = await favoriteService.getDocumentByAggregation([
        {
            $match: {
                userId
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
                            from: "recipes",
                            localField: "recipeId",
                            foreignField: "_id",
                            as: "recipe",
                            pipeline: [
                                {
                                    $project: {
                                        _id: 1,
                                        title: 1,
                                        image: 1
                                    }
                                }
                            ]
                        }
                    },
                    {
                        $unwind: "$recipe"
                    },
                    {
                        $project: {
                            _id: "$recipe._id",
                            title: "$recipe.title",
                            image: "$recipe.image"
                        }
                    }
                ],
                totalCount: [
                    { $count: "count" }
                ]
            }
        }
    ]);

    const favoriteCount = favoriteListData[0].totalCount?.[0]?.count || 0;
    const totalPages = Math.ceil(favoriteCount / pageSize);
    const meta = {
        pageNumber,
        pageSize,
        totalCount: favoriteCount,
        prevPage: pageNumber > 1,
        nextPage: pageNumber < totalPages,
        totalPages
    };

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse("Favorites retrieved successfully.", favoriteListData[0].data, meta)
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