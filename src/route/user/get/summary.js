const { DateTime } = require("luxon");
const getCurrentLunarPhase = require("../../../helper/currentLunarPhase");
const { sendResponse, messages } = require("../../../helper/handleResponse");
const User = require("../../../model/user.model");
const Sync = require("../../../model/sync.model");
const Sympton = require("../../../model/sympton.model");
const userService = require("../../../service/dbService")({
    model: User
});
const syncService = require("../../../service/dbService")({
    model: Sync
});
const symptonService = require("../../../service/dbService")({
    model: Sympton
});

async function generateWeeklySummary(userId, currentPhase, timeZone) {
    const now = DateTime.now().setZone(timeZone).endOf("day");
    const sevenDaysAgo = now.minus({ days: 6 }).startOf("day");
    const startUTC = sevenDaysAgo.toUTC().toISODate();
    const endUTC = now.toUTC().toISODate();

    const getSymptoms = await symptonService.getDocumentByQuery({
        userId,
        date: {
            $gte: startUTC,
            $lte: endUTC,
        },
    });

    const lastWeekEnd = sevenDaysAgo.minus({ days: 1 }).toUTC().toISODate();
    const lastWeekStart = sevenDaysAgo.minus({ days: 7 }).toUTC().toISODate();
    const getLastWeekSymptoms = await symptonService.getDocumentByQuery({
        userId,
        date: {
            $gte: lastWeekStart,
            $lte: lastWeekEnd,
        },
    });

    if (!getSymptoms.length) {
        return {
            title: "",
            description: "",
            autonomy: "",
            updatedAt: null,
        };
    }

    const getSync = await syncService.getCountDocument({
        userId,
        date: {
            $gte: startUTC,
            $lte: endUTC,
        },
        nutrition: true,
    });

    let burdenSymptomDays = 0;

    let bleedingDays = 0;
    let heavyDays = 0;
    let spottingDays = 0;

    let physicalRatings = [];

    let fatigueDays = 0;
    let painDays = 0;

    let emotionalRatings = [];

    let stressDays = 0;
    let sadDepDays = 0;
    let happyRelaxedDays = 0;
    let irritabilityDays = 0;
    let anxietyDays = 0;
    let moodSwingsDays = 0;

    let insomniaDays = 0;

    let pmsDays = 0;
    let disruptorDays = 0;

    const checkinsCount = getSymptoms.length;

    const physicalBurdenIds = [1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14];
    const emotionalBurdenIds = [1, 2, 3, 6, 7, 8, 10, 11];

    for (const s of getSymptoms) {
        const down = s.goingOnDownThere || [];
        const physical = s.feelPhysically || [];
        const physicalRating = s.feelPhysicallyRating ?? 0;
        const emotional = s.feelEmotionally || [];
        const emotionalRating = s.feelEmotionallyRating ?? 0;
        const disruptor = s.cycleDisruptor || [];

        const hasBurdenPhysical = physicalBurdenIds.some(id => physical.includes(id));
        const hasBurdenEmotional = emotionalBurdenIds.some(id => emotional.includes(id));

        if (hasBurdenPhysical || hasBurdenEmotional) {
            burdenSymptomDays++;
        }

        if (down.includes(1) || down.includes(2) || down.includes(3)) { // Light, Medium, Heavy
            bleedingDays++;
        }
        if (down.includes(3)) { // Heavy
            heavyDays++;
        }
        if (down.includes(4)) { // Spotting
            spottingDays++;
        }
        if (physical.includes(11)) { // Fatigue
            fatigueDays++;
        }
        if (physical.includes(1) || physical.includes(5) || physical.includes(8) || physical.includes(7)) { // Cramps, Headache, Backache, Joint Pain
            painDays++;
        }
        if (emotional.includes(2) || emotional.includes(8)) { // Depression, Sad
            sadDepDays++;
        }
        if (emotional.includes(4) || emotional.includes(5)) { // Happy, Relaxed
            happyRelaxedDays++;
        }
        if (emotional.includes(11) || emotional.includes(7)) { // Irritated, Angry
            irritabilityDays++;
        }
        if (emotional.includes(1)) { // Anxiety
            anxietyDays++;
        }
        if (emotional.includes(3)) { // Mood Swings
            moodSwingsDays++;
        }
        if (emotional.includes(6)) { // Stressed
            stressDays++;
        }
        if (physical.includes(3)) { // Insomnia
            insomniaDays++;
        }
        if (physical.includes(6) || physical.includes(2) || physical.includes(4) || physical.includes(1) || physical.includes(12) || emotional.includes(3) || emotional.includes(11)) { // Bloating, Tender breasts, Acne, Cramps, Cravings, Mood Swings, Irritability
            pmsDays++;
        }
        if (disruptor.length) { // Drugs, Alcohol, Trauma, Travel, Illness
            disruptorDays++;
        }

        physicalRatings.push(physicalRating);
        emotionalRatings.push(emotionalRating);
    }

    let burdenSymptomDaysLastWeek = 0;
    for (const s of getLastWeekSymptoms) {
        const physical = s.feelPhysically || [];
        const emotional = s.feelEmotionally || [];

        const hasBurdenPhysical = physicalBurdenIds.some(id => physical.includes(id));
        const hasBurdenEmotional = emotionalBurdenIds.some(id => emotional.includes(id));

        if (hasBurdenPhysical || hasBurdenEmotional) {
            burdenSymptomDaysLastWeek++;
        }
    }

    const symptomsImproved = burdenSymptomDaysLastWeek >= 1 && burdenSymptomDays <= burdenSymptomDaysLastWeek * 0.8;
    const symptomsWorsened = (burdenSymptomDaysLastWeek === 0 && burdenSymptomDays >= 1) || (burdenSymptomDaysLastWeek >= 1 && burdenSymptomDays >= burdenSymptomDaysLastWeek * 1.2);

    const avgPhysical = physicalRatings.reduce((a, b) => a + b, 0) / (physicalRatings.length || 1);
    const avgEmotional = emotionalRatings.reduce((a, b) => a + b, 0) / (emotionalRatings.length || 1);

    const bleedingActive = bleedingDays >= 1;
    const bleedingHeavy = heavyDays >= 1;
    const spottingOnly = spottingDays >= 1 && !bleedingActive;

    const physicalLow = avgPhysical <= 2.2 || (fatigueDays >= 2 && avgPhysical <= 3.0);
    const physicalHigh = avgPhysical >= 4.0;
    const painHigh = painDays >= 2;

    const emotionalLow = avgEmotional <= 2.2 || (sadDepDays >= 2 && avgEmotional <= 3.0);
    const emotionalHigh = avgEmotional >= 4.0 || (happyRelaxedDays >= 2 && avgEmotional <= 3.5);

    const stressHigh = stressDays >= 2;
    const irritabilityHigh = irritabilityDays >= 2;
    const anxietyHigh = anxietyDays >= 2;
    const moodSwingsHigh = moodSwingsDays >= 2;

    const sleepPoor = insomniaDays >= 2;

    const pmsClusterHigh = pmsDays >= 3;

    const disruptorPresent = disruptorDays >= 1;

    const checkinsLow = checkinsCount <= 2;
    const checkinsOk = checkinsCount >= 3;

    const nutritionEng = getSync.length >= 2;
    const nutritionLow = getSync.length == 0;

    const dataToSend = {};

    switch (currentPhase) {
        case "restore":
        case "newMoon":
            if (bleedingHeavy && physicalLow) {
                dataToSend.title = "your body is asking for recovery.";
                dataToSend.description = "You logged heavier bleeding alongside lower physical energy. This is a strong signal for slowing down and choosing gentler inputs.";
                dataToSend.autonomy = "If you want, protect your energy today with one small ‘less is more’ choice.";
            } else if (bleedingActive && painHigh) {
                dataToSend.title = "strong body signals showed up.";
                dataToSend.description = "Your logs show pain-related signals during bleeding. This week may benefit from comfort and reduced load.";
                dataToSend.autonomy = "If you want, try one supportive action: warmth, rest, or fewer commitments.";
            } else if (bleedingActive && emotionalLow) {
                dataToSend.title = "emotional energy was lower.";
                dataToSend.description = "You logged lower emotional state during your bleed. It can help to treat this as information, not a problem.";
                dataToSend.autonomy = "If you want, keep your week simple and notice what brings relief.";
            } else if (bleedingActive && !emotionalLow && checkinsOk) {
                dataToSend.title = "steadier than expected.";
                dataToSend.description = "Your mood stayed relatively stable during bleeding. That’s valuable rhythm evidence—your cycle doesn’t have to look one way.";
                dataToSend.autonomy = "If you want, note what supported you (sleep, boundaries, food, downtime).";
            } else if (spottingOnly && disruptorPresent) {
                dataToSend.title = "your context may have influenced your signals.";
                dataToSend.description = "You logged spotting alongside a disruptor (travel/illness/stress). Context can shape how your body shows up.";
                dataToSend.autonomy = "If you want, keep tracking—patterns become clearer over 2–3 cycles.";
            } else if (checkinsLow) {
                dataToSend.title = "keep it minimal.";
                dataToSend.description = "This week had fewer check-ins. In this phase, even one small log per day is enough to stay connected.";
                dataToSend.autonomy = "If you want, aim for a 10–30 sec ‘signal only’ check-in.";
            } else {
                dataToSend.title = "a quieter week of signals.";
                dataToSend.description = "Your logs don’t show one dominant spike. That’s still information—sometimes this phase is simply ‘low and steady.’";
                dataToSend.autonomy = "If you want, keep tracking—clarity grows through repetition.";
            }
            break;
        case "awaken":
        case "waxingMoon":
            if (physicalHigh && !emotionalLow) {
                dataToSend.title = "your energy is rising.";
                dataToSend.description = "Your physical energy was higher this week. This phase often supports fresh starts and lighter momentum.";
                dataToSend.autonomy = "If you want, pick one small thing to begin—without pressure to do it all.";
            } else if (physicalLow) {
                dataToSend.title = "energy didn’t rise as usual.";
                dataToSend.description = "Even in a building phase, your body logged lower energy. This can happen when recovery or load needs attention.";
                dataToSend.autonomy = "If you want, check whether sleep, stress, or schedule intensity played a role.";
            } else if (anxietyHigh) {
                dataToSend.title = "mental load stood out.";
                dataToSend.description = "You logged more anxiety during a phase that often feels clearer. That points to external load rather than ‘you doing it wrong.";
                dataToSend.autonomy = "If you want, reduce one input (decisions, social load, screen time) and see what shifts.";
            } else if (sleepPoor && physicalLow) {
                dataToSend.title = "recovery may be limiting energy.";
                dataToSend.description = "Poor sleep showed up together with low physical energy. Your body may still be catching up.";
                dataToSend.autonomy = "If you want, prioritize one earlier night or a calmer wind-down.";
            } else if (disruptorPresent) {
                dataToSend.title = "context affected your rhythm.";
                dataToSend.description = "A disruptor was logged this week. It’s common for energy and mood to shift when context changes.";
                dataToSend.autonomy = "If you want, track one more week—patterns stabilize when life stabilizes.";
            } else {
                dataToSend.title = "building momentum.";
                dataToSend.description = "No single signal dominated. This can be a good window for small resets and gentle forward motion.";
                dataToSend.autonomy = "If you want, choose one simple habit to support your rhythm.";
            }
            break;
        case "shine":
        case "fullMoon":
            if (physicalHigh && emotionalHigh) {
                dataToSend.title = "high clarity and outward energy.";
                dataToSend.description = "Your logs show higher physical and emotional energy. This phase can support connection, expression, and visibility.";
                dataToSend.autonomy = "If you want, schedule one outward-facing thing that feels aligned.";
            } else if (irritabilityHigh) {
                dataToSend.title = "overstimulation may be present.";
                dataToSend.description = "You logged more irritability during a phase that can be socially ‘louder.’ That can be a sign your system needs more boundaries.";
                dataToSend.autonomy = "If you want, protect one window of quiet time and notice the effect.";
            } else if (sleepPoor && physicalHigh) {
                dataToSend.title = "high energy, but recovery is lagging.";
                dataToSend.description = "Energy was high while sleep signals were poor. That combination can feel powerful but is harder to sustain.";
                dataToSend.autonomy = "If you want, keep your pace steady instead of escalating it.";
            } else if (emotionalLow) {
                dataToSend.title = "emotional energy dipped.";
                dataToSend.description = "Even in a typically outward phase, your emotional state was lower. That points to your lived context, not a ‘wrong’ cycle.";
                dataToSend.autonomy = "If you want, note what felt draining and what felt nourishing.";
            } else if (nutritionLow && (physicalLow || fatigueDays >= 2)) {
                dataToSend.title = "stability may support your energy.";
                dataToSend.description = "Energy signals were less steady and nutrition engagement was low. Sometimes simple structure helps: regular meals + hydration.";
                dataToSend.autonomy = "If you want, try a ‘basic stability day’ and see what changes.";
            } else {
                dataToSend.title = "balanced outward energy.";
                dataToSend.description = "Your signals are relatively even. This phase can support communication and connection when it feels right.";
                dataToSend.autonomy = "If you want, plan one outward action that feels easy.";
            }
            break;
        case "balance":
        case "waningMoon":
            if (pmsClusterHigh && physicalLow) {
                dataToSend.title = "your system is asking for more support.";
                dataToSend.description = "You logged multiple body signals alongside lower energy. This phase often benefits from reduced load and more structure.";
                dataToSend.autonomy = "If you want, simplify your week and choose fewer ‘high-demand’ tasks.";
            } else if (irritabilityHigh && (disruptorPresent || stressHigh)) {
                dataToSend.title = "boundaries might be the main lever.";
                dataToSend.description = "Reactivity showed up together with stress/disruptors. This can be a strong cue to reduce friction and protect space.";
                dataToSend.autonomy = "If you want, pick one boundary: less social load, fewer decisions, or earlier shutdown.";
            } else if (anxietyHigh && sleepPoor) {
                dataToSend.title = "nervous system load stood out.";
                dataToSend.description = "Anxiety plus sleep disruption suggests your system may be over-activated. This phase often amplifies that.";
                dataToSend.autonomy = "If you want, try one calming routine (short walk, warm shower, screen-off buffer).";
            } else if (moodSwingsHigh) {
                dataToSend.title = "emotional variability increased.";
                dataToSend.description = "You logged more mood swings this week. Treat this as pattern information—your system may be more sensitive right now.";
                dataToSend.autonomy = "If you want, reduce ‘stacked’ days and leave more space between commitments.";
            } else if (symptomsImproved) {
                dataToSend.title = "signals were calmer than last week.";
                dataToSend.description = "Your symptom load decreased compared to the prior week. That’s meaningful evidence that something supported you.";
                dataToSend.autonomy = "If you want, note one thing you did differently so you can repeat it.";
            } else if (symptomsWorsened) {
                dataToSend.title = "signals were louder than last week.";
                dataToSend.description = "Your symptom load increased compared to the prior week. This could reflect stress, sleep, or overall load.";
                dataToSend.autonomy = "If you want, identify one pressure point to reduce next week.";
            } else if (nutritionEng && pmsClusterHigh) {
                dataToSend.title = "you leaned into support.";
                dataToSend.description = "Even with stronger body signals, you engaged with nutrition. That’s a self-trust behavior: responding instead of forcing.";
                dataToSend.autonomy = "If you want, keep it simple—consistency matters more than intensity.";
            } else {
                dataToSend.title = "sensitivity without a spike.";
                dataToSend.description = "No single symptom cluster dominated, but this phase can still benefit from structure and fewer stacked demands.";
                dataToSend.autonomy = "If you want, simplify one day and notice the difference.";
            }
            break;
    }

    return dataToSend;
};

exports.handler = async (req, res) => {
    const { _id: userId, additionalInfo, timeZone } = req.user;
    const cycleType = additionalInfo?.cycleType ?? 0;

    if (!cycleType) {
        return sendResponse(
            res,
            null,
            400,
            messages.badRequest("Invalid request.")
        );
    }

    const { title, description, autonomy, updatedAt } = additionalInfo?.summary ?? { title: "", description: "", autonomy: "", updatedAt: null };
    const dataToSend = { title, description, autonomy };

    const now = DateTime.now().setZone(timeZone);

    const isSunday = now.weekday === 7;
    const isSixPM = now.hour >= 18;

    if (!isSunday || !isSixPM) {
        return sendResponse(
            res,
            null,
            200,
            messages.successResponse("User profile fetched successfully.", dataToSend)
        );
    }

    const lastSummaryDate = updatedAt ?? null;

    if (lastSummaryDate && lastSummaryDate == now.toISODate()) {
        return sendResponse(
            res,
            null,
            200,
            messages.successResponse("User profile fetched successfully.", dataToSend)
        );
    }

    const { restore, awaken, shine, balance } = additionalInfo.menstrualCycle;
    let currentPhase = "";

    if (cycleType == 1) {
        if (restore.startDate <= now.toISODate() && now.toISODate() <= restore.endDate) {
            currentPhase = "restore";
        }
        if (awaken.startDate <= now.toISODate() && now.toISODate() <= awaken.endDate) {
            currentPhase = "awaken";
        }
        if (shine.startDate <= now.toISODate() && now.toISODate() <= shine.endDate) {
            currentPhase = "shine";
        }
        if (balance.startDate <= now.toISODate() && now.toISODate() <= balance.endDate) {
            currentPhase = "balance";
        }
    } else {
        const lunarPhase = getCurrentLunarPhase(timeZone);

        switch (lunarPhase.phase) {
            case 1:
                currentPhase = "newMoon";
                break;
            case 2:
                currentPhase = "waxingMoon";
                break;
            case 3:
                currentPhase = "fullMoon";
                break;
            case 4:
                currentPhase = "waningMoon";
                break;
        }
    }

    if (!currentPhase) {
        return sendResponse(
            res,
            null,
            200,
            messages.successResponse("User profile fetched successfully.", dataToSend)
        );
    }

    const updatedSummary = await generateWeeklySummary(userId, currentPhase, timeZone);
    const newUpdatedAt = now.toISODate();

    dataToSend.title = updatedSummary.title;
    dataToSend.description = updatedSummary.description;
    dataToSend.autonomy = updatedSummary.autonomy;
    dataToSend.updatedAt = newUpdatedAt;

    await userService.updateDocumentById({ _id: userId }, { $set: { "additionalInfo.summary": { ...updatedSummary, updatedAt: newUpdatedAt } } });

    return sendResponse(
        res,
        null,
        200,
        messages.successResponse("User profile fetched successfully.", dataToSend)
    );
};