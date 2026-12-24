import jwt from "jsonwebtoken";
import {
  getJWTSecret,
  JWT_ISSUER,
  JWT_AUDIENCE,
  JWT_EXPIRATION_SECONDS,
} from "../config/auth.js";


export function generateAuthToken(userId) {
  return jwt.sign(
    {},
    getJWTSecret(),
    {
      algorithm: "HS256",
      subject: userId.toString(),
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      expiresIn: JWT_EXPIRATION_SECONDS,
    }
  );
}

export function verifyAuthToken(token) {
  return jwt.verify(
    token,
    getJWTSecret(),
    {
      algorithms: ["HS256"],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    }
  );
}

