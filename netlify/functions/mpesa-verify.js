// netlify/functions/mpesa-verify.js - for manual code verification later
exports.handler = async (event) => {
  const headers = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' };
  return { statusCode: 200, headers, body: JSON.stringify({ message: 'Verify function ready - manual confirm is used in POS for now' }) };
};