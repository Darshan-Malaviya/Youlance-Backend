const mongoose = require("mongoose");

const bodyTempSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    date: {
        type: String,
        required: true,
    },
    temperature: {
        type: Number,
        min: 90,
        max: 104,
        required: true,
    },
}, { timestamps: true });

bodyTempSchema.index({ userId: 1, date: 1 }, { unique: true });

const BodyTemp = mongoose.model("BodyTemp", bodyTempSchema);

module.exports = BodyTemp;