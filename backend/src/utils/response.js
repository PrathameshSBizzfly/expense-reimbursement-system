/** Every successful response has the shape: { success: true, message?, data } */
export function sendSuccess(res, data, { status = 200, message } = {}) {
  return res.status(status).json({ success: true, ...(message && { message }), data });
}
