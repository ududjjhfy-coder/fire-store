/**
 * واجهة نظام الدفع المتقدم
 * تتضمن نماذج الدخول والتحقق الآمن
 */

class PaymentCheckoutUI {
  constructor() {
    this.currentSession = null;
    this.activeModal = null;
    this.otpTimerInterval = null;
    this.currentStep = 'payment_init';
    this.init();
  }

  init() {
    this.attachEventListeners();
  }

  attachEventListeners() {
    // استبدال نقر الزر للشراء التلقائي
    document.addEventListener('click', (e) => {
      if (e.target.classList.contains('btn-auto-checkout')) {
        e.preventDefault();
        const packageCard = e.target.closest('.package-card');
        if (packageCard) {
          const packageName = packageCard.querySelector('h3').textContent;
          const price = this.extractPrice(packageCard);
          this.openSecurePaymentModal(packageName, price);
        }
      }
    });
  }

  extractPrice(card) {
    const firstPrice = card.querySelector('li');
    if (firstPrice) {
      const match = firstPrice.textContent.match(/(\d+)\s*جنيه/);
      return match ? parseInt(match[1]) : 0;
    }
    return 0;
  }

  /**
   * فتح نافذة الدفع الآمن
   */
  openSecurePaymentModal(packageName, price) {
    const modal = document.createElement('div');
    modal.className = 'secure-payment-modal';
    modal.id = `securePaymentModal-${Date.now()}`;

    modal.innerHTML = `
      <div class="modal-overlay"></div>
      <div class="modal-content payment-modal">
        <button class="close-modal" type="button">✕</button>
        
        <div class="payment-header">
          <h2>عملية الدفع الآمنة</h2>
          <div class="security-badge">
            🔒 محمي بـ SSL 256-bit
          </div>
        </div>

        <div class="payment-summary">
          <h3>${packageName}</h3>
          <p class="price-display">${price} جنيه</p>
        </div>

        <form id="securePaymentForm" class="payment-steps">
          <!-- خطوة 1: دخول المحفظة -->
          <div class="payment-step active" id="step-login">
            <div class="step-header">
              <span class="step-number">1</span>
              <h3>تسجيل الدخول إلى محفظة فودافون كاش</h3>
            </div>

            <div class="form-group">
              <label for="walletPhone">رقم محفظة فودافون كاش:</label>
              <input 
                type="tel" 
                id="walletPhone" 
                placeholder="01xxxxxxxxx" 
                required 
              />
              <small>رقم الهاتف المسجل في فودافون كاش</small>
            </div>

            <div class="form-group">
              <label for="walletPassword">كلمة السر:</label>
              <div class="password-input-wrapper">
                <input 
                  type="password" 
                  id="walletPassword" 
                  placeholder="أدخل كلمة السر" 
                  required 
                />
                <button type="button" class="toggle-password">
                  👁️
                </button>
              </div>
              <small>كلمة السر الخاصة بحسابك في فودافون كاش</small>
            </div>

            <button type="button" class="btn-next-step">
              التالي →
            </button>

            <div class="security-info">
              ℹ️ بيانات دخولك محمية بالكامل ولن يتم حفظها
            </div>
          </div>

          <!-- خطوة 2: إرسال OTP -->
          <div class="payment-step" id="step-otp-send">
            <div class="step-header">
              <span class="step-number">2</span>
              <h3>التحقق الثنائي (OTP)</h3>
            </div>

            <p class="step-description">
              سيتم إرسال رمز تحقق إلى رقمك. تأكد من أن هاتفك متصل بالإنترنت.
            </p>

            <div class="info-box">
              <strong>رقم المحفظة:</strong>
              <p id="maskedPhone"></p>
            </div>

            <div class="otp-info-banner">
              <strong>💡 تلميح الاختبار:</strong>
              <p>سيظهر الرمز في إشعار أخضر أعلى الصفحة عند إرساله (للاختبار فقط)</p>
            </div>

            <button type="button" class="btn-send-otp">
              إرسال رمز التحقق
            </button>

            <button type="button" class="btn-back" data-step-target="login">
              ← العودة
            </button>
          </div>

          <!-- خطوة 3: إدخال OTP -->
          <div class="payment-step" id="step-otp-verify">
            <div class="step-header">
              <span class="step-number">3</span>
              <h3>أدخل رمز التحقق</h3>
            </div>

            <p class="step-description">
              تحقق من رسالة SMS على هاتفك وأدخل الرمز أدناه.
            </p>

            <div class="otp-input-container">
              <input 
                type="text" 
                id="otpCode" 
                class="otp-input" 
                placeholder="000000" 
                maxlength="6" 
                inputmode="numeric"
              />
              <div class="timer" id="otpTimer">الرمز ينتهي في: <span id="timerCount">300</span> ثانية</div>
            </div>

            <button type="button" class="btn-verify-otp">
              التحقق وإتمام الدفع
            </button>

            <button type="button" class="btn-resend-otp">
              إعادة إرسال الرمز
            </button>

            <button type="button" class="btn-back" data-step-target="otp-send">
              ← العودة
            </button>
          </div>

          <!-- خطوة 4: تأكيد الدفع -->
          <div class="payment-step" id="step-confirm">
            <div class="step-header">
              <span class="step-number">4</span>
              <h3>تأكيد عملية الدفع</h3>
            </div>

            <div class="payment-review">
              <div class="review-item">
                <span>الباقة:</span>
                <span id="reviewPackage"></span>
              </div>
              <div class="review-item">
                <span>المبلغ:</span>
                <span id="reviewAmount"></span>
              </div>
              <div class="review-item total">
                <span>الإجمالي:</span>
                <span id="reviewTotal"></span>
              </div>
            </div>

            <button type="button" class="btn-confirm-payment">
              ✓ تأكيد الدفع
            </button>

            <button type="button" class="btn-cancel">
              ✕ إلغاء
            </button>
          </div>

          <!-- خطوة 5: نتيجة العملية -->
          <div class="payment-step" id="step-result">
            <div id="resultContent"></div>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modal);
    this.activeModal = modal;
    this.paymentUI = this;
    this.attachModalListeners(packageName, price);
  }

  queryModal(selector) {
    return this.activeModal ? this.activeModal.querySelector(selector) : null;
  }

  closeActiveModal() {
    if (this.otpTimerInterval) {
      clearInterval(this.otpTimerInterval);
      this.otpTimerInterval = null;
    }

    if (this.activeModal) {
      this.activeModal.remove();
      this.activeModal = null;
      this.currentSession = null;
    }
  }

  attachModalListeners(packageName, price) {
    const modal = this.activeModal;
    if (!modal) return;

    modal.querySelectorAll('.close-modal, .btn-cancel, .btn-close-modal').forEach(button => {
      button.addEventListener('click', () => this.closeActiveModal());
    });

    const togglePassword = modal.querySelector('.toggle-password');
    if (togglePassword) {
      togglePassword.addEventListener('click', () => {
        const input = togglePassword.parentElement.querySelector('input');
        if (!input) return;
        input.type = input.type === 'password' ? 'text' : 'password';
        togglePassword.textContent = input.type === 'password' ? '👁️' : '🙈';
      });
    }

    const nextStepButton = modal.querySelector('.btn-next-step');
    if (nextStepButton) {
      nextStepButton.addEventListener('click', () => this.handleLogin(price, packageName));
    }

    const sendOTPButton = modal.querySelector('.btn-send-otp');
    if (sendOTPButton) {
      sendOTPButton.addEventListener('click', () => this.handleSendOTP());
    }

    const verifyOTPButton = modal.querySelector('.btn-verify-otp');
    if (verifyOTPButton) {
      verifyOTPButton.addEventListener('click', () => this.handleVerifyOTP());
    }

    const resendOTPButton = modal.querySelector('.btn-resend-otp');
    if (resendOTPButton) {
      resendOTPButton.addEventListener('click', () => this.handleSendOTP());
    }

    const confirmButton = modal.querySelector('.btn-confirm-payment');
    if (confirmButton) {
      confirmButton.addEventListener('click', () => this.handleCompletePayment());
    }

    modal.querySelectorAll('.btn-back').forEach(button => {
      const target = button.dataset.stepTarget;
      if (target) {
        button.addEventListener('click', () => this.goToStep(target));
      }
    });
  }

  /**
   * معالجة دخول المحفظة
   */
  async handleLogin(price, packageName) {
    const phoneInput = this.queryModal('#walletPhone');
    const passwordInput = this.queryModal('#walletPassword');
    const btn = this.queryModal('.btn-next-step');

    if (!phoneInput || !passwordInput || !btn) return;

    const phone = phoneInput.value.trim();
    const password = passwordInput.value;

    if (!phone || !password) {
      alert('يرجى ملء جميع الحقول');
      return;
    }

    if (!vodafonePayment.validateEgyptianPhone(phone)) {
      alert('رقم الهاتف غير صحيح. استخدم صيغة مثل: 01xxxxxxxxx');
      return;
    }

    // إظهار مؤشر التحميل
    btn.disabled = true;
    btn.textContent = 'جاري التحقق...';

    try {
      // بدء الجلسة
      const sessionId = vodafonePayment.initPayment(
        `ORDER-${Date.now()}`,
        price,
        `شحن ${packageName}`
      );

      // التحقق من بيانات الدخول
      const loginResult = await vodafonePayment.verifyWalletLogin(sessionId, phone, password);

      if (!loginResult.success) {
        alert(`❌ ${loginResult.error}`);
        btn.disabled = false;
        btn.textContent = 'التالي →';
        return;
      }

      // حفظ معلومات الجلسة
      this.currentSession = {
        id: sessionId,
        phone: phone,
        balance: loginResult.walletBalance,
        amount: price,
        packageName: packageName
      };

      // الانتقال للخطوة التالية
      this.goToStep('otp-send');
      const maskedPhoneElement = this.queryModal('#maskedPhone');
      if (maskedPhoneElement) {
        maskedPhoneElement.textContent = vodafonePayment.maskPhoneNumber(phone);
      }

    } catch (error) {
      alert(`خطأ: ${error.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = 'التالي →';
    }
  }

  /**
   * معالجة إرسال OTP
   */
  async handleSendOTP() {
    if (!this.currentSession) return;

    const btn = this.queryModal('.btn-send-otp');
    if (!btn) return;
    btn.disabled = true;
    btn.textContent = 'جاري الإرسال...';

    try {
      const otpResult = await vodafonePayment.sendOTP(this.currentSession.id);

      if (!otpResult.success) {
        alert(`❌ ${otpResult.error}`);
        return;
      }

      alert(`✅ ${otpResult.message}`);
      this.goToStep('otp-verify');
      this.startOTPTimer(otpResult.expiryTime);

    } catch (error) {
      alert(`خطأ: ${error.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = 'إرسال رمز التحقق';
    }
  }

  /**
   * معالجة التحقق من OTP
   */
  async handleVerifyOTP() {
    if (!this.currentSession) return;

    const otpInput = this.queryModal('#otpCode');
    if (!otpInput) return;

    const otp = otpInput.value.trim();

    if (!otp || otp.length !== 6) {
      alert('يرجى إدخال رمز التحقق الكامل (6 أرقام)');
      return;
    }

    const btn = this.queryModal('.btn-verify-otp');
    if (!btn) return;
    btn.disabled = true;
    btn.textContent = 'جاري التحقق...';

    try {
      const verifyResult = await vodafonePayment.verifyOTP(this.currentSession.id, otp);

      if (!verifyResult.success) {
        alert(`❌ ${verifyResult.error}`);
        btn.disabled = false;
        btn.textContent = 'التحقق وإتمام الدفع';
        return;
      }

      alert(`✅ ${verifyResult.message}`);
      
      // عرض تفاصيل الدفع للتأكيد
      this.goToStep('confirm');
      const reviewPackage = this.queryModal('#reviewPackage');
      const reviewAmount = this.queryModal('#reviewAmount');
      const reviewTotal = this.queryModal('#reviewTotal');
      if (reviewPackage) reviewPackage.textContent = this.currentSession.packageName;
      if (reviewAmount) reviewAmount.textContent = `${this.currentSession.amount} جنيه`;
      if (reviewTotal) reviewTotal.textContent = `${this.currentSession.amount} جنيه`;

    } catch (error) {
      alert(`خطأ: ${error.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = 'التحقق وإتمام الدفع';
    }
  }

  /**
   * معالجة إتمام الدفع
   */
  async handleCompletePayment() {
    if (!this.currentSession) return;

    const btn = this.queryModal('.btn-confirm-payment');
    if (!btn) return;
    btn.disabled = true;
    btn.textContent = 'جاري معالجة الدفع...';

    try {
      const paymentResult = await vodafonePayment.completePayment(this.currentSession.id);

      if (!paymentResult.success) {
        this.showPaymentFailed(paymentResult.error);
        return;
      }

      this.showPaymentSuccess(paymentResult);

    } catch (error) {
      this.showPaymentFailed(error.message);
    } finally {
      btn.disabled = false;
      btn.textContent = '✓ تأكيد الدفع';
    }
  }

  /**
   * عرض نتيجة النجاح
   */
  showPaymentSuccess(result) {
    const resultContent = this.queryModal('#resultContent');
    if (!resultContent) return;
    resultContent.innerHTML = `
      <div class="success-result">
        <div class="success-icon">✅</div>
        <h3>تم الدفع بنجاح!</h3>
        
        <div class="transaction-details">
          <h4>تفاصيل العملية:</h4>
          <div class="detail-row">
            <span class="label">معرف المعاملة:</span>
            <span class="value">${result.transaction.id}</span>
          </div>
          <div class="detail-row">
            <span class="label">المبلغ:</span>
            <span class="value">${result.transaction.amount} جنيه</span>
          </div>
          <div class="detail-row">
            <span class="label">محفظة المتجر:</span>
            <span class="value">${result.transaction.merchantWallet}</span>
          </div>
          <div class="detail-row">
            <span class="label">الوقت:</span>
            <span class="value">${new Date(result.transaction.timestamp).toLocaleString('ar-EG')}</span>
          </div>
          <div class="detail-row">
            <span class="label">رقم المرجع:</span>
            <span class="value">${result.transaction.referenceNumber}</span>
          </div>
        </div>

        <div class="success-message">
          <p>✓ تم خصم الأموال من محفظتك</p>
          <p>✓ تم استقبال الأموال في محفظة المتجر</p>
          <p>✓ جاري معالجة الشحن...</p>
        </div>

        <button type="button" class="btn-close-modal">
          إغلاق
        </button>
      </div>
    `;

    this.attachResultListeners();
    this.goToStep('result');
  }

  /**
   * عرض نتيجة الفشل
   */
  showPaymentFailed(error) {
    const resultContent = this.queryModal('#resultContent');
    if (!resultContent) return;
    resultContent.innerHTML = `
      <div class="error-result">
        <div class="error-icon">❌</div>
        <h3>فشلت عملية الدفع</h3>
        <p class="error-message">${error}</p>
        
        <div class="error-actions">
          <button type="button" class="btn-retry">
            إعادة المحاولة
          </button>
          <button type="button" class="btn-close-modal">
            إغلاق
          </button>
        </div>
      </div>
    `;

    this.attachResultListeners();
    this.goToStep('result');
  }

  /**
   * الانتقال بين الخطوات
   */
  goToStep(stepName) {
    if (!this.activeModal) return;

    this.activeModal.querySelectorAll('.payment-step').forEach(step => {
      step.classList.remove('active');
    });
    const targetStep = this.activeModal.querySelector(`#step-${stepName}`);
    if (targetStep) {
      targetStep.classList.add('active');
    }
  }

  /**
   * عداد OTP
   */
  startOTPTimer(seconds) {
    const timerCountElement = this.queryModal('#timerCount');
    if (!timerCountElement) return;
    let remaining = seconds;

    if (this.otpTimerInterval) {
      clearInterval(this.otpTimerInterval);
    }

    this.otpTimerInterval = setInterval(() => {
      remaining--;
      timerCountElement.textContent = remaining;

      if (remaining <= 0) {
        clearInterval(interval);
        const timerElement = this.queryModal('#otpTimer');
        if (timerElement) {
          timerElement.innerHTML = '⚠️ انتهت صلاحية الرمز';
        }
        const resendButton = this.queryModal('.btn-resend-otp');
        if (resendButton) {
          resendButton.focus();
        }
      }
    }, 1000);
  }

  attachResultListeners() {
    const modal = this.activeModal;
    if (!modal) return;

    modal.querySelectorAll('.btn-close-modal').forEach(button => {
      button.addEventListener('click', () => this.closeActiveModal());
    });

    const retryButton = modal.querySelector('.btn-retry');
    if (retryButton) {
      retryButton.addEventListener('click', () => this.handleCompletePayment());
    }
  }
}

// تشغيل واجفة الدفع عند تحميل الصفحة
document.addEventListener('DOMContentLoaded', () => {
  window.paymentUI = new PaymentCheckoutUI();
});
