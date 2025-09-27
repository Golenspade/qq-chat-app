import { Router, Request, Response } from 'express'
import { authenticateToken } from '../middleware/auth'
import { FriendshipModel } from '../models/Friendship'
import { UserModel } from '../models/User'
import { FriendVerificationModel } from '../models/FriendVerification'
import { FriendRecommendationModel } from '../models/FriendRecommendation'
import { UserContactModel } from '../models/UserContact'
import {
  ApiResponse,
  SendFriendRequestData,
  HandleFriendRequestData,
  UpdateFriendRemarkData,
  UpdateFriendGroupData,
  BatchFriendOperationData,
  SetVerificationQuestionData,
  SearchFriendsData,
  ImportContactsData,
  DismissRecommendationData,
  FriendshipStatus,
} from '@shared/types'

const router = Router()

// 获取好友列表
router.get('/', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: '未登录',
      })
    }

    const friends = await FriendshipModel.getFriends(req.user.id)

    res.json({
      success: true,
      data: friends,
    })
  } catch (error) {
    console.error('Get friends error:', error)
    res.status(500).json({
      success: false,
      error: '获取好友列表失败',
    })
  }
})

// 获取待处理的好友请求
router.get('/requests', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: '未登录',
      })
    }

    const requests = await FriendshipModel.getPendingRequests(req.user.id)

    res.json({
      success: true,
      data: requests,
    })
  } catch (error) {
    console.error('Get friend requests error:', error)
    res.status(500).json({
      success: false,
      error: '获取好友请求失败',
    })
  }
})

// 发送好友请求
router.post(
  '/request',
  authenticateToken,
  async (req: Request<{}, ApiResponse, SendFriendRequestData>, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: '未登录',
        })
      }

      const { friendId, message, groupName, verificationAnswer } = req.body

      if (!friendId || typeof friendId !== 'number') {
        return res.status(400).json({
          success: false,
          error: '无效的好友ID',
        })
      }

      if (friendId === req.user.id) {
        return res.status(400).json({
          success: false,
          error: '不能添加自己为好友',
        })
      }

      // 检查目标用户是否存在
      const targetUser = await UserModel.findById(friendId)
      if (!targetUser) {
        return res.status(404).json({
          success: false,
          error: '用户不存在',
        })
      }

      // 检查验证问题
      const verificationQuestion =
        await FriendVerificationModel.getActiveVerificationQuestion(friendId)
      if (verificationQuestion) {
        if (!verificationAnswer) {
          return res.status(400).json({
            success: false,
            error: '该用户设置了验证问题，请回答验证问题',
            data: {
              question: verificationQuestion.question,
            },
          })
        }

        const isAnswerCorrect = await FriendVerificationModel.verifyAnswer(
          friendId,
          verificationAnswer
        )
        if (!isAnswerCorrect) {
          return res.status(400).json({
            success: false,
            error: '验证答案不正确',
          })
        }
      }

      const friendship = await FriendshipModel.sendRequest({
        userId: req.user.id,
        friendId,
        message,
        groupName,
      })

      res.status(201).json({
        success: true,
        data: friendship,
        message: '好友请求发送成功',
      })
    } catch (error) {
      console.error('Send friend request error:', error)
      res.status(400).json({
        success: false,
        error: error instanceof Error ? error.message : '发送好友请求失败',
      })
    }
  }
)

// 处理好友请求（接受/拒绝）
router.post(
  '/request/:id/handle',
  authenticateToken,
  async (req: Request<{ id: string }, ApiResponse, HandleFriendRequestData>, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: '未登录',
        })
      }

      const friendshipId = parseInt(req.params.id)
      const { accept, groupName } = req.body

      if (isNaN(friendshipId)) {
        return res.status(400).json({
          success: false,
          error: '无效的请求ID',
        })
      }

      if (typeof accept !== 'boolean') {
        return res.status(400).json({
          success: false,
          error: '请指定是否接受请求',
        })
      }

      if (accept) {
        const friendship = await FriendshipModel.acceptRequest(friendshipId, req.user.id, groupName)
        res.json({
          success: true,
          data: friendship,
          message: '已接受好友请求',
        })
      } else {
        await FriendshipModel.rejectRequest(friendshipId, req.user.id)
        res.json({
          success: true,
          message: '已拒绝好友请求',
        })
      }
    } catch (error) {
      console.error('Handle friend request error:', error)
      res.status(400).json({
        success: false,
        error: error instanceof Error ? error.message : '处理好友请求失败',
      })
    }
  }
)

// 删除好友
router.delete('/:id', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: '未登录',
      })
    }

    const friendId = parseInt(req.params.id)

    if (isNaN(friendId)) {
      return res.status(400).json({
        success: false,
        error: '无效的好友ID',
      })
    }

    // 检查是否为好友关系
    const areFriends = await FriendshipModel.areFriends(req.user.id, friendId)
    if (!areFriends) {
      return res.status(400).json({
        success: false,
        error: '不是好友关系',
      })
    }

    await FriendshipModel.removeFriend(req.user.id, friendId)

    res.json({
      success: true,
      message: '已删除好友',
    })
  } catch (error) {
    console.error('Remove friend error:', error)
    res.status(500).json({
      success: false,
      error: '删除好友失败',
    })
  }
})

// 更新好友分组
router.patch('/:id/group', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: '未登录',
      })
    }

    const friendId = parseInt(req.params.id)
    const { groupName } = req.body

    if (isNaN(friendId)) {
      return res.status(400).json({
        success: false,
        error: '无效的好友ID',
      })
    }

    if (!groupName || typeof groupName !== 'string' || groupName.trim().length === 0) {
      return res.status(400).json({
        success: false,
        error: '分组名称不能为空',
      })
    }

    // 检查是否为好友关系
    const areFriends = await FriendshipModel.areFriends(req.user.id, friendId)
    if (!areFriends) {
      return res.status(400).json({
        success: false,
        error: '不是好友关系',
      })
    }

    await FriendshipModel.updateGroup(req.user.id, friendId, groupName.trim())

    res.json({
      success: true,
      message: '分组更新成功',
    })
  } catch (error) {
    console.error('Update friend group error:', error)
    res.status(500).json({
      success: false,
      error: '更新分组失败',
    })
  }
})

// 获取好友分组列表
router.get('/groups', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: '未登录',
      })
    }

    const groups = await FriendshipModel.getFriendGroups(req.user.id)

    res.json({
      success: true,
      data: groups,
    })
  } catch (error) {
    console.error('Get friend groups error:', error)
    res.status(500).json({
      success: false,
      error: '获取分组列表失败',
    })
  }
})

// 更新好友备注
router.put('/remark', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: '未登录',
      })
    }

    const { friendId, remark }: UpdateFriendRemarkData = req.body

    if (!friendId || remark === undefined) {
      return res.status(400).json({
        success: false,
        error: '好友ID和备注是必填项',
      })
    }

    // 检查是否为好友
    const areFriends = await FriendshipModel.areFriends(req.user.id, friendId)
    if (!areFriends) {
      return res.status(400).json({
        success: false,
        error: '对方不是您的好友',
      })
    }

    await FriendshipModel.updateRemark(req.user.id, friendId, remark)

    res.json({
      success: true,
      message: '备注更新成功',
    })
  } catch (error) {
    console.error('Update friend remark error:', error)
    res.status(500).json({
      success: false,
      error: '更新备注失败',
    })
  }
})

// 更新好友分组
router.put('/group', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: '未登录',
      })
    }

    const { friendId, groupName }: UpdateFriendGroupData = req.body

    if (!friendId || !groupName) {
      return res.status(400).json({
        success: false,
        error: '好友ID和分组名是必填项',
      })
    }

    // 检查是否为好友
    const areFriends = await FriendshipModel.areFriends(req.user.id, friendId)
    if (!areFriends) {
      return res.status(400).json({
        success: false,
        error: '对方不是您的好友',
      })
    }

    await FriendshipModel.updateGroup(req.user.id, friendId, groupName)

    res.json({
      success: true,
      message: '分组更新成功',
    })
  } catch (error) {
    console.error('Update friend group error:', error)
    res.status(500).json({
      success: false,
      error: '更新分组失败',
    })
  }
})

// 拉黑好友
router.post(
  '/block/:friendId',
  authenticateToken,
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: '未登录',
        })
      }

      const friendId = parseInt(req.params.friendId)
      if (!friendId) {
        return res.status(400).json({
          success: false,
          error: '无效的好友ID',
        })
      }

      await FriendshipModel.blockFriend(req.user.id, friendId)

      res.json({
        success: true,
        message: '已拉黑该用户',
      })
    } catch (error) {
      console.error('Block friend error:', error)
      res.status(500).json({
        success: false,
        error: '拉黑失败',
      })
    }
  }
)

// 解除拉黑
router.post(
  '/unblock/:friendId',
  authenticateToken,
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: '未登录',
        })
      }

      const friendId = parseInt(req.params.friendId)
      if (!friendId) {
        return res.status(400).json({
          success: false,
          error: '无效的好友ID',
        })
      }

      await FriendshipModel.unblockFriend(req.user.id, friendId)

      res.json({
        success: true,
        message: '已解除拉黑',
      })
    } catch (error) {
      console.error('Unblock friend error:', error)
      res.status(500).json({
        success: false,
        error: '解除拉黑失败',
      })
    }
  }
)

// 获取黑名单
router.get('/blocked', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: '未登录',
      })
    }

    const blockedUsers = await FriendshipModel.getBlockedUsers(req.user.id)

    res.json({
      success: true,
      data: blockedUsers,
    })
  } catch (error) {
    console.error('Get blocked users error:', error)
    res.status(500).json({
      success: false,
      error: '获取黑名单失败',
    })
  }
})

// 批量操作好友
router.post('/batch', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: '未登录',
      })
    }

    const { friendIds, operation, groupName }: BatchFriendOperationData = req.body

    if (!friendIds || !Array.isArray(friendIds) || friendIds.length === 0) {
      return res.status(400).json({
        success: false,
        error: '请选择要操作的好友',
      })
    }

    if (!operation) {
      return res.status(400).json({
        success: false,
        error: '请指定操作类型',
      })
    }

    switch (operation) {
      case 'delete':
        await FriendshipModel.batchRemoveFriends(req.user.id, friendIds)
        break
      case 'move_group':
        if (!groupName) {
          return res.status(400).json({
            success: false,
            error: '移动分组需要指定分组名',
          })
        }
        await FriendshipModel.batchMoveToGroup(req.user.id, friendIds, groupName)
        break
      case 'block':
        await FriendshipModel.batchBlockFriends(req.user.id, friendIds)
        break
      default:
        return res.status(400).json({
          success: false,
          error: '不支持的操作类型',
        })
    }

    res.json({
      success: true,
      message: '批量操作成功',
    })
  } catch (error) {
    console.error('Batch friend operation error:', error)
    res.status(500).json({
      success: false,
      error: '批量操作失败',
    })
  }
})

// 设置好友验证问题
router.post(
  '/verification',
  authenticateToken,
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: '未登录',
        })
      }

      const { question, answer }: SetVerificationQuestionData = req.body

      if (!question || !answer) {
        return res.status(400).json({
          success: false,
          error: '问题和答案都是必填项',
        })
      }

      const verificationQuestion = await FriendVerificationModel.setVerificationQuestion(
        req.user.id,
        question,
        answer
      )

      res.json({
        success: true,
        data: verificationQuestion,
        message: '验证问题设置成功',
      })
    } catch (error) {
      console.error('Set verification question error:', error)
      res.status(500).json({
        success: false,
        error: '设置验证问题失败',
      })
    }
  }
)

// 获取好友验证问题
router.get(
  '/verification/:userId',
  authenticateToken,
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      const userId = parseInt(req.params.userId)
      if (!userId) {
        return res.status(400).json({
          success: false,
          error: '无效的用户ID',
        })
      }

      const verificationQuestion =
        await FriendVerificationModel.getActiveVerificationQuestion(userId)

      res.json({
        success: true,
        data: verificationQuestion,
      })
    } catch (error) {
      console.error('Get verification question error:', error)
      res.status(500).json({
        success: false,
        error: '获取验证问题失败',
      })
    }
  }
)

// 禁用验证问题
router.delete(
  '/verification',
  authenticateToken,
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: '未登录',
        })
      }

      await FriendVerificationModel.disableVerificationQuestion(req.user.id)

      res.json({
        success: true,
        message: '验证问题已禁用',
      })
    } catch (error) {
      console.error('Disable verification question error:', error)
      res.status(500).json({
        success: false,
        error: '禁用验证问题失败',
      })
    }
  }
)

// 获取好友推荐
router.get(
  '/recommendations',
  authenticateToken,
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: '未登录',
        })
      }

      // 生成推荐
      await FriendRecommendationModel.generateRecommendations(req.user.id)

      // 获取推荐列表
      const recommendations = await FriendRecommendationModel.getRecommendations(req.user.id)

      res.json({
        success: true,
        data: recommendations,
      })
    } catch (error) {
      console.error('Get friend recommendations error:', error)
      res.status(500).json({
        success: false,
        error: '获取好友推荐失败',
      })
    }
  }
)

// 忽略好友推荐
router.post(
  '/recommendations/dismiss',
  authenticateToken,
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: '未登录',
        })
      }

      const { recommendationId }: DismissRecommendationData = req.body

      if (!recommendationId) {
        return res.status(400).json({
          success: false,
          error: '推荐ID是必填项',
        })
      }

      await FriendRecommendationModel.dismissRecommendation(req.user.id, recommendationId)

      res.json({
        success: true,
        message: '已忽略该推荐',
      })
    } catch (error) {
      console.error('Dismiss recommendation error:', error)
      res.status(500).json({
        success: false,
        error: '忽略推荐失败',
      })
    }
  }
)

// 搜索用户
router.post('/search', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    const { query, searchType }: SearchFriendsData = req.body

    if (!query || !searchType) {
      return res.status(400).json({
        success: false,
        error: '搜索关键词和搜索类型是必填项',
      })
    }

    const users = await UserContactModel.searchUsers(query, searchType)

    res.json({
      success: true,
      data: users,
    })
  } catch (error) {
    console.error('Search users error:', error)
    res.status(500).json({
      success: false,
      error: '搜索用户失败',
    })
  }
})

// 导入联系人
router.post(
  '/contacts/import',
  authenticateToken,
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: '未登录',
        })
      }

      const { contacts }: ImportContactsData = req.body

      if (!contacts || !Array.isArray(contacts) || contacts.length === 0) {
        return res.status(400).json({
          success: false,
          error: '请提供要导入的联系人列表',
        })
      }

      const importedContacts = await UserContactModel.importContacts(req.user.id, contacts)

      res.json({
        success: true,
        data: importedContacts,
        message: `成功导入 ${importedContacts.length} 个联系人`,
      })
    } catch (error) {
      console.error('Import contacts error:', error)
      res.status(500).json({
        success: false,
        error: '导入联系人失败',
      })
    }
  }
)

// 获取联系人列表
router.get('/contacts', authenticateToken, async (req: Request, res: Response<ApiResponse>) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: '未登录',
      })
    }

    const contacts = await UserContactModel.getUserContacts(req.user.id)

    res.json({
      success: true,
      data: contacts,
    })
  } catch (error) {
    console.error('Get contacts error:', error)
    res.status(500).json({
      success: false,
      error: '获取联系人失败',
    })
  }
})

// 获取已注册的联系人
router.get(
  '/contacts/registered',
  authenticateToken,
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: '未登录',
        })
      }

      const registeredContacts = await UserContactModel.getRegisteredContacts(req.user.id)

      res.json({
        success: true,
        data: registeredContacts,
      })
    } catch (error) {
      console.error('Get registered contacts error:', error)
      res.status(500).json({
        success: false,
        error: '获取已注册联系人失败',
      })
    }
  }
)

export default router
