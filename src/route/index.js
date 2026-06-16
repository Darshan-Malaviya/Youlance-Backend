const path = require("path");
const { sendResponse, messages } = require("../helper/handleResponse");
const { upload } = require("../middleware/image.middleware");
const authRoute = require("./auth");
const userRoute = require("./user");
const symptonRoute = require("./sympton");
const phaseRoute = require("./phase");
const quoteRoute = require("./quote");
const ingredientRoute = require("./ingredient");
const recipeRoute = require("./recipe");
const favoriteRoute = require("./favorite");
const bodyTempRoute = require("./bodyTemp");
const syncRoute = require("./sync");
const toolRoute = require("./tool");
const iapRoute = require("./iap");

module.exports = (app) => {
    app.get("/", (req, res) => {
        res.json({
            message: "These are Youlance APIs",
            apiHealth: "Good",
            apiVersion: "V1.0.0",
        });
    });

    app.use("/v1/auth", authRoute);
    app.use("/v1/user", userRoute);
    app.use("/v1/sympton", symptonRoute);
    app.use("/v1/phase", phaseRoute);
    app.use("/v1/quote", quoteRoute);
    app.use("/v1/ingredient", ingredientRoute);
    app.use("/v1/recipe", recipeRoute);
    app.use("/v1/favorite", favoriteRoute);
    app.use("/v1/body-temp", bodyTempRoute);
    app.use("/v1/sync", syncRoute);
    app.use("/v1/tool", toolRoute);
    app.use("/v1/iap", iapRoute);

    app.use("/v1/upload", upload.single("image"), (req, res) => {
        if (!req.file) {
            return sendResponse(
                res,
                null,
                400,
                messages.badRequest("No file uploaded.")
            );
        }

        const imagePath = path.join("uploads", req.file.filename);
        const sanitizedImagePath = imagePath.replace(path.sep, "/");

        return sendResponse(
            res,
            null,
            200,
            messages.successResponse("File uploaded successfully!", { imagePath: sanitizedImagePath })
        );
    });

    app.use((err, req, res, next) => {
        console.error("error", err);
        if (err.type === "entity.parse.failed") {
            return sendResponse(
                res,
                null,
                400,
                messages.badRequest("Invalid JSON payload")
            );
        }
        if (err.name === "MulterError") {
            if (err.code === "LIMIT_FILE_SIZE") {
                return sendResponse(
                    res,
                    null,
                    400,
                    messages.badRequest("File too large.")
                );
            }
            return sendResponse(
                res,
                null,
                400,
                messages.badRequest(err.message || "File upload error.")
            );
        }
        return sendResponse(
            res,
            null,
            500,
            messages.internalServerError()
        );
    });
};