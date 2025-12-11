require('dotenv').config();
const { Pool } = require('pg');

/**
 * Track Notification Click Handler
 * 
 * Use this function in your mobile app or backend API when a user
 * clicks on the notification.
 * 
 * Example usage:
 * - Call this from your Express.js API endpoint
 * - Call this from your mobile app backend when FCM notification is tapped
 */

class NotificationTracker {
  constructor() {
    this.pool = new Pool({
      host: process.env.RDS_HOST,
      database: process.env.RDS_DATABASE,
      user: process.env.RDS_USER,
      password: process.env.RDS_PASSWORD,
      port: process.env.RDS_PORT || 5432
    });
  }

  /**
   * Track when a user clicks on a notification
   * @param {string} campaignId - The campaign ID from the notification data
   * @param {string} userId - The user ID who clicked
   * @param {string} lockId - Optional: The lock ID associated with the notification
   */
  async trackClick(campaignId, userId, lockId = null) {
    const query = `
      UPDATE notification_logs
      SET clicked = true, clicked_at = NOW()
      WHERE campaign_id = $1 
      AND user_id = $2
      ${lockId ? 'AND lock_id = $3' : ''}
      AND clicked = false
      RETURNING id, campaign_id, user_id, lock_id;
    `;
    
    try {
      const params = lockId ? [campaignId, userId, lockId] : [campaignId, userId];
      const result = await this.pool.query(query, params);
      
      if (result.rowCount > 0) {
        console.log(`✓ Tracked click for user ${userId} in campaign ${campaignId}`);
        return { success: true, data: result.rows[0] };
      } else {
        console.log(`⚠ No matching notification found for user ${userId}`);
        return { success: false, message: 'No matching notification found' };
      }
    } catch (error) {
      console.error('Error tracking click:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Get all unclicked notifications for a specific campaign
   * @param {string} campaignId - The campaign ID
   */
  async getUnclickedNotifications(campaignId) {
    const query = `
      SELECT user_id, lock_id, sent_at
      FROM notification_logs
      WHERE campaign_id = $1
      AND clicked = false
      AND success = true
      ORDER BY sent_at DESC;
    `;
    
    try {
      const result = await this.pool.query(query, [campaignId]);
      return { success: true, data: result.rows };
    } catch (error) {
      console.error('Error fetching unclicked notifications:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Close database connection
   */
  async close() {
    await this.pool.end();
  }
}

// Example usage as standalone script (for testing)
async function testTrackClick() {
  const tracker = new NotificationTracker();
  
  // Example: Track a click
  const campaignId = process.argv[2] || 'lock-check-2025-12-11';
  const userId = process.argv[3] || 'test_user_123';
  const lockId = process.argv[4] || 'test_lock_456';
  
  console.log(`Testing click tracking...`);
  console.log(`Campaign: ${campaignId}`);
  console.log(`User: ${userId}`);
  console.log(`Lock: ${lockId}\n`);
  
  const result = await tracker.trackClick(campaignId, userId, lockId);
  console.log('Result:', result);
  
  await tracker.close();
}

// Export for use in other modules
module.exports = NotificationTracker;

// Run as standalone script if called directly
if (require.main === module) {
  testTrackClick().catch(console.error);
}
