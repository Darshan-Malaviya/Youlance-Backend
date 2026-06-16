const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    date: {
        type: String,
        required: true,
    },
    type: {
        type: Number,
        enum: [1, 2, 3, 4, 5], // 1: Phase change, 2: Daily reminder, 3: Pattern recognition, 4: Weekly reflection, 5: Habit milestone
        required: true,
    },
    message: {
        type: String,
        required: true,
    },
}, { timestamps: true });

notificationSchema.index({ userId: 1, date: 1, type: 1 }, { unique: true });

const Notification = mongoose.model("Notification", notificationSchema);

module.exports = Notification;