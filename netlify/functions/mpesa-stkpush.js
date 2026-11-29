// netlify/functions/mpesa-stkpush.js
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
    const body = JSON.parse(event.body || '{}');

    // Support both DARAJA_ and MPESA_ env var names
    const consumerKey = process.env.DARAJA_CONSUMER_KEY || process.env.MPESA_CONSUMER_KEY;
    const consumerSecret = process.env.DARAJA_CONSUMER_SECRET || process.env.MPESA_CONSUMER_SECRET;
    const passkey = process.env.DARAJA_PASSKEY || process.env.MPESA_PASSKEY;

    if (!consumerKey || !consumerSecret) {
      console.log('Missing Consumer Key/Secret');
      return { statusCode: 500, headers, body: JSON.stringify({ error: 'Missing Consumer Key/Secret in Netlify env vars' }) };
    }

    const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');
    const tokenData = await req({
      hostname: 'api.safaricom.co.ke',
      path: '/oauth/v1/generate?grant_type=client_credentials',
      method: 'GET',
      headers: { Authorization: `Basic ${auth}` }
    });
    const token = tokenData.access_token;
    if (!token) {
      console.log('Token failed:', JSON.stringify(tokenData));
      return { statusCode: 500, headers, body: JSON.stringify({ error: 'Failed to get token', raw: tokenData }) };
    }

    const shortcode = process.env.MPESA_SHORTCODE;
    const till = process.env.MPESA_TILL;

    // Timestamp in East Africa Time (UTC+3) - format YYYYMMDDHHMMSS
    const now = new Date(Date.now() + 3 * 60 * 60 * 1000);
    const timestamp = now.toISOString().replace(/[-:T.Z]/g, '').slice(0,14);
    const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64');

    let phone = (body.phone || '').replace(/\s+/g, '').replace(/^\+/, '');
    if (phone.startsWith('0')) phone = '254' + phone.slice(1);

    const payload = {
      BusinessShortCode: shortcode,
      Password: password,
      Timestamp: timestamp,
      TransactionType: 'CustomerBuyGoodsOnline',
      Amount: body.amount,
      PartyA: phone,
      PartyB: till,
      PhoneNumber: phone,
      CallBackURL: 'https://latties.netlify.app/.netlify/functions/mpesa-callback',
      AccountReference: body.reference || 'LATTIES',
      TransactionDesc: 'LATTIES POS Payment'
    };

    const data = await req({
      hostname: 'api.safaricom.co.ke',
      path: '/mpesa/stkpush/v1/processrequest',
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
    }, JSON.stringify(payload));

    console.log('STK Response:', JSON.stringify(data));
    return { statusCode: 200, headers, body: JSON.stringify(data) };
  } catch (e) {
    console.log('STK Error:', e.message);
    return { statusCode: 500, headers, body: JSON.stringify({ error: e.message }) };
  }
};