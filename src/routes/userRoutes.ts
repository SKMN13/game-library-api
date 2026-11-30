import { Router } from "express";
import {
  changePassword,
  deleteMyAccount,
  deleteUsers,
  forgotPassword,
  getMyProfile,
  getUsers,
  loginUser,
  logoutUser,
  refreshAccessToken,
  registerUser,
  requestEmailUpdate,
  resetPassword,
  updateMyProfile,
  verifyEmailUpdate,
} from "../controllers/userController";
import { adminMiddleware, authMiddleware } from "../middlewares/auth";
import {
  emailUpdateLimiter,
  forgotPasswordLimit,
  loginLimit,
  refreshLimit,
  registerLimit,
  resetPasswordLimit,
  verifyEmailLimiter,
} from "../middlewares/rateLimiter";
import { originValidation } from "../middlewares/originValidation";

const router = Router();
// public routes
/**
 * @swagger
 * /users:
 *   post:
 *     summary: Register a new user
 *     tags: [Users]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - userName
 *               - email
 *               - password
 *             properties:
 *               userName:
 *                 type: string
 *                 minLength: 2
 *                 example: Kumar
 *               email:
 *                 type: string
 *                 format: email
 *                 example: kumar@example.com
 *               password:
 *                 type: string
 *                 minLength: 8
 *                 description: Maximum 72 UTF-8 bytes
 *                 example: SecurePass123
 *     responses:
 *       '201':
 *         description: User successfully registered
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: new user added
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                     userName:
 *                       type: string
 *                       example: Kumar
 *                     email:
 *                       type: string
 *                       example: kumar@example.com
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                     updatedAt:
 *                       type: string
 *                       format: date-time
 *       '400':
 *         description: Invalid user data
 *       '409':
 *         description: Email already exists
 *       '500':
 *         description: Internal server error
 */
router.post("/", registerLimit, registerUser);

/**
 * @swagger
 * /users/login:
 *   post:
 *     summary: Login user
 *     tags: [Users]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: kumar@example.com
 *               password:
 *                 type: string
 *                 minLength: 1
 *                 example: SecurePass123
 *     responses:
 *       '200':
 *         description: Login successful. Refresh token is sent as an HttpOnly cookie.
 *         headers:
 *           Set-Cookie:
 *             description: HttpOnly refresh token cookie
 *             schema:
 *               type: string
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: user login successfully
 *                 data:
 *                   type: object
 *                   properties:
 *                     token:
 *                       type: string
 *                       description: Access JWT token
 *       '400':
 *         description: Invalid user data
 *       '401':
 *         description: Invalid email or password
 *       '500':
 *         description: Internal server error
 */
router.post("/login", loginLimit, loginUser);

/**
 * @swagger
 * /users/refresh:
 *   post:
 *     summary: Refresh access token
 *     tags: [Users]
 *     description: Uses the refresh token stored in an HttpOnly cookie to generate a new access token and rotate the refresh token.
 *     responses:
 *       '200':
 *         description: Access token refreshed successfully. A new refresh token is sent as an HttpOnly cookie.
 *         headers:
 *           Set-Cookie:
 *             description: Rotated refresh token cookie
 *             schema:
 *               type: string
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: successfully use refresh token
 *                 data:
 *                   type: object
 *                   properties:
 *                     token:
 *                       type: string
 *                       description: New access JWT token
 *       '400':
 *         description: Refresh token is required
 *       '401':
 *         description: Invalid, expired, or revoked refresh token
 *       '500':
 *         description: Internal server error
 */
router.post("/refresh", originValidation, refreshLimit, refreshAccessToken);

/**
 * @swagger
 * /users/forgot-password:
 *   post:
 *     summary: Request password reset
 *     tags: [Users]
 *     description: Sends a password reset link to the registered email address. Returns the same success response whether the email exists or not.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: kumar@example.com
 *     responses:
 *       '200':
 *         description: Password reset instructions processed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: If the email is registered, a password reset link will be sent.
 *                 data:
 *                   type: object
 *                   nullable: true
 *                   example: null
 *       '400':
 *         description: Invalid email
 *       '500':
 *         description: Internal server error or email delivery failure
 */
router.post("/forgot-password", forgotPasswordLimit, forgotPassword);

/**
 * @swagger
 * /users/reset-password:
 *   post:
 *     summary: Reset user password
 *     tags: [Users]
 *     description: Resets the password using a valid, non-expired password reset token. Existing refresh sessions are revoked.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - token
 *               - newPassword
 *             properties:
 *               token:
 *                 type: string
 *                 minLength: 1
 *                 example: a1b2c3d4e5f6
 *               newPassword:
 *                 type: string
 *                 minLength: 8
 *                 description: Must not exceed 72 UTF-8 bytes
 *                 example: NewSecurePass123
 *     responses:
 *       '200':
 *         description: Password reset successfully. User must log in again.
 *         headers:
 *           Set-Cookie:
 *             description: Clears the existing refresh token cookie
 *             schema:
 *               type: string
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: password reset successfully,please log in again
 *                 data:
 *                   type: object
 *                   nullable: true
 *                   example: null
 *       '400':
 *         description: Invalid password reset data
 *       '401':
 *         description: Invalid or expired reset token
 *       '500':
 *         description: Internal server error
 */
router.post("/reset-password", resetPasswordLimit, resetPassword);

//authenticated routes

/**
 * @swagger
 * /users/me:
 *   get:
 *     summary: Get current user profile
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       '200':
 *         description: User profile fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: User data fetch successfully
 *                 data:
 *                   type: object
 *                   properties:
 *                     _id:
 *                       type: string
 *                       example: 674abc123456789012345678
 *                     userName:
 *                       type: string
 *                       example: Kumar
 *                     email:
 *                       type: string
 *                       format: email
 *                       example: kumar@example.com
 *                     role:
 *                       type: string
 *                       enum: [user, admin]
 *                       example: user
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                     updatedAt:
 *                       type: string
 *                       format: date-time
 *       '401':
 *         description: Unauthorized - Access token missing or invalid
 *       '404':
 *         description: User not found
 *       '500':
 *         description: Internal server error
 */
router.get("/me", authMiddleware, getMyProfile);

/**
 * @swagger
 * /users/me:
 *   delete:
 *     summary: Delete current user account
 *     tags: [Users]
 *     description: Permanently deletes the authenticated user's account and all associated games. Password confirmation is required.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - password
 *             properties:
 *               password:
 *                 type: string
 *                 minLength: 1
 *                 example: SecurePass123
 *     responses:
 *       '200':
 *         description: User account and associated games deleted successfully
 *         headers:
 *           Set-Cookie:
 *             description: Clears the existing refresh token cookie
 *             schema:
 *               type: string
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: user data delete successfully
 *                 data:
 *                   type: object
 *                   nullable: true
 *                   example: null
 *       '400':
 *         description: Invalid account deletion data
 *       '401':
 *         description: Unauthorized or incorrect password
 *       '404':
 *         description: User not found
 *       '500':
 *         description: Internal server error
 */
router.delete("/me", authMiddleware, deleteMyAccount);

/**
 * @swagger
 * /users/update:
 *   patch:
 *     summary: Update current user profile
 *     tags: [Users]
 *     description: Updates the authenticated user's profile information.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - userName
 *             properties:
 *               userName:
 *                 type: string
 *                 minLength: 2
 *                 example: Kumar
 *     responses:
 *       '200':
 *         description: User profile updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     _id:
 *                       type: string
 *                     userName:
 *                       type: string
 *                       example: Kumar
 *                     email:
 *                       type: string
 *                       format: email
 *                     role:
 *                       type: string
 *                       enum: [user, admin]
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                     updatedAt:
 *                       type: string
 *                       format: date-time
 *       '400':
 *         description: Invalid user data or empty request body
 *       '401':
 *         description: Unauthorized - Access token missing or invalid
 *       '404':
 *         description: User not found
 *       '500':
 *         description: Internal server error
 */
router.patch("/update", authMiddleware, updateMyProfile);

/**
 * @swagger
 * /users/change-password:
 *   patch:
 *     summary: Change current user's password
 *     tags: [Users]
 *     description: Changes the authenticated user's password. The new password must be different from the current password. All existing refresh tokens are revoked and the user must log in again.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - currentPassword
 *               - newPassword
 *             properties:
 *               currentPassword:
 *                 type: string
 *                 minLength: 1
 *                 example: OldPassword123!
 *               newPassword:
 *                 type: string
 *                 format: password
 *                 description: Must satisfy the password validation rules defined by the API.
 *                 example: NewPassword123!
 *     responses:
 *       '200':
 *         description: Password changed successfully. User must log in again.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Password changed successfully. Please log in again.
 *                 data:
 *                   nullable: true
 *                   example: null
 *       '400':
 *         description: Invalid password data, incorrect current password, or new password is the same as current password.
 *       '401':
 *         description: Unauthorized - Access token missing or invalid.
 *       '404':
 *         description: User not found.
 *       '500':
 *         description: Internal server error.
 */
router.post("/change-password", authMiddleware, changePassword);

/**
 * @swagger
 * /users/logout:
 *   post:
 *     summary: Logout current user
 *     tags: [Users]
 *     description: Logs out the authenticated user by revoking the refresh token, incrementing the token version, and clearing the refresh token cookie.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       '200':
 *         description: User logged out successfully.
 *         headers:
 *           Set-Cookie:
 *             description: Clears the refreshToken cookie.
 *             schema:
 *               type: string
 *               example: refreshToken=; HttpOnly; Path=/; SameSite=Strict
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: User Logout Successfully
 *                 data:
 *                   nullable: true
 *                   example: null
 *       '401':
 *         description: Unauthorized - Access token missing or invalid.
 *       '404':
 *         description: User not found.
 *       '500':
 *         description: Internal server error.
 */
router.post("/logout", authMiddleware, logoutUser);

/**
 * @swagger
 * /users/update-email:
 *   post:
 *     summary: Request email address change
 *     tags: [Users]
 *     description: Sends a verification link to the new email address. The verification link expires in 15 minutes. The current email address remains unchanged until verification is completed.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: newemail@example.com
 *     responses:
 *       '200':
 *         description: Email verification link sent successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: email verification link sent successfully
 *                 data:
 *                   nullable: true
 *                   example: null
 *       '400':
 *         description: Invalid email address or email is already the current email.
 *       '401':
 *         description: Unauthorized - Access token missing or invalid.
 *       '404':
 *         description: User not found.
 *       '409':
 *         description: Email address already exists.
 *       '500':
 *         description: Internal server error or email sending failure.
 */
router.post(
  "/update-email",
  authMiddleware,
  emailUpdateLimiter,
  requestEmailUpdate,
);

/**
 * @swagger
 * /users/verify-email:
 *   post:
 *     summary: Verify and update email address
 *     tags: [Users]
 *     description: Verifies the new email address using the verification token and updates the authenticated user's email. The token must not be expired.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - token
 *             properties:
 *               token:
 *                 type: string
 *                 minLength: 1
 *                 description: Verification token received in the email link.
 *                 example: a1b2c3d4e5f6
 *     responses:
 *       '200':
 *         description: Email verified and updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Email verified successfully
 *                 data:
 *                   type: object
 *                   properties:
 *                     email:
 *                       type: string
 *                       format: email
 *                       example: newemail@gmail.com
 *       '400':
 *         description: Invalid verification data or pending email not found.
 *       '401':
 *         description: Unauthorized or invalid/expired verification token.
 *       '500':
 *         description: Internal server error.
 */
router.post(
  "/verify-email",
  authMiddleware,
  verifyEmailLimiter,
  verifyEmailUpdate,
);

//admin routes

/**
 * @swagger
 * /users:
 *   get:
 *     summary: Get all users
 *     tags: [Users]
 *     description: Retrieves all registered users. Only authenticated administrators can access this endpoint.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       '200':
 *         description: Users retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: welcome admin
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       _id:
 *                         type: string
 *                         example: 65f123456789abcdef123456
 *                       userName:
 *                         type: string
 *                         example: Kumar
 *                       email:
 *                         type: string
 *                         format: email
 *                         example: user@gmail.com
 *                       role:
 *                         type: string
 *                         enum: [user, admin]
 *                         example: user
 *                       createdAt:
 *                         type: string
 *                         format: date-time
 *       '401':
 *         description: Unauthorized - Access token missing or invalid.
 *       '403':
 *         description: Forbidden - Admin access required.
 *       '500':
 *         description: Internal server error.
 */
router.get("/", authMiddleware, adminMiddleware, getUsers);

/**
 * @swagger
 * /users/{id}:
 *   delete:
 *     summary: Delete a user
 *     tags: [Users]
 *     description: Deletes a user and all games associated with that user using a MongoDB transaction. Only authenticated administrators can access this endpoint.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: MongoDB ObjectId of the user to delete.
 *         schema:
 *           type: string
 *           example: 65f123456789abcdef123456
 *     responses:
 *       '200':
 *         description: User and associated games deleted successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: user deleted successfully
 *                 data:
 *                   nullable: true
 *                   example: null
 *       '400':
 *         description: Invalid user ID.
 *       '401':
 *         description: Unauthorized - Access token missing or invalid.
 *       '403':
 *         description: Forbidden - Admin access required.
 *       '404':
 *         description: User not found.
 *       '500':
 *         description: Internal server error or transaction failure.
 */
router.delete("/:id", authMiddleware, adminMiddleware, deleteUsers);

export default router;
