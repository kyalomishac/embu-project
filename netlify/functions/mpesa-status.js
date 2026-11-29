// netlify/functions/mpesa-status.js
const https = require('https');

function req(options, body) {
  return new Promise((resolve, reject) => {
    const r = https.request(options, res => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => { try { resolve(JSON.parse(d)); } catch(e){ resolve({raw:d}); } });
    });
    r.on('error', reject);
    if (body) r.write(body);
    r.end();
  });
}

exports.handler = async (event) => {
  const headers = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' };
  try {
    const consumerKey = process.env.DARAJA_CONSUMER_KEY || process.env.MPESA_CONSUMER_KEY;
    const consumerSecret = process.env.DARAJA_CONSUMER_SECRET || process.env.MPESA_CONSUMER_SECRET;
    const passkey = process.env.DARAJA_PASSKEY || process.env.MPESA_PASSKEY;

    const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');
    const tokenData = await req({
      hostname: 'api.safaricom.co.ke',
      path: '/oauth/v1/generate?grant_type=client_credentials',
      method: 'GET',
      headers: { Authorization: `Basic ${auth}` }
    });
    const token = tokenData.access_token;
    if (!token) {
      console.log('Status token failed:', JSON.stringify(tokenData));
      return { statusCode: 500, headers, body: JSON.stringify({ error: 'Failed to get token', raw: tokenData }) };
    }

    const shortcode = process.env.MPESA_SHORTCODE;
    const now = new Date(Date.now() + 3 * 60 * 60 * 1000);
    const timestamp = now.toISOString().replace(/[-:T.Z]/g, '').slice(0,14);
    const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64');

    let id = event.queryStringParameters?.id || event.queryStringParameters?.checkoutRequestID || '';
    if (!id && event.path) id = event.path.split('/').pop();
    if (!id && event.body) { try { id = JSON.parse(event.body).CheckoutRequestID || JSON.parse(event.body).id || ''; } catch(e){} }
    if (id === 'mpesa-status') id = '';

    if (!id) return { statusCode: 400, headers, body: JSON.stringify({ status: 'PENDING', error: 'Missing CheckoutRequestID' }) };

    const data = await req({
      hostname: 'api.safaricom.co.ke',
      path: '/mpesa/stkpushquery/v1/query',
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
    }, JSON.stringify({ BusinessShortCode: shortcode, Password: password, Timestamp: timestamp, CheckoutRequestID: id }));

    console.log('Status query:', JSON.stringify(data));

    // FIX: ResultCode can be number 0 or string "0" - handle both
    const code = String(data.ResultCode ?? '');
    let status = 'PENDING';
    if (code === '0') status = 'PAID';
    else if (code === '1032' || code === '1037' || code === '1' || code === '2001' || code === '17') status = 'FAILED';
    else status = 'PENDING';

    return { statusCode: 200, headers, body: JSON.stringify({ status, mpesaCode: data.MpesaReceiptNumber || '', raw: data }) };
  } catch (e) {
    console.log('Status Error:', e.message);
    return { statusCode: 500, headers, body: JSON.stringify({ error: e.message }) };
  }
};