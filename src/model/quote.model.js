const mongoose = require("mongoose");

const quoteSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    quote: {
        type: String,
        required: true,
    },
}, { timestamps: true });

const Quote = mongoose.model("Quote", quoteSchema);

module.exports = Quote;