require('dotenv').config();
const AWS = require('aws-sdk');
const { Pool } = require('pg');
const admin = require('firebase-admin');

// Initialize AWS DynamoDB
const dynamoDB = new AWS.DynamoDB.DocumentClient({
  region: process.env.AWS_REGION,
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
});

// Initialize PostgreSQL connection
const pool = new Pool({
  host: process.env.RDS_HOST,
  database: process.env.RDS_DATABASE,
  user: process.env.RDS_USER,
  password: process.env.RDS_PASSWORD,
  port: process.env.RDS_PORT || 5432
});

// Initialize Firebase Admin
admin.initializeApp({
  credential: admin.credential.cert({
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
  })
});

// Constants
const ONE_MONTH_AGO = Date.now() - (30 * 24 * 60 * 60 * 1000);
const CAMPAIGN_ID = `lock-check-${new Date().toISOString().split('T')[0]}`;

/**
 * Get all locks that haven't been checked in the last month
 */
async function getInactiveLocks() {
  console.log('Scanning DynamoDB for inactive locks...');
  
  const params = {
    TableName: 'locks',
    FilterExpression: 'last_checked_timestamp < :oneMonthAgo',
    ExpressionAttributeValues: {
      ':oneMonthAgo': ONE_MONTH_AGO
    }
  };
  
  try {
    const result = await dynamoDB.scan(params).promise();
    console.log(`Found ${result.Items.length} inactive locks`);
    return result.Items;
  } catch (error) {
    console.error('Error scanning DynamoDB:', error);
    throw error;
  }
}

/**
 * Get user FCM tokens for the given lock IDs
 */
async function getUserFcmTokens(lockIds) {
  console.log('Fetching user FCM tokens from PostgreSQL...');
  
  const query = `
    SELECT DISTINCT lum.user_id, lum.fcm_id, lum.lock_id
    FROM lock_user_mapping lum
    WHERE lum.lock_id = ANY($1::text[])
    AND lum.fcm_id IS NOT NULL
    AND lum.fcm_id != ''
  `;
  
  try {
    const result = await pool.query(query, [lockIds]);
    console.log(`Found ${result.rows.length} users to notify`);
    return result.rows;
  } catch (error) {
    console.error('Error querying PostgreSQL:', error);
    throw error;
  }
}

/**
 * Send FCM notification to a user
 */
async function sendNotification(fcmToken, lockId, userId) {
  const message = {
    notification: {
      title: '🔋 Lock Battery Check Reminder',
      body: 'Your lock battery hasn\'t been checked in over a month. Please check it now to avoid being locked out.'
    },
    data: {
      campaign_id: CAMPAIGN_ID,
      lock_id: lockId,
      user_id: userId,
      action: 'check_battery',
      timestamp: Date.now().toString()
    },
    token: fcmToken
  };

  try {
    const response = await admin.messaging().send(message);
    return { success: true, messageId: response };
  } catch (error) {
    console.error(`Failed to send notification to ${userId} (${fcmToken}):`, error.message);
    return { success: false, error: error.message };
  }
}

/**
 * Log notification sent to database for tracking
 */
async function logNotificationSent(userId, lockId, fcmToken, messageId, success) {
  const query = `
    INSERT INTO notification_logs 
    (campaign_id, user_id, lock_id, fcm_token, message_id, sent_at, clicked, success)
    VALUES ($1, $2, $3, $4, $5, NOW(), false, $6)
  `;
  
  try {
    await pool.query(query, [CAMPAIGN_ID, userId, lockId, fcmToken, messageId, success]);
  } catch (error) {
    console.error('Error logging notification:', error.message);
  }
}

/**
 * Main execution function
 */
async function main() {
  console.log('=================================================');
  console.log('Starting Lock Battery Notification Campaign');
  console.log(`Campaign ID: ${CAMPAIGN_ID}`);
  console.log(`Date: ${new Date().toISOString()}`);
  console.log('=================================================\n');
  
  try {
    // Step 1: Get inactive locks from DynamoDB
    const inactiveLocks = await getInactiveLocks();
    
    if (inactiveLocks.length === 0) {
      console.log('✓ No inactive locks found. All users are up to date!');
      return;
    }
    
    // Step 2: Get user FCM tokens from PostgreSQL
    const lockIds = inactiveLocks.map(lock => lock.lock_id || lock.id);
    const userTokens = await getUserFcmTokens(lockIds);
    
    if (userTokens.length === 0) {
      console.log('✓ No users with FCM tokens found for inactive locks.');
      return;
    }
    
    // Step 3: Send notifications
    console.log('\nSending notifications...');
    let successCount = 0;
    let failCount = 0;
    
    for (const user of userTokens) {
      const result = await sendNotification(user.fcm_id, user.lock_id, user.user_id);
      
      if (result.success) {
        await logNotificationSent(user.user_id, user.lock_id, user.fcm_id, result.messageId, true);
        successCount++;
        console.log(`✓ Sent to user ${user.user_id}`);
      } else {
        await logNotificationSent(user.user_id, user.lock_id, user.fcm_id, null, false);
        failCount++;
        console.log(`✗ Failed for user ${user.user_id}`);
      }
      
      // Rate limiting - avoid overwhelming FCM
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    console.log('\n=================================================');
    console.log('Campaign Completed');
    console.log(`✓ Successfully sent: ${successCount}`);
    console.log(`✗ Failed: ${failCount}`);
    console.log(`Total: ${successCount + failCount}`);
    console.log('=================================================');
    
  } catch (error) {
    console.error('\n❌ Error running campaign:', error);
    process.exit(1);
  } finally {
    await pool.end();
    console.log('\n✓ Database connection closed');
  }
}

// Execute the script
main().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
