import { EmailService } from './emailService'
import { UserModel } from '../models/User'

export class EmailVerificationService {
  // 发送验证邮件
  static async sendVerificationEmail(userId: number): Promise<void> {
    const user = await UserModel.findById(userId)
    if (!user || !user.email) {
      throw new Error('用户不存在或未设置邮箱')
    }

    // 检查是否已经验证
    if (await UserModel.isEmailVerified(userId)) {
      throw new Error('邮箱已经验证过了')
    }

    // 生成验证令牌
    const token = await UserModel.generateEmailVerificationToken(userId)

    // 构建验证链接
    const verificationUrl = `${process.env.CLIENT_URL || 'http://localhost:5173'}/verify-email?token=${token}`

    // 邮件内容
    const subject = '验证您的邮箱地址'
    const html = `
      <div style="max-width: 600px; margin: 0 auto; padding: 20px; font-family: Arial, sans-serif;">
        <div style="text-align: center; margin-bottom: 30px;">
          <h1 style="color: #333; margin: 0;">QQ聊天应用</h1>
          <p style="color: #666; margin: 5px 0;">邮箱验证</p>
        </div>
        
        <div style="background: #f8f9fa; padding: 30px; border-radius: 8px; margin-bottom: 30px;">
          <h2 style="color: #333; margin-top: 0;">验证您的邮箱地址</h2>
          <p style="color: #666; line-height: 1.6;">
            您好 <strong>${user.nickname}</strong>，
          </p>
          <p style="color: #666; line-height: 1.6;">
            感谢您注册QQ聊天应用！为了确保您的账户安全，请点击下面的按钮验证您的邮箱地址：
          </p>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${verificationUrl}" 
               style="background: #007bff; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold;">
              验证邮箱
            </a>
          </div>
          
          <p style="color: #666; line-height: 1.6; font-size: 14px;">
            如果按钮无法点击，请复制以下链接到浏览器地址栏：
          </p>
          <p style="color: #007bff; word-break: break-all; font-size: 14px;">
            ${verificationUrl}
          </p>
        </div>
        
        <div style="border-top: 1px solid #eee; padding-top: 20px; color: #999; font-size: 12px;">
          <p><strong>重要提醒：</strong></p>
          <ul style="margin: 10px 0; padding-left: 20px;">
            <li>此验证链接将在24小时后失效</li>
            <li>如果您没有注册QQ聊天应用，请忽略此邮件</li>
            <li>请勿将此链接分享给他人</li>
          </ul>
          
          <p style="margin-top: 20px;">
            如有疑问，请联系我们的客服团队。
          </p>
        </div>
      </div>
    `

    const text = `
      QQ聊天应用 - 邮箱验证
      
      您好 ${user.nickname}，
      
      感谢您注册QQ聊天应用！请访问以下链接验证您的邮箱地址：
      
      ${verificationUrl}
      
      此链接将在24小时后失效。
      
      如果您没有注册QQ聊天应用，请忽略此邮件。
    `

    // 发送邮件
    await EmailService.sendEmail(user.email, subject, text, html)
  }

  // 验证邮箱令牌
  static async verifyEmail(
    token: string
  ): Promise<{ success: boolean; user?: any; message: string }> {
    try {
      const user = await UserModel.verifyEmailToken(token)

      if (!user) {
        return {
          success: false,
          message: '验证链接无效或已过期',
        }
      }

      return {
        success: true,
        user,
        message: '邮箱验证成功！',
      }
    } catch (error) {
      return {
        success: false,
        message: '验证失败，请重试',
      }
    }
  }

  // 重新发送验证邮件
  static async resendVerificationEmail(userId: number): Promise<void> {
    try {
      await UserModel.resendEmailVerification(userId)
      await this.sendVerificationEmail(userId)
    } catch (error) {
      if (error instanceof Error) {
        throw error
      }
      throw new Error('重新发送验证邮件失败')
    }
  }

  // 检查邮箱验证状态
  static async checkVerificationStatus(userId: number): Promise<{
    isVerified: boolean
    email?: string
    canResend: boolean
  }> {
    const user = await UserModel.findById(userId)
    if (!user) {
      throw new Error('用户不存在')
    }

    const isVerified = await UserModel.isEmailVerified(userId)

    return {
      isVerified,
      email: user.email,
      canResend: !isVerified && !!user.email,
    }
  }
}
