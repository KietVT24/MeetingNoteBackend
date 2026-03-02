// src/routes/meetings.js
import express from "express";
import MeetingController from "../controllers/MeetingController.js";
import { authenticate } from "../middlewares/auth.js";

const router = express.Router();

// Public routes (no authentication required)
router.get("/public", MeetingController.getPublicMeetings);
router.get("/shared/:shareToken", MeetingController.getSharedMeeting);
router.get(
  "/shared/:shareToken/transcript",
  MeetingController.getSharedTranscript,
);

// Protected routes (authentication required)
router.use(authenticate);

// Get all meetings for authenticated user
router.get("/", MeetingController.getUserMeetings);

// Get meeting statistics
router.get("/stats", MeetingController.getMeetingStats);

// Get specific meeting
router.get("/:meetId", MeetingController.getMeeting);

// Create or update meeting
router.post("/", MeetingController.createOrUpdateMeeting);

// Publish/unpublish meeting
router.post("/:meetId/publish", MeetingController.publishMeeting);
router.post("/:meetId/unpublish", MeetingController.unpublishMeeting);

// Update meeting title
router.patch("/:meetId/title", MeetingController.updateTitle);
router.put("/:meetId/title", MeetingController.updateTitle);

// Update meeting details
router.patch("/:meetId", MeetingController.updateMeeting);

// Delete meeting
router.delete("/:meetId", MeetingController.deleteMeeting);

export default router;
