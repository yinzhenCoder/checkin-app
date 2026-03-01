import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOAD_DIR = path.join(__dirname, 'uploads');
const DATA_FILE = path.join(__dirname, 'data.json');

// 确保目录存在
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// 简单JSON数据库
let data = { users: [], checkins: [] };
if (fs.existsSync(DATA_FILE)) {
  try {
    data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
  } catch (e) {
    data = { users: [], checkins: [] };
  }
}

const saveData = () => {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
};

// 初始化用户
const initUsers = () => {
  if (!data.users.find(u => u.username === 'admin')) {
    data.users.push({ id: 1, username: 'admin', password: 'admin123', role: 'admin' });
  }
  if (!data.users.find(u => u.username === 'zhangxianrong')) {
    data.users.push({ id: 2, username: 'zhangxianrong', password: '123456', role: 'user' });
  }
  saveData();
  console.log('Users initialized');
};
initUsers();

const app = express();
const PORT = 3001;

// 中间件
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(UPLOAD_DIR));

// 文件上传
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

// 登录
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  const user = data.users.find(u => u.username === username && u.password === password);
  
  if (!user) {
    return res.status(401).json({ error: '用户名或密码错误' });
  }
  
  const token = Buffer.from(JSON.stringify({ id: user.id, username: user.username, role: user.role })).toString('base64');
  res.json({ token, username: user.username, role: user.role });
});

// 打卡
app.post('/api/checkin', upload.single('photo'), (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: '未登录' });
  
  try {
    const token = JSON.parse(Buffer.from(authHeader.replace('Bearer ', ''), 'base64').toString());
    const { type, remark } = req.body;
    const photo = req.file ? '/uploads/' + req.file.filename : null;
    
    const newCheckin = {
      id: Date.now(),
      user_id: token.id,
      username: token.username,
      type,
      remark: remark || '',
      photo,
      created_at: new Date().toISOString()
    };
    
    data.checkins.unshift(newCheckin);
    saveData();
    
    res.json({ success: true, id: newCheckin.id });
  } catch (err) {
    res.status(401).json({ error: '登录已过期' });
  }
});

// 获取打卡记录
app.get('/api/checkins', (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: '未登录' });
  
  try {
    const token = JSON.parse(Buffer.from(authHeader.replace('Bearer ', ''), 'base64').toString());
    
    let checkins;
    if (token.role === 'admin') {
      checkins = data.checkins.slice(0, 100);
    } else {
      checkins = data.checkins.filter(c => c.user_id === token.id).slice(0, 50);
    }
    
    res.json(checkins);
  } catch (err) {
    res.status(401).json({ error: '登录已过期' });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server: http://0.0.0.0:${PORT}`);
});
