const { DateTime } = require("luxon");
const { getTodayDateString } = require("../../../helper/normalizeDate");
const calculatePhases = require("../../../helper/calculatePhases");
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
    const balanceStartDate = additionalInfo.menstrualCycle?.balance?.startDate ?? null;
    const balanceEndDate = additionalInfo.menstrualCycle?.balance?.endDate ?? null;

    if (!restoreStartDate || !restoreEndDate || !balanceStartDate || !balanceEndDate || !((today > restoreStartDate && today <= restoreEndDate) || (today >= balanceStartDate && today <= balanceEndDate))) {
        return sendResponse(
            res,
            null,
            400,
            messages.badRequest("Invalid request.")
        );
    }

    let isRestorePhase = false;
    if (today >= restoreStartDate && today <= restoreEndDate) {
        isRestorePhase = true;
    }

    let cycleLength = additionalInfo.menstrualCycle.cycleLength ?? 28;
    let periodLength = additionalInfo.menstrualCycle.periodLength ?? 7;

    if (isRestorePhase) {
        const todayObj = DateTime.now().setZone(timeZone).startOf("day");
        const yesterdayObj = todayObj.minus({ days: 1 });
        const yesterday = yesterdayObj.toISODate();

        const restoreStartObj = DateTime.fromISO(restoreStartDate, { zone: timeZone }).startOf("day");

        const actualRestoreDays = Math.floor(yesterdayObj.diff(restoreStartObj, "days").days) + 1;
        const remainingDays = periodLength - actualRestoreDays;
        cycleLength -= remainingDays;
        periodLength -= remainingDays;

        const phaseDetails = calculatePhases(restoreStartDate, cycleLength, periodLength, timeZone);

        const dataToUpdate = {
            "additionalInfo.menstrualCycle.cycleLength": cycleLength,
            "additionalInfo.menstrualCycle.periodLength": periodLength,
            "additionalInfo.menstrualCycle.restore": { startDate: restoreStartDate, endDate: yesterday, days: actualRestoreDays, bleeddingStart: additionalInfo.menstrualCycle.restore.bleeddingStart ?? false, bleeddingEnd: additionalInfo.menstrualCycle.restore.bleeddingEnd ?? false },
            "additionalInfo.menstrualCycle.awaken": phaseDetails.awaken,
            "additionalInfo.menstrualCycle.shine": phaseDetails.shine,
            "additionalInfo.menstrualCycle.balance": phaseDetails.balance,
        };

        await userService.updateDocumentById(userId, dataToUpdate);
    } else {
        const phaseDetails = calculatePhases(today, cycleLength, periodLength, timeZone);

        const dataToUpdate = {
            "additionalInfo.menstrualCycle.cycleLength": cycleLength,
            "additionalInfo.menstrualCycle.periodLength": periodLength,
            "additionalInfo.menstrualCycle.restore": phaseDetails.restore,
            "additionalInfo.menstrualCycle.awaken": phaseDetails.awaken,
            "additionalInfo.menstrualCycle.shine": phaseDetails.shine,
            "additionalInfo.menstrualCycle.balance": phaseDetails.balance,
        };

        await userService.updateDocumentById(userId, dataToUpdate);
    }

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse("Profile updated successfully.")
    );
};