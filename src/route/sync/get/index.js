const { getTodayDateString } = require("../../../helper/normalizeDate");
const { sendResponse, messages } = require("../../../helper/handleResponse");
const Sync = require("../../../model/sync.model");
const syncService = require("../../../service/dbService")({
    model: Sync
});

exports.handler = async (req, res) => {
    const { _id: userId, timeZone } = req.user;
    const today = getTodayDateString(timeZone);

    let getSync = await syncService.getSingleDocumentByQuery({ userId, date: today }, "-userId -createdAt -updatedAt -__v");
    if (!getSync) {
        getSync = await syncService.createDocument({ userId, date: today });
        getSync = { ...getSync._doc };
        delete getSync.userId;
        delete getSync.createdAt;
        delete getSync.updatedAt;
        delete getSync.__v;
    }

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse("Sync data fetched successfully.", getSync)
    );
};