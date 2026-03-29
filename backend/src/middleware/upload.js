const multer = require('multer');
const path = require('path');
const fs = require('fs');

// ✅ Chemin absolu basé sur la racine du projet (fonctionne sur Windows et Linux)
const UPLOAD_ROOT = path.join(__dirname, '..', '..', 'uploads');

// Créer les dossiers si inexistants
const createDir = (dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
};

// Créer les dossiers de base au démarrage
createDir(path.join(UPLOAD_ROOT, 'images'));
createDir(path.join(UPLOAD_ROOT, 'videos'));
createDir(path.join(UPLOAD_ROOT, 'misc'));
createDir(path.join(UPLOAD_ROOT, 'documents'));

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    let folder;
    if (file.mimetype.startsWith('image/'))       folder = path.join(UPLOAD_ROOT, 'images');
    else if (file.mimetype.startsWith('video/'))  folder = path.join(UPLOAD_ROOT, 'videos');
    else if (file.mimetype === 'application/pdf') folder = path.join(UPLOAD_ROOT, 'documents');
    else                                           folder = path.join(UPLOAD_ROOT, 'misc');

    createDir(folder);
    cb(null, folder);
  },
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});

const fileFilter = (req, file, cb) => {
  const allowed = [
    'image/jpeg', 'image/png', 'image/gif', 'image/webp',
    'video/mp4', 'video/quicktime', 'video/avi',
    'application/pdf',
  ];
  if (allowed.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`Type de fichier non autorisé: ${file.mimetype}`), false);
  }
};

exports.UPLOAD_ROOT = UPLOAD_ROOT;
exports.uploadImage  = multer({ storage, fileFilter, limits: { fileSize: 10  * 1024 * 1024 } }); // 10MB
exports.uploadVideo  = multer({ storage, fileFilter, limits: { fileSize: 500 * 1024 * 1024 } }); // 500MB
exports.uploadMixed  = multer({ storage, fileFilter, limits: { fileSize: 50  * 1024 * 1024 } }); // 50MB