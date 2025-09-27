import multer from 'multer'
import path from 'path'
import fs from 'fs'
import crypto from 'crypto'
import { getHeapStatistics } from 'v8'

// 上传目录配置
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, '../../uploads')
const AVATAR_DIR = path.join(UPLOAD_DIR, 'avatars')
const FILES_DIR = path.join(UPLOAD_DIR, 'files')

// 确保上传目录存在
const ensureDirectoryExists = (dir: string) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
}

// 初始化上传目录
ensureDirectoryExists(UPLOAD_DIR)
ensureDirectoryExists(AVATAR_DIR)
ensureDirectoryExists(FILES_DIR)

// 文件类型验证
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
const ALLOWED_FILE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'application/pdf',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/zip',
  'application/x-rar-compressed',
]

// 文件大小限制
const MAX_AVATAR_SIZE = 5 * 1024 * 1024 // 5MB
const MAX_FILE_SIZE = 50 * 1024 * 1024 // 50MB

// 生成唯一文件名
const generateFileName = (originalName: string): string => {
  const ext = path.extname(originalName)
  const hash = crypto.randomBytes(16).toString('hex')
  const timestamp = Date.now()
  return `${timestamp}_${hash}${ext}`
}

// 头像上传配置
const avatarStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, AVATAR_DIR)
  },
  filename: (req, file, cb) => {
    const fileName = generateFileName(file.originalname)
    cb(null, fileName)
  },
})

// 文件上传配置
const fileStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, FILES_DIR)
  },
  filename: (req, file, cb) => {
    const fileName = generateFileName(file.originalname)
    cb(null, fileName)
  },
})

// 头像上传中间件
export const uploadAvatar = multer({
  storage: avatarStorage,
  limits: {
    fileSize: MAX_AVATAR_SIZE,
  },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
      cb(null, true)
    } else {
      cb(new Error('只支持 JPEG、PNG、GIF、WebP 格式的图片'))
    }
  },
}).single('avatar')

// 文件上传中间件
export const uploadFile = multer({
  storage: fileStorage,
  limits: {
    fileSize: MAX_FILE_SIZE,
  },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_FILE_TYPES.includes(file.mimetype)) {
      cb(null, true)
    } else {
      cb(new Error('不支持的文件类型'))
    }
  },
}).single('file')

// 文件上传服务类
export class UploadService {
  // 获取文件URL
  static getFileUrl(filename: string, type: 'avatar' | 'file' = 'file'): string {
    const baseUrl = process.env.SERVER_URL || 'http://localhost:3000'
    return `${baseUrl}/uploads/${type}s/${filename}`
  }

  // 删除文件
  static async deleteFile(filename: string, type: 'avatar' | 'file' = 'file'): Promise<boolean> {
    try {
      const dir = type === 'avatar' ? AVATAR_DIR : FILES_DIR
      const filePath = path.join(dir, filename)

      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath)
        console.log(`✅ File deleted: ${filename}`)
        return true
      }

      return false
    } catch (error) {
      console.error('❌ Failed to delete file:', error)
      return false
    }
  }

  // 获取文件信息
  static getFileInfo(
    filename: string,
    type: 'avatar' | 'file' = 'file'
  ): {
    exists: boolean
    size?: number
    path?: string
  } {
    try {
      const dir = type === 'avatar' ? AVATAR_DIR : FILES_DIR
      const filePath = path.join(dir, filename)

      if (fs.existsSync(filePath)) {
        const stats = fs.statSync(filePath)
        return {
          exists: true,
          size: stats.size,
          path: filePath,
        }
      }

      return { exists: false }
    } catch (error) {
      console.error('❌ Failed to get file info:', error)
      return { exists: false }
    }
  }

  // 解析文件内容
  static async parseFileContent(filename: string): Promise<string | null> {
    try {
      const dir = FILES_DIR
      const filePath = path.join(dir, filename)

      if (fs.existsSync(filePath)) {
        const content = await fs.promises.readFile(filePath, 'utf8')
        return content
      }

      return null
    } catch (error) {
      console.error('❌ Failed to parse file content:', error)
      return null
    }
  }

  // 清理过期文件（可以定期调用）
  static async cleanupOldFiles(maxAge: number = 30 * 24 * 60 * 60 * 1000): Promise<void> {
    try {
      const now = Date.now()
      const dirs = [AVATAR_DIR, FILES_DIR]

      for (const dir of dirs) {
        const files = fs.readdirSync(dir)

        for (const file of files) {
          const filePath = path.join(dir, file)
          const stats = fs.statSync(filePath)

          if (now - stats.mtime.getTime() > maxAge) {
            fs.unlinkSync(filePath)
            console.log(`🗑️ Cleaned up old file: ${file}`)
          }
        }
      }
    } catch (error) {
      console.error('❌ Failed to cleanup old files:', error)
    }
  }

  // 验证文件类型
  static isValidImageType(mimetype: string): boolean {
    return ALLOWED_IMAGE_TYPES.includes(mimetype)
  }

  static isValidFileType(mimetype: string): boolean {
    return ALLOWED_FILE_TYPES.includes(mimetype)
  }

  // 格式化文件大小
  static formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes'

    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))

    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  // 获取文件扩展名
  static getFileExtension(filename: string): string {
    return path.extname(filename).toLowerCase()
  }

  // 验证文件名安全性
  static isSafeFilename(filename: string): boolean {
    // 检查是否包含危险字符
    const dangerousChars = /[<>:"/\\|?*\x00-\x1f]/
    return !dangerousChars.test(filename)
  }
}

// 错误处理中间件
export const handleUploadError = (error: any, req: any, res: any, next: any) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        error: '文件大小超出限制',
      })
    }
    if (error.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({
        success: false,
        error: '意外的文件字段',
      })
    }
  }

  if (error.message) {
    return res.status(400).json({
      success: false,
      error: error.message,
    })
  }

  return res.status(500).json({
    success: false,
    error: '文件上传失败',
  })
}
//断点续传
