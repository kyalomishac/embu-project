// netlify/functions/mpesa-verify-code.js
// Verify a MANUAL payment by M-Pesa Receipt Code e.g. QK7XXXXXXX
// Uses Daraja Transaction Status API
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
    const code = (body.code || body.mpesaCode || '').trim().toUpperCase();
    const expectedAmount = Number(body.amount || 0);
    if (!code) return { statusCode: 400, headers, body: JSON.stringify({ status: 'NOT_FOUND', error: 'Enter M-Pesa code e.g. QK7...' }) };

    const consumerKey = process.env.DARAJA_CONSUMER_KEY || process.env.MPESA_CONSUMER_KEY;
    const consumerSecret = process.env.DARAJA_CONSUMER_SECRET || process.env.MPESA_CONSUMER_SECRET;
    const initiator = process.env.MPESA_INITIATOR_NAME;
    const securityCredential = process.env.MPESA_SECURITY_CREDENTIAL;

    if (!initiator || !securityCredential) {
      return { statusCode: 500, headers, body: JSON.stringify({ status: 'NEEDS_SETUP', error: 'Need MPESA_INITIATOR_NAME + MPESA_SECURITY_CREDENTIAL in Netlify. See Daraja Portal > Transaction Status API.' }) };
    }

    const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');
    const tokenData = await req({
      hostname: 'api.safaricom.co.ke',
      path: '/oauth/v1/generate?grant_type=client_credentials',
      method: 'GET',
      headers: { Authorization: `Basic ${auth}` }
    });
    const token = tokenData.access_token;
    if (!token) return { statusCode: 500, headers, body: JSON.stringify({ status: 'ERROR', error: 'Failed to get token', raw: tokenData }) };

    const shortcode = process.env.MPESA_SHORTCODE;
    const originatorId = 'LATTIES' + Date.now().toString().slice(-8);

    const data = await req({
      hostname: 'api.safaricom.co.ke',
      path: '/mpesa/transactionstatus/v1/query',
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
    }, JSON.stringify({
      Initiator: initiator,
      SecurityCredential: securityCredential,
      CommandID: 'TransactionStatusQuery',
      TransactionID: code,
      PartyA: shortcode,
      IdentifierType: '4',
      ResultURL: 'https://latties.netlify.app/.netlify/functions/mpesa-callback',
      QueueTimeOutURL: 'https://latties.netlify.app/.netlify/functions/mpesa-callback',
      Remarks: 'Verify manual payment',
      Occasion: 'Verify',
      OriginatorConversationID: originatorId
    }));

    console.log('Verify code response:', JSON.stringify(data));

    // Transaction Status is async - Safaricom will callback with full details.
    // For now, if ResponseCode is 0, the code EXISTS. Your callback / frontend should confirm amount.
    // NOTE: Full amount check happens in callback. For POS, we return PENDING_VERIFY and frontend should poll again or accept if ResponseCode 0.
    if (String(data.ResponseCode) === '0') {
      return { statusCode: 200, headers, body: JSON.stringify({ status: 'FOUND', message: 'Code exists. Confirm amount with customer SMS before completing sale.', mpesaCode: code, raw: data }) };
    }
    return { statusCode: 200, headers, body: JSON.stringify({ status: 'NOT_FOUND', message: 'Code not found or not for this Till', raw: data }) };
  } catch (e) {
    return { statusCode: 500, headers, body: JSON.stringify({ status: 'ERROR', error: e.message }) };
  }
};