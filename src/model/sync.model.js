const mongoose = require("mongoose");

const syncSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    date: {
        type: String,
        required: true,
    },
    dailyCheckIn: {
        type: Boolean,
        default: false,
    },
    insight: {
        type: Boolean,
        default: false,
    },
    nutrition: {
        type: Boolean,
        default: false,
    },
    workout: {
        type: Boolean,
        default: false,
    },
}, { timestamps: true });

syncSchema.index({ userId: 1, date: 1 }, { unique: true });

const Sync = mongoose.model("Sync", syncSchema);

module.exports = Sync;