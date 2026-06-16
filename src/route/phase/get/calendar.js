const SunCalc = require("suncalc");
const { DateTime } = require("luxon");
const { sendResponse, messages } = require("../../../helper/handleResponse");

const generateMonth = (base) => {
    const daysInMonth = base.daysInMonth;
    const result = [];

    for (let day = 1; day <= daysInMonth; day++) {
        const startOfDay = base.set({ day, hour: 0, minute: 0 }).toJSDate();
        const endOfDay = base.set({ day, hour: 23, minute: 59 }).toJSDate();

        const moonStart = SunCalc.getMoonIllumination(startOfDay);
        const moonEnd = SunCalc.getMoonIllumination(endOfDay);

        let phaseLabel;

        if (moonStart.phase < 0.5 && moonEnd.phase > 0.5) {
            phaseLabel = 3;
        }
        else if (moonStart.phase > moonEnd.phase) {
            phaseLabel = 1;
        }
        else {
            const middle = SunCalc.getMoonIllumination(base.set({ day, hour: 12 }).toJSDate());
            phaseLabel = middle.phase < 0.5 ? 2 : 4;
        }

        result.push({
            date: base.set({ day }).toISODate(),
            phase: phaseLabel
        });
    }

    return result;
};

const expandNewAndFullMoonDays = (entries, radius = 2) => {
    const originalPhases = entries.map(entry => entry.phase);

    originalPhases.forEach((phase, index) => {
        if (phase !== 1 && phase !== 3) {
            return;
        }

        for (let offset = -radius; offset <= radius; offset++) {
            const targetIndex = index + offset;
            if (targetIndex < 0 || targetIndex >= entries.length) {
                continue;
            }

            entries[targetIndex].phase = phase;
        }
    });

    return entries;
};

exports.handler = async (req, res) => {
    const { additionalInfo, timeZone } = req.user;
    const cycleType = additionalInfo?.cycleType ?? 0;

    if (cycleType !== 2 && cycleType !== 3) {
        return sendResponse(
            res,
            null,
            400,
            messages.badRequest("Invalid request.")
        );
    }

    const now = DateTime.now().setZone(timeZone);
    const currentBase = now.startOf("month");
    const nextBase = now.plus({ months: 1 }).startOf("month");

    const currentMonthData = generateMonth(currentBase, timeZone);
    const nextMonthData = generateMonth(nextBase, timeZone);

    const result = expandNewAndFullMoonDays([...currentMonthData, ...nextMonthData]);

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse("Lunar calendar retrieved successfully.", result)
    );
};