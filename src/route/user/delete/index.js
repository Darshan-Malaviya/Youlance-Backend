const imageDelete = require("../../../helper/imageDelete");
const { sendResponse, messages } = require("../../../helper/handleResponse");
const User = require("../../../model/user.model");
const Sympton = require("../../../model/sympton.model");
const Favorite = require("../../../model/favorite.model");
const userService = require("../../../service/dbService")({
    model: User
});
const symptonService = require("../../../service/dbService")({
    model: Sympton
});
const favoriteService = require("../../../service/dbService")({
    model: Favorite
});

exports.handler = async (req, res) => {
    const { _id: userId, isAdmin, avatar } = req.user;
    if (isAdmin) {
        return sendResponse(
            res,
            null,
            403,
            messages.unAuthorizedRequest("Access denied.")
        );
    }

    await favoriteService.deleteDocumentByQuery({ userId });
    await symptonService.deleteDocumentByQuery({ userId });
    await userService.deleteDocumentById(userId);

    if (avatar) {
        imageDelete([avatar]);
    }

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse("Account deleted successfully.")
    );
};