import bcrypt from "bcrypt";
import User from "../models/User.js";
import {
  generateAuthToken,
} from "../utils/tokenUtils.js";

import {
  AUTH_COOKIE_NAME,
  getLoginCookieOptions,
  getAuthCookieOptions,
} from "../config/auth.js";

const BCRYPT_ROUNDS = 12;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatUserResponse(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

export async function registerUser(
  request,
  response
) {
  try {
    const {
      name,
      email,
      password,
    } = request.body ?? {};
    if (
      typeof name !== "string" ||
      name.trim().length < 2 ||
      name.trim().length > 80
    ) {
      return response.status(400).json({
        message:
          "Name must contain between 2 and 80 characters.",
      });
    }
    if (typeof email !== "string") {
      return response.status(400).json({
        message: "A valid email is required.",
      });
    }
    const normalizedEmail =
      email.trim().toLowerCase();
    if (
      normalizedEmail.length > 254 ||
      !EMAIL_REGEX.test(normalizedEmail)
    ) {
      return response.status(400).json({
        message: "A valid email is required.",
      });
    }
    if (
      typeof password !== "string" ||
      password.length < 12
    ) {
      return response.status(400).json({
        message:
          "Password must contain at least 12 characters.",
      });
    }
    if (
      Buffer.byteLength(password, "utf8") > 72
    ) {
      return response.status(400).json({
        message:
          "Password must not exceed 72 UTF-8 bytes.",
      });
    }
    const existingUser = await User.exists({
      email: normalizedEmail,
    });
    if (existingUser) {
      return response.status(409).json({
        message:
          "An account with this email already exists.",
      });
    }
    const passwordHash = await bcrypt.hash(
      password,
      BCRYPT_ROUNDS
    );
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
    });
    console.log(
      "User account created:",
      user._id.toString()
    );
    return response.status(201).json({
      message: "Account created successfully.",
      user: formatUserResponse(user),
    });
  } catch (error) {
    console.error("Registration failed:", {
      name: error.name,
      code: error.code,
    });
    if (error.code === 11000) {
      return response.status(409).json({
        message:
          "An account with this email already exists.",
      });
    }

    if (error.name === "ValidationError") {
      return response.status(400).json({
        message: "Invalid registration data.",
      });
    }
    return response.status(500).json({
      message:
        "Could not create account. Please try again.",
    });
  }
}


export async function loginUser(
  request,
  response
) {
  try {
    const {
      email,
      password,
    } = request.body ?? {};


    // ========================================
    // VALIDATE CREDENTIALS
    // ========================================

    if (
      typeof email !== "string" ||
      typeof password !== "string"
    ) {

      return response.status(400).json({

        message:
          "Email and password are required.",
      });
    }


    const normalizedEmail =
      email.trim().toLowerCase();


    if (
      normalizedEmail.length > 254 ||
      !EMAIL_REGEX.test(normalizedEmail) ||
      password.length === 0 ||
      Buffer.byteLength(password, "utf8") > 72
    ) {

      return response.status(400).json({

        message:
          "Invalid email or password format.",
      });
    }


    // ========================================
    // RETRIEVE USER
    // ========================================

    const user = await User.findOne({

      email: normalizedEmail,

    }).select("+passwordHash");


    // ========================================
    // CHECK ACCOUNT
    // ========================================

    if (!user) {

      return response.status(401).json({

        message: "Invalid email or password.",
      });
    }


    // ========================================
    // VERIFY PASSWORD
    // ========================================

    const passwordMatches =
      await bcrypt.compare(

        password,

        user.passwordHash
      );


    if (!passwordMatches) {

      return response.status(401).json({

        message: "Invalid email or password.",
      });
    }


    // ========================================
    // GENERATE JWT
    // ========================================

    const token = generateAuthToken(

      user._id
    );


    // ========================================
    // SET HTTP-ONLY COOKIE
    // ========================================

    response.cookie(

      AUTH_COOKIE_NAME,

      token,

      getLoginCookieOptions()
    );


    // ========================================
    // RETURN USER INFORMATION
    // ========================================

    response.set("Cache-Control", "no-store");

    console.log(

      "User logged in:",

      user._id.toString()
    );


    return response.status(200).json({

      message: "Login successful.",

      user: formatUserResponse(user),
    });


  } catch (error) {

    console.error("Login failed:", {

      name: error.name,

      code: error.code,
    });


    return response.status(500).json({

      message:
        "Could not log in. Please try again.",
    });
  }
}

// ==========================================
// GET CURRENT AUTHENTICATED USER
// ==========================================

export function getCurrentUser(
  request,
  response
) {

  response.set(
    "Cache-Control",
    "no-store"
  );


  return response.status(200).json({

    user: formatUserResponse(
      request.user
    ),
  });
}

// ==========================================
// LOGOUT USER
// ==========================================

export function logoutUser(
  request,
  response
) {

  response.clearCookie(

    AUTH_COOKIE_NAME,

    getAuthCookieOptions()
  );


  response.set(
    "Cache-Control",
    "no-store"
  );


  return response.status(200).json({

    message: "Logout successful.",
  });
}