import { PasswordStrength } from '@shared/types'

// 常见弱密码列表
const COMMON_PASSWORDS = [
  'password',
  '123456',
  '123456789',
  'qwerty',
  'abc123',
  'password123',
  '111111',
  '123123',
  'admin',
  'root',
  'user',
  'test',
  'guest',
  '000000',
  '666666',
  '888888',
  '999999',
  '12345678',
  '87654321',
]

// 常见键盘模式
const KEYBOARD_PATTERNS = ['qwerty', 'asdf', 'zxcv', '1234', '4321', 'abcd', 'dcba']

export function validatePasswordStrength(password: string): PasswordStrength {
  const requirements = {
    length: password.length >= 8,
    lowercase: /[a-z]/.test(password),
    uppercase: /[A-Z]/.test(password),
    numbers: /\d/.test(password),
    symbols: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password),
  }

  const feedback: string[] = []
  let score = 0

  // 基础长度检查
  if (password.length < 6) {
    feedback.push('密码长度至少需要6个字符')
    return {
      score: 0,
      level: 'weak',
      feedback,
      requirements,
    }
  }

  if (password.length < 8) {
    feedback.push('建议密码长度至少8个字符')
  } else {
    score += 1
  }

  // 字符类型检查
  const typeCount = Object.values(requirements).filter(Boolean).length - 1 // 排除length

  if (requirements.lowercase) score += 0.5
  if (requirements.uppercase) score += 0.5
  if (requirements.numbers) score += 0.5
  if (requirements.symbols) score += 1

  // 长度加分
  if (password.length >= 12) score += 1
  if (password.length >= 16) score += 0.5

  // 扣分项检查

  // 检查常见密码
  const lowerPassword = password.toLowerCase()
  if (COMMON_PASSWORDS.some(common => lowerPassword.includes(common))) {
    score -= 2
    feedback.push('避免使用常见密码')
  }

  // 检查键盘模式
  if (KEYBOARD_PATTERNS.some(pattern => lowerPassword.includes(pattern))) {
    score -= 1
    feedback.push('避免使用键盘连续字符')
  }

  // 检查重复字符
  if (/(.)\1{2,}/.test(password)) {
    score -= 1
    feedback.push('避免连续重复字符')
  }

  // 检查纯数字
  if (/^\d+$/.test(password)) {
    score -= 1
    feedback.push('避免使用纯数字密码')
  }

  // 检查日期模式
  if (/\d{4}|\d{2}\/\d{2}|\d{2}-\d{2}/.test(password)) {
    score -= 0.5
    feedback.push('避免使用日期作为密码')
  }

  // 确保分数在合理范围内
  score = Math.max(0, Math.min(4, score))

  // 根据分数确定等级
  let level: PasswordStrength['level']
  if (score < 1) {
    level = 'weak'
  } else if (score < 2) {
    level = 'fair'
  } else if (score < 3) {
    level = 'good'
  } else if (score < 4) {
    level = 'strong'
  } else {
    level = 'very-strong'
  }

  // 添加改进建议
  if (!requirements.lowercase) {
    feedback.push('添加小写字母')
  }
  if (!requirements.uppercase) {
    feedback.push('添加大写字母')
  }
  if (!requirements.numbers) {
    feedback.push('添加数字')
  }
  if (!requirements.symbols) {
    feedback.push('添加特殊字符')
  }

  // 如果密码很强，给出正面反馈
  if (level === 'very-strong') {
    feedback.unshift('密码强度很高！')
  } else if (level === 'strong') {
    feedback.unshift('密码强度良好')
  }

  return {
    score,
    level,
    feedback,
    requirements,
  }
}

// 检查密码是否满足最低要求
export function isPasswordAcceptable(password: string): boolean {
  const strength = validatePasswordStrength(password)
  return strength.score >= 2 && strength.requirements.length
}

// 生成密码建议
export function generatePasswordSuggestion(): string {
  const adjectives = ['Quick', 'Bright', 'Happy', 'Swift', 'Smart', 'Cool', 'Warm', 'Fresh']
  const nouns = ['Tiger', 'Eagle', 'River', 'Mountain', 'Ocean', 'Forest', 'Star', 'Moon']
  const symbols = ['!', '@', '#', '$', '%', '&', '*']

  const adjective = adjectives[Math.floor(Math.random() * adjectives.length)]
  const noun = nouns[Math.floor(Math.random() * nouns.length)]
  const number = Math.floor(Math.random() * 100)
  const symbol = symbols[Math.floor(Math.random() * symbols.length)]

  return `${adjective}${noun}${number}${symbol}`
}
