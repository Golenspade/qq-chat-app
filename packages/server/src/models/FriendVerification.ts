import { runQuery, getQuery, allQuery } from '../database/init'
import { FriendVerificationQuestion } from '@shared/types'

export class FriendVerificationModel {
  // 设置验证问题
  static async setVerificationQuestion(
    userId: number,
    question: string,
    answer: string
  ): Promise<FriendVerificationQuestion> {
    // 先禁用之前的问题
    await runQuery(
      'UPDATE friend_verification_questions SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?',
      [userId]
    )

    // 创建新的验证问题
    const result = await runQuery(
      'INSERT INTO friend_verification_questions (user_id, question, answer) VALUES (?, ?, ?)',
      [userId, question, answer]
    )

    const verificationQuestion = await this.findById(result.id)
    if (!verificationQuestion) {
      throw new Error('创建验证问题失败')
    }

    return verificationQuestion
  }

  // 获取用户的活跃验证问题
  static async getActiveVerificationQuestion(
    userId: number
  ): Promise<FriendVerificationQuestion | null> {
    const row = await getQuery(
      'SELECT * FROM friend_verification_questions WHERE user_id = ? AND is_active = TRUE ORDER BY created_at DESC LIMIT 1',
      [userId]
    )

    if (!row) {
      return null
    }

    return {
      id: row.id,
      userId: row.user_id,
      question: row.question,
      answer: row.answer,
      isActive: row.is_active,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }
  }

  // 验证答案
  static async verifyAnswer(userId: number, answer: string): Promise<boolean> {
    const question = await this.getActiveVerificationQuestion(userId)
    if (!question) {
      return true // 如果没有设置验证问题，直接通过
    }

    return question.answer.toLowerCase().trim() === answer.toLowerCase().trim()
  }

  // 根据ID查找验证问题
  static async findById(id: number): Promise<FriendVerificationQuestion | null> {
    const row = await getQuery('SELECT * FROM friend_verification_questions WHERE id = ?', [id])

    if (!row) {
      return null
    }

    return {
      id: row.id,
      userId: row.user_id,
      question: row.question,
      answer: row.answer,
      isActive: row.is_active,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }
  }

  // 获取用户的所有验证问题历史
  static async getUserVerificationHistory(userId: number): Promise<FriendVerificationQuestion[]> {
    const rows = await allQuery(
      'SELECT * FROM friend_verification_questions WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    )

    return rows.map(row => ({
      id: row.id,
      userId: row.user_id,
      question: row.question,
      answer: row.answer,
      isActive: row.is_active,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }))
  }

  // 删除验证问题
  static async deleteVerificationQuestion(userId: number, questionId: number): Promise<void> {
    await runQuery('DELETE FROM friend_verification_questions WHERE id = ? AND user_id = ?', [
      questionId,
      userId,
    ])
  }

  // 禁用验证问题
  static async disableVerificationQuestion(userId: number): Promise<void> {
    await runQuery(
      'UPDATE friend_verification_questions SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?',
      [userId]
    )
  }
}
