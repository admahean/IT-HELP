const fs = require('fs');
const path = require('path');
const multer = require('multer');

const ensureDir = (dirPath) => {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
};

const createStorage = (subfolder) => {
  const targetDir = path.join(__dirname, '..', 'uploads', subfolder);
  ensureDir(targetDir);

  return multer.diskStorage({
    destination: (req, file, cb) => cb(null, targetDir),
    filename: (req, file, cb) => {
      const safeBase = path
        .basename(file.originalname, path.extname(file.originalname))
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 60);
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${Date.now()}-${safeBase}${ext}`);
    },
  });
};

const ticketAttachmentUpload = multer({
  storage: createStorage('tickets'),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['.png', '.jpg', '.jpeg', '.pdf', '.txt', '.log'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowed.includes(ext)) {
      return cb(new Error('Unsupported ticket attachment type. Allowed: png, jpg, jpeg, pdf, txt, log'));
    }
    return cb(null, true);
  },
});

const knowledgeDocUpload = multer({
  storage: createStorage('knowledge'),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['.pdf', '.txt'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowed.includes(ext)) {
      return cb(new Error('Only PDF and TXT files are supported for knowledge base guides'));
    }
    return cb(null, true);
  },
});

module.exports = {
  ticketAttachmentUpload,
  knowledgeDocUpload,
};
