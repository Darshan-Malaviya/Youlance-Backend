const { getTodayDateString } = require("../../../helper/normalizeDate");
const { sendResponse, messages } = require("../../../helper/handleResponse");
const User = require("../../../model/user.model");
const userService = require("../../../service/dbService")({
    model: User
});

exports.handler = async (req, res) => {
    const { _id: userId, additionalInfo, timeZone } = req.user;
    const today = getTodayDateString(timeZone);
    const cycleType = additionalInfo?.cycleType ?? 0;

    if (cycleType !== 1) {
        return sendResponse(
            res,
            null,
            400,
            messages.badRequest("Invalid request.")
        );
    }

    const restoreStartDate = additionalInfo.menstrualCycle?.restore?.startDate ?? null;
    const restoreEndDate = additionalInfo.menstrualCycle?.restore?.endDate ?? null;

    if (!restoreStartDate || !restoreEndDate || !(restoreStartDate <= today && today <= restoreEndDate) || additionalInfo.menstrualCycle.restore.bleeddingEnd) {
        return sendResponse(
            res,
            null,
            400,
            messages.badRequest("Invalid request.")
        );
    }

    const bleeddingStart = additionalInfo.menstrualCycle.restore.bleeddingStart || true;
    const bleeddingEnd = additionalInfo.menstrualCycle.restore.bleeddingStart ?? false;

    await userService.updateDocumentById(userId, {
        "additionalInfo.menstrualCycle.restore.bleeddingStart": bleeddingStart,
        "additionalInfo.menstrualCycle.restore.bleeddingEnd": bleeddingEnd
    });

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse("Profile updated successfully.")
    );
};