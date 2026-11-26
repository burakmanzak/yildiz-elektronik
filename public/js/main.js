// Küçük istemci tarafı yardımcıları — site JS olmadan da çalışır.
(function () {
  // Mobil kategori menüsü
  const menuBtn = document.querySelector('[data-menu]');
  const nav = document.getElementById('catnav');
  if (menuBtn && nav) {
    menuBtn.addEventListener('click', () => {
      const open = nav.classList.toggle('is-open');
      menuBtn.setAttribute('aria-expanded', open);
    });
  }

  // Seçim değişince formu gönder (sıralama, durum vb.)
  document.querySelectorAll('[data-autosubmit]').forEach(el => {
    el.addEventListener('change', () => el.form && el.form.submit());
  });

  // Silme onayı
  document.querySelectorAll('form[data-confirm]').forEach(form => {
    form.addEventListener('submit', e => {
      if (!window.confirm(form.dataset.confirm)) e.preventDefault();
    });
  });

  // Mobilde filtreler kapalı başlasın
  const filters = document.querySelector('.filters__box');
  if (filters && window.matchMedia('(max-width: 900px)').matches) filters.removeAttribute('open');

  // Görsel URL önizleme (yönetim paneli)
  document.querySelectorAll('[data-preview]').forEach(input => {
    const img = document.querySelector(input.dataset.preview);
    input.addEventListener('change', () => { if (img) img.src = input.value || '/img/placeholder.svg'; });
  });

  // Seçilen fotoğrafı yüklemeden önce göster, boyutu kontrol et
  document.querySelectorAll('[data-file-preview]').forEach(input => {
    const img = document.querySelector(input.dataset.filePreview);
    const original = img ? img.src : '';
    input.addEventListener('change', () => {
      const file = input.files && input.files[0];
      const field = input.closest('.field');
      const err = field && field.querySelector('.field__err');
      let msg = '';
      if (file && !/^image\/(jpeg|png|webp)$/.test(file.type)) msg = 'Yalnızca JPG, PNG veya WEBP fotoğraf yükleyebilirsiniz.';
      else if (file && file.size > Number(input.dataset.maxMb || 5) * 1024 * 1024) msg = `Fotoğraf en fazla ${input.dataset.maxMb || 5} MB olabilir.`;
      if (err) err.textContent = msg;
      input.closest('.photo')?.classList.toggle('has-error', !!msg);
      if (msg) { input.value = ''; if (img) img.src = original; return; }
      if (file && img) img.src = URL.createObjectURL(file);
      else if (img) img.src = original;
    });
  });

  // Kategori adından slug üret (yalnızca slug boşken)
  document.querySelectorAll('[data-slug-source]').forEach(input => {
    const target = document.querySelector(input.dataset.slugSource);
    const map = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', İ: 'i' };
    input.addEventListener('input', () => {
      if (!target || target.dataset.touched) return;
      target.value = input.value.toLocaleLowerCase('tr').replace(/[çğıöşüİ]/g, c => map[c] || c)
        .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    });
    if (target) target.addEventListener('input', () => { target.dataset.touched = '1'; });
  });

  // İstemci tarafı doğrulama: tarayıcının kurallarını kullanır, mesajları Türkçe gösterir.
  // Asıl doğrulama sunucuda yapılır.
  const messages = {
    valueMissing: 'Bu alan zorunlu.',
    tooShort: el => `En az ${el.minLength} karakter girin.`,
    tooLong: el => `En fazla ${el.maxLength} karakter girebilirsiniz.`,
    patternMismatch: 'Biçim uygun değil.',
    typeMismatch: el => (el.type === 'email' ? 'Geçerli bir e-posta adresi girin.' : 'Biçim uygun değil.'),
  };
  const phoneOk = v => {
    let d = v.replace(/\D/g, '');
    if (d.startsWith('90') && d.length === 12) d = d.slice(2);
    if (d.startsWith('0') && d.length === 11) d = d.slice(1);
    return /^[2-5]\d{9}$/.test(d);
  };
  function check(el) {
    const field = el.closest('.field');
    const err = field && field.querySelector('.field__err');
    let msg = '';
    if (el.dataset.match && el.value !== (document.querySelector(el.dataset.match) || {}).value) msg = 'Şifreler eşleşmiyor.';
    else if (el.dataset.password && el.value && !(/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(el.value) && /\d/.test(el.value)) && el.value.length >= 8) msg = 'Şifre en az bir harf ve bir rakam içermeli.';
    else if (el.type === 'tel' && el.value && !phoneOk(el.value)) msg = 'Geçerli bir telefon numarası girin (ör. 0532 123 45 67).';
    else if (el.type === 'checkbox' && el.required && !el.checked) msg = 'Devam etmek için onay vermeniz gerekiyor.';
    else if (!el.validity.valid) {
      for (const k of Object.keys(messages)) {
        if (el.validity[k]) { msg = typeof messages[k] === 'function' ? messages[k](el) : messages[k]; break; }
      }
    }
    if (field) field.classList.toggle('has-error', !!msg);
    if (err) err.textContent = msg;
    return !msg;
  }
  document.querySelectorAll('form[data-validate]').forEach(form => {
    const fields = form.querySelectorAll('input:not([type=hidden]), select, textarea');
    fields.forEach(el => {
      el.addEventListener('blur', () => { if (el.value || el.type === 'checkbox') check(el); });
      el.addEventListener('input', () => { if (el.closest('.has-error')) check(el); });
    });
    form.addEventListener('submit', e => {
      let firstBad = null;
      fields.forEach(el => { if (el.closest('.hp')) return; if (!check(el) && !firstBad) firstBad = el; });
      if (firstBad) { e.preventDefault(); firstBad.focus(); }
    });
  });
})();
