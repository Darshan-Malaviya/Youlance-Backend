const mongoose = require("mongoose");

const symptonSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    date: {
        type: String,
        required: true,
    },
    goingOnDownThere: {
        type: [Number],
        enum: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14], // 1: Light, 2: Medium, 3: Heavy, 4: Spotting, 5: Blood Clots, 6: Creamy, 7: Watery, 8: Sticky, 9: Egg White, 10: Clumpy, 11: Unusual, 12: Strong Odor, 13: White, 14: Gray
        default: [],
    },
    feelPhysicallyRating: {
        type: Number,
        min: 1,
        max: 10,
        required: false,
    },
    feelPhysically: {
        type: [Number],
        enum: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14], // 1: Cramps, 2: Tender breasts, 3: Insomnia, 4: Acne, 5: Headache, 6: Bloating, 7: Joint Pain, 8: Backache, 9: Energetic, 10: Pelvic Pain, 11: Fatigue, 12: Cravings, 13: Constipation, 14: Diarrhea
        default: [],
    },
    feelEmotionallyRating: {
        type: Number,
        min: 1,
        max: 10,
        required: false,
    },
    feelEmotionally: {
        type: [Number],
        enum: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], // 1: Anxiety, 2: Depression, 3: Mood Swings, 4: Happy, 5: Relaxed, 6: Stressed, 7: Angry, 8: Sad, 9: Indifferent, 10: Tired, 11: Irritated
        default: [],
    },
    sexDriveRating: {
        type: Number,
        min: 1,
        max: 10,
        required: false,
    },
    sexDrive: {
        type: [Number],
        enum: [1, 2, 3, 4, 5, 6, 7, 8, 9], // 1: Orgasm, 2: Unprotected, 3: Protected, 4: Makeout Sesh, 5: I Initiated Sex, 6: Partner Initiated Sex, 7: Masturbation, 8: Sexual Fantasies, 9: Sexy
        default: [],
    },
    cycleDisruptor: {
        type: [Number],
        enum: [1, 2, 3, 4, 5], // 1: Drugs, 2: Alcohol, 3: Trauma, 4: Travel, 5: Illness
        default: [],
    },
}, { timestamps: true });

symptonSchema.index({ userId: 1, date: 1 }, { unique: true });

const Sympton = mongoose.model("Sympton", symptonSchema);

module.exports = Sympton;