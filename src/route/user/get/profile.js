const SunCalc = require("suncalc");
const { DateTime } = require("luxon");
const calculatePhases = require("../../../helper/calculatePhases");
const { getTodayDateString } = require("../../../helper/normalizeDate");
const getCurrentLunarPhase = require("../../../helper/currentLunarPhase");
const { sendResponse, messages } = require("../../../helper/handleResponse");
const User = require("../../../model/user.model");
const { getSubscriptionEntitlement } = require("../../../helper/subscriptionEntitlement");
const userService = require("../../../service/dbService")({
    model: User
});

const getLastNewMoonDate = (timeZone) => {
    let runner = DateTime.now().setZone(timeZone).startOf("day");

    for (let i = 0; i < 32; i++) {
        const startOfDay = runner.toJSDate();
        const endOfDay = runner.endOf("day").toJSDate();

        const phaseStart = SunCalc.getMoonIllumination(startOfDay).phase;
        const phaseEnd = SunCalc.getMoonIllumination(endOfDay).phase;

        if (phaseStart > phaseEnd) {
            return runner.toISODate();
        }

        runner = runner.minus({ days: 1 });
    }

    return null;
};

exports.handler = async (req, res) => {
    const { _id, avatar, name, email, phone, additionalInfo, isVerified, verifiedAt, currentStreak, lastStreakDate, timeZone } = req.user;
    const { cycleType, menstrualCycle, bodyType, age, height, weight } = additionalInfo ?? {};

    const dataToSend = { _id, avatar, name, email, phone, bodyType, age, height, weight, memberSince: isVerified ? verifiedAt : null, cycleType: cycleType ?? 2, currentStreak: currentStreak ?? 0, lastStreakDate: lastStreakDate ?? null, timeZone };
    if (cycleType === 1) {
        dataToSend.menstrualCycle = menstrualCycle ?? {};

        const today = getTodayDateString(timeZone);
        if (!Object.keys(menstrualCycle).length || !menstrualCycle.restore || !menstrualCycle.awaken || !menstrualCycle.shine || !menstrualCycle.balance | !menstrualCycle.highFertility || !menstrualCycle.balance.endDate || menstrualCycle.balance.endDate < today) {
            const phaseDetails = calculatePhases(menstrualCycle.restore.startDate ?? today, menstrualCycle.cycleLength ?? 28, menstrualCycle.periodLength ?? 7, timeZone);

            const updatedUser = await userService.updateDocumentById(_id, {
                $set: {
                    "additionalInfo.menstrualCycle": {
                        cycleLength: menstrualCycle.cycleLength ?? 28,
                        periodLength: menstrualCycle.periodLength ?? 7,
                        restore: phaseDetails.restore,
                        awaken: phaseDetails.awaken,
                        shine: phaseDetails.shine,
                        balance: phaseDetails.balance,
                        highFertility: phaseDetails.highFertility,
                    }
                }
            }, { new: true }, true);

            dataToSend.menstrualCycle = updatedUser.additionalInfo.menstrualCycle;
        }
    } else {
        dataToSend.lunarCycle = getCurrentLunarPhase(timeZone);
    }

    dataToSend.lastNewMoonDate = getLastNewMoonDate(timeZone);

    const today = getTodayDateString(timeZone);
    const yesterday = DateTime.fromISO(today, { zone: timeZone }).minus({ days: 1 }).toISODate();
    if (lastStreakDate && lastStreakDate !== today && lastStreakDate !== yesterday) {
        dataToSend.currentStreak = 0;
        dataToSend.lastStreakDate = null;

        await userService.updateDocumentById(_id, { currentStreak: 0, lastStreakDate: null });
    }

    const { subscription, isPremium } = await getSubscriptionEntitlement(req.user._id);
    dataToSend.isPremium = isPremium;
    dataToSend.status = subscription?.status || "expired";
    dataToSend.productId = subscription?.productId || null;
    dataToSend.expiresAt = subscription?.expiresDate || null;
    dataToSend.originalTransactionId = subscription?.originalTransactionId || null;

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse("User profile fetched successfully.", dataToSend)
    );
};