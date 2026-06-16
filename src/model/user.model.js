const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
    avatar: {
        type: String,
        default: "",
        trim: true,
    },
    name: {
        type: String,
        default: "",
        trim: true,
    },
    email: {
        type: String,
        required: true,
        trim: true,
        unique: true,
    },
    phone: {
        type: String,
        required: false,
        trim: true,
    },
    additionalInfo: {
        _id: false,
        type: {
            cycleType: {
                type: Number,
                enum: [1, 2, 3], // 1: Regular, 2: Irregular, 3: No Period
                required: false,
            },
            menstrualCycle: {
                _id: false,
                type: {
                    cycleLength: {
                        type: Number,
                        min: 21,
                        max: 40,
                        required: true,
                    },
                    periodLength: {
                        type: Number,
                        min: 1,
                        max: 10,
                        required: true,
                    },
                    restore: {
                        _id: false,
                        type: {
                            startDate: {
                                type: String,
                                required: true,
                            },
                            endDate: {
                                type: String,
                                required: true,
                            },
                            days: {
                                type: Number,
                                required: true,
                            },
                            bleeddingStart: {
                                type: Boolean,
                                default: false,
                            },
                            bleeddingEnd: {
                                type: Boolean,
                                default: false,
                            },
                        },
                        required: true,
                    },
                    awaken: {
                        _id: false,
                        type: {
                            startDate: {
                                type: String,
                                required: true,
                            },
                            endDate: {
                                type: String,
                                required: true,
                            },
                            days: {
                                type: Number,
                                required: true,
                            },
                        },
                        required: true,
                    },
                    shine: {
                        _id: false,
                        type: {
                            startDate: {
                                type: String,
                                required: true,
                            },
                            endDate: {
                                type: String,
                                required: true,
                            },
                            days: {
                                type: Number,
                                required: true,
                            },
                        },
                        required: true,
                    },
                    balance: {
                        _id: false,
                        type: {
                            startDate: {
                                type: String,
                                required: true,
                            },
                            endDate: {
                                type: String,
                                required: true,
                            },
                            days: {
                                type: Number,
                                required: true,
                            },
                        },
                        required: true,
                    },
                    highFertility: {
                        _id: false,
                        type: {
                            startDate: {
                                type: String,
                                required: true,
                            },
                            endDate: {
                                type: String,
                                required: true,
                            },
                            days: {
                                type: Number,
                                required: true,
                            },
                        },
                        required: true,
                    },
                },
                required: false,
            },
            menstrualPain: {
                type: Number,
                min: 1,
                max: 10,
                required: false,
            },
            bodyType: {
                type: Number,
                enum: [1, 2, 3], // 1: Ectomorph, 2: Mesomorph, 3: Endomorph
                required: false,
            },
            age: {
                type: Number,
                min: 13,
                max: 99,
                required: false,
            },
            height: {
                type: Number,
                min: 90,
                max: 214,
                required: false,
            },
            weight: {
                type: Number,
                min: 31,
                max: 181,
                required: false,
            },
            hormoneImbalance: {
                type: [Number],
                enum: [0, 1, 2, 3, 4, 5, 6], // 0: None, 1: Other, 2: PCOS, 3: PMDD, 4: Endometriosis, 5: PMS, 6: Hypothyroidism
                required: false,
            },
            symptoms: {
                type: [Number],
                enum: [0, 1, 2, 3, 4, 5, 6, 7], // 0: None, 1: Other, 2: Bloating, 3: Fatigue, 4: Cramps, 5: Mood Swings, 6: Insomnia, 7: Cravings
                required: false,
            },
            nutritionGoals: {
                type: [Number],
                enum: [0, 1, 2, 3, 4, 5, 6], // 0: I don’t Know, 1: Other, 2: Develop healthier eating habits, 3: Balance my hormones, 4: Learn how nutrition affects my cycle, 5: Loose excess weight, 6: Gain healthy weight
                required: false,
            },
            fitnessGoals: {
                type: [Number],
                enum: [0, 1, 2, 3, 4, 5, 6, 7], // 0: I don’t Know, 1: Other, 2: Lose weight, 3: Increase flexibility, 4: Build strength, 5: Tone muscle, 6: Strengthen pelvic floor, 7: Increase confidence
                required: false,
            },
            birthControlMethod: {
                type: [Number],
                enum: [0, 1, 2, 3, 4, 5], // 0: None, 1: Other, 2: The Pill, 3: Copper IUD, 4: Implant, 5: Non-hormonal
                required: false,
            },
            changeInPeriod: {
                type: [Number],
                enum: [0, 1, 2, 3, 4, 5], // 0: None, 1: Energy Crashes, 2: Mood Swings, 3: PMS, 4: Bloating, 5: Body Aches
                required: false,
            },
            summary: {
                _id: false,
                type: {
                    title: {
                        type: String,
                        required: true,
                        trim: true,
                    },
                    description: {
                        type: String,
                        required: true,
                        trim: true,
                    },
                    autonomy: {
                        type: String,
                        required: true,
                        trim: true,
                    },
                    updatedAt: {
                        type: String,
                        default: null,
                    },
                },
                required: false,
            },
        },
    },
    currentStreak: {
        type: Number,
        default: 0,
    },
    lastStreakDate: {
        type: String,
        required: false,
    },
    timeZone: {
        type: String,
        required: true,
        trim: true,
    },
    isVerified: {
        type: Boolean,
        default: false,
    },
    verifiedAt: {
        type: String,
        required: false,
    },
    verification: {
        otp: {
            type: String,
            required: false,
        },
        salt: {
            type: String,
            required: false,
        },
        otpVerified: {
            type: Boolean,
            required: false,
        },
        otpExpiry: {
            type: Date,
            required: false,
        },
        attempts: {
            type: Number,
            required: false,
        },
        lastAttempt: {
            type: Date,
            required: false,
        },
    },
    fcmToken: {
        type: String,
        required: false,
    },
    isAdmin: {
        type: Boolean,
        default: false,
    },
}, { timestamps: true });

const User = mongoose.model("User", userSchema);

module.exports = User;