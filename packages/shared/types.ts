// 用户相关类型
export interface User {
  id: number
  username: string
  nickname: string
  email?: string
  emailVerified?: boolean
  avatar?: string
  status: UserStatus
  lastOnlineAt?: string
  createdAt: string
}

export enum UserStatus {
  OFFLINE = 0,
  ONLINE = 1,
  AWAY = 2,
  BUSY = 3,
}

// 消息相关类型
export interface Message {
  id: number
  fromUserId: number
  toUserId?: number
  groupId?: number
  content: string
  messageType: MessageType
  fileUrl?: string
  fileName?: string
  fileSize?: number
  isRead: boolean
  isRecalled?: boolean
  recalledAt?: string
  recalledBy?: number
  replyToId?: number
  forwardFromId?: number
  mentionedUserIds?: number[]
  createdAt: string
  updatedAt?: string
  fromUser?: User
  toUser?: User
  replyToMessage?: Message
  forwardFromMessage?: Message
}

export enum MessageType {
  TEXT = 1,
  IMAGE = 2,
  FILE = 3,
  SYSTEM = 4,
  RECALL = 5,
  FORWARD = 6,
}

// 好友相关类型
export interface Friendship {
  id: number
  userId: number
  friendId: number
  status: FriendshipStatus
  groupName: string
  message?: string
  remark?: string
  verificationQuestion?: string
  verificationAnswer?: string
  createdAt: string
  updatedAt: string
  friend?: User
}

export enum FriendshipStatus {
  PENDING = 0,
  ACCEPTED = 1,
  BLOCKED = 2,
}

// 好友验证问题
export interface FriendVerificationQuestion {
  id: number
  userId: number
  question: string
  answer: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

// 好友推荐
export interface FriendRecommendation {
  id: number
  userId: number
  recommendedUserId: number
  reason?: string
  mutualFriendsCount: number
  score: number
  isDismissed: boolean
  createdAt: string
  recommendedUser?: User
  mutualFriends?: User[]
}

// 用户联系人
export interface UserContact {
  id: number
  userId: number
  contactName: string
  contactPhone?: string
  contactEmail?: string
  contactQq?: string
  isRegistered: boolean
  registeredUserId?: number
  createdAt: string
  registeredUser?: User
}

// 群组相关类型
export interface Group {
  id: number
  name: string
  description?: string
  ownerId: number
  createdAt: string
  members?: GroupMember[]
}

export interface GroupMember {
  id: number
  groupId: number
  userId: number
  role: GroupRole
  joinedAt: string
  user?: User
}

export enum GroupRole {
  MEMBER = 0,
  ADMIN = 1,
  OWNER = 2,
}

// Socket.IO 事件类型
export interface SocketEvents {
  // 客户端发送的事件
  'user:join': (userId: number) => void
  'user:leave': () => void
  'message:send': (data: SendMessageData) => void
  'message:typing': (data: TypingData) => void
  'friend:request': (data: FriendRequestData) => void

  // 服务器发送的事件
  'message:receive': (message: Message) => void
  'user:online': (userId: number) => void
  'user:offline': (userId: number) => void
  'message:typing:start': (data: TypingData) => void
  'message:typing:stop': (data: TypingData) => void
  'friend:request:receive': (friendship: Friendship) => void
  'friend:request:accepted': (friendship: Friendship) => void
}

// API 请求/响应类型
export interface LoginRequest {
  username: string
  password: string
}

export interface LoginResponse {
  user: User
  accessToken: string
  refreshToken: string
  expiresIn: number
  refreshExpiresIn: number
  // 兼容旧版本
  token: string
}

export interface RefreshTokenRequest {
  refreshToken: string
}

export interface TokenStatusResponse {
  userId: number
  username: string
  remainingTime: number
  isExpiringSoon: boolean
  expiresAt: string
}

export interface RegisterRequest {
  username: string
  password: string
  nickname: string
  email?: string
}

export interface ForgotPasswordRequest {
  email: string
}

export interface ResetPasswordRequest {
  token: string
  newPassword: string
}

export interface UploadAvatarRequest {
  file: File
}

export interface SendMessageData {
  toUserId?: number
  groupId?: number
  content: string
  messageType: MessageType
}

export interface TypingData {
  toUserId?: number
  groupId?: number
  isTyping: boolean
}

export interface FriendRequestData {
  friendUsername: string
  message?: string
  groupName?: string
}

// 好友管理相关API类型
export interface SendFriendRequestData {
  friendId: number
  message?: string
  groupName?: string
  verificationAnswer?: string
}

export interface HandleFriendRequestData {
  friendshipId: number
  accept: boolean
  groupName?: string
}

// 好友备注相关
export interface UpdateFriendRemarkData {
  friendId: number
  remark: string
}

// 好友分组相关
export interface UpdateFriendGroupData {
  friendId: number
  groupName: string
}

// 批量操作相关
export interface BatchFriendOperationData {
  friendIds: number[]
  operation: 'delete' | 'move_group' | 'block' | 'unblock'
  groupName?: string
}

// 好友验证问题相关
export interface SetVerificationQuestionData {
  question: string
  answer: string
}

// 好友搜索相关
export interface SearchFriendsData {
  query: string
  searchType: 'username' | 'qq' | 'email' | 'phone'
}

// 联系人导入相关
export interface ImportContactsData {
  contacts: {
    name: string
    phone?: string
    email?: string
    qq?: string
  }[]
}

// 好友推荐相关
export interface DismissRecommendationData {
  recommendationId: number
}

// 密码强度相关
export interface PasswordStrength {
  score: number // 0-4 分数
  level: 'weak' | 'fair' | 'good' | 'strong' | 'very-strong'
  feedback: string[]
  requirements: {
    length: boolean
    lowercase: boolean
    uppercase: boolean
    numbers: boolean
    symbols: boolean
  }
}

// 账户安全相关
export interface LoginAttempt {
  id: number
  userId?: number
  username: string
  ipAddress: string
  userAgent: string
  success: boolean
  failureReason?: string
  createdAt: string
}

export interface SecuritySettings {
  passwordStrengthRequired: boolean
  maxLoginAttempts: number
  lockoutDuration: number // 分钟
  requireEmailVerification: boolean
}

// 邮箱验证相关
export interface EmailVerificationRequest {
  email: string
}

export interface EmailVerificationResponse {
  message: string
  expiresIn: number // 秒
}

export interface VerifyEmailRequest {
  token: string
}

// 群组管理相关
export interface GroupSettings {
  id: number
  groupId: number
  allowMemberInvite: boolean
  requireApprovalToJoin: boolean
  muteAllMembers: boolean
  allowMemberChangeInfo: boolean
  maxMembers: number
  announcement?: string
  announcementUpdatedAt?: string
  announcementUpdatedBy?: number
  createdAt: string
  updatedAt: string
}

export interface UpdateGroupSettingsRequest {
  allowMemberInvite?: boolean
  requireApprovalToJoin?: boolean
  muteAllMembers?: boolean
  allowMemberChangeInfo?: boolean
  maxMembers?: number
}

export interface UpdateGroupInfoRequest {
  name?: string
  description?: string
  avatar?: string
}

export interface UpdateGroupAnnouncementRequest {
  announcement: string
}

export interface TransferOwnershipRequest {
  newOwnerId: number
  reason?: string
}

export interface DismissGroupRequest {
  reason?: string
  notifyMembers?: boolean
}

export interface GroupMemberAction {
  memberId: number
  action: 'promote' | 'demote' | 'mute' | 'unmute' | 'kick'
  reason?: string
  duration?: number // 禁言时长（分钟）
}

export interface GroupJoinRequest {
  id: number
  groupId: number
  userId: number
  message?: string
  status: 'pending' | 'approved' | 'rejected'
  reviewedBy?: number
  reviewedAt?: string
  createdAt: string
}

export interface GroupInvitation {
  id: number
  groupId: number
  inviterId: number
  inviteeId: number
  message?: string
  status: 'pending' | 'accepted' | 'declined' | 'expired'
  expiresAt: string
  createdAt: string
}

// 消息操作相关
export interface SendMessageRequest {
  content: string
  messageType: MessageType
  toUserId?: number
  groupId?: number
  fileUrl?: string
  fileName?: string
  fileSize?: number
  replyToId?: number
  mentionedUserIds?: number[]
}

export interface RecallMessageRequest {
  messageId: number
  reason?: string
}

export interface ForwardMessageRequest {
  messageId: number
  toUserIds?: number[]
  groupIds?: number[]
  content?: string // 转发时的附加内容
}

export interface MessageSearchRequest {
  keyword: string
  sessionType?: 'private' | 'group'
  sessionId?: number
  startDate?: string
  endDate?: string
  messageType?: MessageType
  limit?: number
  offset?: number
}

export interface MessageSearchResult {
  messages: Message[]
  total: number
  hasMore: boolean
}

export interface FileUploadProgress {
  messageId?: number
  fileName: string
  fileSize: number
  uploadedSize: number
  progress: number
  status: 'uploading' | 'completed' | 'failed' | 'cancelled'
  error?: string
}

// 消息相关API类型
export interface SendMessageRequest {
  toUserId?: number
  groupId?: number
  content: string
  messageType?: MessageType
}

export interface GetMessagesRequest {
  withUserId?: number
  groupId?: number
  page?: number
  limit?: number
  before?: string // 消息ID，用于分页
}

export interface MarkAsReadRequest {
  messageIds: number[]
}

// 聊天会话类型
export interface ChatSession {
  id: string // 对于私聊是 "user_${userId}"，对于群聊是 "group_${groupId}"
  type: 'private' | 'group'
  targetId: number // 对方用户ID或群组ID
  target?: User | Group // 对方用户信息或群组信息
  lastMessage?: Message
  unreadCount: number
  lastActiveAt: string
}

// API 响应包装类型
export interface ApiResponse<T = any> {
  success: boolean
  data?: T
  message?: string
  error?: string
}
