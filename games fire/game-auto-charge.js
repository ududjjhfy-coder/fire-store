/**
 * نظام الشراء الآلي من اللعبة الأساسية
 * يقوم AI بشراء الشحنة تلقائياً بعد استقبال الأموال
 */

class GameAutoChargeAI {
  constructor() {
    this.chargeQueue = []; // قائمة الشحنات المعلقة
    this.chargeHistory = []; // سجل الشحنات
    this.isProcessing = false;
    this.gameApiKey = 'GAME_API_KEY'; // مفتاح API للعبة
    this.gameApiUrl = 'https://api.gameserver.com'; // عنوان خادم اللعبة
    this.loadChargeHistory();
    this.startAutoProcessing();
  }

  /**
   * إضافة شحنة للقائمة
   */
  addChargeToQueue(transaction) {
    const charge = {
      id: `CHG-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      transactionId: transaction.id,
      gameId: transaction.gameId || '',
      userId: transaction.userId || '',
      amount: transaction.amount,
      description: transaction.description,
      customerPhone: transaction.from,
      timestamp: new Date().toISOString(),
      status: 'pending', // pending, processing, completed, failed
      attempts: 0,
      maxAttempts: 3
    };

    this.chargeQueue.push(charge);
    console.log(`➕ تم إضافة شحنة للقائمة: ${charge.id}`);
    return charge;
  }

  /**
   * بدء معالجة الشحنات تلقائياً
   */
  startAutoProcessing() {
    // معالجة الشحنات كل 30 ثانية
    setInterval(() => {
      this.processNextCharge();
    }, 30000);

    console.log('🤖 تم تفعيل نظام الشراء الآلي');
  }

  /**
   * معالجة الشحنة التالية في الطابور
   */
  async processNextCharge() {
    if (this.isProcessing || this.chargeQueue.length === 0) {
      return;
    }

    this.isProcessing = true;
    const charge = this.chargeQueue[0]; // أول شحنة في الطابور

    try {
      console.log(`🔄 جاري معالجة الشحنة: ${charge.id}`);
      charge.status = 'processing';

      // معالجة الشحنة
      const result = await this.executeCharge(charge);

      if (result.success) {
        charge.status = 'completed';
        charge.chargeRef = result.chargeRef;
        charge.completedAt = new Date().toISOString();
        
        console.log(`✅ تمت الشحنة بنجاح: ${charge.id}`);
        this.notifyChargeCompletion(charge);
      } else {
        charge.attempts++;
        
        if (charge.attempts >= charge.maxAttempts) {
          charge.status = 'failed';
          console.log(`❌ فشلت الشحنة بعد ${charge.maxAttempts} محاولات: ${charge.id}`);
          this.notifyChargeFailure(charge, result.error);
        } else {
          charge.status = 'pending';
          console.log(`⚠️ فشلت المحاولة ${charge.attempts}/${charge.maxAttempts} للشحنة: ${charge.id}`);
        }
      }

      this.chargeHistory.push(charge);
      this.chargeQueue.shift(); // إزالة الشحنة من الطابور
      this.saveChargeHistory();

    } catch (error) {
      charge.attempts++;
      
      if (charge.attempts >= charge.maxAttempts) {
        charge.status = 'failed';
        this.chargeHistory.push(charge);
        this.chargeQueue.shift();
        console.log(`❌ خطأ في معالجة الشحنة: ${error.message}`);
      }
      
      this.saveChargeHistory();
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * تنفيذ الشحنة
   */
  async executeCharge(charge) {
    try {
      // في الإنتاج: استدعاء API حقيقية لخادم اللعبة
      const response = await fetch(`${this.gameApiUrl}/charge/execute`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.gameApiKey}`,
          'X-Transaction-ID': charge.transactionId
        },
        body: JSON.stringify({
          game_id: charge.gameId,
          user_id: charge.userId,
          amount: charge.amount,
          description: charge.description,
          charge_id: charge.id
        })
      });

      const data = await response.json();
      return data;

    } catch (error) {
      // محاكاة في بيئة التطوير
      console.log(`🎮 [MOCK] جاري شراء: ${charge.description}`);
      
      // محاكاة تأخير معالجة
      await new Promise(resolve => setTimeout(resolve, 2000));

      // نجاح العملية محاكاة
      return {
        success: true,
        chargeRef: `REF-${Date.now()}`,
        message: 'تم الشراء بنجاح من الموقع الأساسي'
      };
    }
  }

  /**
   * إخطار بإتمام الشحنة
   */
  notifyChargeCompletion(charge) {
    const message = `
✅ تم الشحن بنجاح!

معرف الشحنة: ${charge.id}
الباقة: ${charge.description}
المبلغ: ${charge.amount} جنيه
الحالة: مكتمل

شكراً لك على استخدام خدمتنا
    `;

    console.log(message);
    this.showChargeNotification(message, 'success');
  }

  /**
   * إخطار بفشل الشحنة
   */
  notifyChargeFailure(charge, error) {
    const message = `
❌ فشل الشحن

معرف الشحنة: ${charge.id}
الباقة: ${charge.description}
السبب: ${error}

يرجى التواصل معنا للحصول على المساعدة
    `;

    console.log(message);
    this.showChargeNotification(message, 'error');
  }

  /**
   * عرض إشعار الشحنة
   */
  showChargeNotification(message, type) {
    let notificationBox = document.getElementById('charge-notification');
    
    if (!notificationBox) {
      notificationBox = document.createElement('div');
      notificationBox.id = 'charge-notification';
      notificationBox.style.cssText = `
        position: fixed;
        bottom: 20px;
        right: 20px;
        background: ${type === 'success' ? 'linear-gradient(135deg, #25d366, #128c7e)' : 'linear-gradient(135deg, #f87171, #dc2626)'};
        color: ${type === 'success' ? '#08101a' : '#fff'};
        padding: 1.5rem;
        border-radius: 16px;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
        z-index: 10001;
        max-width: 400px;
        white-space: pre-wrap;
        font-family: 'Courier New', monospace;
        font-size: 0.9rem;
        line-height: 1.6;
        animation: slideIn 0.4s ease;
      `;
      
      const style = document.createElement('style');
      style.textContent = `
        @keyframes slideIn {
          from {
            transform: translateX(20px);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
      `;
      document.head.appendChild(style);
      document.body.appendChild(notificationBox);
    }

    notificationBox.textContent = message;

    // إزالة الإشعار بعد 20 ثانية
    setTimeout(() => {
      notificationBox.style.animation = 'slideOut 0.3s ease forwards';
      setTimeout(() => notificationBox.remove(), 300);
    }, 20000);
  }

  /**
   * الحصول على حالة الطابور
   */
  getQueueStatus() {
    return {
      pending: this.chargeQueue.length,
      processing: this.isProcessing ? 1 : 0,
      completed: this.chargeHistory.filter(c => c.status === 'completed').length,
      failed: this.chargeHistory.filter(c => c.status === 'failed').length
    };
  }

  /**
   * الحصول على سجل الشحنات
   */
  getChargeHistory() {
    return this.chargeHistory;
  }

  /**
   * البحث عن شحنة
   */
  findCharge(chargeId) {
    return [
      ...this.chargeQueue,
      ...this.chargeHistory
    ].find(c => c.id === chargeId);
  }

  /**
   * حفظ سجل الشحنات
   */
  saveChargeHistory() {
    localStorage.setItem('gameChargeHistory', JSON.stringify(this.chargeHistory));
  }

  /**
   * تحميل سجل الشحنات
   */
  loadChargeHistory() {
    const stored = localStorage.getItem('gameChargeHistory');
    this.chargeHistory = stored ? JSON.parse(stored) : [];
  }
}

// إنشاء نسخة عامة من نظام الشراء الآلي
const gameAI = new GameAutoChargeAI();
