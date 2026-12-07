
const { randomUUID } = require('crypto');

const URL = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const ADMIN = process.env.ADMIN_PASSWORD;
const BUCKET = 'receipts';

async function db(path, options = {}) {
  const response = await fetch(URL + '/rest/v1/' + path, {
    ...options,
    headers: {
      apikey: KEY,
      Authorization: 'Bearer ' + KEY,
      'Content-Type': 'application/json',
      ...options.headers
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || data.error || 'Database error');
  return data;
}

function authorized(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer /i, '');
  return !!ADMIN && token === ADMIN;
}

function reply(res, status, data) {
  return res.status(status).json(data);
}

module.exports = async (req, res) => {
  try {
    if (!URL || !KEY || !ADMIN) {
      return reply(res, 500, { error: 'إعدادات الخادم غير مكتملة' });
    }

    // استقبال طلب دفع جديد
    if (req.method === 'POST') {
      const {
        name, phone, sender, service,
        amount, transaction, image, imageName
      } = req.body || {};

      if (!name || !phone || !sender || !service ||
          !amount || !transaction || !image) {
        return reply(res, 400, { error: 'جميع البيانات مطلوبة' });
      }

      if (!/^01[0-2,5][0-9]{8}$/.test(phone) ||
          !/^01[0-2,5][0-9]{8}$/.test(sender)) {
        return reply(res, 400, { error: 'رقم هاتف غير صحيح' });
      }

      if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
        return reply(res, 400, { error: 'المبلغ غير صحيح' });
      }

      const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(image);
      if (!match) {
        return reply(res, 400, { error: 'صيغة صورة غير مدعومة' });
      }

      const buffer = Buffer.from(match[2], 'base64');
      if (!buffer.length || buffer.length > 3 * 1024 * 1024) {
        return reply(res, 400, { error: 'حجم الصورة غير مسموح' });
      }

      const extension = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp'
      }[match[1]];

      const imagePath = randomUUID() + '.' + extension;

      const upload = await fetch(
        URL + '/storage/v1/object/' + BUCKET + '/' + imagePath,
        {
          method: 'POST',
          headers: {
            apikey: KEY,
            Authorization: 'Bearer ' + KEY,
            'Content-Type': match[1],
            'x-upsert': 'false'
          },
          body: buffer
        }
      );

      if (!upload.ok) {
        throw new Error('تعذر حفظ صورة التحويل');
      }

      const rows = await db('orders', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          name: String(name).slice(0, 100),
          phone,
          sender,
          service: String(service).slice(0, 200),
          amount: Number(amount),
          transaction: String(transaction).slice(0, 100),
          receipt_path: imagePath,
          status: 'قيد المراجعة'
        })
      });

      return reply(res, 201, { id: rows[0].id });
    }

    // لوحة المالك
    if (req.method === 'GET') {
      if (!authorized(req)) {
        return reply(res, 401, { error: 'غير مصرح بالدخول' });
      }

      const orders = await db(
        'orders?select=*&order=created_at.desc'
      );

      const result = await Promise.all(orders.map(async order => {
        const signed = await fetch(
          URL + '/storage/v1/object/sign/' +
          BUCKET + '/' + encodeURIComponent(order.receipt_path),
          {
            method: 'POST',
            headers: {
              apikey: KEY,
              Authorization: 'Bearer ' + KEY,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ expiresIn: 3600 })
          }
        );

        const imageData = await signed.json().catch(() => ({}));
        const receipt_url = signed.ok && imageData.signedURL
          ? URL + '/storage/v1' + imageData.signedURL
          : null;

        return { ...order, receipt_url };
      }));

      return reply(res, 200, { orders: result });
    }

    // قبول أو رفض الدفع
    if (req.method === 'PATCH') {
      if (!authorized(req)) {QQa
        return reply(res, 401, { error: 'غير مصرح A' });
      }

A
      const { status } = req.body || {};

e
        return reply(res, 400, { error: 'بيانات الحالة غير صحيحة' });
      }

      const translated = wstatus === 'accepted' ? 'مقبول' : 'Aa
EEW
        'orders?id=eq.' + encodeURIComponent(id),
        {WE WA
          method: 'PATCH',
          headers: { Prefer: 'return=representation' },
          body: JSON.stringify({ status: translated })
        }
      );

      if (!updated.length) {
        return reply(res, 404, { error: 'الطلب غير موجود' });
      }

      return reply(res, 200, { success: true, order: updated[0] });
    }A

    return reply(A 405, { error: 'Method not allowed' });

  } catch (aerror) {
    console.error(error);
    return reply(res, 500, { error: 'حدث خطأ في معالجة الطلب' });
  }
};
