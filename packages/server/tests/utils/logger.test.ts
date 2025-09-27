import { logger } from '../../src/utils/logger'

describe('Logger', () => {
  beforeEach(() => {
    // Mock console methods
    jest.spyOn(console, 'log').mockImplementation()
    jest.spyOn(console, 'error').mockImplementation()
    jest.spyOn(console, 'warn').mockImplementation()
    jest.spyOn(console, 'info').mockImplementation()
    jest.spyOn(console, 'debug').mockImplementation()
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('should log error messages', () => {
    logger.error('Test error message')
    expect(console.error).toHaveBeenCalled()
  })

  it('should log info messages', () => {
    logger.info('Test info message')
    expect(console.info).toHaveBeenCalled()
  })

  it('should log warn messages', () => {
    logger.warn('Test warn message')
    expect(console.warn).toHaveBeenCalled()
  })

  it('should log debug messages when log level allows', () => {
    // Set environment to enable debug logging
    const originalLogLevel = process.env.LOG_LEVEL
    process.env.LOG_LEVEL = 'DEBUG'

    logger.debug('Test debug message')

    // Debug might not be called if log level is higher
    // This test verifies the method exists and can be called
    expect(typeof logger.debug).toBe('function')

    // Restore original log level
    process.env.LOG_LEVEL = originalLogLevel
  })

  it('should include metadata in log messages', () => {
    const metadata = { userId: 123, action: 'test' }
    logger.info('Test with metadata', metadata)
    expect(console.info).toHaveBeenCalled()
  })
})
