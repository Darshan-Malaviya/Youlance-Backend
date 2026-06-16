const { sendResponse, messages } = require("../../../helper/handleResponse.js");
const Quote = require("../../../model/quote.model.js");
const quoteService = require("../../../service/dbService.js")({
    model: Quote
});

exports.handler = async (req, res) => {
    const getQuote = await quoteService.getDocumentByAggregation([
        {
            $sample: { size: 1 }
        },
        {
            $project: {
                _id: 0,
                quote: 1
            }
        }
    ]);

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse("Quote retrieved successfully.", getQuote[0] ?? { quote: "" })
    );
};