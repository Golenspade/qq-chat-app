<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between">
      <h3 class="text-lg font-medium text-gray-900">好友推荐</h3>
      <Button variant="outline" size="sm" @click="refreshRecommendations" :disabled="isLoading">
        <RefreshCw class="w-4 h-4 mr-2" :class="{ 'animate-spin': isLoading }" />
        刷新
      </Button>
    </div>

    <div v-if="isLoading && recommendations.length === 0" class="space-y-3">
      <div v-for="i in 3" :key="i" class="animate-pulse">
        <div class="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
          <div class="w-12 h-12 bg-gray-300 rounded-full"></div>
          <div class="flex-1 space-y-2">
            <div class="h-4 bg-gray-300 rounded w-1/3"></div>
            <div class="h-3 bg-gray-300 rounded w-1/2"></div>
          </div>
          <div class="w-16 h-8 bg-gray-300 rounded"></div>
        </div>
      </div>
    </div>

    <div v-else-if="recommendations.length === 0" class="text-center py-8">
      <Users class="w-12 h-12 text-gray-400 mx-auto mb-3" />
      <p class="text-gray-500">暂无好友推荐</p>
      <p class="text-sm text-gray-400 mt-1">系统会根据您的好友关系推荐可能认识的人</p>
    </div>

    <div v-else class="space-y-3">
      <div
        v-for="recommendation in recommendations"
        :key="recommendation.id"
        class="flex items-center space-x-3 p-3 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
      >
        <!-- 头像 -->
        <Avatar
          :src="recommendation.recommendedUser?.avatar"
          :name="recommendation.recommendedUser?.nickname"
          size="lg"
          :status="recommendation.recommendedUser?.status"
          show-status
        />

        <!-- 用户信息 -->
        <div class="flex-1 min-w-0">
          <div class="flex items-center space-x-2">
            <h4 class="font-medium text-gray-900 truncate">
              {{ recommendation.recommendedUser?.nickname }}
            </h4>
            <span class="text-sm text-gray-500">
              @{{ recommendation.recommendedUser?.username }}
            </span>
          </div>

          <p class="text-sm text-gray-600 mt-1">
            {{ recommendation.reason }}
            <span v-if="recommendation.mutualFriendsCount > 0" class="text-blue-600">
              ({{ recommendation.mutualFriendsCount }}个共同好友)
            </span>
          </p>

          <!-- 共同好友列表 -->
          <div
            v-if="recommendation.mutualFriends && recommendation.mutualFriends.length > 0"
            class="mt-2"
          >
            <div class="flex items-center space-x-1">
              <span class="text-xs text-gray-500">共同好友:</span>
              <div class="flex -space-x-1">
                <Avatar
                  v-for="friend in recommendation.mutualFriends.slice(0, 3)"
                  :key="friend.id"
                  :src="friend.avatar"
                  :name="friend.nickname"
                  size="xs"
                  class="border border-white"
                />
              </div>
              <span v-if="recommendation.mutualFriends.length > 3" class="text-xs text-gray-500">
                等{{ recommendation.mutualFriends.length }}人
              </span>
            </div>
          </div>
        </div>

        <!-- 操作按钮 -->
        <div class="flex space-x-2">
          <Button size="sm" @click="sendFriendRequest(recommendation)" :disabled="isLoading">
            <UserPlus class="w-4 h-4 mr-1" />
            添加
          </Button>
          <Button
            variant="outline"
            size="sm"
            @click="dismissRecommendation(recommendation)"
            :disabled="isLoading"
          >
            <X class="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>

    <!-- 错误提示 -->
    <div v-if="error" class="bg-red-50 border border-red-200 rounded-md p-3">
      <p class="text-sm text-red-600">{{ error }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { api } from '@/utils/api'
import { socketService } from '@/utils/socket'
import { FriendRecommendation } from '@shared/types'
import Avatar from '@/components/ui/Avatar.vue'
import Button from '@/components/ui/Button.vue'
import { RefreshCw, Users, UserPlus, X } from 'lucide-vue-next'

const recommendations = ref<FriendRecommendation[]>([])
const isLoading = ref(false)
const error = ref<string | null>(null)

// 加载推荐列表
const loadRecommendations = async () => {
  try {
    isLoading.value = true
    error.value = null

    const response = await api.get('/friends/recommendations')

    if (response.success) {
      recommendations.value = response.data || []
    } else {
      error.value = response.error || '加载推荐失败'
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '加载推荐失败'
  } finally {
    isLoading.value = false
  }
}

// 刷新推荐
const refreshRecommendations = () => {
  loadRecommendations()
}

// 发送好友申请
const sendFriendRequest = async (recommendation: FriendRecommendation) => {
  if (!recommendation.recommendedUser) return

  try {
    const response = await api.post('/friends/request', {
      friendId: recommendation.recommendedUser.id,
      message: `通过好友推荐添加您为好友`,
    })

    if (response.success) {
      // 通知Socket服务
      socketService.sendFriendRequest(recommendation.recommendedUser.id, '通过好友推荐添加您为好友')

      // 从推荐列表中移除
      recommendations.value = recommendations.value.filter(r => r.id !== recommendation.id)
    } else {
      error.value = response.error || '发送好友申请失败'
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '发送好友申请失败'
  }
}

// 忽略推荐
const dismissRecommendation = async (recommendation: FriendRecommendation) => {
  try {
    const response = await api.post('/friends/recommendations/dismiss', {
      recommendationId: recommendation.id,
    })

    if (response.success) {
      // 从推荐列表中移除
      recommendations.value = recommendations.value.filter(r => r.id !== recommendation.id)
    } else {
      error.value = response.error || '忽略推荐失败'
    }
  } catch (err) {
    error.value = err instanceof Error ? err.message : '忽略推荐失败'
  }
}

onMounted(() => {
  loadRecommendations()
})
</script>
