const packageButtons = document.querySelectorAll('.btn-order-package');
packageButtons.forEach(btn => {
  btn.addEventListener('click', event => {
    event.preventDefault();

    const packageName = btn.dataset.packageName;
    const price = Number(btn.dataset.packagePrice || 0);
    if (!packageName || !price) return;

    window.paymentUI.openSecurePaymentModal(packageName, price);
  });
});
 