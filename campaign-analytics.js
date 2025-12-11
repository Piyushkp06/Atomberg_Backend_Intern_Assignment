require('dotenv').config();
const { Pool } = require('pg');

// Initialize PostgreSQL connection
const pool = new Pool({
  host: process.env.RDS_HOST,
  database: process.env.RDS_DATABASE,
  user: process.env.RDS_USER,
  password: process.env.RDS_PASSWORD,
  port: process.env.RDS_PORT || 5432
});

/**
 * Campaign Analytics Dashboard
 * Generates comprehensive metrics for notification campaigns
 */

async function getCampaignMetrics() {
  console.log('=================================================');
  console.log('NOTIFICATION CAMPAIGN ANALYTICS');
  console.log('=================================================\n');

  try {
    // 1. Overall campaign performance
    console.log('📊 Overall Campaign Performance\n');
    
    const overallQuery = `
      SELECT 
        campaign_id,
        COUNT(*) as total_sent,
        SUM(CASE WHEN success THEN 1 ELSE 0 END) as successful_sends,
        SUM(CASE WHEN clicked THEN 1 ELSE 0 END) as total_clicks,
        ROUND(
          SUM(CASE WHEN clicked THEN 1 ELSE 0 END)::numeric / 
          NULLIF(SUM(CASE WHEN success THEN 1 ELSE 0 END), 0) * 100, 
          2
        ) as click_through_rate_percent,
        MIN(sent_at) as campaign_start,
        MAX(sent_at) as campaign_end
      FROM notification_logs
      GROUP BY campaign_id
      ORDER BY campaign_start DESC;
    `;
    
    const overallResult = await pool.query(overallQuery);
    
    if (overallResult.rows.length === 0) {
      console.log('No campaigns found in the database.\n');
      return;
    }
    
    console.table(overallResult.rows);
    
    // 2. Latest campaign detailed metrics
    const latestCampaign = overallResult.rows[0];
    console.log('\n📈 Latest Campaign Details\n');
    console.log(`Campaign ID: ${latestCampaign.campaign_id}`);
    console.log(`Start Time: ${latestCampaign.campaign_start}`);
    console.log(`Total Sent: ${latestCampaign.total_sent}`);
    console.log(`Successful: ${latestCampaign.successful_sends}`);
    console.log(`Clicked: ${latestCampaign.total_clicks}`);
    console.log(`CTR: ${latestCampaign.click_through_rate_percent}%\n`);
    
    // 3. Time to click analysis (for latest campaign)
    console.log('⏱️  Time to Click Analysis (Latest Campaign)\n');
    
    const timeToClickQuery = `
      SELECT 
        AVG(EXTRACT(EPOCH FROM (clicked_at - sent_at))/3600) as avg_hours_to_click,
        MIN(EXTRACT(EPOCH FROM (clicked_at - sent_at))/3600) as min_hours_to_click,
        MAX(EXTRACT(EPOCH FROM (clicked_at - sent_at))/3600) as max_hours_to_click
      FROM notification_logs
      WHERE campaign_id = $1
      AND clicked = true;
    `;
    
    const timeResult = await pool.query(timeToClickQuery, [latestCampaign.campaign_id]);
    
    if (timeResult.rows[0].avg_hours_to_click) {
      console.log(`Average time to click: ${parseFloat(timeResult.rows[0].avg_hours_to_click).toFixed(2)} hours`);
      console.log(`Fastest click: ${parseFloat(timeResult.rows[0].min_hours_to_click).toFixed(2)} hours`);
      console.log(`Slowest click: ${parseFloat(timeResult.rows[0].max_hours_to_click).toFixed(2)} hours\n`);
    } else {
      console.log('No clicks recorded yet for this campaign.\n');
    }
    
    // 4. User engagement breakdown
    console.log('👥 User Engagement Breakdown (Latest Campaign)\n');
    
    const engagementQuery = `
      SELECT 
        COUNT(DISTINCT user_id) as unique_users,
        COUNT(DISTINCT CASE WHEN clicked THEN user_id END) as engaged_users,
        ROUND(
          COUNT(DISTINCT CASE WHEN clicked THEN user_id END)::numeric / 
          NULLIF(COUNT(DISTINCT user_id), 0) * 100, 
          2
        ) as user_engagement_rate
      FROM notification_logs
      WHERE campaign_id = $1
      AND success = true;
    `;
    
    const engagementResult = await pool.query(engagementQuery, [latestCampaign.campaign_id]);
    const engagement = engagementResult.rows[0];
    
    console.log(`Total unique users notified: ${engagement.unique_users}`);
    console.log(`Users who clicked: ${engagement.engaged_users}`);
    console.log(`User engagement rate: ${engagement.user_engagement_rate}%\n`);
    
    // 5. Top engaged users (across all campaigns)
    console.log('🏆 Most Engaged Users (All Campaigns)\n');
    
    const topUsersQuery = `
      SELECT 
        user_id,
        COUNT(*) as total_notifications,
        SUM(CASE WHEN clicked THEN 1 ELSE 0 END) as clicks,
        ROUND(
          SUM(CASE WHEN clicked THEN 1 ELSE 0 END)::numeric / 
          COUNT(*) * 100, 
          2
        ) as personal_ctr
      FROM notification_logs
      WHERE success = true
      GROUP BY user_id
      HAVING COUNT(*) >= 2
      ORDER BY clicks DESC, personal_ctr DESC
      LIMIT 10;
    `;
    
    const topUsersResult = await pool.query(topUsersQuery);
    
    if (topUsersResult.rows.length > 0) {
      console.table(topUsersResult.rows);
    } else {
      console.log('Not enough data yet.\n');
    }
    
    // 6. Campaign comparison
    if (overallResult.rows.length > 1) {
      console.log('\n📊 Campaign Comparison\n');
      
      const comparisonQuery = `
        SELECT 
          campaign_id,
          COUNT(*) as notifications,
          ROUND(
            SUM(CASE WHEN clicked THEN 1 ELSE 0 END)::numeric / 
            NULLIF(SUM(CASE WHEN success THEN 1 ELSE 0 END), 0) * 100, 
            2
          ) as ctr,
          TO_CHAR(MIN(sent_at), 'YYYY-MM-DD') as date
        FROM notification_logs
        GROUP BY campaign_id
        ORDER BY MIN(sent_at) DESC
        LIMIT 5;
      `;
      
      const comparisonResult = await pool.query(comparisonQuery);
      console.table(comparisonResult.rows);
    }
    
    // 7. Weekly trends
    console.log('\n📅 Weekly Trends (Last 4 Weeks)\n');
    
    const weeklyQuery = `
      SELECT 
        DATE_TRUNC('week', sent_at) as week,
        COUNT(*) as total_sent,
        SUM(CASE WHEN clicked THEN 1 ELSE 0 END) as clicks,
        ROUND(
          SUM(CASE WHEN clicked THEN 1 ELSE 0 END)::numeric / 
          NULLIF(COUNT(*), 0) * 100, 
          2
        ) as ctr
      FROM notification_logs
      WHERE sent_at >= NOW() - INTERVAL '4 weeks'
      AND success = true
      GROUP BY DATE_TRUNC('week', sent_at)
      ORDER BY week DESC;
    `;
    
    const weeklyResult = await pool.query(weeklyQuery);
    
    if (weeklyResult.rows.length > 0) {
      console.table(weeklyResult.rows);
    } else {
      console.log('No data for the last 4 weeks.\n');
    }
    
    console.log('\n=================================================');
    console.log('End of Analytics Report');
    console.log('=================================================\n');
    
  } catch (error) {
    console.error('❌ Error generating analytics:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Execute analytics
getCampaignMetrics();
