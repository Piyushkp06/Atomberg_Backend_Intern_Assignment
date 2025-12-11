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

async function setupDatabase() {
  console.log('Setting up notification tracking database...\n');
  
  try {
    // Create notification_logs table
    const createTableQuery = `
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
    `;
    
    await pool.query(createTableQuery);
    console.log('✓ Created notification_logs table');
    
    // Create indexes for performance
    const indexes = [
      'CREATE INDEX IF NOT EXISTS idx_campaign_id ON notification_logs(campaign_id);',
      'CREATE INDEX IF NOT EXISTS idx_user_id ON notification_logs(user_id);',
      'CREATE INDEX IF NOT EXISTS idx_clicked ON notification_logs(clicked);',
      'CREATE INDEX IF NOT EXISTS idx_sent_at ON notification_logs(sent_at);'
    ];
    
    for (const indexQuery of indexes) {
      await pool.query(indexQuery);
    }
    console.log('✓ Created indexes');
    
    // Verify table exists
    const verifyQuery = `
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'notification_logs'
      ORDER BY ordinal_position;
    `;
    
    const result = await pool.query(verifyQuery);
    console.log('\n✓ Table structure verified:');
    result.rows.forEach(row => {
      console.log(`  - ${row.column_name}: ${row.data_type}`);
    });
    
    console.log('\n=================================================');
    console.log('Database setup completed successfully!');
    console.log('=================================================');
    
  } catch (error) {
    console.error('❌ Error setting up database:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

setupDatabase();
