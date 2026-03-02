// src/controllers/FileController.js
import fs from 'fs/promises';
import path from 'path';

const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), 'data');

class FileController {
    /**
     * GET /api/files - List all files in data folder
     */
    static async listFiles(req, res) {
        try {
            const files = await fs.readdir(DATA_DIR);
            const fileList = [];

            for (const file of files) {
                const filePath = path.join(DATA_DIR, file);
                const stats = await fs.stat(filePath);

                fileList.push({
                    name: file,
                    size: stats.size,
                    created: stats.birthtime,
                    modified: stats.mtime,
                    isFile: stats.isFile(),
                    extension: path.extname(file)
                });
            }

            // Sort by modification time (newest first)
            fileList.sort((a, b) => new Date(b.modified) - new Date(a.modified));

            res.json({
                success: true,
                count: fileList.length,
                files: fileList
            });
        } catch (error) {
            console.error('Error listing files:', error);
            res.status(500).json({
                success: false,
                error: 'Failed to list files',
                message: error.message
            });
        }
    }

    /**
     * DELETE /api/files/:meetId - Delete a txt file by meetId
     */
    static async deleteFile(req, res) {
        try {
            const { meetId } = req.params;

            if (!meetId) {
                return res.status(400).json({
                    success: false,
                    error: 'meetId parameter is required'
                });
            }

            const safeMeetId = meetId.replace(/[^a-zA-Z0-9\-_]/g, '_');
            const filePath = path.join(DATA_DIR, `${safeMeetId}.txt`);

            // Check if file exists
            try {
                await fs.access(filePath);
            } catch {
                return res.status(404).json({
                    success: false,
                    error: 'File not found',
                    meetId
                });
            }

            // Delete the file
            await fs.unlink(filePath);

            res.json({
                success: true,
                message: 'File deleted successfully',
                meetId,
                deletedFile: `${safeMeetId}.txt`
            });
        } catch (error) {
            console.error('Error deleting file:', error);
            res.status(500).json({
                success: false,
                error: 'Failed to delete file',
                message: error.message
            });
        }
    }
}

export default FileController;
