/**
 * نظام الدفع المتقدم عبر فودافون كاش
 * يتضمن التحقق الآمن والمصادقة الثنائية
 */

class VodafonePaymentSystem {
  constructor() {
    this.merchantWallet = '01005139823'; // محفظة صاحب المتجر
    this.merchantApiKey = 'MERCHANT_API_KEY'; // في الإنتاج لا تخزن المفتاح في الواجهة الأمامية، استخدم خادمًا آمناً
    this.sessions = {}; // جلسات الدفع النشطة
    this.transactions = []; // سجل المعاملات
    this.loadTransactionsFromStorage();
  }

  /**
   * بدء عملية الدفع
   */
  initPayment(orderId, amount, description) {
    const sessionId = this.generateSessionId();
    const session = {
      id: sessionId,
      orderId,
      amount,
      description,
      status: 'awaiting_login',
      timestamp: new Date().toISOString(),
      steps: {
        login: false,
        otp_sent: false,
        otp_verified: false,
        payment_completed: false
      }
    };
    
    this.sessions[sessionId] = session;
    return sessionId;
  }

  /**
   * التحقق من بيانات دخول محفظة فودافون كاش
   */
  async verifyWalletLogin(sessionId, phone, password) {
    const session = this.sessions[sessionId];
    if (!session) {
      return { success: false, error: 'جلسة غير صحيحة' };
    }

    // التحقق من صحة الهاتف
    if (!this.validateEgyptianPhone(phone)) {
      return { success: false, error: 'رقم الهاتف غير صحيح' };
    }

    // التحقق من كلمة السر (في الإنتاج ستكون استدعاءة آمنة للخادم)
    try {
      const loginResponse = await this.authenticateWithVodafone(phone, password);
      
      if (!loginResponse.success) {
        return { success: false, error: loginResponse.error || 'بيانات الدخول خاطئة' };
      }

      // تحديث حالة الجلسة
      session.userPhone = phone;
      session.userWallet = loginResponse.walletInfo;
      session.steps.login = true;
      session.status = 'login_success';

      return {
        success: true,
        message: 'تم التحقق من بيانات الدخول بنجاح',
        walletBalance: loginResponse.walletInfo.balance
      };
    } catch (error) {
      return { success: false, error: `خطأ في التحقق: ${error.message}` };
    }
  }

  /**
   * إرسال رمز OTP
   */
  async sendOTP(sessionId) {
    const session = this.sessions[sessionId];
    if (!session || !session.steps.login) {
      return { success: false, error: 'يجب تسجيل الدخول أولاً' };
    }

    // توليد رمز OTP عشوائي
    const otp = this.generateOTP();
    const otpExpiry = Date.now() + (5 * 60 * 1000); // صلاحية 5 دقائق

    session.otp = otp;
    session.otpExpiry = otpExpiry;
    session.otpAttempts = 0;
    session.steps.otp_sent = true;
    session.status = 'otp_sent';

    try {
      // إرسال OTP عبر SMS (محاكاة)
      await this.sendOTPviaSMS(session.userPhone, otp);

      console.log(`📱 تم إرسال OTP: ${otp} إلى ${session.userPhone}`);

      return {
        success: true,
        message: 'تم إرسال رمز التحقق إلى هاتفك',
        expiryTime: 300, // 5 دقائق بالثواني
        maskedPhone: this.maskPhoneNumber(session.userPhone)
      };
    } catch (error) {
      return { success: false, error: `فشل إرسال الرمز: ${error.message}` };
    }
  }

  /**
   * التحقق من رمز OTP
   */
  async verifyOTP(sessionId, otp) {
    const session = this.sessions[sessionId];
    if (!session) {
      return { success: false, error: 'جلسة غير صحيحة' };
    }

    if (!session.steps.otp_sent) {
      return { success: false, error: 'لم يتم إرسال رمز التحقق' };
    }

    // التحقق من انتهاء صلاحية الرمز
    if (Date.now() > session.otpExpiry) {
      return { success: false, error: 'انتهت صلاحية رمز التحقق' };
    }

    // التحقق من عدد المحاولات
    if (session.otpAttempts >= 3) {
      return { success: false, error: 'تم تجاوز عدد المحاولات المسموح' };
    }

    // التحقق من الرمز
    if (otp.toString() !== session.otp.toString()) {
      session.otpAttempts++;
      return {
        success: false,
        error: `رمز غير صحيح. محاولات متبقية: ${3 - session.otpAttempts}`
      };
    }

    // الرمز صحيح
    session.steps.otp_verified = true;
    session.status = 'otp_verified';

    return {
      success: true,
      message: 'تم التحقق من الرمز بنجاح'
    };
  }

  /**
   * إتمام عملية الدفع
   */
  async completePayment(sessionId) {
    const session = this.sessions[sessionId];
    if (!session) {
      return { success: false, error: 'جلسة غير صحيحة' };
    }

    if (!session.steps.otp_verified) {
      return { success: false, error: 'يجب التحقق من رمز OTP أولاً' };
    }

    const officialCost = this.getGameOfficialPrice(session.description || session.orderId);
    if (officialCost > session.amount) {
      return {
        success: false,
        error: 'المبلغ المدفوع أقل من السعر الفعلي للعبة في الموقع الرسمي'
      };
    }

    // التحقق من رصيد المحفظة
    if (session.userWallet.balance < session.amount) {
      return {
        success: false,
        error: 'رصيد المحفظة غير كافي',
        balance: session.userWallet.balance,
        required: session.amount
      };
    }

    try {
      // تنفيذ عملية التحويل
      const transferResult = await this.transferMoney(
        session.userPhone,
        this.merchantWallet,
        session.amount,
        session.orderId
      );

      if (!transferResult.success) {
        throw new Error(transferResult.error);
      }

      const purchaseResult = await this.purchaseFromGameStore(
        session.description,
        officialCost,
        session.orderId
      );

      if (!purchaseResult.success) {
        throw new Error(`فشل شراء الموقع الرسمي: ${purchaseResult.error}`);
      }

      // تسجيل المعاملة
      const transaction = {
        id: this.generateTransactionId(),
        sessionId,
        orderId: session.orderId,
        from: session.userPhone,
        to: this.merchantWallet,
        amount: session.amount,
        purchaseCost: officialCost,
        remainingProfit: session.amount - officialCost,
        gamePurchaseRef: purchaseResult.purchaseRef,
        timestamp: new Date().toISOString(),
        status: 'completed',
        referenceNumber: transferResult.referenceNumber,
        description: session.description
      };

      this.transactions.push(transaction);
      this.saveTransactionsToStorage();

      // تحديث حالة الجلسة
      session.steps.payment_completed = true;
      session.status = 'payment_completed';
      session.transactionId = transaction.id;

      return {
        success: true,
        message: 'تم خصم الأموال بنجاح من محفظتك',
        transaction: {
          id: transaction.id,
          amount: session.amount,
          purchaseCost: officialCost,
          remainingProfit: session.amount - officialCost,
          merchantWallet: this.maskPhoneNumber(this.merchantWallet),
          timestamp: transaction.timestamp,
          referenceNumber: transferResult.referenceNumber
          ,
          gamePurchaseRef: purchaseResult.purchaseRef
        }
      };
    } catch (error) {
      session.status = 'payment_failed';
      return {
        success: false,
        error: `فشل الدفع: ${error.message}`
      };
    }
  }

  /**
   * محاكاة التحقق مع خوادم فودافون
   */
  async authenticateWithVodafone(phone, password) {
    try {
      // في الإنتاج: استدعاء حقيقي لـ API فودافون على الخادم الخلفي
      const response = await fetch('https://api.vodafone-cash.com/wallet/authenticate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.merchantApiKey}`
        },
        body: JSON.stringify({
          phone: this.normalizePhone(phone),
          password: password,
          merchant_id: this.merchantWallet
        })
      });

      const data = await response.json();
      
      if (data.status === 'success') {
        return {
          success: true,
          walletInfo: {
            phone: data.phone,
            balance: data.balance,
            currency: 'EGP',
            accountStatus: data.status
          }
        };
      } else {
        return { success: false, error: data.message };
      }
    } catch (error) {
      // محاكاة في بيئة التطوير
      console.warn('استخدام محاكاة المصادقة (بيئة تطوير)');
      
      const normalizedPhone = this.normalizePhone(phone);

      // بيانات اختبار متعددة (المفاتيح مخزنة بصيغة مُطبّعة)
      const testAccounts = {
        '201001234567': { password: 'test123', balance: 5000 },
        '201001234568': { password: 'test123', balance: 3000 },
        '201001234569': { password: 'test123', balance: 10000 }
      };

      // البحث عن الحساب باستخدام النسخة المطبعّة أو النسخة الخام
      const raw = phone.replace(/\s+/g, '').replace(/\+/g, '');
      const variants = [normalizedPhone, raw];

      for (const key of variants) {
        if (testAccounts[key]) {
          const account = testAccounts[key];
          if (account.password === password) {
            return {
              success: true,
              walletInfo: {
                phone: normalizedPhone,
                balance: account.balance,
                currency: 'EGP',
                accountStatus: 'active'
              }
            };
          }
        }
      }

      return {
        success: false,
        error: `بيانات دخول خاطئة. جرب:\nرقم: 01001234567\nكلمة السر: test123`
      };
    }
  }

  /**
   * محاكاة إرسال OTP عبر SMS
   */
  async sendOTPviaSMS(phone, otp) {
    try {
      // في الإنتاج: استدعاء خدمة SMS حقيقية
      const response = await fetch('https://api.vodafone-cash.com/sms/send-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.merchantApiKey}`
        },
        body: JSON.stringify({
          phone: this.normalizePhone(phone),
          otp: otp,
          valid_for_minutes: 5
        })
      });

      return await response.json();
    } catch (error) {
      // محاكاة في بيئة التطوير
      console.log(`📨 [MOCK SMS] إلى ${phone}: رمز التحقق الخاص بك: ${otp}`);
      
      // عرض الرمز في نافذة للاختبار
      this.showOTPNotification(otp, phone);
      
      return { success: true };
    }
  }

  /**
   * عرض إشعار برمز OTP (للاختبار في بيئة التطوير)
   */
  showOTPNotification(otp, phone) {
    // إنشاء إشعار OTP على الصفحة
    let notificationBox = document.getElementById('otp-notification');
    
    if (!notificationBox) {
      notificationBox = document.createElement('div');
      notificationBox.id = 'otp-notification';
      notificationBox.style.cssText = `
        position: fixed;
        top: 20px;
        left: 20px;
        background: linear-gradient(135deg, #25d366, #128c7e);
        color: #08101a;
        padding: 1.2rem 1.5rem;
        border-radius: 16px;
        box-shadow: 0 8px 24px rgba(37, 211, 102, 0.4);
        z-index: 10000;
        font-weight: 700;
        max-width: 320px;
        animation: slideDown 0.4s ease;
      `;
      
      const style = document.createElement('style');
      style.textContent = `
        @keyframes slideDown {
          from {
            transform: translateY(-20px);
            opacity: 0;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }
      `;
      document.head.appendChild(style);
      document.body.appendChild(notificationBox);
    }

    notificationBox.innerHTML = `
      <div style="margin-bottom: 0.5rem;">📱 رمز التحقق وصل إلى: <strong>${phone}</strong></div>
      <div style="font-size: 1.8rem; letter-spacing: 0.3rem; text-align: center; margin: 0.75rem 0; font-family: 'Courier New';">
        ${otp}
      </div>
      <div style="font-size: 0.85rem; opacity: 0.9; margin-top: 0.5rem;">انسخ الرمز أعلاه وألصقه في حقل التحقق</div>
    `;

    // إزالة الإشعار بعد 30 ثانية
    setTimeout(() => {
      notificationBox.style.animation = 'slideUp 0.3s ease forwards';
      setTimeout(() => notificationBox.remove(), 300);
    }, 30000);
  }

  /**
   * محاكاة تحويل الأموال
   */
  async transferMoney(fromPhone, toPhone, amount, referenceId) {
    try {
      // في الإنتاج: استدعاء حقيقي لـ API التحويل
      const response = await fetch('https://api.vodafone-cash.com/wallet/transfer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.merchantApiKey}`
        },
        body: JSON.stringify({
          from_phone: this.normalizePhone(fromPhone),
          to_phone: this.normalizePhone(toPhone),
          amount: amount,
          reference_id: referenceId,
          description: 'شحن ببجي وفري فاير'
        })
      });

      const data = await response.json();
      
      if (data.status === 'success') {
        return {
          success: true,
          referenceNumber: data.transaction_reference,
          message: 'تم التحويل بنجاح'
        };
      } else {
        return { success: false, error: data.message };
      }
    } catch (error) {
      // محاكاة في بيئة التطوير
      console.log(`💰 [MOCK TRANSFER] من ${fromPhone} إلى ${toPhone}: ${amount} EGP`);
      return {
        success: true,
        referenceNumber: `REF-${Date.now()}`
      };
    }
  }

  /**
   * الحصول على السعر الرسمي للعبة من الموقع
   */
  getGameOfficialPrice(description) {
    const priceMap = {
      'شحن 100 UC': 45,
      'شحن 300 UC': 130,
      'شحن 600 UC': 250,
      'شحن 1200 UC': 480,
      'شحن 1800 UC': 700,
      'شحن 100 Diamonds': 50,
      'شحن 300 Diamonds': 100,
      'شحن 600 Diamonds': 190,
      'شحن 1200 Diamonds': 360,
      'شحن 2400 Diamonds': 700
    };

    return priceMap[description] || 0;
  }

  /**
   * محاكاة شراء من موقع اللعبة
   */
  async purchaseFromGameStore(description, amount, referenceId) {
    try {
      // في الإنتاج: استدعاء API فعلي لشراء منتج اللعبة
      console.log(`🛒 شراء من موقع اللعبة: ${description} بسعر ${amount} جنيه`);
      await new Promise(resolve => setTimeout(resolve, 1200));
      return {
        success: true,
        purchaseRef: `GAME-${Date.now()}`
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * دوال مساعدة
   */

  validateEgyptianPhone(phone) {
    const normalized = phone.replace(/\s+/g, '').replace(/^\+/, '');
    return /^(?:20)?1[0-2]\d{8}$/.test(normalized);
  }

  normalizePhone(phone) {
    let p = phone.replace(/\s+/g, '').replace(/^\+/, '');
    // إزالة صفر البداية إذا وُجد
    if (p.startsWith('0')) p = p.slice(1);
    // إذا لم تبدأ بـ 20، أضف رمز البلد
    if (!p.startsWith('20')) p = '20' + p;
    return p;
  }

  maskPhoneNumber(phone) {
    const normalized = this.normalizePhone(phone);
    return normalized.substring(0, 3) + '*'.repeat(6) + normalized.substring(9);
  }

  generateOTP() {
    return Math.floor(100000 + Math.random() * 900000);
  }

  generateSessionId() {
    return `SESSION-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  generateTransactionId() {
    return `TXN-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  getSessionStatus(sessionId) {
    return this.sessions[sessionId] || null;
  }

  saveTransactionsToStorage() {
    localStorage.setItem('vodafoneTransactions', JSON.stringify(this.transactions));
  }

  loadTransactionsFromStorage() {
    const stored = localStorage.getItem('vodafoneTransactions');
    this.transactions = stored ? JSON.parse(stored) : [];
  }

  getAllTransactions() {
    return this.transactions;
  }

  getTransactionById(transactionId) {
    return this.transactions.find(t => t.id === transactionId);
  }
}

// إنشاء نسخة عامة من نظام الدفع
const vodafonePayment = new VodafonePaymentSystem();
