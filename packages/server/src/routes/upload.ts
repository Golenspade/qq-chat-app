import { Router, Request, Response } from 'express'
import { authenticateToken } from '../middleware/auth'
import { UserModel } from '../models/User'
import {
  uploadAvatar,
  uploadFile,
  handleUploadError,
  UploadService,
} from '../services/uploadService'
import { ApiResponse } from '@shared/types'
import path from 'path'

const router = Router()

// 头像上传
router.post('/avatar', authenticateToken, (req: Request, res: Response<ApiResponse>, next) => {
  uploadAvatar(req, res, async error => {
    if (error) {
      return handleUploadError(error, req, res, next)
    }

    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: '未登录',
        })
      }

      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: '请选择要上传的头像文件',
        })
      }

      // 生成头像URL
      const avatarUrl = UploadService.getFileUrl(req.file.filename, 'avatar')

      // 更新用户头像
      const updatedUser = await UserModel.update(req.user.id, {
        avatar: avatarUrl,
      })

      if (!updatedUser) {
        // 如果更新失败，删除已上传的文件
        await UploadService.deleteFile(req.file.filename, 'avatar')
        return res.status(500).json({
          success: false,
          error: '更新用户头像失败',
        })
      }

      res.json({
        success: true,
        data: {
          avatarUrl,
          user: updatedUser,
        },
        message: '头像上传成功',
      })
    } catch (err) {
      console.error('Avatar upload error:', err)

      // 删除已上传的文件
      if (req.file) {
        await UploadService.deleteFile(req.file.filename, 'avatar')
      }

      res.status(500).json({
        success: false,
        error: '头像上传失败',
      })
    }
  })
})

// 文件上传
router.post('/file', authenticateToken, (req: Request, res: Response<ApiResponse>, next) => {
  uploadFile(req, res, async error => {
    if (error) {
      return handleUploadError(error, req, res, next)
    }

    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: '未登录',
        })
      }

      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: '请选择要上传的文件',
        })
      }

      // 生成文件URL
      const fileUrl = UploadService.getFileUrl(req.file.filename, 'file')

      res.json({
        success: true,
        data: {
          filename: req.file.filename,
          originalName: req.file.originalname,
          fileUrl,
          size: req.file.size,
          mimetype: req.file.mimetype,
          formattedSize: UploadService.formatFileSize(req.file.size),
        },
        message: '文件上传成功',
      })
    } catch (err) {
      console.error('File upload error:', err)

      // 删除已上传的文件
      if (req.file) {
        await UploadService.deleteFile(req.file.filename, 'file')
      }

      res.status(500).json({
        success: false,
        error: '文件上传失败',
      })
    }
  })
})

// 删除文件
router.delete(
  '/file/:filename',
  authenticateToken,
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: '未登录',
        })
      }

      const { filename } = req.params
      const { type = 'file' } = req.query

      if (!filename) {
        return res.status(400).json({
          success: false,
          error: '文件名不能为空',
        })
      }

      // 验证文件名安全性
      if (!UploadService.isSafeFilename(filename)) {
        return res.status(400).json({
          success: false,
          error: '无效的文件名',
        })
      }

      const fileType = type === 'avatar' ? 'avatar' : 'file'
      const deleted = await UploadService.deleteFile(filename, fileType)

      if (!deleted) {
        return res.status(404).json({
          success: false,
          error: '文件不存在',
        })
      }

      res.json({
        success: true,
        message: '文件删除成功',
      })
    } catch (error) {
      console.error('Delete file error:', error)
      res.status(500).json({
        success: false,
        error: '删除文件失败',
      })
    }
  }
)

// 获取文件信息
router.get(
  '/file/:filename/info',
  authenticateToken,
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      const { filename } = req.params
      const { type = 'file' } = req.query

      if (!filename) {
        return res.status(400).json({
          success: false,
          error: '文件名不能为空',
        })
      }

      // 验证文件名安全性
      if (!UploadService.isSafeFilename(filename)) {
        return res.status(400).json({
          success: false,
          error: '无效的文件名',
        })
      }

      const fileType = type === 'avatar' ? 'avatar' : 'file'
      const fileInfo = UploadService.getFileInfo(filename, fileType)

      if (!fileInfo.exists) {
        return res.status(404).json({
          success: false,
          error: '文件不存在',
        })
      }

      res.json({
        success: true,
        data: {
          filename,
          size: fileInfo.size,
          formattedSize: fileInfo.size ? UploadService.formatFileSize(fileInfo.size) : undefined,
          url: UploadService.getFileUrl(filename, fileType),
        },
      })
    } catch (error) {
      console.error('Get file info error:', error)
      res.status(500).json({
        success: false,
        error: '获取文件信息失败',
      })
    }
  }
)

export default router
