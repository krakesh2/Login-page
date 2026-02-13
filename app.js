// server.js
const express = require("express");
const mongoose = require("mongoose");
const cookieParser = require("cookie-parser");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

const userModel = require("./models/user");
const postModel = require("./models/post");

const app = express();
const PORT = 3000;
const JWT_SECRET = "shhhh";
const crypto = require("crypto");
const multerconfig = require("./config/multerconfig");
const path = require("path");
const { log } = require("console");
const upload = require("./config/multerconfig");

// -------------------- DB --------------------
mongoose
  .connect("mongodb://localhost:27017/loginpage")
  .then(() => console.log("✅ MongoDB connected"))
  .catch(err => {
    console.error(err);
    process.exit(1);
  });

// -------------------- MIDDLEWARE --------------------
app.set("view engine", "ejs");
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path .join(__dirname, 'public')));
app.use(cookieParser());

// -------------------- AUTH --------------------
function isLoggedIn(req, res, next) {
  const token = req.cookies.token;
  if (!token) return res.redirect("/login?msg=login_required");

  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.redirect("/login?msg=session_expired");
  }
}

// -------------------- ROUTES --------------------
app.get("/", (req, res) => {
  res.render("index.ejs", { msg: req.query.msg });
});

app.get("/login", (req, res) => {
  res.render("login.ejs", { msg: req.query.msg });
});

// -------------------- PROFILE --------------------
app.get("/profile", isLoggedIn, async (req, res) => {
  const user = await userModel
    .findOne({ email: req.user.email })
    .populate({
      path: "posts",
      options: { sort: { _id: -1 } }
    });

  res.render("profile.ejs", {
    user,
    msg: req.query.msg,
  });
});

app.get("/profile/upload",(req,res)=>{
  res.render("profileupload");
});

app.post("/upload", isLoggedIn, upload.single("image"), async (req, res) => {
  if (!req.file) {
    return res.redirect("/profile?msg=no_file");
  }

  const user = await userModel.findOne({ email: req.user.email });
  user.profilepic = req.file.filename;
  await user.save();

  res.redirect("/profile");
});



// -------------------- LIKE / UNLIKE --------------------
app.get("/like/:id", isLoggedIn, async (req, res) => {
  const post = await postModel.findById(req.params.id);
  if (!post) return res.redirect("/profile");

  if (!Array.isArray(post.likes)) post.likes = [];

  const userId = req.user.userid.toString();
  const index = post.likes.findIndex(
    id => id.toString() === userId
  );

  if (index === -1) {
    post.likes.push(req.user.userid);
  } else {
    post.likes.splice(index, 1);
  }

  await post.save();
  res.redirect("/profile");
});

// -------------------- EDIT --------------------
app.get("/edit/:id", isLoggedIn, async (req, res) => {
  const post = await postModel.findById(req.params.id);
  if (!post) return res.redirect("/profile");

  res.render("edit.ejs", { post });
});

app.post("/update/:id", isLoggedIn, async (req, res) => {
  const post = await postModel.findById(req.params.id);
  if (!post) return res.redirect("/profile");

  post.content = req.body.content;
  await post.save();
  res.redirect("/profile");
});

// -------------------- CREATE POST --------------------
app.post("/post", isLoggedIn, async (req, res) => {
  const user = await userModel.findOne({ email: req.user.email });

  const post = await postModel.create({
    user: user._id,
    content: req.body.content,
    likes: []
  });

  user.posts.push(post._id);
  await user.save();

  res.redirect("/profile");
});

// -------------------- REGISTER --------------------
app.post("/register", async (req, res) => {
  const { username, name, age, email, password } = req.body;

  const exists = await userModel.findOne({ email });
  if (exists) return res.redirect("/?msg=already_registered");

  const hashed = await bcrypt.hash(password, 10);

  const user = await userModel.create({
    username,
    name,
    age,
    email,
    password: hashed,
    posts: []
  });

  const token = jwt.sign(
    { email: user.email, userid: user._id },
    JWT_SECRET,
    { expiresIn: "1d" }
  );

  res.cookie("token", token, { httpOnly: true });
  res.redirect("/profile?msg=loggedin");
});

// -------------------- LOGIN --------------------
app.post("/login", async (req, res) => {
  const { email, password } = req.body;

  const user = await userModel.findOne({ email });
  if (!user) return res.redirect("/login?msg=invalid");

  const ok = await bcrypt.compare(password, user.password);
  if (!ok) return res.redirect("/login?msg=invalid");

  const token = jwt.sign(
    { email: user.email, userid: user._id },
    JWT_SECRET,
    { expiresIn: "1d" }
  );

  res.cookie("token", token, { httpOnly: true });
  res.redirect("/profile?msg=loggedin");
});

// -------------------- LOGOUT --------------------
app.get("/logout", (req, res) => {
  res.clearCookie("token");
  res.redirect("/login?msg=loggedout");
});

// -------------------- SERVER --------------------
app.listen(PORT, () => {
  console.log(`🚀 http://localhost:${PORT}`);
});
