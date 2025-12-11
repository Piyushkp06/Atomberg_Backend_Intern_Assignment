-- Campaign Analytics SQL Queries
-- Run these queries directly in your PostgreSQL client

-- ========================================
-- 1. Overall Campaign Performance
-- ========================================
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


-- ========================================
-- 2. Latest Campaign Detailed Metrics
-- ========================================
SELECT 
    campaign_id,
    COUNT(*) as total_notifications,
    SUM(CASE WHEN clicked THEN 1 ELSE 0 END) as total_clicks,
    COUNT(DISTINCT user_id) as unique_users,
    COUNT(DISTINCT CASE WHEN clicked THEN user_id END) as engaged_users
FROM notification_logs
WHERE campaign_id = (
    SELECT campaign_id 
    FROM notification_logs 
    ORDER BY sent_at DESC 
    LIMIT 1
)
GROUP BY campaign_id;


-- ========================================
-- 3. Time to Click Analysis
-- ========================================
SELECT 
    campaign_id,
    AVG(EXTRACT(EPOCH FROM (clicked_at - sent_at))/3600) as avg_hours_to_click,
    MIN(EXTRACT(EPOCH FROM (clicked_at - sent_at))/3600) as min_hours_to_click,
    MAX(EXTRACT(EPOCH FROM (clicked_at - sent_at))/3600) as max_hours_to_click,
    PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (clicked_at - sent_at))/3600) as median_hours
FROM notification_logs
WHERE clicked = true
GROUP BY campaign_id
ORDER BY campaign_id DESC;


-- ========================================
-- 4. User Engagement by Campaign
-- ========================================
SELECT 
    campaign_id,
    COUNT(DISTINCT user_id) as total_users,
    COUNT(DISTINCT CASE WHEN clicked THEN user_id END) as engaged_users,
    ROUND(
        COUNT(DISTINCT CASE WHEN clicked THEN user_id END)::numeric / 
        NULLIF(COUNT(DISTINCT user_id), 0) * 100, 
        2
    ) as engagement_rate_percent
FROM notification_logs
WHERE success = true
GROUP BY campaign_id
ORDER BY campaign_id DESC;


-- ========================================
-- 5. Top 10 Most Engaged Users
-- ========================================
SELECT 
    user_id,
    COUNT(*) as total_notifications_received,
    SUM(CASE WHEN clicked THEN 1 ELSE 0 END) as total_clicks,
    ROUND(
        SUM(CASE WHEN clicked THEN 1 ELSE 0 END)::numeric / 
        COUNT(*) * 100, 
        2
    ) as personal_click_rate
FROM notification_logs
WHERE success = true
GROUP BY user_id
HAVING COUNT(*) >= 2
ORDER BY total_clicks DESC, personal_click_rate DESC
LIMIT 10;


-- ========================================
-- 6. Unengaged Users (Never Clicked)
-- ========================================
SELECT 
    user_id,
    COUNT(*) as notifications_received,
    MAX(sent_at) as last_notification_sent
FROM notification_logs
WHERE success = true
AND user_id NOT IN (
    SELECT DISTINCT user_id 
    FROM notification_logs 
    WHERE clicked = true
)
GROUP BY user_id
ORDER BY notifications_received DESC
LIMIT 20;


-- ========================================
-- 7. Daily Click Pattern
-- ========================================
SELECT 
    DATE(sent_at) as date,
    COUNT(*) as notifications_sent,
    SUM(CASE WHEN clicked THEN 1 ELSE 0 END) as clicks,
    ROUND(
        SUM(CASE WHEN clicked THEN 1 ELSE 0 END)::numeric / 
        NULLIF(COUNT(*), 0) * 100, 
        2
    ) as daily_ctr
FROM notification_logs
WHERE sent_at >= NOW() - INTERVAL '30 days'
AND success = true
GROUP BY DATE(sent_at)
ORDER BY date DESC;


-- ========================================
-- 8. Hour of Day Analysis (When do users click?)
-- ========================================
SELECT 
    EXTRACT(HOUR FROM clicked_at) as hour_of_day,
    COUNT(*) as click_count
FROM notification_logs
WHERE clicked = true
GROUP BY EXTRACT(HOUR FROM clicked_at)
ORDER BY hour_of_day;


-- ========================================
-- 9. Campaign Success vs Failure
-- ========================================
SELECT 
    campaign_id,
    SUM(CASE WHEN success THEN 1 ELSE 0 END) as successful_sends,
    SUM(CASE WHEN NOT success THEN 1 ELSE 0 END) as failed_sends,
    ROUND(
        SUM(CASE WHEN success THEN 1 ELSE 0 END)::numeric / 
        NULLIF(COUNT(*), 0) * 100, 
        2
    ) as success_rate
FROM notification_logs
GROUP BY campaign_id
ORDER BY campaign_id DESC;


-- ========================================
-- 10. Locks with Most Notifications
-- ========================================
SELECT 
    lock_id,
    COUNT(*) as notification_count,
    SUM(CASE WHEN clicked THEN 1 ELSE 0 END) as click_count,
    COUNT(DISTINCT user_id) as unique_users
FROM notification_logs
WHERE success = true
GROUP BY lock_id
ORDER BY notification_count DESC
LIMIT 10;
