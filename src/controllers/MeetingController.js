// src/controllers/MeetingController.js
import Meeting from "../models/Meeting.js";

class MeetingController {
  /**
   * GET /api/meetings - Get all meetings for authenticated user
   */
  static async getUserMeetings(req, res) {
    try {
      const userId = req.user.id;
      const {
        limit = 50,
        offset = 0,
        status,
        orderBy = "started_at",
        order = "DESC",
      } = req.query;

      const meetings = await Meeting.findByUserId(userId, {
        limit: parseInt(limit),
        offset: parseInt(offset),
        status,
        orderBy,
        order,
      });

      const total = await Meeting.count(status, userId);

      res.json({
        success: true,
        data: meetings,
        pagination: {
          total,
          limit: parseInt(limit),
          offset: parseInt(offset),
          hasMore: parseInt(offset) + meetings.length < total,
        },
      });
    } catch (error) {
      console.error("Get user meetings error:", error);
      res.status(500).json({
        success: false,
        error: "Failed to get meetings",
        details: error.message,
      });
    }
  }

  /**
   * GET /api/meetings/:meetId - Get specific meeting
   */
  static async getMeeting(req, res) {
    try {
      const { meetId } = req.params;
      const userId = req.user.id;

      // Check if meeting belongs to user
      const meeting = await Meeting.findByMeetIdAndUserId(meetId, userId);

      if (!meeting) {
        return res.status(404).json({
          success: false,
          error: "Meeting not found or access denied",
        });
      }

      res.json({
        success: true,
        data: meeting,
      });
    } catch (error) {
      console.error("Get meeting error:", error);
      res.status(500).json({
        success: false,
        error: "Failed to get meeting",
        details: error.message,
      });
    }
  }

  /**
   * POST /api/meetings - Create or update meeting
   */
  static async createOrUpdateMeeting(req, res) {
    try {
      const userId = req.user.id;
      const { meetId, title, platform, participants, metadata } = req.body;

      if (!meetId) {
        return res.status(400).json({
          success: false,
          error: "meetId is required",
        });
      }

      const meeting = await Meeting.upsert({
        meetId,
        userId,
        title,
        platform,
        participants,
        metadata,
      });

      res.status(201).json({
        success: true,
        data: meeting,
        message: "Meeting saved successfully",
      });
    } catch (error) {
      console.error("Create/update meeting error:", error);
      res.status(500).json({
        success: false,
        error: "Failed to save meeting",
        details: error.message,
      });
    }
  }

  /**
   * PATCH /api/meetings/:meetId - Update meeting details
   */
  static async updateMeeting(req, res) {
    try {
      const { meetId } = req.params;
      const userId = req.user.id;
      const { title, status, participants, metadata } = req.body;

      // Check if meeting belongs to user
      const existing = await Meeting.findByMeetIdAndUserId(meetId, userId);
      if (!existing) {
        return res.status(404).json({
          success: false,
          error: "Meeting not found or access denied",
        });
      }

      // Update title if provided
      if (title !== undefined) {
        await Meeting.updateTitle(meetId, title);
      }

      // Update status if provided
      if (status !== undefined) {
        await Meeting.updateStatus(meetId, status);
      }

      // Get updated meeting
      const updated = await Meeting.findByMeetId(meetId);

      res.json({
        success: true,
        data: updated,
        message: "Meeting updated successfully",
      });
    } catch (error) {
      console.error("Update meeting error:", error);
      res.status(500).json({
        success: false,
        error: "Failed to update meeting",
        details: error.message,
      });
    }
  }

  /**
   * PATCH /api/meetings/:meetId/title - Update meeting title
   */
  static async updateTitle(req, res) {
    try {
      const { meetId } = req.params;
      const userId = req.user.id;
      const { title } = req.body;

      if (title === undefined || title === null) {
        return res.status(400).json({
          success: false,
          error: "Title is required",
        });
      }

      // Check if meeting belongs to user
      const existing = await Meeting.findByMeetIdAndUserId(meetId, userId);
      if (!existing) {
        return res.status(404).json({
          success: false,
          error: "Meeting not found or access denied",
        });
      }

      // Update title
      const updated = await Meeting.updateTitle(meetId, title);

      res.json({
        success: true,
        data: updated,
        message: "Meeting title updated successfully",
      });
    } catch (error) {
      console.error("Update meeting title error:", error);
      res.status(500).json({
        success: false,
        error: "Failed to update meeting title",
        details: error.message,
      });
    }
  }

  /**
   * DELETE /api/meetings/:meetId - Delete meeting
   */
  static async deleteMeeting(req, res) {
    try {
      const { meetId } = req.params;
      const userId = req.user.id;

      // Check if meeting belongs to user
      const meeting = await Meeting.findByMeetIdAndUserId(meetId, userId);
      if (!meeting) {
        return res.status(404).json({
          success: false,
          error: "Meeting not found or access denied",
        });
      }

      await Meeting.delete(meetId);

      res.json({
        success: true,
        message: "Meeting deleted successfully",
      });
    } catch (error) {
      console.error("Delete meeting error:", error);
      res.status(500).json({
        success: false,
        error: "Failed to delete meeting",
        details: error.message,
      });
    }
  }

  /**
   * GET /api/meetings/stats - Get meeting statistics for user
   */
  static async getMeetingStats(req, res) {
    try {
      const userId = req.user.id;

      const [total, active, ended] = await Promise.all([
        Meeting.count(null, userId),
        Meeting.count("active", userId),
        Meeting.count("ended", userId),
      ]);

      res.json({
        success: true,
        data: {
          total,
          active,
          ended,
          userId,
        },
      });
    } catch (error) {
      console.error("Get meeting stats error:", error);
      res.status(500).json({
        success: false,
        error: "Failed to get meeting statistics",
        details: error.message,
      });
    }
  }

  /**
   * POST /api/meetings/:meetId/publish - Publish meeting
   */
  static async publishMeeting(req, res) {
    try {
      const { meetId } = req.params;
      const userId = req.user.id;

      // Check if meeting belongs to user
      const existing = await Meeting.findByMeetIdAndUserId(meetId, userId);
      if (!existing) {
        return res.status(404).json({
          success: false,
          error: "Meeting not found or access denied",
        });
      }

      // Publish meeting
      const meeting = await Meeting.publish(meetId);

      // Generate share URL
      const baseUrl =
        process.env.BASE_URL || `http://localhost:${process.env.PORT || 9000}`;
      const shareUrl = `${baseUrl}/api/meetings/shared/${meeting.share_token}`;

      res.json({
        success: true,
        data: meeting,
        shareUrl,
        message: "Meeting published successfully",
      });
    } catch (error) {
      console.error("Publish meeting error:", error);
      res.status(500).json({
        success: false,
        error: "Failed to publish meeting",
        details: error.message,
      });
    }
  }

  /**
   * POST /api/meetings/:meetId/unpublish - Unpublish meeting
   */
  static async unpublishMeeting(req, res) {
    try {
      const { meetId } = req.params;
      const userId = req.user.id;

      // Check if meeting belongs to user
      const existing = await Meeting.findByMeetIdAndUserId(meetId, userId);
      if (!existing) {
        return res.status(404).json({
          success: false,
          error: "Meeting not found or access denied",
        });
      }

      // Unpublish meeting
      const meeting = await Meeting.unpublish(meetId);

      res.json({
        success: true,
        data: meeting,
        message: "Meeting unpublished successfully",
      });
    } catch (error) {
      console.error("Unpublish meeting error:", error);
      res.status(500).json({
        success: false,
        error: "Failed to unpublish meeting",
        details: error.message,
      });
    }
  }

  /**
   * GET /api/meetings/shared/:shareToken - Get published meeting (PUBLIC)
   */
  static async getSharedMeeting(req, res) {
    try {
      const { shareToken } = req.params;

      const meeting = await Meeting.findByShareToken(shareToken);

      if (!meeting) {
        return res.status(404).json({
          success: false,
          error: "Meeting not found or not published",
        });
      }

      // Return meeting without sensitive data
      const publicData = {
        meet_id: meeting.meet_id,
        title: meeting.title,
        platform: meeting.platform,
        started_at: meeting.started_at,
        ended_at: meeting.ended_at,
        participants: meeting.participants,
        status: meeting.status,
        analysis: meeting.analysis,
        published_at: meeting.published_at,
      };

      res.json({
        success: true,
        data: publicData,
      });
    } catch (error) {
      console.error("Get shared meeting error:", error);
      res.status(500).json({
        success: false,
        error: "Failed to get shared meeting",
        details: error.message,
      });
    }
  }

  /**
   * GET /api/meetings/shared/:shareToken/transcript - Get transcript of published meeting (PUBLIC)
   */
  static async getSharedTranscript(req, res) {
    try {
      const { shareToken } = req.params;
      const { offset = 0, limit = 500 } = req.query;

      // Verify meeting is published
      const meeting = await Meeting.findByShareToken(shareToken);
      if (!meeting) {
        return res.status(404).json({
          success: false,
          error: "Meeting not found or not published",
        });
      }

      // Get transcript using BotService
      const BotService = (await import("../services/BotService.js")).default;
      const result = await BotService.getTranscript(
        meeting.platform,
        meeting.meet_id,
        {
          offset: parseInt(offset),
          limit: parseInt(limit),
        },
      );

      // Clean transcript
      const { cleanText } = await import("../utils/textCleaner.js");
      if (result.data.segments) {
        result.data.segments = result.data.segments
          .map((seg) => ({
            ...seg,
            text: cleanText(seg.text),
          }))
          .filter(
            (seg) =>
              Boolean(seg?.speaker && String(seg.speaker).trim()) &&
              Boolean(seg.text && seg.text.trim().length > 2),
          );
      }

      res.json({
        ...result.data,
        provider: result.provider,
      });
    } catch (error) {
      console.error("Get shared transcript error:", error);
      res.status(500).json({
        success: false,
        error: "Failed to get shared transcript",
        details: error.message,
      });
    }
  }

  /**
   * GET /api/meetings/public - Get all published meetings (PUBLIC)
   */
  static async getPublicMeetings(req, res) {
    try {
      const {
        limit = 50,
        offset = 0,
        orderBy = "published_at",
        order = "DESC",
      } = req.query;

      const meetings = await Meeting.findAllPublished({
        limit: parseInt(limit),
        offset: parseInt(offset),
        orderBy,
        order,
      });

      res.json({
        success: true,
        data: meetings,
        pagination: {
          limit: parseInt(limit),
          offset: parseInt(offset),
          returned: meetings.length,
        },
      });
    } catch (error) {
      console.error("Get public meetings error:", error);
      res.status(500).json({
        success: false,
        error: "Failed to get public meetings",
        details: error.message,
      });
    }
  }
}

export default MeetingController;
