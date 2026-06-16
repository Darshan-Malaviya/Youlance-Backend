const Joi = require("joi");
const Anthropic = require("@anthropic-ai/sdk");
const { sendResponse, messages } = require("../../../helper/handleResponse");
const { optimizeBase64Image, propmptBasicDetails, safeParseJSON } = require("../../../helper/toolHelper");

const base64Regex = /^data:(image\/[a-zA-Z]+);base64,([^\s]+)$/;

const MEAL_TYPE_CONTEXT = {
    "Breakfast": "This is BREAKFAST. Emphasise: protein richness, glucose stability for the day ahead, sustained energy. Flag: sugar-only starts, very low protein. Frame 'what this may do' around starting the day well.",
    "Lunch": "This is LUNCH. Emphasise: satiety, mid-day energy stability, meal completeness. Frame 'what this may do' around afternoon focus and avoiding the afternoon energy dip.",
    "Dinner": "This is DINNER. Emphasise: nourishment, grounding, recovery, hormone support overnight. Frame 'what this may do' around evening repair, sleep quality, and next-day readiness.",
    "Snack": "This is a SNACK. Do NOT judge on completeness — evaluate as a supportive addition. Emphasise: protein/fat/fibre pairing quality. Frame 'what this may do' around its short-term supportive effect.",
    "Dessert": "This is DESSERT — interpret with pleasure context. Do NOT score harshly. Evaluate: glucose impact, whether it's paired. Use language like 'as a dessert, this is completely fine'. Frame 'what this may do' around enjoyment vs glucose balance.",
};

exports.handler = async (req, res) => {
    const { _id: userId, additionalInfo, timeZone } = req.user;
    const { image, mealType } = req.body;
    const { mimeType, base64Data } = await optimizeBase64Image(image);
    const { age, height, weight, phase, phaseDay, symptons, activity, goal } = await propmptBasicDetails({ userId, additionalInfo, timeZone });

    const systemPrompt = `
        You are an expert nutritionist for a cycle-aware wellness app.

        Analyze the meal image and return ONLY valid JSON (no markdown, no extra text).

        User context:
        - Age: ${age}
        - Height: ${height} cm
        - Weight: ${weight} kg
        - Cycle: ${phase} phase (day ${phaseDay})
        - Goals: ${goal || "none"}
        - Symptoms: ${symptons || "none"}
        - Activity: ${activity}

        Meal type: ${mealType}
        Meal context: ${MEAL_TYPE_CONTEXT[mealType] || ""}

        Guidelines:
        - Keep tone warm, feminine, supportive, and honest
        - Never mention calories
        - Be specific (avoid generic advice)
        - Adjust evaluation based on meal type:
        • Snack → don’t judge completeness  
        • Dessert → don’t score harshly  
        • Breakfast → focus on protein + stable start  
        • Lunch → focus on satiety + energy  
        • Dinner → focus on recovery + sleep support  

        Scoring (0–10 integers):
        - meal_balance → overall macro completeness (adjust for meal type)
        - glucose_balance → blood sugar stability
        - hormone_support → nutrients supporting hormones
        - whole_food_quality → whole vs processed
        - phase_support → alignment with current phase

        Return EXACT JSON:
        {"headline":"warm 1-sentence summary","meal_label":"name of meal","meal_type_user_selected":"${mealType}","scores":{"meal_balance":0,"glucose_balance":0,"hormone_support":0,"whole_food_quality":0,"phase_support":0},"macros":{"protein_g":"e.g. 20–30","carbs_g":"range","fat_g":"range","fiber_g":"range"},"whats_working":["insight","insight","insight"],"honest_about":[],"what_this_may_do":"2-3 sentences based on meal type context","phase_insight":"${phase} phase connection with meal type","next_step":"one gentle suggestion","confidence":"high|medium|low","confidence_note":"brief note"}
    `;

    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const response = await client.messages.create({
        model: "claude-sonnet-4-6",
        max_tokens: 1000,
        temperature: 0,
        system: systemPrompt,
        messages: [
            {
                role: "user",
                content: [
                    {
                        type: "image",
                        source: {
                            type: "base64",
                            media_type: mimeType,
                            data: base64Data,
                        },
                    },
                    {
                        type: "text",
                        text: "Analyze this meal image and respond ONLY with valid JSON.",
                    },
                ],
            },
        ],
    });

    const raw = response.content.map((c) => (c.type === "text" ? c.text : "")).join("");
    const { success, parsed } = safeParseJSON(raw);

    if (success) {
        const scoreKeys = [
            "meal_balance",
            "glucose_balance",
            "hormone_support",
            "whole_food_quality",
            "phase_support",
        ];

        const isValidScores =
            parsed?.scores &&
            scoreKeys.every((key) => typeof parsed.scores[key] === "number");

        if (!isValidScores) {
            return sendResponse(
                res,
                null,
                500,
                messages.internalServerError("Analysis failed.")
            );
        }

        return sendResponse(
            res,
            null,
            200,
            messages.successResponse("Meal analysed successfully.", parsed)
        );
    }

    return sendResponse(
        res,
        null,
        500,
        messages.internalServerError("Analysis failed.")
    );
};

exports.rule = Joi.object({
    image: Joi.string().pattern(base64Regex).required().custom((value, helpers) => {
        const match = value.match(base64Regex);
        if (!match) {
            return helpers.error("string.pattern.base");
        }

        const mimeType = match[1];
        if (!["image/png", "image/jpeg", "image/jpg"].includes(mimeType)) {
            return helpers.error("invalid.image");
        }

        return value;
    }).messages({
        "any.required": "Image is required.",
        "string.base": "Image must be text.",
        "string.empty": "Image cannot be empty.",
        "string.pattern.base": "Image must be in valid base64 format.",
        "invalid.image": "Image must be either png, jpeg or jpg."
    }),
    mealType: Joi.valid("Breakfast", "Lunch", "Dinner", "Snack", "Dessert").required().messages({
        "any.required": "Meal type is required.",
        "any.only": "Meal type must be: Breakfast, Lunch, Dinner, Snack, Dessert."
    })
});