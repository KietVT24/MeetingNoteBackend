// src/config/database.js
import pkg from "pg";
const { Pool } = pkg;
import dotenv from "dotenv";

dotenv.config();

const poolConfig = process.env.DATABASE_URL
  ? {
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    }
  : {
      user: process.env.DB_USER || "postgres",
      host: process.env.DB_HOST || "localhost",
      database: process.env.DB_NAME || "vexa_backend",
      password: process.env.DB_PASSWORD || "password",
      port: process.env.DB_PORT || 5432,
    };

const pool = new Pool(poolConfig);

// Test database connection
pool.on("connect", () => {
  console.log("✅ Connected to PostgreSQL database");
});

pool.on("error", (err) => {
  console.error("❌ PostgreSQL connection error:", err);
  process.exit(1);
});

// Initialize database schema
async function initializeDatabase() {
  try {
    // Users table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        session_count INTEGER DEFAULT 3,
        is_premium BOOLEAN DEFAULT FALSE,
        stripe_customer_id VARCHAR(255),
        stripe_subscription_id VARCHAR(255),
        premium_expires_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Payments table - NEW
    await pool.query(`
      CREATE TABLE IF NOT EXISTS payments (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        amount INTEGER NOT NULL,
        currency VARCHAR(10) DEFAULT 'vnd',
        stripe_payment_intent_id VARCHAR(255) UNIQUE,
        status VARCHAR(50) DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // URLs table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS urls (
        id SERIAL PRIMARY KEY,
        url VARCHAR(500) UNIQUE NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        is_active BOOLEAN DEFAULT TRUE,
        name_server VARCHAR(255)
      )
    `);

    // Add name_server column if not exists
    await pool.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'urls' AND column_name = 'name_server'
        ) THEN
          ALTER TABLE urls ADD COLUMN name_server VARCHAR(255);
        END IF;
      END $$;
    `);

    // Transcripts table - NEW
    await pool.query(`
      CREATE TABLE IF NOT EXISTS transcripts (
        id SERIAL PRIMARY KEY,
        meet_id VARCHAR(100) NOT NULL,
        speaker VARCHAR(255),
        text TEXT NOT NULL,
        recorded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        start_time FLOAT,
        end_time FLOAT,
        metadata JSONB DEFAULT '{}'
      )
    `);

    // Meetings table - NEW
    await pool.query(`
      CREATE TABLE IF NOT EXISTS meetings (
        id SERIAL PRIMARY KEY,
        meet_id VARCHAR(100) UNIQUE NOT NULL,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        title VARCHAR(500),
        platform VARCHAR(50) DEFAULT 'google_meet',
        started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        ended_at TIMESTAMP,
        participants JSONB DEFAULT '[]',
        status VARCHAR(50) DEFAULT 'active',
        analysis JSONB,
        metadata JSONB DEFAULT '{}',
        is_published BOOLEAN DEFAULT FALSE,
        share_token VARCHAR(100) UNIQUE,
        published_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Analyses table - Store OpenAI analysis history
    await pool.query(`
      CREATE TABLE IF NOT EXISTS analyses (
        id SERIAL PRIMARY KEY,
        meet_id VARCHAR(100) NOT NULL,
        analysis_type VARCHAR(50) DEFAULT 'meeting_summary',
        summary TEXT,
        highlights JSONB DEFAULT '[]',
        todos JSONB DEFAULT '[]',
        raw_input TEXT,
        input_segments JSONB DEFAULT '[]',
        chat_history JSONB DEFAULT '[]',
        locale VARCHAR(10) DEFAULT 'vi',
        model VARCHAR(100),
        tokens_used INTEGER,
        processing_time_ms INTEGER,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        metadata JSONB DEFAULT '{}'
      )
    `);

    // Add missing columns to meetings table if they don't exist
    await pool.query(`
      DO $$
      BEGIN
        -- Add user_id column if not exists
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'meetings' AND column_name = 'user_id'
        ) THEN
          ALTER TABLE meetings ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;
        END IF;
        
        -- Add created_at column if not exists
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'meetings' AND column_name = 'created_at'
        ) THEN
          ALTER TABLE meetings ADD COLUMN created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
        END IF;
        
        -- Add updated_at column if not exists
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'meetings' AND column_name = 'updated_at'
        ) THEN
          ALTER TABLE meetings ADD COLUMN updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
        END IF;
        
        -- Add is_published column if not exists
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'meetings' AND column_name = 'is_published'
        ) THEN
          ALTER TABLE meetings ADD COLUMN is_published BOOLEAN DEFAULT FALSE;
        END IF;
        
        -- Add share_token column if not exists
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'meetings' AND column_name = 'share_token'
        ) THEN
          ALTER TABLE meetings ADD COLUMN share_token VARCHAR(100) UNIQUE;
        END IF;
        
        -- Add published_at column if not exists
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'meetings' AND column_name = 'published_at'
        ) THEN
          ALTER TABLE meetings ADD COLUMN published_at TIMESTAMP;
        END IF;
      END $$;
    `);

    // Add role column to users table
    await pool.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'users' AND column_name = 'role'
        ) THEN
          ALTER TABLE users ADD COLUMN role VARCHAR(20) DEFAULT 'user';
        END IF;
      END $$;
    `);

    // Add payment_status column to users table
    await pool.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'users' AND column_name = 'payment_status'
        ) THEN
          ALTER TABLE users ADD COLUMN payment_status VARCHAR(30) DEFAULT NULL;
        END IF;
      END $$;
    `);

    // Add session_count column (replaces trial_count) and copy existing data
    await pool.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'users' AND column_name = 'session_count'
        ) THEN
          ALTER TABLE users ADD COLUMN session_count INTEGER DEFAULT 3;
          -- Migrate data from trial_count if it exists
          IF EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'users' AND column_name = 'trial_count'
          ) THEN
            UPDATE users SET session_count = trial_count WHERE trial_count IS NOT NULL;
          END IF;
        END IF;
      END $$;
    `);

    // Add premium_expires_at column to users table
    await pool.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'users' AND column_name = 'premium_expires_at'
        ) THEN
          ALTER TABLE users ADD COLUMN premium_expires_at TIMESTAMP;
        END IF;
      END $$;
    `);

    // Add sessions_requested column to payments table
    await pool.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'payments' AND column_name = 'sessions_requested'
        ) THEN
          ALTER TABLE payments ADD COLUMN sessions_requested INTEGER;
        END IF;
      END $$;
    `);

    // Add package_type column to payments table (for pay-per-use packs)
    await pool.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'payments' AND column_name = 'package_type'
        ) THEN
          ALTER TABLE payments ADD COLUMN package_type VARCHAR(30) DEFAULT 'premium';
        END IF;
      END $$;
    `);

    // Set default admin account
    await pool.query(`
      UPDATE users SET role = 'admin' WHERE email = 'admin@gmail.com' AND role != 'admin'
    `);

    // Create indexes (after ensuring all columns exist)
    await pool.query(
      `CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`,
    );
    await pool.query(
      `CREATE INDEX IF NOT EXISTS idx_payments_user_id ON payments(user_id)`,
    );
    await pool.query(
      `CREATE INDEX IF NOT EXISTS idx_payments_stripe_id ON payments(stripe_payment_intent_id)`,
    );

    await pool.query(`CREATE INDEX IF NOT EXISTS idx_urls_url ON urls(url)`);
    await pool.query(
      `CREATE INDEX IF NOT EXISTS idx_urls_active ON urls(is_active)`,
    );
    await pool.query(
      `CREATE INDEX IF NOT EXISTS idx_urls_created_at ON urls(created_at)`,
    );
    await pool.query(
      `CREATE INDEX IF NOT EXISTS idx_urls_name_server ON urls(name_server)`,
    );

    // Transcript indexes
    await pool.query(
      `CREATE INDEX IF NOT EXISTS idx_transcripts_meet_id ON transcripts(meet_id)`,
    );
    await pool.query(
      `CREATE INDEX IF NOT EXISTS idx_transcripts_recorded_at ON transcripts(recorded_at)`,
    );
    await pool.query(
      `CREATE INDEX IF NOT EXISTS idx_transcripts_speaker ON transcripts(speaker)`,
    );

    // Meeting indexes (create after ensuring columns exist)
    await pool.query(
      `CREATE INDEX IF NOT EXISTS idx_meetings_meet_id ON meetings(meet_id)`,
    );
    await pool.query(
      `CREATE INDEX IF NOT EXISTS idx_meetings_user_id ON meetings(user_id)`,
    );
    await pool.query(
      `CREATE INDEX IF NOT EXISTS idx_meetings_status ON meetings(status)`,
    );
    await pool.query(
      `CREATE INDEX IF NOT EXISTS idx_meetings_started_at ON meetings(started_at)`,
    );
    await pool.query(
      `CREATE INDEX IF NOT EXISTS idx_meetings_share_token ON meetings(share_token)`,
    );
    await pool.query(
      `CREATE INDEX IF NOT EXISTS idx_meetings_is_published ON meetings(is_published)`,
    );

    // 🔧 Reset sequences to prevent "duplicate key" errors after manual data inserts
    await pool.query(`
      SELECT setval('payments_id_seq', COALESCE((SELECT MAX(id) FROM payments), 0) + 1, false)
    `);
    await pool.query(`
      SELECT setval('users_id_seq', COALESCE((SELECT MAX(id) FROM users), 0) + 1, false)
    `);

    console.log("✅ PostgreSQL schema initialized");
  } catch (error) {
    console.error("❌ Error initializing database:", error);
    throw error;
  }
}

export { pool, initializeDatabase };
