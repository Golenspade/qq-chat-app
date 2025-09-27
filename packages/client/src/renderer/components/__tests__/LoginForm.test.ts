import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import LoginForm from '../auth/LoginForm.vue'
import { useAuthStore } from '../../stores/auth'

// Mock the auth store
vi.mock('../../stores/auth', () => ({
  useAuthStore: vi.fn(() => ({
    login: vi.fn(),
    isLoading: false,
    error: null,
  })),
}))

describe('LoginForm', () => {
  let wrapper: any
  let mockAuthStore: any

  beforeEach(() => {
    setActivePinia(createPinia())

    mockAuthStore = {
      login: vi.fn(),
      isLoading: false,
      error: null,
    }

    vi.mocked(useAuthStore).mockReturnValue(mockAuthStore)

    wrapper = mount(LoginForm)
  })

  it('renders login form correctly', () => {
    expect(wrapper.find('form').exists()).toBe(true)
    expect(wrapper.find('input[type="text"]').exists()).toBe(true)
    expect(wrapper.find('input[type="password"]').exists()).toBe(true)
    expect(wrapper.find('button[type="submit"]').exists()).toBe(true)
  })

  it('shows validation errors for empty fields', async () => {
    const form = wrapper.find('form')
    await form.trigger('submit.prevent')

    // Should show validation errors
    expect(wrapper.text()).toContain('用户名不能为空')
    expect(wrapper.text()).toContain('密码不能为空')
  })

  it('calls login with correct data when form is valid', async () => {
    const usernameInput = wrapper.find('input[type="text"]')
    const passwordInput = wrapper.find('input[type="password"]')
    const form = wrapper.find('form')

    await usernameInput.setValue('testuser')
    await passwordInput.setValue('password123')
    await form.trigger('submit.prevent')

    expect(mockAuthStore.login).toHaveBeenCalledWith({
      username: 'testuser',
      password: 'password123',
    })
  })

  it('shows loading state when login is in progress', async () => {
    mockAuthStore.isLoading = true

    await wrapper.vm.$nextTick()

    const submitButton = wrapper.find('button[type="submit"]')
    expect(submitButton.attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain('登录中...')
  })

  it('displays error message when login fails', async () => {
    mockAuthStore.error = '用户名或密码错误'

    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('用户名或密码错误')
  })

  it('validates username format', async () => {
    const usernameInput = wrapper.find('input[type="text"]')

    // Test invalid username (too short)
    await usernameInput.setValue('ab')
    await usernameInput.trigger('blur')

    expect(wrapper.text()).toContain('用户名长度必须在3-20个字符之间')
  })

  it('validates password format', async () => {
    const passwordInput = wrapper.find('input[type="password"]')

    // Test invalid password (too short)
    await passwordInput.setValue('123')
    await passwordInput.trigger('blur')

    expect(wrapper.text()).toContain('密码长度必须在6-50个字符之间')
  })

  it('toggles password visibility', async () => {
    const passwordInput = wrapper.find('input[type="password"]')
    const toggleButton = wrapper.find('[data-testid="toggle-password"]')

    expect(passwordInput.attributes('type')).toBe('password')

    await toggleButton.trigger('click')

    expect(passwordInput.attributes('type')).toBe('text')
  })

  it('emits switch-to-register event when register link is clicked', async () => {
    const registerLink = wrapper.find('[data-testid="switch-to-register"]')

    await registerLink.trigger('click')

    expect(wrapper.emitted('switch-to-register')).toBeTruthy()
  })
})
