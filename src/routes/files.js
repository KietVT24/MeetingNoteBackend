// src/routes/files.js
import { Router } from 'express';
import FileController from '../controllers/FileController.js';

const router = Router();

// List files
router.get('/', FileController.listFiles);

// Delete file
router.delete('/:meetId', FileController.deleteFile);

export default router;
