/**
 * Express.js API endpoint example for tracking notification clicks
 * 
 * Add this to your existing Express server
 */

const express = require('express');
const NotificationTracker = require('./track-notification-click');

const router = express.Router();

// POST /api/notifications/track-click
router.post('/track-click', async (req, res) => {
  const { campaign_id, user_id, lock_id } = req.body;
  
  // Validate required fields
  if (!campaign_id || !user_id) {
    return res.status(400).json({
      success: false,
      error: 'campaign_id and user_id are required'
    });
  }
  
  try {
    const tracker = new NotificationTracker();
    const result = await tracker.trackClick(campaign_id, user_id, lock_id);
    await tracker.close();
    
    if (result.success) {
      return res.status(200).json(result);
    } else {
      return res.status(404).json(result);
    }
  } catch (error) {
    console.error('Error in track-click endpoint:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

// GET /api/notifications/campaign/:campaignId/unclicked
router.get('/campaign/:campaignId/unclicked', async (req, res) => {
  const { campaignId } = req.params;
  
  try {
    const tracker = new NotificationTracker();
    const result = await tracker.getUnclickedNotifications(campaignId);
    await tracker.close();
    
    if (result.success) {
      return res.status(200).json({
        success: true,
        campaign_id: campaignId,
        count: result.data.length,
        notifications: result.data
      });
    } else {
      return res.status(500).json(result);
    }
  } catch (error) {
    console.error('Error in unclicked endpoint:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

module.exports = router;

/**
 * Usage in your main Express app:
 * 
 * const notificationRoutes = require('./api-endpoint-example');
 * app.use('/api/notifications', notificationRoutes);
 * 
 * Then you can make requests:
 * 
 * POST http://your-api.com/api/notifications/track-click
 * Body: {
 *   "campaign_id": "lock-check-2025-12-11",
 *   "user_id": "user123",
 *   "lock_id": "lock456"
 * }
 */
