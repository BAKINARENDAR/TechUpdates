const { google } = require('googleapis');

const notifyGoogleIndexing = async (jobUrl, type = 'URL_UPDATED') => {
  try {
    let credentials;
    if (process.env.GOOGLE_INDEXING_KEY_JSON) {
      credentials = JSON.parse(process.env.GOOGLE_INDEXING_KEY_JSON);
    } else {
      // Fallback for local testing using your local service-account.json
      credentials = require('../service-account.json');
    }

    const auth = new google.auth.JWT({
      email: credentials.client_email,
      key: credentials.private_key,
      scopes: ['https://www.googleapis.com/auth/indexing']
    });

    const indexing = google.indexing({ version: 'v3', auth });
    const res = await indexing.urlNotifications.publish({
      requestBody: {
        url: jobUrl,
        type // 'URL_UPDATED' when posted/updated, 'URL_DELETED' when deleted/expired
      }
    });

    console.log(`Google Indexing API [${type}] -> ${jobUrl} (Status: ${res.status})`);
  } catch (err) {
    console.error('Google Indexing API error:', err.message);
  }
};

module.exports = { notifyGoogleIndexing };
