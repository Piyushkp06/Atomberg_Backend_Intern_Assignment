# Lock Battery Notification System

A comprehensive Node.js solution for sending weekly FCM notifications to users who haven't checked their lock battery in the last month. Includes tracking, analytics, and campaign effectiveness measurement.

## 📋 Features

- ✅ Query DynamoDB for inactive locks (not checked in 30+ days)
- ✅ Fetch user FCM tokens from PostgreSQL/RDS
- ✅ Send targeted FCM notifications via Firebase
- ✅ Track notification delivery and user clicks
- ✅ Measure campaign effectiveness with detailed analytics
- ✅ Weekly automated execution ready
- ✅ Comprehensive error handling and logging

## 🏗️ Architecture

```
DynamoDB (locks table)
    ↓
Script queries inactive locks
    ↓
PostgreSQL (lock_user_mapping table)
    ↓
Get FCM tokens for users
    ↓
Firebase Cloud Messaging
    ↓
Send notifications
    ↓
PostgreSQL (notification_logs table)
    ↓
Track sends & clicks
```

