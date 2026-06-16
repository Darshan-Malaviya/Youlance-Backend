const mongoose = require("mongoose");

const ingredientSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    name: {
        type: String,
        required: true,
    },
    image: {
        type: String,
        default: "",
    },
    quantityType: {
        type: Number,
        enum: [1, 2, 3], // 1: g, 2: ml, 3: unit
        required: true,
    },
    ingredientType: {
        type: Number,
        enum: [1, 2, 3, 4, 5], // 1: Protein, 2: Veggies, 3: Fats, 4: Grains, 5: Fruits
        required: true,
    },
}, { timestamps: true });

const Ingredient = mongoose.model("Ingredient", ingredientSchema);

module.exports = Ingredient;