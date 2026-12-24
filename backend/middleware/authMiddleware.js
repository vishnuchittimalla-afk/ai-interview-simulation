import mongoose from "mongoose";

import User from "../models/User.js";

import {
  verifyAuthToken,
} from "../utils/tokenUtils.js";

import {
  AUTH_COOKIE_NAME,
} from "../config/auth.js";


// ==========================================
// REQUIRE AUTHENTICATION
// ==========================================

export async function requireAuth(
  request,
  response,
  next
) {

  // ========================================
  // EXTRACT TOKEN
  // ========================================

  const token =
    request.cookies?.[AUTH_COOKIE_NAME];


  if (
    typeof token !== "string" ||
    token.length === 0
  ) {

    return response.status(401).json({

      message:
        "Authentication required. Please log in.",
    });
  }


  // ========================================
  // VERIFY JWT
  // ========================================

  let decoded;

  try {

    decoded = verifyAuthToken(token);

  } catch (error) {

    if (error.name === "TokenExpiredError") {

      return response.status(401).json({

        message:
          "Your login session has expired. Please log in again.",
      });
    }


    if (
      error.name === "JsonWebTokenError" ||
      error.name === "NotBeforeError"
    ) {

      return response.status(401).json({

        message:
          "Invalid authentication token.",
      });
    }


    console.error(
      "Token verification failed:",
      error.name
    );


    return response.status(500).json({

      message:
        "Could not verify authentication.",
    });
  }


  // ========================================
  // VALIDATE USER ID
  // ========================================

  if (
    !decoded ||
    typeof decoded !== "object" ||
    typeof decoded.sub !== "string" ||
    !mongoose.isObjectIdOrHexString(
      decoded.sub
    )
  ) {

    return response.status(401).json({

      message:
        "Invalid authentication token.",
    });
  }


  // ========================================
  // RETRIEVE AUTHENTICATED USER
  // ========================================

  try {

    const user = await User.findById(

      decoded.sub

    ).select(

      "_id name email createdAt"
    );


    if (!user) {

      return response.status(401).json({

        message:
          "Authentication is no longer valid.",
      });
    }


    // Attach authenticated user to request.

    request.user = user;


    // Continue to the next middleware/controller.

    return next();


  } catch (error) {

    console.error(
      "Authentication failed:",
      error.name
    );


    return response.status(500).json({

      message:
        "Could not authenticate request.",
    });
  }
}