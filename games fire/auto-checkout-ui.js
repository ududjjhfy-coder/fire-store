/**
 * واجهة المستخدم للشراء التلقائي بالذكاء الاصطناعي
 */

class AutoCheckoutUI {
  constructor() {
    this.currentPackage = null;
    this.userInfo = {};
    this.init();
  }

  init() {
    this.attachEventListeners();
  }

  /**
   * إرفاق المستمعات على الأحداث
   */
  attachEventListeners() {
    // عند النقر على أي زر طلب
    document.addEventListener('click', (e) => {
      if (e.target.classList.contains('btn-auto-checkout')) {
        e.preventDefault();
        this.openAutoCheckoutModal(e.target);
      }
    });
  }

  /**
   * فتح نافذة الشراء التلقائي
   */
  openAutoCheckoutModal(button) {
    const packageCard = button.closest('.package-card');
    if (!packageCard) return;

    const packageName = packageCard.querySelector('h3').textContent;
    const packagePrice = this.extractPrice(packageCard);
    
    this.showModal(packageName, packagePrice);
  }

  /**
   * استخراج السعر من كرت الباقة
   */
  extractPrice(card) {
    const firstPrice = card.querySelector('li');
    if (firstPrice) {
      const match = firstPrice.textContent.match(/(\d+)\s*جنيه/);
      return match ? parseInt(match[1]) : 0;
    }
    return 0;
  }

  /**
   * عرض نافذة الشراء التلقائي
   */
  showModal(packageName, price) {
    const modal = document.createElement('div');
    modal.className = 'auto-checkout-modal';
    modal.id = 'autoCheckoutModal';
    
    modal.innerHTML = `
      <div class="modal-overlay"></div>
      <div class="modal-content">
        <button class="close-modal" onclick="document.getElementById('autoCheckoutModal').remove()">✕</button>
        
        <h2>الشراء التلقائي بالذكاء الاصطناعي</h2>
        <p class="modal-subtitle">اترك لنا معالجة الشراء والدفع تلقائياً</p>
        
        <div class="package-summary">
          <h3>${packageName}</h3>
          <p class="price-display">${price} جنيه</p>
        </div>

        <form id="autoCheckoutForm">
          <div class="form-group">
            <label for="userPhone">رقم الهاتف (محفظة فودافون كاش):</label>
            <input 
              type="tel" 
              id="userPhone" 
              name="phone" 
              placeholder="01xxxxxxxxx" 
              pattern="01[0-2]\d{8}" 
              required 
            />
            <small>الرقم المسجل في محفظة فودافون كاش</small>
          </div>

          <div class="form-group">
            <label for="gameId">معرف اللعبة (Game ID):</label>
            <input 
              type="text" 
              id="gameId" 
              name="gameId" 
              placeholder="أدخل معرف حسابك في اللعبة" 
              required 
            />
          </div>

          <div class="form-group">
            <label for="gamePlatform">منصة اللعبة:</label>
            <select id="gamePlatform" name="platform" required>
              <option value="">اختر المنصة</option>
              <option value="mobile">الهاتف الذكي</option>
              <option value="pc">الحاسوب</option>
              <option value="console">أجهزة الألعاب</option>
            </select>
          </div>

          <div class="payment-info">
            <h4>معلومات الدفع:</h4>
            <p class="payment-method">
              <strong>طريقة الدفع:</strong> محفظة فودافون كاش
            </p>
            <p class="agreement-note">
              ✓ سيتم خصم المبلغ من محفظتك تلقائياً
            </p>
          </div>

          <div class="terms-check">
            <input type="checkbox" id="agreeTerms" required />
            <label for="agreeTerms">
              أوافق على معالجة الطلب تلقائياً وفقاً للشروط والأحكام
            </label>
          </div>

          <button type="submit" class="btn-submit-checkout">
            ابدأ الشراء التلقائي
          </button>
        </form>

        <div class="benefits">
          <p><strong>مميزات الشراء التلقائي:</strong></p>
          <ul>
            <li>✓ معالجة فورية للطلب</li>
            <li>✓ بدون الحاجة لتدخل يدوي</li>
            <li>✓ إشعارات تلقائية بحالة الطلب</li>
            <li>✓ دعم 24/7</li>
          </ul>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
    this.attachFormListener(packageName, price);
  }

  /**
   * إرفاق مستمع نموذج الشراء
   */
  attachFormListener(packageName, price) {
    const form = document.getElementById('autoCheckoutForm');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.submitAutoCheckout(form, packageName, price);
    });
  }

  /**
   * إرسال طلب الشراء التلقائي
   */
  async submitAutoCheckout(form, packageName, price) {
    const formData = new FormData(form);
    const userInfo = {
      phoneNumber: formData.get('phone'),
      gameId: formData.get('gameId'),
      platform: formData.get('platform'),
      userId: this.generateUserId()
    };

    // إنشاء الطلب
    const packageData = {
      name: packageName,
      price: price,
      quantity: this.getPackageQuantity(packageName)
    };

    const order = aiProcessor.createOrder(packageData, userInfo);
    
    // بدء معالجة الطلب
    aiProcessor.processOrder(order).then(result => {
      if (result.success) {
        this.showSuccessMessage(order);
      } else {
        this.showErrorMessage(result.error);
      }
    });
  }

  /**
   * توليد معرف المستخدم الفريد
   */
  generateUserId() {
    return `USER-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * الحصول على كمية الباقة
   */
  getPackageQuantity(packageName) {
    const quantityMap = {
      '100 UC': 100,
      '300 UC': 300,
      '600 UC': 600,
      '1200 UC': 1200,
      '1800 UC': 1800,
      '100 Diamonds': 100,
      '300 Diamonds': 300,
      '600 Diamonds': 600,
      '1200 Diamonds': 1200,
      '2400 Diamonds': 2400
    };
    return quantityMap[packageName] || 0;
  }

  /**
   * عرض رسالة نجاح
   */
  showSuccessMessage(order) {
    alert(`✅ تم استقبال الطلب بنجاح!\n
معرف الطلب: ${order.id}
سيتم معالجته تلقائياً قريباً.
ستتلقى إشعار عند إتمام الشحن.`);
    document.getElementById('autoCheckoutModal').remove();
  }

  /**
   * عرض رسالة خطأ
   */
  showErrorMessage(error) {
    alert(`❌ حدث خطأ: ${error}\nيرجى المحاولة مرة أخرى.`);
  }
}

// تهيئة الواجهة عند تحميل الصفحة
document.addEventListener('DOMContentLoaded', () => {
  new AutoCheckoutUI();
});
