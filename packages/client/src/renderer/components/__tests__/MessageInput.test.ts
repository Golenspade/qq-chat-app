import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import MessageInput from '../chat/MessageInput.vue'

describe('MessageInput', () => {
  let wrapper: any

  beforeEach(() => {
    setActivePinia(createPinia())

    wrapper = mount(MessageInput, {
      props: {
        disabled: false,
      },
    })
  })

  it('renders message input correctly', () => {
    expect(wrapper.find('textarea').exists()).toBe(true)
    expect(wrapper.find('button[type="submit"]').exists()).toBe(true)
  })

  it('emits send-message event when form is submitted with text', async () => {
    const textarea = wrapper.find('textarea')
    const form = wrapper.find('form')

    await textarea.setValue('Hello, world!')
    await form.trigger('submit.prevent')

    expect(wrapper.emitted('send-message')).toBeTruthy()
    expect(wrapper.emitted('send-message')[0]).toEqual([
      {
        content: 'Hello, world!',
        type: 'text',
      },
    ])
  })

  it('does not emit send-message for empty text', async () => {
    const form = wrapper.find('form')

    await form.trigger('submit.prevent')

    expect(wrapper.emitted('send-message')).toBeFalsy()
  })

  it('clears input after sending message', async () => {
    const textarea = wrapper.find('textarea')
    const form = wrapper.find('form')

    await textarea.setValue('Test message')
    await form.trigger('submit.prevent')

    expect(textarea.element.value).toBe('')
  })

  it('handles Enter key to send message', async () => {
    const textarea = wrapper.find('textarea')

    await textarea.setValue('Test message')
    await textarea.trigger('keydown.enter')

    expect(wrapper.emitted('send-message')).toBeTruthy()
  })

  it('handles Shift+Enter to add new line', async () => {
    const textarea = wrapper.find('textarea')

    await textarea.setValue('First line')
    await textarea.trigger('keydown.enter', { shiftKey: true })

    // Should not emit send-message
    expect(wrapper.emitted('send-message')).toBeFalsy()
  })

  it('shows emoji picker when emoji button is clicked', async () => {
    const emojiButton = wrapper.find('[data-testid="emoji-button"]')

    await emojiButton.trigger('click')

    expect(wrapper.find('[data-testid="emoji-picker"]').exists()).toBe(true)
  })

  it('inserts emoji into text when emoji is selected', async () => {
    const textarea = wrapper.find('textarea')
    const emojiButton = wrapper.find('[data-testid="emoji-button"]')

    await textarea.setValue('Hello ')
    await emojiButton.trigger('click')

    // Simulate emoji selection
    await wrapper.vm.insertEmoji('😀')

    expect(textarea.element.value).toBe('Hello 😀')
  })

  it('shows file upload dialog when file button is clicked', async () => {
    const fileButton = wrapper.find('[data-testid="file-button"]')

    await fileButton.trigger('click')

    // Should trigger file input click
    expect(wrapper.find('input[type="file"]').exists()).toBe(true)
  })

  it('handles file selection', async () => {
    const fileInput = wrapper.find('input[type="file"]')

    // Mock file
    const file = new File(['test content'], 'test.txt', { type: 'text/plain' })

    // Mock the files property
    Object.defineProperty(fileInput.element, 'files', {
      value: [file],
      writable: false,
    })

    await fileInput.trigger('change')

    expect(wrapper.emitted('send-file')).toBeTruthy()
    expect(wrapper.emitted('send-file')[0]).toEqual([file])
  })

  it('disables input when disabled prop is true', async () => {
    await wrapper.setProps({ disabled: true })

    const textarea = wrapper.find('textarea')
    const submitButton = wrapper.find('button[type="submit"]')

    expect(textarea.attributes('disabled')).toBeDefined()
    expect(submitButton.attributes('disabled')).toBeDefined()
  })

  it('shows typing indicator when user is typing', async () => {
    const textarea = wrapper.find('textarea')

    await textarea.setValue('T')
    await textarea.trigger('input')

    expect(wrapper.emitted('typing-start')).toBeTruthy()

    // Clear text
    await textarea.setValue('')
    await textarea.trigger('input')

    expect(wrapper.emitted('typing-stop')).toBeTruthy()
  })

  it('auto-resizes textarea based on content', async () => {
    const textarea = wrapper.find('textarea')

    const longText = 'Line 1\nLine 2\nLine 3\nLine 4\nLine 5'
    await textarea.setValue(longText)
    await textarea.trigger('input')

    // Should increase height
    expect(parseInt(textarea.element.style.height)).toBeGreaterThan(40)
  })

  it('limits message length', async () => {
    const textarea = wrapper.find('textarea')
    const maxLength = 1000
    const longText = 'a'.repeat(maxLength + 100)

    await textarea.setValue(longText)
    await textarea.trigger('input')

    expect(textarea.element.value.length).toBeLessThanOrEqual(maxLength)
  })
})
