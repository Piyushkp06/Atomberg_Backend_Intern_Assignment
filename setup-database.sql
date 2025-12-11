-- SQL script to create notification tracking table
-- Run this manually if you prefer SQL over Node.js setup

-- Create the notification_logs table
CREATE TABLE IF NOT EXISTS notification_logs (
    id SERIAL PRIMARY KEY,
    campaign_id VARCHAR(100) NOT NULL,
    user_id VARCHAR(100) NOT NULL,
    lock_id VARCHAR(100) NOT NULL,
    fcm_token VARCHAR(255),
    message_id VARCHAR(255),
    sent_at TIMESTAMP NOT NULL,
    clicked BOOLEAN DEFAULT FALSE,
    clicked_at TIMESTAMP,
    success BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_campaign_id ON notification_logs(campaign_id);
CREATE INDEX IF NOT EXISTS idx_user_id ON notification_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_clicked ON notification_logs(clicked);
CREATE INDEX IF NOT EXISTS idx_sent_at ON notification_logs(sent_at);

-- Verify table creation
SELECT 
    column_name, 
    data_type, 
    is_nullable
FROM information_schema.columns 
WHERE table_name = 'notification_logs'
ORDER BY ordinal_position;
