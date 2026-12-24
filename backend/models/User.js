import mongoose from "mongoose";


// ==========================================
// USER SCHEMA
// ==========================================

const userSchema = new mongoose.Schema(

  {
    name: {

      type: String,

      required: true,

      trim: true,

      minlength: 2,

      maxlength: 80,
    },


    email: {

      type: String,

      required: true,

      unique: true,

      lowercase: true,

      trim: true,

      maxlength: 254,

      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },


    passwordHash: {

      type: String,

      required: true,

      select: false,
    },
  },

  {
    timestamps: true,
  }
);


// ==========================================
// USER MODEL
// ==========================================

const User = mongoose.model(
  "User",
  userSchema
);

export default User;

