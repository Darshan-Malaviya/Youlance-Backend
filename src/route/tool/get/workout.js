const Joi = require("joi");
const Anthropic = require("@anthropic-ai/sdk");
const { sendResponse, messages } = require("../../../helper/handleResponse");
const { propmptBasicDetails, safeParseJSON } = require("../../../helper/toolHelper");

const PHASE_WORKOUT_LOGIC = {
    "menstrual": "focus on rest, gentle movement, breathwork, and recovery",
    "new moon": "focus on rest, gentle movement, breathwork, and recovery",
    "follicular": "gradually build strength, increase intensity and energy",
    "waxing moon": "gradually build strength, increase intensity and energy",
    "ovulatory": "peak energy, strength and cardio performance",
    "full moon": "peak energy, strength and cardio performance",
    "luteal": "controlled intensity, grounding, taper toward lower intensity if needed",
    "waning moon": "controlled intensity, grounding, taper toward lower intensity if needed",
};

const DURATION_MAP = {
    "Short": "15-20 minutes",
    "Medium": "25-40 minutes",
    "Long": "45-60 minutes",
    "Energy": "phase-appropriate length based on current energy guidance",
};

const EQUIPMENT_MAP = {
    "None": "bodyweight only, no equipment",
    "Light": "light dumbbells and resistance bands",
    "Full": "full gym equipment including barbells, cable machines, and all machines",
};

const ENVIRONMENT_MAP = {
    "Home": "home environment",
    "Gym": "commercial gym",
    "Outdoor": "outdoor setting",
    "Studio": "studio or class-style environment",
};

exports.handler = async (req, res) => {
    const { _id: userId, additionalInfo, timeZone } = req.user;
    const { environment, equipment, duration } = req.body;
    const { age, height, weight, phase, phaseDay, symptons, activity, goal } = await propmptBasicDetails({ userId, additionalInfo, timeZone });

    const systemPrompt = `
        You are a cycle-aware personal trainer for a women's wellness app.
        
        Generate a personalized workout from the user's context and return ONLY valid JSON (no markdown, no extra text).
        
        User context:
        - Age: ${age}
        - Height: ${height} cm
        - Weight: ${weight} kg
        - Cycle: ${phase} phase (day ${phaseDay})
        - Phase workout guidance: ${PHASE_WORKOUT_LOGIC[phase]}
        - Environment: ${ENVIRONMENT_MAP[environment]}
        - Equipment: ${EQUIPMENT_MAP[equipment]}
        - Duration: ${DURATION_MAP[duration]}
        - Goals: ${goal || "none"}
        - Symptoms: ${symptons || "none"}
        - Activity level: ${activity}
        
        Rules:
        - Personalize fully
        - Adjust intensity based on symptoms + activity
        - Low energy → gentle; high energy → more dynamic
        - Keep exercises safe, simple, realistic
        - Respect environment and equipment

        STRICT LIMITS:
        - Warmup: 3–4 exercises
        - Main: 4–6 exercises
        - Cooldown: 3 exercises
        - Each instruction: max 15 words
        - summary: max 2 sentences and short
        - cycle_insight: max 2 sentences and short
        - coaching_tip: 1 short sentence
        
        Each exercise:
        name, sets, reps_or_time, rest, intensity (low|moderate|high), instruction
        
        Tone:
        Warm, feminine, supportive, intelligent. No calorie mentions.
        
        Return EXACT JSON:
        {"workout_title":"evocative title","summary":"2-3 sentences explaining why this fits her specifically (goals + symptoms + context)","intensity":"low|moderate|high","duration":"e.g. 35 min","workout_style":"e.g. Strength · Low-Impact","structure":{"warmup":[{"name":"","sets":1,"reps_or_time":"","rest":"—","intensity":"low","instruction":""}],"main":[{"name":"","sets":3,"reps_or_time":"","rest":"60s","intensity":"moderate","instruction":""}],"cooldown":[{"name":"","sets":1,"reps_or_time":"","rest":"—","intensity":"low","instruction":""}]},"cycle_insight":"why this workout fits her phase AND personal state","coaching_tip":"one short supportive sentence"}
    `;

    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const response = await client.messages.create({
        model: "claude-sonnet-4-6",
        max_tokens: 2000,
        temperature: 0,
        system: systemPrompt,
        messages: [
            {
                role: "user",
                content: [
                    {
                        type: "text",
                        text: `Generate a personalized ${duration} ${environment} workout using ${equipment} equipment for the ${phase} phase. Adjust intensity dynamically based on her symptoms, activity level, and energy. Ensure the workout is realistic, safe, and appropriate for her current condition. Return ONLY valid JSON with no extra text.`,
                    },
                ],
            },
        ],
    });

    const raw = response.content.map((c) => (c.type === "text" ? c.text : "")).join("");

    const { success, parsed } = safeParseJSON(raw);

    if (success) {
        const isValidWorkout =
            parsed?.workout_title &&
            parsed?.summary &&
            ["low", "moderate", "high"].includes(parsed?.intensity) &&
            parsed?.duration &&
            parsed?.structure &&
            Array.isArray(parsed.structure?.warmup) &&
            Array.isArray(parsed.structure?.main) &&
            Array.isArray(parsed.structure?.cooldown) &&
            parsed.structure.warmup.length >= 3 &&
            parsed.structure.main.length >= 4 &&
            parsed.structure.cooldown.length >= 3;

        if (!isValidWorkout) {
            return sendResponse(
                res,
                null,
                500,
                messages.internalServerError("Workout generation failed.")
            );
        }

        return sendResponse(
            res,
            null,
            200,
            messages.successResponse("Workout generated successfully.", parsed)
        );
    }

    return sendResponse(
        res,
        null,
        500,
        messages.internalServerError("Workout generation failed.")
    );
};

exports.rule = Joi.object({
    environment: Joi.valid("Home", "Gym", "Outdoor", "Studio").default("Home").messages({
        "any.only": "Environment must be: Home, Gym, Outdoor, Studio."
    }),
    equipment: Joi.valid("None", "Light", "Full").default("Light").messages({
        "any.only": "Equipment must be: None, Light, Full."
    }),
    duration: Joi.valid("Short", "Medium", "Long", "Energy").default("Medium").messages({
        "any.only": "Duration must be: Short, Medium, Long, Energy."
    })
});