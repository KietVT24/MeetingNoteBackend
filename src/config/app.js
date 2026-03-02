// src/config/app.js
import dotenv from 'dotenv';

dotenv.config();

export const config = {
    port: process.env.PORT || 3001,
    vexaBaseUrl: (process.env.VEXA_BASE_URL || process.env.BASE_URL || 'https://api.cloud.vexa.ai').trim(),
    vexaApiKey: process.env.VEXA_API_KEY,

    // New Bot configuration (primary bot, falls back to Vexa if unavailable)
    newBot: {
        baseUrl: process.env.NEW_BOT_URL || 'http://localhost:1010',
        timeout: parseInt(process.env.NEW_BOT_TIMEOUT) || 10000
    },

    openai: {
        apiKey: process.env.OPENAI_API_KEY,
        model: process.env.OPENAI_MODEL || 'gpt-4o',
    },

    cors: {
        origins: process.env.CORS_ORIGINS
            ? process.env.CORS_ORIGINS.split(',').map(o => o.trim())
            : [
                'http://localhost:5173',
                'http://localhost:3000',
                'http://localhost:3001',
                'https://xink-analysis-meeting-459095746983.asia-southeast1.run.app',
                'https://xink-analysis-meeting-backend-459095746983.asia-southeast1.run.app',
                'https://meeting.DreamGroup.com',
                'https://meet.google.com',
                'https://xink-edu-frontend-459095746983.asia-southeast1.run.app',
                '*' // Allow all origins for debugging
            ],
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        credentials: true
    },

    rateLimit: {
        windowMs: 60 * 1000, // 1 minute
        max: 20
    }
};

// Validate required environment variables
export function validateConfig() {
    console.log('🔧 [Config] Vexa Base URL:', config.vexaBaseUrl);
    console.log('🔧 [Config] Vexa API Key:', config.vexaApiKey ? '✅ Set' : '❌ Missing');
    console.log('🔧 [Config] New Bot URL:', config.newBot.baseUrl);
    
    if (!config.vexaApiKey) {
        console.error('❌ Missing VEXA_API_KEY');
        process.exit(1);
    }

    if (!config.openai.apiKey) {
        console.warn('⚠️ Missing OPENAI_API_KEY - OpenAI features will not work');
    }
}
