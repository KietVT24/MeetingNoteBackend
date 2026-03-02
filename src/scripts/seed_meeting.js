import fs from 'fs';
import readline from 'readline';
import path from 'path';
import { fileURLToPath } from 'url';
import Meeting from '../models/Meeting.js';
import Transcript from '../models/Transcript.js';
import { pool } from '../config/database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TARGET_MEET_ID = 'pyz-unmj-kxa';
// Resolve path relative to project root (assuming script is in src/scripts)
const SOURCE_FILE = path.join(__dirname, '../../data/zwk-cdfr-jxv.txt');

async function seed() {
    console.log(`Starting seed for meeting ID: ${TARGET_MEET_ID}`);
    console.log(`Reading from: ${SOURCE_FILE}`);

    if (!fs.existsSync(SOURCE_FILE)) {
        console.error('Source file not found!');
        process.exit(1);
    }

    const fileStream = fs.createReadStream(SOURCE_FILE);
    const rl = readline.createInterface({
        input: fileStream,
        crlfDelay: Infinity
    });

    const transcripts = [];

    for await (const line of rl) {
        if (!line.trim()) continue;
        try {
            const data = JSON.parse(line);
            transcripts.push({
                meetId: TARGET_MEET_ID,
                speaker: data.speaker,
                text: data.text,
                recordedAt: data.at,
                // Optional fields
                startTime: null, 
                endTime: null,
                metadata: {}
            });
        } catch (e) {
            console.warn('Skipping invalid JSON line:', e.message);
        }
    }

    if (transcripts.length === 0) {
        console.log('No transcripts found in file.');
        process.exit(0);
    }

    console.log(`Found ${transcripts.length} transcript entries.`);

    try {
        // 1. Ensure Meeting exists
        console.log('Ensuring meeting exists...');
        await Meeting.upsert({
            meetId: TARGET_MEET_ID,
            title: `Seeded Meeting (${TARGET_MEET_ID})`,
            platform: 'google_meet',
            startedAt: transcripts[0]?.recordedAt || new Date().toISOString()
        });

        // 2. Clear existing transcripts for this meeting (optional, but good for idempotency)
        console.log('Clearing existing transcripts...');
        await Transcript.deleteByMeetId(TARGET_MEET_ID);

        // 3. Bulk insert transcripts
        console.log('Inserting transcripts...');
        // Insert in chunks to avoid query param limit if necessary, but 22 lines is small
        await Transcript.bulkCreate(transcripts);

        console.log('✅ Seed completed successfully!');
    } catch (error) {
        console.error('❌ Seed failed:', error);
    } finally {
        await pool.end();
    }
}

seed();
