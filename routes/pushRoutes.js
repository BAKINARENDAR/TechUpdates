const express = require('express');
const PushSubscription = require('../models/PushSubscription');
const { isPushConfigured, getVapidPublicKey } = require('../utils/webPush');

const router = express.Router();

router.get('/vapid-key', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({
    enabled: isPushConfigured(),
    publicKey: isPushConfigured() ? getVapidPublicKey() : ''
  });
});

router.post('/subscribe', async (req, res) => {
  try {
    if (!isPushConfigured()) {
      return res.status(503).json({ ok: false, message: 'Push notifications are not configured yet.' });
    }

    const sub = req.body && req.body.subscription ? req.body.subscription : req.body;
    const endpoint = String(sub?.endpoint || '').trim();
    const p256dh = String(sub?.keys?.p256dh || '').trim();
    const auth = String(sub?.keys?.auth || '').trim();

    if (!endpoint || !/^https:\/\//i.test(endpoint) || !p256dh || !auth) {
      return res.status(400).json({ ok: false, message: 'Invalid push subscription payload.' });
    }

    await PushSubscription.findOneAndUpdate(
      { endpoint },
      {
        $set: {
          endpoint,
          keys: { p256dh, auth },
          userAgent: String(req.headers['user-agent'] || '').slice(0, 240)
        }
      },
      { upsert: true, new: true }
    );

    res.json({ ok: true });
  } catch (err) {
    console.error('POST /api/push/subscribe error:', err.message);
    res.status(500).json({ ok: false, message: 'Failed to save subscription.' });
  }
});

router.post('/unsubscribe', async (req, res) => {
  try {
    const endpoint = String(req.body?.endpoint || '').trim();
    if (endpoint) {
      await PushSubscription.deleteOne({ endpoint });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('POST /api/push/unsubscribe error:', err.message);
    res.status(500).json({ ok: false });
  }
});

module.exports = router;
