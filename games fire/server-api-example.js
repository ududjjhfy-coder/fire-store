/**
 * مثال على API الخادم الخلفي
 * هذا ملف مرجعي لإنشاء الـ endpoints المطلوبة
 * 
 * يتطلب: Node.js + Express
 */

// npm install express axios dotenv

const express = require('express');
const axios = require('axios');
require('dotenv').config();

const app = express();
app.use(express.json());

// معلومات فودافون كاش
const VODAFONE_API_KEY = process.env.VODAFONE_API_KEY;
const MERCHANT_ID = process.env.MERCHANT_ID;
const VODAFONE_API_URL = 'https://api.vodafone-cash.com';

// قاعدة بيانات مؤقتة (يجب استخدام MongoDB في الإنتاج)
const ordersDB = {};
const payments = {};

/**
 * Endpoint: معالجة الشحن
 * POST /api/process-charge
 */
app.post('/api/process-charge', async (req, res) => {
  try {
    const { gameId, userId, packageName, amount, platform, orderId, paymentRef } = req.body;

    // التحقق من البيانات
    if (!gameId || !userId || !amount || !orderId || !paymentRef) {
      return res.status(400).json({
        success: false,
        message: 'بيانات غير كاملة'
      });
    }

    // محاكاة إرسال الشحن للنظام الخارجي
    const chargeResult = await submitToGameChargeSystem({
      gameId,
      userId,
      packageName,
      amount,
      platform
    });

    if (!chargeResult.success) {
      return res.status(400).json({
        success: false,
        message: chargeResult.error || 'فشل الشحن'
      });
    }

    // حفظ معرف الشحن
    if (!ordersDB[orderId]) {
      ordersDB[orderId] = {};
    }
    ordersDB[orderId].chargeId = chargeResult.chargeId;
    ordersDB[orderId].status = 'charged';

    res.json({
      success: true,
      chargeId: chargeResult.chargeId,
      message: 'تم شحن اللعبة بنجاح'
    });
  } catch (error) {
    console.error('Error processing charge:', error);
    res.status(500).json({
      success: false,
      message: 'خطأ في الخادم'
    });
  }
});

/**
 * Endpoint: إنشاء عملية دفع
 * POST /api/payment/create
 */
app.post('/api/payment/create', async (req, res) => {
  try {
    const { phone, amount, orderId, description } = req.body;

    // التحقق من البيانات
    if (!phone || !amount || !orderId) {
      return res.status(400).json({
        success: false,
        message: 'بيانات الدفع غير كاملة'
      });
    }

    // التحقق من صحة رقم الهاتف
    if (!/^20(?:1[0-2])\d{8}$/.test(phone) && !/^01[0-2]\d{8}$/.test(phone)) {
      return res.status(400).json({
        success: false,
        message: 'رقم الهاتف غير صحيح'
      });
    }

    // استدعاء API فودافون كاش
    const paymentResponse = await axios.post(
      `${VODAFONE_API_URL}/payment/create`,
      {
        merchant_id: MERCHANT_ID,
        order_id: orderId,
        amount: amount,
        currency: 'EGP',
        phone: phone,
        description: description || 'شحن ببجي وفري فاير'
      },
      {
        headers: {
          'Authorization': `Bearer ${VODAFONE_API_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );

    // التحقق من استجابة فودافون
    if (paymentResponse.data.status !== 'success') {
      return res.status(400).json({
        success: false,
        message: paymentResponse.data.message || 'فشلت عملية الدفع'
      });
    }

    // حفظ معرف الدفع
    payments[orderId] = {
      transactionRef: paymentResponse.data.transaction_ref,
      amount: amount,
      phone: phone,
      timestamp: new Date().toISOString(),
      status: 'pending'
    };

    res.json({
      success: true,
      transactionRef: paymentResponse.data.transaction_ref,
      status: 'pending',
      message: 'تم إنشاء عملية دفع بنجاح'
    });
  } catch (error) {
    console.error('Payment creation error:', error.response?.data || error.message);
    res.status(500).json({
      success: false,
      message: 'خطأ في معالجة الدفع'
    });
  }
});

/**
 * Endpoint: التحقق من حالة الطلب
 * GET /api/order-status/:orderId
 */
app.get('/api/order-status/:orderId', (req, res) => {
  const { orderId } = req.params;
  
  if (!ordersDB[orderId]) {
    return res.status(404).json({
      success: false,
      message: 'الطلب غير موجود'
    });
  }

  const payment = payments[orderId] || {};
  const order = ordersDB[orderId] || {};

  res.json({
    success: true,
    orderId,
    status: order.status || 'pending',
    paymentStatus: payment.status || 'unpaid',
    transactionRef: payment.transactionRef,
    chargeId: order.chargeId,
    timestamp: order.timestamp
  });
});

/**
 * Endpoint: التحقق من حالة الدفع
 * POST /api/payment/verify
 */
app.post('/api/payment/verify', async (req, res) => {
  try {
    const { transactionRef } = req.body;

    if (!transactionRef) {
      return res.status(400).json({
        success: false,
        message: 'معرف المعاملة مطلوب'
      });
    }

    // استدعاء API فودافون للتحقق
    const verifyResponse = await axios.post(
      `${VODAFONE_API_URL}/payment/verify`,
      {
        transaction_ref: transactionRef,
        merchant_id: MERCHANT_ID
      },
      {
        headers: {
          'Authorization': `Bearer ${VODAFONE_API_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );

    if (verifyResponse.data.status === 'completed') {
      // تحديث حالة الدفع في قاعدة البيانات
      for (const [orderId, payment] of Object.entries(payments)) {
        if (payment.transactionRef === transactionRef) {
          payments[orderId].status = 'paid';
          break;
        }
      }
    }

    res.json({
      success: true,
      paymentStatus: verifyResponse.data.status,
      amount: verifyResponse.data.amount
    });
  } catch (error) {
    console.error('Payment verification error:', error);
    res.status(500).json({
      success: false,
      message: 'خطأ في التحقق من الدفع'
    });
  }
});

/**
 * دالة مساعدة: إرسال الشحن للنظام الخارجي
 */
async function submitToGameChargeSystem(chargeData) {
  try {
    // يجب استبدال هذا بالنظام الفعلي للشحن
    // هنا محاكاة فقط
    
    console.log('جاري شحن اللعبة:', chargeData);

    // محاكاة تأخير الشحن
    await new Promise(resolve => setTimeout(resolve, 2000));

    // في الواقع، ستكون هناك استدعاءة لـ API الشركة الخارجية
    return {
      success: true,
      chargeId: `CHG-${Date.now()}`,
      message: 'تم الشحن بنجاح'
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Webhook: لاستقبال تحديثات فودافون
 */
app.post('/api/webhook/vodafone', (req, res) => {
  try {
    const { transactionRef, status, amount } = req.body;

    console.log('تحديث من فودافون:', { transactionRef, status, amount });

    // تحديث حالة الدفع
    for (const [orderId, payment] of Object.entries(payments)) {
      if (payment.transactionRef === transactionRef) {
        payments[orderId].status = status;
        
        // إذا تم الدفع، قم بمعالجة الشحن
        if (status === 'completed') {
          processOrderAfterPayment(orderId);
        }
        break;
      }
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(500).json({ success: false });
  }
});

/**
 * دالة مساعدة: معالجة الطلب بعد الدفع
 */
function processOrderAfterPayment(orderId) {
  console.log('معالجة الطلب بعد الدفع:', orderId);
  if (ordersDB[orderId]) {
    ordersDB[orderId].paymentProcessed = true;
  }
}

// بدء الخادم
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🔥 الخادم يعمل على المنفذ ${PORT}`);
});

module.exports = app;
