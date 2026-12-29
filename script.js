
const menuButton = document.getElementById('menuButton');
const navigation = document.getElementById('navigation');

if (menuButton && navigation) {
  menuButton.addEventListener('click', () => {
    const open = navigation.classList.toggle('open');
    menuButton.classList.toggle('active', open);
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && navigation.classList.contains('open')) {
      navigation.classList.remove('open');
      menuButton.classList.remove('active');
      menuButton.setAttribute('aria-expanded', 'false');
      menuButton.setAttribute('aria-label', 'Open navigation menu');
      menuButton.focus();
    }
  });

  document.querySelectorAll('#navigation a').forEach(link => {
    link.addEventListener('click', () => {
      navigation.classList.remove('open');
      menuButton.classList.remove('active');
      menuButton.setAttribute('aria-expanded', 'false');
      menuButton.setAttribute('aria-label', 'Open navigation menu');
    });
  });

  document.addEventListener('click', event => {
    if (!navigation.classList.contains('open')) return;
    if (navigation.contains(event.target) || menuButton.contains(event.target)) return;
    navigation.classList.remove('open');
    menuButton.classList.remove('active');
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Open navigation menu');
  });
}

const dateInput = document.getElementById('date');

function refreshBookingDateMinimum() {
  if (!dateInput) return;

  const today = new Date();
  const localToday = new Date(
    today.getTime() - today.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 10);

  dateInput.min = localToday;
}

if (dateInput) {
  refreshBookingDateMinimum();
  dateInput.addEventListener('focus', refreshBookingDateMinimum);
  window.addEventListener('focus', refreshBookingDateMinimum);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshBookingDateMinimum();
  });
}

const year = document.getElementById('year');
if (year) year.textContent = new Date().getFullYear();

// Supabase connection
const SUPABASE_URL = 'https://fmuypxuoejddafphygwl.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_NX_Mna1_gFmouvhuRGkHqw_fmcYKR5H';

// Keep public booking submissions separate from any administrator login session.
const publicBookingClient = window.supabase?.createClient
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storageKey: 'rooted-families-public-booking'
      }
    })
  : null;

// Booking form submission
const bookingHours = document.getElementById('hours');
const bookingEstimate = document.getElementById('bookingEstimate');

if (bookingHours && bookingEstimate) {
  const updateBookingEstimate = () => {
    const selectedHours = bookingHours.value;
    const hoursMatch = selectedHours.match(/^(\d+) hour/);

    if (!hoursMatch) {
      bookingEstimate.textContent = 'Custom session pricing will be discussed with you before your appointment is confirmed. A $50 deposit is required to secure your session.';
      return;
    }

    const total = Number(hoursMatch[1]) * 100;
    bookingEstimate.textContent = `Session price estimate: $${total} for ${hoursMatch[1]} ${Number(hoursMatch[1]) === 1 ? 'hour' : 'hours'}. A $50 deposit is required to secure your session; final booking details will be confirmed by Rooted Families.`;
  };

  bookingHours.addEventListener('change', updateBookingEstimate);
  updateBookingEstimate();
}

const bookingForm = document.getElementById('bookingForm');
const sourceField = document.getElementById('referralSource');
const suggestedSource = window.RFGrowth?.source(new URLSearchParams(window.location.search).get('source'));
if(sourceField&&suggestedSource)sourceField.value=suggestedSource;
const referralField=document.getElementById('referralCode');
const rawReferral=new URLSearchParams(window.location.search).get('ref')||'';
const normalizeReferral=v=>/^[a-f0-9]{32}$/i.test(v||'')?v.toLowerCase():null;
const suggestedReferral=normalizeReferral(rawReferral);
if(referralField&&suggestedReferral){referralField.value=suggestedReferral;const details=document.getElementById('referral-code-details');if(details)details.open=true;if(sourceField&&!suggestedSource)sourceField.value='friend_family';}
const bookingSuccessDialog = document.getElementById('bookingSuccessDialog');
const bookingSuccessClose = document.getElementById('bookingSuccessClose');
let bookingInFlight = false;

bookingSuccessClose?.addEventListener('click', () => bookingSuccessDialog?.close());

if (bookingForm) {
  bookingForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (bookingInFlight) return;

    // Refresh the local date limit in case the page stayed open across midnight.
    refreshBookingDateMinimum();
    if (!bookingForm.reportValidity()) return;

    const statusMessage = document.getElementById('bookingStatus');

    if (!publicBookingClient) {
      if (statusMessage) {
        statusMessage.textContent = 'The booking service is temporarily unavailable. Please contact rootedfamilies@icloud.com to request your session.';
      }
      return;
    }

    const value = id =>
      document.getElementById(id)?.value.trim() || '';

    const name = value('name');
    const email = value('email');
    const phone = value('phone');
    const date = value('date');
    const time = value('time');
    const category = value('type');
    const hours = value('hours');
    const location = value('location');
    const extraMessage = value('message');

    const message = [
      `Session length: ${hours || 'Not specified'}`,
      `Location preference: ${location || 'Not specified'}`,
      '',
      'Additional details:',
      extraMessage || 'None provided'
    ].join('\n');

    const booking = {
      name,
      email,
      phone,
      category,
      date,
      time,
      message,
      status: 'pending',
      referral_source: window.RFGrowth?.source(value('referralSource')) || null,
      marketing_requested: document.getElementById('marketingRequested')?.checked === true,
      referral_code: normalizeReferral(value('referralCode'))
    };

    const submitButton = bookingForm.querySelector(
      'button[type="submit"]'
    );

    bookingInFlight = true;
    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = 'Submitting...';
    }
    bookingForm.setAttribute('aria-busy', 'true');
    if (statusMessage) statusMessage.textContent = 'Submitting your appointment request...';

    try {
      const { error } = await publicBookingClient
        .from('Bookings')
        .insert([booking]);

      if (error) throw error;

      // The request is already saved. A dialog failure must not report a failed submission.
      const successText = 'Your booking request has been sent to Rooted Families. We’ll review your request and follow up with you by email soon. Your appointment is not confirmed until we contact you.';
      if (statusMessage) statusMessage.textContent = successText;
      bookingForm.reset();
      bookingHours?.dispatchEvent(new Event('change'));

      try {
        if (bookingSuccessDialog?.showModal) {
          bookingSuccessDialog.showModal();
          if (statusMessage) statusMessage.textContent = '';
        }
      } catch (dialogError) {
        console.warn('Booking confirmation dialog unavailable:', dialogError);
      }

    } catch (error) {
      console.error('Booking submission error:', error);
      if (statusMessage) {
        statusMessage.textContent = 'We could not submit your booking request. Please try again or contact rootedfamilies@icloud.com.';
      }
    } finally {
      bookingInFlight = false;
      bookingForm.removeAttribute('aria-busy');
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = 'Send Appointment Request';
      }
    }
  });
}

// Homepage photo carousel
(() => {
  const carousel = document.querySelector('.hero-carousel');
  if (!carousel) return;

  const slides = Array.from(
    carousel.querySelectorAll('.hero-slide')
  );

  if (!slides.length) return;

  const counter = carousel.querySelector('.carousel-count');
  const toggleButton = carousel.querySelector('.carousel-toggle');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let current = 0;
  let requested = 0;
  let requestVersion = 0;
  let loadingSlide = false;
  let timer;
  let isPaused = reducedMotion.matches;
  let manualPlay = false;

  const updateToggle = () => {
    if (!toggleButton) return;
    toggleButton.textContent = isPaused ? 'Play' : 'Pause';
    toggleButton.setAttribute('aria-label', isPaused ? 'Play slideshow' : 'Pause slideshow');
    toggleButton.setAttribute('aria-pressed', String(isPaused));
  };

  // Prepare only the upcoming image to avoid downloading the entire gallery at once.
  const preloadNext = () => {
    const nextImage = slides[(current + 1) % slides.length]?.querySelector('img');
    if (nextImage && !nextImage.complete) {
      nextImage.fetchPriority = 'low';
      nextImage.loading = 'eager';
    }
  };

  const show = async index => {
    const target = (index + slides.length) % slides.length;
    requested = target;
    const version = ++requestVersion;
    const img = slides[target].querySelector('img');
    loadingSlide = true;

    // Preserve the visible photograph until the requested one has loaded.
    if (img) {
      img.fetchPriority = 'auto';
      img.loading = 'eager';
      try {
        if (img.decode) {
          await img.decode();
        } else if (!img.complete) {
          await new Promise((resolve, reject) => {
            img.addEventListener('load', resolve, { once: true });
            img.addEventListener('error', reject, { once: true });
          });
        }
        if (!img.naturalWidth) throw new Error('Photo unavailable');
      } catch (error) {
        if (version === requestVersion) {
          loadingSlide = false;
          requested = current;
          console.warn('Carousel photograph could not be loaded:', error);
        }
        return;
      }
    }
    if (version !== requestVersion) return;
    current = target;
    loadingSlide = false;

    slides.forEach((slide, i) => {
      const active = i === current;
      slide.classList.toggle('is-active', active);
      slide.setAttribute('aria-hidden', String(!active));
      slide.setAttribute('aria-label', (i + 1) + ' of ' + slides.length);
    });

    if (counter) {
      counter.textContent =
        String(current + 1).padStart(2, '0') +
        ' / ' +
        String(slides.length).padStart(2, '0');
    }
    preloadNext();
  };

  const stop = () => window.clearInterval(timer);
  const restart = () => {
    stop();
    if (isPaused || document.hidden || (!manualPlay && (carousel.matches(':hover') || carousel.contains(document.activeElement)))) return;
    timer = window.setInterval(() => {
      if (!loadingSlide) show(current + 1);
    }, 5000);
  };

  toggleButton?.addEventListener('click', () => {
    isPaused = !isPaused;
    manualPlay = !isPaused;
    updateToggle();
    if (isPaused) stop();
    else restart();
  });

  updateToggle();

  // Respect changes to the visitor's reduced-motion preference while the page is open.
  reducedMotion.addEventListener?.('change', event => {
    if (event.matches) {
      isPaused = true;
      manualPlay = false;
      stop();
      updateToggle();
    }
  });

  carousel.addEventListener('mouseenter', stop);
  carousel.addEventListener('mouseleave', restart);
  carousel.addEventListener('focusin', stop);
  carousel.addEventListener('focusout', event => {
    if (!carousel.contains(event.relatedTarget)) restart();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else restart();
  });

  carousel.querySelector('.carousel-prev')?.addEventListener(
    'click',
    () => {
      show(requested - 1);
      restart();
    }
  );

  carousel.querySelector('.carousel-next')?.addEventListener(
    'click',
    () => {
      show(requested + 1);
      restart();
    }
  );

  preloadNext();
  if (!reducedMotion.matches) {
    restart();
  }
})();


// Hide the floating mobile booking shortcut while the booking form is on screen.
(() => {
  const booking = document.getElementById('booking');
  const shortcut = document.querySelector('.mobile-book');
  if (!booking || !shortcut || !('IntersectionObserver' in window)) return;

  const observer = new IntersectionObserver(entries => {
    const visible = entries.some(entry => entry.isIntersecting);
    shortcut.classList.toggle('is-hidden', visible);
    shortcut.setAttribute('aria-hidden', String(visible));
    shortcut.tabIndex = visible ? -1 : 0;
  }, { threshold: 0.12 });

  observer.observe(booking);
})();

(() => {
  const share=document.getElementById('shareWebsite'),copy=document.getElementById('copyWebsite'),link=document.getElementById('shareWebsiteLink'),status=document.getElementById('shareStatus');
  if(!share||!copy||!link||!status)return;
  const url='https://rootedfamilies.world/';
  const feedback=text=>{status.textContent=text;};
  if(typeof navigator.share==='function'){
    share.hidden=false;
    share.addEventListener('click',async()=>{
      feedback('');
      try{await navigator.share({title:'Rooted Families Photo Studios',text:'Capturing the connections that last.',url});feedback('Sharing options opened.');}
      catch(error){if(error?.name!=='AbortError')feedback('Sharing is unavailable. Copy the website link instead.');}
    });
  }
  if(navigator.clipboard&&typeof navigator.clipboard.writeText==='function'){
    copy.hidden=false;
    copy.addEventListener('click',async()=>{
      try{await navigator.clipboard.writeText(url);feedback('Website link copied.');}
      catch(_){feedback('Could not copy automatically. Select or long-press the website link to copy it.');}
    });
  }
})();
