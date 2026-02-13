// models/user.js
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
  },

  name: String,

  email: {
    type: String,
    required: true,
    unique: true,
  },

  age: Number,

  password: {
    type: String,
    required: true,
  },

  profilepic: String,
  profilepic: {
    type: String,
    default: 'default.png'
  },

  posts: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Post",
    },
  ],
});

module.exports = mongoose.model("User", userSchema);
