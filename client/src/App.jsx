import { useState, useRef } from 'react'
import axios from 'axios'
import './App.css'

const API_URL = 'http://localhost:3001/api'

type User = {
  username: string
  role: string
} | null

type Checkin = {
  id: number
  username: string
  type: string
  remark: string
  photo: string
  created_at: string
}

function App() {
  const [user, setUser] = useState<User>(null)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [checkins, setCheckins] = useState<Checkin[]>([])
  const [checkinType, setCheckinType] = useState('起床')
  const [remark, setRemark] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleLogin = async () => {
    setError('')
    try {
      const res = await axios.post(`${API_URL}/login`, { username, password })
      localStorage.setItem('token', res.data.token)
      localStorage.setItem('user', JSON.stringify({ username: res.data.username, role: res.data.role }))
      setUser({ username: res.data.username, role: res.data.role })
      fetchCheckins(res.data.token)
    } catch (err: any) {
      setError(err.response?.data?.error || '登录失败')
    }
  }

  const fetchCheckins = async (token?: string) => {
    const t = token || localStorage.getItem('token')
    if (!t) return
    try {
      const res = await axios.get(`${API_URL}/checkins`, {
        headers: { Authorization: `Bearer ${t}` }
      })
      setCheckins(res.data)
    } catch (err) {
      console.error(err)
    }
  }

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setPhoto(file)
      const reader = new FileReader()
      reader.onload = () => setPreview(reader.result as string)
      reader.readAsDataURL(file)
    }
  }

  const handleCheckin = async () => {
    const token = localStorage.getItem('token')
    if (!token) return
    
    setLoading(true)
    try {
      const formData = new FormData()
      formData.append('type', checkinType)
      formData.append('remark', remark)
      if (photo) formData.append('photo', photo)
      
      await axios.post(`${API_URL}/checkin`, formData, {
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      })
      
      alert('打卡成功！')
      setRemark('')
      setPhoto(null)
      setPreview(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      fetchCheckins()
    } catch (err: any) {
      alert(err.response?.data?.error || '打卡失败')
    }
    setLoading(false)
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setUser(null)
    setCheckins([])
  }

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr)
    return d.toLocaleString('zh-CN', { 
      month: '2-digit', 
      day: '2-digit', 
      hour: '2-digit', 
      minute: '2-digit' 
    })
  }

  if (!user) {
    return (
      <div className="login-container">
        <div className="login-box">
          <h1>📸 打卡系统</h1>
          <input
            type="text"
            placeholder="用户名"
            value={username}
            onChange={e => setUsername(e.target.value)}
          />
          <input
            type="password"
            placeholder="密码"
            value={password}
            onChange={e => setPassword(e.target.value)}
          />
          {error && <p className="error">{error}</p>}
          <button onClick={handleLogin}>登录</button>
          <div className="hint">
            <p>测试账号：zhangxianrong / 123456</p>
            <p>管理员：admin / admin123</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="app">
      <header>
        <h1>📸 打卡系统</h1>
        <div className="user-info">
          <span>{user.username} ({user.role === 'admin' ? '管理员' : '用户'})</span>
          <button onClick={handleLogout} className="logout-btn">退出</button>
        </div>
      </header>

      <main>
        <section className="checkin-section">
          <h2>✨ 打卡</h2>
          <div className="checkin-form">
            <select value={checkinType} onChange={e => setCheckinType(e.target.value)}>
              <option value="起床">🌅 起床</option>
              <option value="吃饭">🍚 吃饭</option>
              <option value="运动">🏃 运动</option>
              <option value="学习">📚 学习</option>
              <option value="睡觉">🌙 睡觉</option>
              <option value="其他">📝 其他</option>
            </select>
            <input
              type="text"
              placeholder="备注（可选）"
              value={remark}
              onChange={e => setRemark(e.target.value)}
            />
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoChange}
              ref={fileInputRef}
            />
            {preview && (
              <div className="preview">
                <img src={preview} alt="预览" />
              </div>
            )}
            <button onClick={handleCheckin} disabled={loading}>
              {loading ? '提交中...' : '提交打卡'}
            </button>
          </div>
        </section>

        <section className="history-section">
          <h2>📋 打卡记录</h2>
          <button onClick={() => fetchCheckins()} className="refresh-btn">刷新</button>
          <div className="checkin-list">
            {checkins.length === 0 ? (
              <p className="empty">暂无打卡记录</p>
            ) : (
              checkins.map(c => (
                <div key={c.id} className="checkin-card">
                  <div className="checkin-header">
                    <span className="type">{c.type}</span>
                    <span className="time">{formatDate(c.created_at)}</span>
                  </div>
                  <p className="remark">{c.remark || '无备注'}</p>
                  <p className="user">by {c.username}</p>
                  {c.photo && (
                    <img 
                      src={`http://localhost:3001${c.photo}`} 
                      alt="打卡照片" 
                      className="photo"
                    />
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </main>
    </div>
  )
}

export default App
