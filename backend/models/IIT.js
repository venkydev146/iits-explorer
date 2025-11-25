const mongoose = require("mongoose");

const IITSchema = new mongoose.Schema({
  name: String,
  shortName: String,
  location: String,
  category: String,
  region: String,
  image: String,
  courses: {
    btech: [String],
    mtech: [String],
    dualDegree: [String],
    other: [String]
  }
});

module.exports = mongoose.model("IIT", IITSchema);