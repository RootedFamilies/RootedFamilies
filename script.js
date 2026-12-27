const menuButton = document.getElementById('menuButton');
const navigation = document.getElementById('navigation');

menuButton.addEventListener('click', () => {
  const open = navigation.classList.toggle('open');
  menuButton.classList.toggle('active', open);
  menuButton.setAttribute('aria-expanded', String(open));
});

document.querySelectorAll('#navigation a').forEach(link => {
  link.addEventListener('click', () => {
    navigation.classList.remove('open');
    menuButton.classList.remove('active');
    menuButton.setAttribute('aria-expanded', 'false');
  });
});

const dateInput = document.getElementById('date');
const today = new Date();
const localToday = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
dateInput.min = localToday;
document.getElementById('year').textContent = new Date().getFullYear();

document.getElementById('bookingForm').addEventListener('submit', event => {
  event.preventDefault();
  const value = id => document.getElementById(id).value.trim();
  const name = value('name');
  const email = value('email');
  const phone = value('phone');
  const date = value('date');
  const time = value('time');
  const type = value('type');
  const hours = value('hours');
  const location = value('location');
  const message = value('message') || 'Not provided';

  const subject = encodeURIComponent(`Photo Shoot Appointment Request - ${name}`);
  const body = encodeURIComponent(`Hello Rooted Families Photo Studios,\n\nI would like to request a photo shoot appointment.\n\nName: ${name}\nEmail: ${email}\nPhone: ${phone}\nPreferred date: ${date}\nPreferred time: ${time}\nSession type: ${type}\nSession length: ${hours}\nLocation preference: ${location}\n\nSession details:\n${message}\n\nI understand that the $50 security deposit is required to reserve a session and that all fees and deposits are final and non-refundable. I understand this is an appointment request and that my time is not confirmed until Rooted Families replies.\n\nThank you.`);
  window.location.href = `mailto:rootedfamilies@icloud.com?subject=${subject}&body=${body}`;
});


// Homepage photo carousel — uses the existing RootedFamilies gallery images.
(() => {
  const carousel = document.querySelector('.hero-carousel');
  if (!carousel) return;
  const slides = Array.from(carousel.querySelectorAll('.hero-slide'));
  const counter = carousel.querySelector('.carousel-count');
  let current = 0;
  let timer;
  const show = index => {
    current = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => slide.classList.toggle('is-active', i === current));
    if (counter) counter.textContent = String(current + 1).padStart(2,'0') + ' / ' + String(slides.length).padStart(2,'0');
  };
  const restart = () => {
    window.clearInterval(timer);
    timer = window.setInterval(() => show(current + 1), 5000);
  };
  carousel.querySelector('.carousel-prev')?.addEventListener('click', () => { show(current - 1); restart(); });
  carousel.querySelector('.carousel-next')?.addEventListener('click', () => { show(current + 1); restart(); });
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) restart();
})();
