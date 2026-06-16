const Joi = require("joi");
const Anthropic = require("@anthropic-ai/sdk");
const { sendResponse, messages } = require("../../../helper/handleResponse");
const { optimizeBase64Image, propmptBasicDetails, safeParseJSON } = require("../../../helper/toolHelper");

const base64Regex = /^data:(image\/[a-zA-Z]+);base64,([^\s]+)$/;

const PHASE_LOGIC = {
    "menstrual": "warming, grounding, mineral-supportive, iron-rich where possible, easy to digest, restorative",
    "new moon": "warming, grounding, mineral-supportive, iron-rich where possible, easy to digest, restorative",
    "follicular": "fresh, lighter, colorful, energizing, nutrient-diverse, uplifting",
    "waxing moon": "fresh, lighter, colorful, energizing, nutrient-diverse, uplifting",
    "ovulatory": "vibrant, produce-rich, antioxidant-supportive, fresh, radiant",
    "full moon": "vibrant, produce-rich, antioxidant-supportive, fresh, radiant",
    "luteal": "protein-forward, satisfying, grounding, blood-sugar-stable, magnesium-supportive, craving-supportive in a balanced way",
    "waning moon": "protein-forward, satisfying, grounding, blood-sugar-stable, magnesium-supportive, craving-supportive in a balanced way",
};

const MEAL_TYPE_LOGIC = {
    "Breakfast": "Prioritise: protein richness, glucose stability for the day ahead, sustained morning energy. Flag: sugar-only or very low-protein starts.",
    "Lunch": "Prioritise: satiety, mid-day energy stability, meal completeness, afternoon focus.",
    "Dinner": "Prioritise: nourishment, grounding, recovery, hormone support overnight, sleep support.",
    "Snack": "Do NOT judge on completeness. Evaluate as a supportive addition. Focus on protein/fat/fibre pairing quality.",
    "Dessert": "Interpret with pleasure context. Do NOT score harshly. Evaluate glucose impact and pairing.",
    "Surprise": "Choose the most phase-appropriate and profile-fitting meal type freely.",
};

const VARIANT_MODS = {
    "Quicker": "Generate a faster version: fewer steps, 15 min or less total time.",
    "Protein": "Emphasise protein content strongly. Increase protein sources.",
    "Grounding": "Make it warmer, more nourishing, more grounding for the current phase.",
    "Lighter": "Create a fresher, lighter version — still phase-appropriate but less heavy.",
};

exports.handler = async (req, res) => {
    const { _id: userId, additionalInfo, timeZone } = req.user;
    const { image, mealType, variant } = req.body;
    const { mimeType, base64Data } = await optimizeBase64Image(image);
    const { age, height, weight, phase, phaseDay, symptons, activity, goal } = await propmptBasicDetails({ userId, additionalInfo, timeZone });

    const systemPrompt = `
        You are a cycle-aware recipe generator for a women's wellness app.

        Analyze the ingredient image and return ONLY valid JSON (no markdown, no extra text).

        User context:
        - Age: ${age}
        - Height: ${height} cm
        - Weight: ${weight} kg
        - Cycle: ${phase} phase (day ${phaseDay})
        - Goals: ${goal || "none"}
        - Symptoms: ${symptons || "none"}
        - Activity: ${activity}
        - Meal type: ${mealType}
        - Phase guidance: ${PHASE_LOGIC[phase]}
        - Meal guidance: ${MEAL_TYPE_LOGIC[mealType]}
        ${variant ? `- Variant: ${VARIANT_MODS[variant]}` : ""}

        Rules:
        - Support digestion, hormones, and energy based on her context
        - If ingredients are limited, still create the best possible recipe and be honest

        Steps:
        1. Identify all visible ingredients
        2. Choose the best subset for a ${mealType}
        3. Generate a simple, realistic recipe

        Scoring (0–10 integers):
        - hormone_support → supports hormones for current phase
        - glucose_balance → stable energy
        - whole_food_quality → minimally processed
        - phase_fit → aligns with ${phase} phase
        - protein_support → adequate protein for this meal type

        Tone:
        Warm, feminine, supportive, intelligent, honest. No calorie mentions.

        Return EXACT JSON:
        {"recipe_name":"appealing recipe title","headline":"grounding 1-sentence summary","why_this_fits":"2-3 sentences referencing phase, goals, symptoms, and her context","ingredients_detected":["all visible ingredients"],"ingredients_used":["subset used"],"optional_addons":[{"item":"name","reason":"why it helps her"}],"benefits":["benefit 1","benefit 2","benefit 3","benefit 4"],"recipe_details":{"prep_time":"X min","cook_time":"X min","difficulty":"Easy|Medium","servings":"1-2"},"steps":[{"step":1,"title":"short title","instruction":"clear instruction"}],"macros":{"protein_g":"range","carbs_g":"range","fat_g":"range","fiber_g":"range"},"scores":{"hormone_support":0,"glucose_balance":0,"whole_food_quality":0,"phase_fit":0,"protein_support":0},"gentle_tip":"one supportive suggestion","confidence":"high|medium|low","confidence_note":"brief note","meal_type_user_selected":"${mealType}"}
    `;

    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const response = await client.messages.create({
        model: "claude-sonnet-4-6",
        max_tokens: 1500,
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
                        text: "Identify ingredients from this image and generate a personalized recipe. Respond ONLY with valid JSON.",
                    },
                ],
            },
        ],
    });

    const raw = response.content.map((c) => (c.type === "text" ? c.text : "")).join("");
    const { success, parsed } = safeParseJSON(raw);

    if (success) {
        const scoreKeys = [
            "hormone_support",
            "glucose_balance",
            "whole_food_quality",
            "phase_fit",
            "protein_support",
        ];

        const isValidScores =
            parsed?.scores &&
            scoreKeys.every((key) => typeof parsed.scores[key] === "number");

        if (!isValidScores) {
            return sendResponse(
                res,
                null,
                500,
                messages.internalServerError("Recipe generation failed.")
            );
        }

        return sendResponse(
            res,
            null,
            200,
            messages.successResponse("Recipe generated successfully.", parsed)
        );
    }

    return sendResponse(
        res,
        null,
        500,
        messages.internalServerError("Recipe generation failed.")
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
    mealType: Joi.valid("Breakfast", "Lunch", "Dinner", "Snack", "Dessert", "Surprise").required().messages({
        "any.required": "Meal type is required.",
        "any.only": "Meal type must be: Breakfast, Lunch, Dinner, Snack, Dessert, Surprise."
    }),
    variant: Joi.valid("Quicker", "Protein", "Grounding", "Lighter").optional().messages({
        "any.only": "Variant must be: Quicker, Protein, Grounding, Lighter."
    })
});