const cron = require("node-cron");
const mongoose = require("mongoose");
const routes = require("../src/route/index");
const notificationHandler = require("../src/helper/notificationHandler");

module.exports = (app) => {
  const PORT = process.env.PORT || 8080;
  const DATABASE_URL = process.env.DATABASE_URL;

  mongoose
    .connect(DATABASE_URL)
    .then(async () => {
      routes(app);

      cron.schedule("*/15 * * * *", async () => {
        await notificationHandler();
      });

      app.listen(PORT, () => {
        console.log(`INFO: Server is running on PORT: ${PORT}`);
        console.log("INFO: Successfully connected to the database");
      });
    })
    .catch((err) => {
      console.log("INFO: Could not connect to the database.", err);
      process.exit();
    });
};