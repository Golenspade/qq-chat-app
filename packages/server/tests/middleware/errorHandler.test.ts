import { Request, Response, NextFunction } from 'express'
import {
  errorHandler,
  ValidationError,
  NotFoundError,
  UnauthorizedError,
  ForbiddenError,
  ConflictError,
  InternalServerError,
  asyncHandler,
} from '../../src/middleware/errorHandler'

describe('Error Handler Middleware', () => {
  let mockRequest: Partial<Request>
  let mockResponse: Partial<Response>
  let mockNext: NextFunction

  beforeEach(() => {
    mockRequest = {
      url: '/test',
      method: 'GET',
      body: {},
      params: {},
      query: {},
    }

    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    }

    mockNext = jest.fn()

    // Mock console.error
    jest.spyOn(console, 'error').mockImplementation()
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('Error Classes', () => {
    it('should create ValidationError with correct properties', () => {
      const error = new ValidationError('Invalid input')
      expect(error.statusCode).toBe(400)
      expect(error.code).toBe('VALIDATION_ERROR')
      expect(error.message).toBe('Invalid input')
    })

    it('should create NotFoundError with correct properties', () => {
      const error = new NotFoundError('Resource not found')
      expect(error.statusCode).toBe(404)
      expect(error.code).toBe('NOT_FOUND')
      expect(error.message).toBe('Resource not found')
    })

    it('should create UnauthorizedError with correct properties', () => {
      const error = new UnauthorizedError('Access denied')
      expect(error.statusCode).toBe(401)
      expect(error.code).toBe('UNAUTHORIZED')
      expect(error.message).toBe('Access denied')
    })

    it('should create ForbiddenError with correct properties', () => {
      const error = new ForbiddenError('Forbidden access')
      expect(error.statusCode).toBe(403)
      expect(error.code).toBe('FORBIDDEN')
      expect(error.message).toBe('Forbidden access')
    })

    it('should create ConflictError with correct properties', () => {
      const error = new ConflictError('Resource conflict')
      expect(error.statusCode).toBe(409)
      expect(error.code).toBe('CONFLICT')
      expect(error.message).toBe('Resource conflict')
    })

    it('should create InternalServerError with correct properties', () => {
      const error = new InternalServerError('Server error')
      expect(error.statusCode).toBe(500)
      expect(error.code).toBe('INTERNAL_SERVER_ERROR')
      expect(error.message).toBe('Server error')
    })
  })

  describe('errorHandler', () => {
    it('should handle ValidationError correctly', () => {
      const error = new ValidationError('Invalid data')

      errorHandler(error, mockRequest as Request, mockResponse as Response, mockNext)

      expect(mockResponse.status).toHaveBeenCalledWith(400)
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'Invalid data',
        code: 'VALIDATION_ERROR',
      })
    })

    it('should handle unknown errors with 500 status', () => {
      const error = new Error('Unknown error')

      errorHandler(error, mockRequest as Request, mockResponse as Response, mockNext)

      expect(mockResponse.status).toHaveBeenCalledWith(500)
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        message: 'Unknown error',
        code: 'UNKNOWN_ERROR',
      })
    })

    it('should log error details', () => {
      const error = new ValidationError('Test error')

      errorHandler(error, mockRequest as Request, mockResponse as Response, mockNext)

      expect(console.error).toHaveBeenCalledWith(
        'Error occurred:',
        expect.objectContaining({
          message: 'Test error',
          url: '/test',
          method: 'GET',
        })
      )
    })
  })

  describe('asyncHandler', () => {
    it('should handle successful async operations', async () => {
      const asyncFn = jest.fn().mockResolvedValue('success')
      const wrappedFn = asyncHandler(asyncFn)

      await wrappedFn(mockRequest as Request, mockResponse as Response, mockNext)

      expect(asyncFn).toHaveBeenCalledWith(mockRequest, mockResponse, mockNext)
      expect(mockNext).not.toHaveBeenCalled()
    })

    it('should catch and forward async errors', async () => {
      const error = new Error('Async error')
      const asyncFn = jest.fn().mockRejectedValue(error)
      const wrappedFn = asyncHandler(asyncFn)

      await wrappedFn(mockRequest as Request, mockResponse as Response, mockNext)

      expect(mockNext).toHaveBeenCalledWith(error)
    })
  })
})
