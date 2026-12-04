import { Request, Response, NextFunction } from "express";
import { User } from "../models/userModels";
import { hashPassword, comparePassword } from "../utils/password";
import {
  changePasswordSchema,
  deleteAccountSchema,
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  updateEmailSchema,
  updateMyProfileSchema,
  userSchema,
  verifyEmailUpdateSchema,
} from "../validations/userValidation";
import { successResponse } from "../utils/response";
import {
  generateToken,
  generateRefreshToken,
  verifyRefreshToken,
} from "../utils/jwt";
import mongoose from "mongoose";
import { Game } from "../models/gameModels";
import { AppError } from "../utils/AppError";
import { compareValue, hashValue } from "../utils/hash";
import crypto from "crypto";
import { hashResetToken } from "../utils/resetToken";
import { sendEmail } from "../utils/email";
import {
  PASSWORD_RESET_TOKEN_MAX_AGE,
  REFRESH_TOKEN_MAX_AGE,
} from "../config/auth";

export const registerUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const result = userSchema.safeParse(req.body);
    if (!result.success) {
      throw new AppError("Invalid user data", 400, result.error.issues);
    }
    const { userName, email, password } = result.data;
    const hashedPassword = await hashPassword(password);
    const newUser = new User({ userName, email, password: hashedPassword });

    await newUser.save();
    const userResponse = {
      id: newUser._id,
      userName: newUser.userName,
      email: newUser.email,
      createdAt: newUser.createdAt,
      updatedAt: newUser.updatedAt,
    };
    return successResponse(res, 201, userResponse, "new user added");
  } catch (error: unknown) {
    next(error);
  }
};

export const loginUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const result = loginSchema.safeParse(req.body);
    if (!result.success) {
      throw new AppError("Invalid user data", 400, result.error.issues);
    }
    const { email, password } = result.data;

    const user = await User.findOne({ email }).select(
      "+password +tokenVersion",
    );
    console.log("User found:", !!user);
    if (!user) {
      throw new AppError("Invalid email or password", 401);
    }
    const isMatch = await comparePassword(password, user.password);
    console.log("Password matched:", isMatch);
    if (!isMatch) {
      throw new AppError("Invalid email or password", 401);
    }

    const token = generateToken(
      user._id.toString(),
      user.role,
      user.tokenVersion,
    );
    const refreshToken = generateRefreshToken(
      user._id.toString(),
      user.role,
      user.tokenVersion,
    );
    const refreshTokenExpiresAt = new Date(Date.now() + REFRESH_TOKEN_MAX_AGE);

    const hashedValue = await hashValue(refreshToken);

    user.refreshToken = hashedValue;
    user.refreshTokenExpiresAt = refreshTokenExpiresAt;

    await user.save();
    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: REFRESH_TOKEN_MAX_AGE,
    });

    return successResponse(res, 200, { token }, "user login successfully");
  } catch (error: unknown) {
    next(error);
  }
};

export const refreshAccessToken = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const refreshToken = req.cookies.refreshToken;

    if (!refreshToken) {
      throw new AppError("Refresh token is required", 400);
    }

    const decoded = verifyRefreshToken(refreshToken);
    if (
      typeof decoded === "string" ||
      !("userId" in decoded) ||
      !("role" in decoded) ||
      !("tokenVersion" in decoded) ||
      typeof decoded.userId !== "string" ||
      (decoded.role !== "user" && decoded.role !== "admin") ||
      typeof decoded.tokenVersion !== "number"
    ) {
      throw new AppError("Invalid refresh token", 401);
    }
    const user = await User.findById(decoded.userId).select(
      "+refreshToken +refreshTokenExpiresAt +tokenVersion",
    );
    if (!user) {
      throw new AppError("Invalid refresh token", 401);
    }

    if (!user.refreshToken) {
      throw new AppError("Invalid refresh token", 401);
    }

    if (
      !user.refreshTokenExpiresAt ||
      user.refreshTokenExpiresAt.getTime() <= Date.now()
    ) {
      throw new AppError("Refresh token expired", 401);
    }
    if (decoded.tokenVersion !== user.tokenVersion) {
      throw new AppError("Token has been revoked", 401);
    }
    const isMatch = await compareValue(refreshToken, user.refreshToken);
    if (!isMatch) {
      throw new AppError("Invalid refresh token", 401);
    }

    const token = generateToken(decoded.userId, user.role, user.tokenVersion);
    const newRefreshToken = generateRefreshToken(
      user._id.toString(),
      user.role,
      user.tokenVersion,
    );

    const hashedRefreshToken = await hashValue(newRefreshToken);

    const updateUser = await User.findOneAndUpdate(
      {
        _id: user._id,
        refreshToken: user.refreshToken,
      },
      {
        $set: {
          refreshToken: hashedRefreshToken,
          refreshTokenExpiresAt: new Date(Date.now() + REFRESH_TOKEN_MAX_AGE),
        },
      },
      { new: true },
    );
    if (!updateUser) {
      throw new AppError("Invalid refresh token", 401);
    }

    res.cookie("refreshToken", newRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: REFRESH_TOKEN_MAX_AGE,
    });
    successResponse(res, 200, { token }, "successfully use refresh token");
  } catch (error: unknown) {
    next(error);
  }
};

export const logoutUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const user = await User.findById(req.userId).select(
      "+refreshToken +refreshTokenExpiresAt +tokenVersion",
    );
    if (!user) {
      throw new AppError("User not found", 404);
    }

    user.tokenVersion += 1;
    user.refreshToken = undefined;
    user.refreshTokenExpiresAt = undefined;

    await user.save();
    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
    });
    successResponse(res, 200, null, "User Logout Successfully");
  } catch (error: unknown) {
    next(error);
  }
};

export const getUsers = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const users = await User.find().select("_id userName email role createdAt");

    successResponse(res, 200, users, "welcome admin");
  } catch (error: unknown) {
    next(error);
  }
};

export const deleteUsers = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  let session: mongoose.ClientSession | null = null;
  try {
    session = await mongoose.startSession();
    const { id } = req.params;
    session.startTransaction();
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError("Invalid user id", 400);
    }

    const userExists = await User.exists({ _id: id }).session(session);

    if (!userExists) {
      throw new AppError("User not found", 404);
    }

    await Game.deleteMany(
      { userId: id as string },
      {
        session,
      },
    );

    await User.findByIdAndDelete(id, { session });
    await session.commitTransaction();
    successResponse(res, 200, null, "user deleted successfully");
  } catch (error: unknown) {
    if (session && session.inTransaction()) {
      try {
        await session.abortTransaction();
      } catch (abortError) {
        console.error("Transaction abort failed:", abortError);
      }
    }
    next(error);
  } finally {
    if (session) {
      try {
        await session.endSession();
      } catch (endSessionError) {
        console.error("Session cleanup failed:", endSessionError);
      }
    }
  }
};

export const changePassword = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const result = changePasswordSchema.safeParse(req.body);
    if (!result.success) {
      throw new AppError("Invalid password data", 400);
    }
    const { currentPassword, newPassword } = result.data;
    const user = await User.findById(req.userId).select(
      "+password +refreshToken +refreshTokenExpiresAt +tokenVersion",
    );
    if (!user) {
      throw new AppError("User not found", 404);
    }

    const isMatch = await comparePassword(currentPassword, user.password);
    if (!isMatch) {
      throw new AppError("Current password is incorrect", 400);
    }
    const isSamePassword = await comparePassword(newPassword, user.password);
    if (isSamePassword) {
      throw new AppError(
        "New password must be different from current password",
        400,
      );
    }
    user.password = await hashPassword(newPassword);
    user.tokenVersion += 1;
    user.refreshToken = undefined;
    user.refreshTokenExpiresAt = undefined;
    await user.save();
    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
    });
    return successResponse(
      res,
      200,
      null,
      "Password changed successfully. Please log in again.",
    );
  } catch (error: unknown) {
    next(error);
  }
};

export const forgotPassword = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const result = forgotPasswordSchema.safeParse(req.body);
    if (!result.success) {
      throw new AppError("Invalid email", 400);
    }
    const { email } = result.data;
    const user = await User.findOne({ email }).select(
      "+passwordResetToken +passwordResetExpiresAt",
    );
    if (!user) {
      return successResponse(
        res,
        200,
        null,
        "If the email is registered, a password reset link will be sent.",
      );
    }

    const resetToken = crypto.randomBytes(32).toString("hex");

    const hashedResetToken = hashResetToken(resetToken);
    user.passwordResetToken = hashedResetToken;
    user.passwordResetExpiresAt = new Date(
      Date.now() + PASSWORD_RESET_TOKEN_MAX_AGE,
    );

    await user.save();
    try {
      const resetUrl = `${process.env.CLIENT_URL}/reset-password?token=${resetToken}`;

      await sendEmail(
        email,
        "Reset Your Password - Gaming Library",
        `You requested a password reset.

Click the link below to reset your password:
${resetUrl}

This link expires in 15 minutes.
    
If you did not request this, please ignore this email.`,
      );
    } catch (error: unknown) {
      await User.updateOne(
        {
          _id: user._id,
          passwordResetToken: hashedResetToken,
        },
        {
          $unset: {
            passwordResetToken: 1,
            passwordResetExpiresAt: 1,
          },
        },
      );
      return next(error);
    }
    successResponse(
      res,
      200,
      null,
      "If the email is registered, a password reset link will be sent.",
    );
  } catch (error: unknown) {
    next(error);
  }
};

export const resetPassword = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const result = resetPasswordSchema.safeParse(req.body);
    if (!result.success) {
      throw new AppError("Invalid password reset data", 400);
    }
    const { token, newPassword } = result.data;
    const hashedResetToken = hashResetToken(token);
    const user = await User.findOne({
      passwordResetToken: hashedResetToken,
    }).select(
      "+password +passwordResetToken +passwordResetExpiresAt +refreshToken +refreshTokenExpiresAt +tokenVersion",
    );
    if (!user) {
      throw new AppError("Invalid or expired reset token", 401);
    }
    if (
      !user.passwordResetExpiresAt ||
      user.passwordResetExpiresAt.getTime() <= Date.now()
    ) {
      throw new AppError("Invalid or expired reset token", 401);
    }

    const hashedPassword = await hashPassword(newPassword);

    const resetUser = await User.findOneAndUpdate(
      {
        passwordResetToken: hashedResetToken,
        passwordResetExpiresAt: { $gt: Date.now() },
      },
      {
        $set: {
          password: hashedPassword,
        },
        $inc: {
          tokenVersion: 1,
        },
        $unset: {
          passwordResetToken: 1,
          passwordResetExpiresAt: 1,
          refreshToken: 1,
          refreshTokenExpiresAt: 1,
        },
      },
      { new: true },
    );
    if (!resetUser) {
      throw new AppError("Invalid or expired reset token", 401);
    }

    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
    });

    return successResponse(
      res,
      200,
      null,
      "password reset successfully,please log in again",
    );
  } catch (error: unknown) {
    next(error);
  }
};

export const getMyProfile = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const user = await User.findById(req.userId);

    if (!user) {
      throw new AppError("User not found", 404);
    }
    return successResponse(
      res,
      200,
      {
        _id: user.id,
        userName: user.userName,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
      "User data fetch successfully",
    );
  } catch (error: unknown) {
    next(error);
  }
};

export const updateMyProfile = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    if (!req.body || Object.keys(req.body).length === 0) {
      throw new AppError("At least one field is required", 400);
    }
    const result = updateMyProfileSchema.safeParse(req.body);
    if (!result.success) {
      throw new AppError("Invalid user data", 400);
    }
    const { userName } = result.data;

    const user = await User.findById(req.userId);

    if (!user) {
      throw new AppError("User not found", 404);
    }
    user.userName = userName;
    await user.save();
    return successResponse(res, 200, {
      _id: user.id,
      userName: user.userName,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    });
  } catch (error: unknown) {
    next(error);
  }
};

export const deleteMyAccount = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  let session: mongoose.ClientSession | null = null;
  try {
    session = await mongoose.startSession();
    const result = deleteAccountSchema.safeParse(req.body);
    if (!result.success) {
      throw new AppError("Invalid account deletion data", 400);
    }
    session.startTransaction();
    const user = await User.findById(req.userId)
      .select("+password")
      .session(session);
    if (!user) {
      throw new AppError("User not found", 404);
    }
    const isPasswordValid = await comparePassword(
      result.data.password,
      user.password,
    );
    if (!isPasswordValid) {
      throw new AppError("Incorrect password", 401);
    }
    await Game.deleteMany({ userId: user._id.toString() }, { session });
    await User.findByIdAndDelete(user._id, { session });

    await session.commitTransaction();
    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
    });
    return successResponse(res, 200, null, "user data delete successfully");
  } catch (error: unknown) {
    if (session && session.inTransaction()) {
      try {
        await session.abortTransaction();
      } catch (abortError) {
        console.error("Transaction abort failed:", abortError);
      }
    }

    next(error);
  } finally {
    if (session) {
      try {
        await session.endSession();
      } catch (endSessionError) {
        console.error("Session cleanup failed:", endSessionError);
      }
    }
  }
};

export const requestEmailUpdate = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const verificationToken = crypto.randomBytes(32).toString("hex");
  const hashedToken = hashResetToken(verificationToken);
  try {
    const result = updateEmailSchema.safeParse(req.body);
    if (!result.success) {
      throw new AppError("Invalid email data", 400, result.error.issues);
    }
    const { email } = result.data;

    const user = await User.findById(req.userId).select(
      "+emailVerificationToken +emailVerificationExpiresAt +pendingEmail",
    );
    if (!user) {
      throw new AppError("User not found", 404);
    }

    if (user.email === email) {
      throw new AppError("this is your current email", 400);
    }
    const existingUser = await User.findOne({ email });

    if (existingUser) {
      throw new AppError("email already exist", 409);
    }

    const updatedUser = await User.findOneAndUpdate(
      { _id: req.userId },
      {
        $set: {
          emailVerificationToken: hashedToken,
          pendingEmail: email,
          emailVerificationExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
        },
      },
      { new: true, runValidators: true },
    );

    if (!updatedUser) {
      throw new AppError("User not found", 404);
    }

    try {
      const verificationUrl = `${process.env.CLIENT_URL}/verify-email?token=${verificationToken}`;

      await sendEmail(
        email,
        "verify your new Email - Gaming Library",
        `You requested to change your email address.

Click the link below to verify your new email:
${verificationUrl}

This link expires in 15 minutes.

If you did not request this change, please ignore this email.`,
      );
    } catch (error: unknown) {
      await User.updateOne(
        {
          _id: req.userId,
          emailVerificationToken: hashedToken,
        },
        {
          $unset: {
            pendingEmail: 1,
            emailVerificationToken: 1,
            emailVerificationExpiresAt: 1,
          },
        },
      );

      return next(error);
    }

    return successResponse(
      res,
      200,
      null,
      "email verification link sent successfully",
    );
  } catch (error: unknown) {
    try {
      await User.updateOne(
        {
          _id: req.userId,
          emailVerificationToken: hashedToken,
        },
        {
          $unset: {
            pendingEmail: 1,
            emailVerificationToken: 1,
            emailVerificationExpiresAt: 1,
          },
        },
      );
    } catch (cleanupError) {
      console.error("Email update cleanup failed:", cleanupError);
    }

    return next(error);
  }
};

export const verifyEmailUpdate = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const result = verifyEmailUpdateSchema.safeParse(req.body);

    if (!result.success) {
      throw new AppError("Invalid verification data", 400);
    }

    const hashedToken = hashResetToken(result.data.token);

    const user = await User.findOne({
      _id: req.userId,
      emailVerificationToken: hashedToken,
      emailVerificationExpiresAt: { $gt: new Date() },
    }).select(
      "+emailVerificationToken +emailVerificationExpiresAt +pendingEmail",
    );

    if (!user) {
      throw new AppError("Invalid or expired verification token", 401);
    }
    if (!user.pendingEmail) {
      throw new AppError("Pending email not found", 400);
    }

    const updatedUser = await User.findOneAndUpdate(
      {
        _id: req.userId,
        emailVerificationToken: hashedToken,
        emailVerificationExpiresAt: { $gt: new Date() },
        pendingEmail: { $exists: true, $ne: null },
      },
      {
        $set: {
          email: user.pendingEmail,
        },
        $inc: {
          tokenVersion: 1,
        },
        $unset: {
          pendingEmail: 1,
          emailVerificationToken: 1,
          emailVerificationExpiresAt: 1,
          refreshToken: 1,
          refreshTokenExpiresAt: 1,
        },
      },
      { new: true, runValidators: true },
    );
    if (!updatedUser) {
      throw new AppError("Invalid or expired verification token", 401);
    }

    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
    });
    return successResponse(
      res,
      200,
      { email: updatedUser.email },
      "Email verified successfully",
    );
  } catch (error: unknown) {
    next(error);
  }
};
