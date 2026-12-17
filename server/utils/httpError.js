export function createHttpError(status, code, message, details = []) {
  const error = new Error(message)
  error.statusCode = status
  error.code = code
  error.details = details
  return error
}
