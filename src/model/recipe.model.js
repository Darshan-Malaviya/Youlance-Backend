const mongoose = require("mongoose");

const recipeSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    mealTimes: {
        type: [{
            _id: false,
            type: {
                phase: {
                    type: Number,
                    enum: [1, 2, 3, 4, 5, 6, 7, 8], // 1: Restore, 2: Awaken, 3: Shine, 4: Balance, 5: New Moon, 6: Waning Moon, 7: Full Moon, 8: Waxing Moon
                    required: true,
                },
                mealType: {
                    type: [Number],
                    enum: [1, 2, 3, 4, 5, 6], // 1: Breakfast, 2: Lunch, 3: Dinner, 4: Snack, 5: Dessert, 6: Tonic
                    required: true,
                },
            },
        }],
        required: true,
    },
    title: {
        type: String,
        required: true,
    },
    description: {
        type: String,
        required: true,
    },
    image: {
        type: String,
        required: true,
    },
    timeToPrepare: {
        type: Number,
        required: true,
    },
    nutritionInfo: {
        _id: false,
        type: {
            calories: {
                type: Number,
                required: true,
            },
            protein: {
                type: Number,
                required: true,
            },
            carbohydrates: {
                type: Number,
                required: true,
            },
            fat: {
                type: Number,
                required: true,
            },
        },
        required: true,
    },
    ingredients: {
        type: [{
            _id: false,
            ingredientId: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "Ingredient",
                required: true,
            },
            quantity: {
                type: Number,
                required: true,
            },
        }],
        default: [],
    },
    instructions: {
        type: [{
            _id: false,
            description: {
                type: String,
                required: true,
            },
            image: {
                type: String,
                default: "",
            },
        }],
        required: true,
    },
}, { timestamps: true });

const Recipe = mongoose.model("Recipe", recipeSchema);

module.exports = Recipe;