import nodemailer from 'nodemailer'

// 邮件配置
const EMAIL_CONFIG = {
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: false, // true for 465, false for other ports
  auth: {
    user: process.env.SMTP_USER || 'your-email@gmail.com',
    pass: process.env.SMTP_PASS || 'your-app-password',
  },
}

// 创建邮件传输器
const transporter = nodemailer.createTransport(EMAIL_CONFIG)

export class EmailService {
  // 发送密码重置邮件
  static async sendPasswordResetEmail(email: string, token: string): Promise<boolean> {
    try {
      // 在开发环境下，只记录日志而不实际发送邮件
      if (process.env.NODE_ENV !== 'production') {
        const resetUrl = `${process.env.CLIENT_URL || 'http://localhost:5173'}/reset-password?token=${token}`
        console.log(`📧 [DEV] Password reset email for ${email}`)
        console.log(`🔗 Reset URL: ${resetUrl}`)
        return true
      }

      const resetUrl = `${process.env.CLIENT_URL || 'http://localhost:5173'}/reset-password?token=${token}`

      const mailOptions = {
        from: `"QQ聊天应用" <${EMAIL_CONFIG.auth.user}>`,
        to: email,
        subject: '密码重置请求',
        html: `
          <div style="max-width: 600px; margin: 0 auto; padding: 20px; font-family: Arial, sans-serif;">
            <div style="text-align: center; margin-bottom: 30px;">
              <h1 style="color: #1976d2;">QQ聊天应用</h1>
            </div>

            <div style="background: #f5f5f5; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
              <h2 style="color: #333; margin-top: 0;">密码重置请求</h2>
              <p style="color: #666; line-height: 1.6;">
                您好！我们收到了您的密码重置请求。如果这不是您本人的操作，请忽略此邮件。
              </p>
              <p style="color: #666; line-height: 1.6;">
                要重置您的密码，请点击下面的按钮：
              </p>
            </div>

            <div style="text-align: center; margin: 30px 0;">
              <a href="${resetUrl}"
                 style="background: #1976d2; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold;">
                重置密码
              </a>
            </div>

            <div style="background: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 5px; margin: 20px 0;">
              <p style="margin: 0; color: #856404; font-size: 14px;">
                <strong>安全提示：</strong>此链接将在1小时后失效。如果按钮无法点击，请复制以下链接到浏览器地址栏：
              </p>
              <p style="margin: 10px 0 0 0; word-break: break-all; color: #856404; font-size: 12px;">
                ${resetUrl}
              </p>
            </div>

            <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee;">
              <p style="color: #999; font-size: 12px; margin: 0;">
                此邮件由系统自动发送，请勿回复。<br>
                如有疑问，请联系客服。
              </p>
            </div>
          </div>
        `,
      }

      await transporter.sendMail(mailOptions)
      console.log(`✅ Password reset email sent to ${email}`)
      return true
    } catch (error) {
      console.error('❌ Failed to send password reset email:', error)
      return false
    }
  }

  // 发送欢迎邮件
  static async sendWelcomeEmail(email: string, username: string): Promise<boolean> {
    try {
      const mailOptions = {
        from: `"QQ聊天应用" <${EMAIL_CONFIG.auth.user}>`,
        to: email,
        subject: '欢迎加入QQ聊天应用！',
        html: `
          <div style="max-width: 600px; margin: 0 auto; padding: 20px; font-family: Arial, sans-serif;">
            <div style="text-align: center; margin-bottom: 30px;">
              <h1 style="color: #1976d2;">QQ聊天应用</h1>
            </div>
            
            <div style="background: #f5f5f5; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
              <h2 style="color: #333; margin-top: 0;">欢迎，${username}！</h2>
              <p style="color: #666; line-height: 1.6;">
                感谢您注册QQ聊天应用！您的账户已成功创建。
              </p>
              <p style="color: #666; line-height: 1.6;">
                现在您可以：
              </p>
              <ul style="color: #666; line-height: 1.6;">
                <li>添加好友并开始聊天</li>
                <li>创建或加入群组</li>
                <li>发送文字、图片和文件</li>
                <li>自定义您的个人资料</li>
              </ul>
            </div>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${process.env.CLIENT_URL || 'http://localhost:5173'}" 
                 style="background: #1976d2; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold;">
                开始使用
              </a>
            </div>
            
            <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee;">
              <p style="color: #999; font-size: 12px; margin: 0;">
                此邮件由系统自动发送，请勿回复。<br>
                如有疑问，请联系客服。
              </p>
            </div>
          </div>
        `,
      }

      await transporter.sendMail(mailOptions)
      console.log(`✅ Welcome email sent to ${email}`)
      return true
    } catch (error) {
      console.error('❌ Failed to send welcome email:', error)
      return false
    }
  }

  // 通用邮件发送方法
  static async sendEmail(
    to: string,
    subject: string,
    text: string,
    html?: string
  ): Promise<boolean> {
    try {
      // 在开发环境中，如果没有配置SMTP，只打印邮件内容
      if (!process.env.SMTP_USER || process.env.SMTP_USER === 'your-email@gmail.com') {
        console.log('📧 [开发模式] 邮件发送模拟:')
        console.log(`   收件人: ${to}`)
        console.log(`   主题: ${subject}`)
        console.log(`   内容: ${text}`)
        if (html) {
          console.log(`   HTML内容长度: ${html.length} 字符`)
        }
        return true
      }

      const mailOptions = {
        from: `"QQ聊天应用" <${process.env.SMTP_USER}>`,
        to,
        subject,
        text,
        html,
      }

      const info = await transporter.sendMail(mailOptions)
      console.log('✅ Email sent successfully:', info.messageId)
      return true
    } catch (error) {
      console.error('❌ Email sending failed:', error)
      return false
    }
  }

  // 验证邮件配置
  static async verifyConnection(): Promise<boolean> {
    try {
      await transporter.verify()
      console.log('✅ Email service is ready')
      return true
    } catch (error) {
      console.error('❌ Email service configuration error:', error)
      return false
    }
  }
}
