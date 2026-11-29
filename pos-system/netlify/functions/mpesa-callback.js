// netlify/functions/mpesa-callback.js
exports.handler = async (event) => {
  console.log('M-Pesa Callback:', event.body);
  return { statusCode: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ResultCode: 0, ResultDesc: 'Accepted' }) };
};