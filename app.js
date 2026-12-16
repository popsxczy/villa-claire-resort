/**
 * VILLA CLAIRE PRIVATE RESORT - FRONTEND APPLICATION LOGIC
 * Handles dual-database sync (localStorage + Google Apps Script),
 * live calendar availability, dynamic pricing, payment checkout, and feedback.
 */

const STORAGE_KEYS = {
  BOOKINGS: "villa_claire_bookings_v1",
  FEEDBACK: "villa_claire_feedback_v1"
};

let state = {
  bookings: [],
  feedback: [],
  currentMonth: new Date().getMonth(),
  currentYear: new Date().getFullYear(),
  selectedDate: "",
  selectedChannel: "gcash",
  pendingBooking: null
};

// Format PHP currency
const formatPHP = (amount) => "₱" + Number(amount || 0).toLocaleString("en-PH");

// Seed realistic initial demo data if localStorage is empty
function seedInitialData() {
  const existingBookings = JSON.parse(localStorage.getItem(STORAGE_KEYS.BOOKINGS) || "null");
  if (!existingBookings) {
    const today = new Date();
    const d1 = new Date(today.getFullYear(), today.getMonth(), Math.min(today.getDate() + 3, 27))
      .toISOString().split("T")[0];
    const d2 = new Date(today.getFullYear(), today.getMonth(), Math.min(today.getDate() + 6, 28))
      .toISOString().split("T")[0];

    const sampleBookings = [
      {
        bookingId: "VC-1001",
        date: d1,
        shift: "day",
        guestName: "Angela Mendoza",
        contactNumber: "0917 888 1122",
        totalAmount: RESORT_CONFIG.shifts.day.rate,
        amountPaid: RESORT_CONFIG.shifts.day.rate * RESORT_CONFIG.downpaymentPercentage,
        balanceDue: RESORT_CONFIG.shifts.day.rate * (1 - RESORT_CONFIG.downpaymentPercentage),
        paymentChannel: "GCash",
        status: "50% DP"
      },
      {
        bookingId: "VC-1002",
        date: d2,
        shift: "overnight22",
        guestName: "Marco Reyes",
        contactNumber: "0918 444 9900",
        totalAmount: RESORT_CONFIG.shifts.overnight22.rate,
        amountPaid: RESORT_CONFIG.shifts.overnight22.rate,
        balanceDue: 0,
        paymentChannel: "BDO",
        status: "Paid"
      }
    ];
    localStorage.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify(sampleBookings));
  }

  const existingFeedback = JSON.parse(localStorage.getItem(STORAGE_KEYS.FEEDBACK) || "null");
  if (!existingFeedback) {
    const sampleFeedback = [
      {
        date: "2026-12-10",
        name: "Camille Bautista",
        cleanliness: 5,
        amenities: 5,
        caretaker: 5,
        overall: 5,
        comments: "Super clean rooms and pool! The water blasters and karaoke room kept everyone entertained all night."
      },
      {
        date: "2026-12-14",
        name: "Jomar Villanueva",
        cleanliness: 5,
        amenities: 5,
        caretaker: 5,
        overall: 5,
        comments: "Very accommodating caretaker and spacious celebration hall for our family reunion in San Pedro."
      }
    ];
    localStorage.setItem(STORAGE_KEYS.FEEDBACK, JSON.stringify(sampleFeedback));
  }
}

// Dual Database Load: Reads localStorage immediately, then syncs with Google Sheets if configured
async function syncDatabase() {
  seedInitialData();
  state.bookings = JSON.parse(localStorage.getItem(STORAGE_KEYS.BOOKINGS) || "[]");
  state.feedback = JSON.parse(localStorage.getItem(STORAGE_KEYS.FEEDBACK) || "[]");

  const statusText = document.getElementById("sync-status-text");

  if (!RESORT_CONFIG.googleScriptUrl) {
    if (statusText) {
      statusText.textContent = "Live Demo Mode Active (Local Browser Sync • Ready for Google Sheets)";
    }
    return;
  }

  try {
    if (statusText) statusText.textContent = "Syncing live schedule with Google Sheets...";
    const res = await fetch(`${RESORT_CONFIG.googleScriptUrl}?action=getAll`);
    const data = await res.json();

    if (data.status === "success") {
      if (Array.isArray(data.bookings)) {
        state.bookings = data.bookings;
        localStorage.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify(data.bookings));
      }
      if (Array.isArray(data.feedback)) {
        state.feedback = data.feedback;
        localStorage.setItem(STORAGE_KEYS.FEEDBACK, JSON.stringify(data.feedback));
      }
      if (statusText) statusText.textContent = "Synced Live with Villa Claire Google Sheets";
    }
  } catch (err) {
    console.warn("Google Sheets sync fallback to localStorage:", err);
    if (statusText) statusText.textContent = "Offline/Demo Cache Active";
  }
}

// Save a new reservation to both localStorage and Google Sheets
async function saveBookingRecord(booking) {
  state.bookings.push(booking);
  localStorage.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify(state.bookings));

  if (RESORT_CONFIG.googleScriptUrl) {
    try {
      await fetch(RESORT_CONFIG.googleScriptUrl, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "addBooking", payload: booking })
      });
    } catch (err) {
      console.error("Failed to push booking to Google Sheets:", err);
    }
  }
}

// Save guest feedback to both localStorage and Google Sheets
async function saveFeedbackRecord(entry) {
  state.feedback.unshift(entry);
  localStorage.setItem(STORAGE_KEYS.FEEDBACK, JSON.stringify(state.feedback));

  if (RESORT_CONFIG.googleScriptUrl) {
    try {
      await fetch(RESORT_CONFIG.googleScriptUrl, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "addFeedback", payload: entry })
      });
    } catch (err) {
      console.error("Failed to push feedback to Google Sheets:", err);
    }
  }
}

// =========================================================
// MAIN BOOKING PAGE INITIALIZATION (index.html)
// =========================================================
function initBookingPage() {
  const ratesContainer = document.getElementById("rates-cards-container");
  if (!ratesContainer) return; // Exit if on feedback.html

  const dpPct = Math.round(RESORT_CONFIG.downpaymentPercentage * 100);
  document.getElementById("dp-percent-label").textContent = `${dpPct}%`;
  document.getElementById("opt-dp").textContent = `${dpPct}% Downpayment`;
  document.getElementById("footer-messenger-link").href = `https://m.me/${RESORT_CONFIG.messengerPageUsername}`;

  // 1. Render Rate Cards from RESORT_CONFIG
  ratesContainer.innerHTML = Object.values(RESORT_CONFIG.shifts)
    .map((shift) => {
      const dpAmount = shift.rate * RESORT_CONFIG.downpaymentPercentage;
      const isFeatured = shift.id === "overnight22";
      return `
        <div class="rate-card ${isFeatured ? "featured" : ""}">
          <div>
            <span class="rate-badge">${shift.badge}</span>
            <h3>${shift.name}</h3>
            <div class="rate-price">${formatPHP(shift.rate)}</div>
            <ul class="rate-meta">
              <li><strong>Time:</strong> ${shift.time}</li>
              <li><strong>Duration:</strong> ${shift.duration}</li>
              <li><strong>${dpPct}% Downpayment:</strong> ${formatPHP(dpAmount)}</li>
              <li><strong>Inclusions:</strong> Full private resort access</li>
            </ul>
          </div>
          <a href="#booking" class="btn ${isFeatured ? "btn-primary" : "btn-outline"} btn-block"
             onclick="preselectShift('${shift.id}')">
            Select ${shift.name}
          </a>
        </div>
      `;
    })
    .join("");

  // 2. Populate Shift Dropdown
  const shiftSelect = document.getElementById("shift-select");
  shiftSelect.innerHTML = Object.values(RESORT_CONFIG.shifts)
    .map((s) => `<option value="${s.id}">${s.name} (${s.time}) — ${formatPHP(s.rate)}</option>`)
    .join("");

  // Set default date to tomorrow
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split("T")[0];
  const dateInput = document.getElementById("booking-date");
  dateInput.min = new Date().toISOString().split("T")[0];
  dateInput.value = tomorrowStr;
  state.selectedDate = tomorrowStr;

  // Bind Form & Calendar Listeners
  document.getElementById("prev-month-btn").addEventListener("click", () => changeMonth(-1));
  document.getElementById("next-month-btn").addEventListener("click", () => changeMonth(1));
  dateInput.addEventListener("change", (e) => {
    state.selectedDate = e.target.value;
    updateShiftAvailabilityForDate(state.selectedDate);
    renderCalendar();
    recalculatePrice();
  });
  shiftSelect.addEventListener("change", recalculatePrice);
  document.getElementById("payment-type").addEventListener("change", recalculatePrice);
  document.getElementById("payment-method").addEventListener("change", recalculatePrice);
  document.getElementById("booking-form").addEventListener("submit", handleOpenPaymentModal);

  // Modal Controls
  document.getElementById("close-modal-btn").addEventListener("click", closePaymentModal);
  document.getElementById("done-modal-btn").addEventListener("click", closePaymentModal);
  document.getElementById("confirm-payment-btn").addEventListener("click", () => finalizeBooking(false));
  document.getElementById("simulate-payment-btn").addEventListener("click", () => finalizeBooking(true));
  document.getElementById("confirm-onsite-btn").addEventListener("click", () => finalizeBooking(false));

  renderCalendar();
  updateShiftAvailabilityForDate(state.selectedDate);
  recalculatePrice();
  renderReviews();
}

window.preselectShift = function (shiftId) {
  const select = document.getElementById("shift-select");
  if (!select.querySelector(`option[value="${shiftId}"]`).disabled) {
    select.value = shiftId;
    recalculatePrice();
  }
};

// Determine booking status of a specific YYYY-MM-DD date
function getDateStatus(dateStr) {
  const dayBookings = state.bookings.filter(
    (b) => b.date === dateStr && b.status !== "Cancelled"
  );
  const hasDay = dayBookings.some((b) => b.shift === "day");
  const hasNight = dayBookings.some((b) => b.shift === "night");
  const has22 = dayBookings.some((b) => b.shift === "overnight22");

  if (has22 || (hasDay && hasNight)) {
    return { code: "full", label: "Full", hasDay: true, hasNight: true, has22: true };
  }
  if (hasDay) {
    return { code: "day", label: "Day Taken", hasDay: true, hasNight: false, has22: true };
  }
  if (hasNight) {
    return { code: "night", label: "Night Taken", hasDay: false, hasNight: true, has22: true };
  }
  return { code: "available", label: "Open", hasDay: false, hasNight: false, has22: false };
}

function changeMonth(delta) {
  state.currentMonth += delta;
  if (state.currentMonth < 0) {
    state.currentMonth = 11;
    state.currentYear--;
  } else if (state.currentMonth > 11) {
    state.currentMonth = 0;
    state.currentYear++;
  }
  renderCalendar();
}

function renderCalendar() {
  const grid = document.getElementById("calendar-days-grid");
  const title = document.getElementById("calendar-month-year");
  if (!grid) return;

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  title.textContent = `${monthNames[state.currentMonth]} ${state.currentYear}`;

  const firstDay = new Date(state.currentYear, state.currentMonth, 1).getDay();
  const daysInMonth = new Date(state.currentYear, state.currentMonth + 1, 0).getDate();
  const todayStr = new Date().toISOString().split("T")[0];

  let html = "";
  for (let i = 0; i < firstDay; i++) {
    html += `<div class="cal-day empty"></div>`;
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const mm = String(state.currentMonth + 1).padStart(2, "0");
    const dd = String(day).padStart(2, "0");
    const dateStr = `${state.currentYear}-${mm}-${dd}`;
    const isPast = dateStr < todayStr;
    const status = getDateStatus(dateStr);
    const isSelected = state.selectedDate === dateStr;

    let statusClass = "status-available";
    if (status.code === "day") statusClass = "status-day";
    if (status.code === "night") statusClass = "status-night";
    if (status.code === "full") statusClass = "status-full";

    html += `
      <div class="cal-day ${isPast ? "past" : statusClass} ${isSelected ? "selected" : ""}"
           data-date="${dateStr}"
           ${isPast || status.code === "full" ? "" : `onclick="selectCalendarDate('${dateStr}')"`}>
        <span>${day}</span>
        <small>${isPast ? "Past" : status.label}</small>
      </div>
    `;
  }
  grid.innerHTML = html;
}

window.selectCalendarDate = function (dateStr) {
  state.selectedDate = dateStr;
  document.getElementById("booking-date").value = dateStr;
  updateShiftAvailabilityForDate(dateStr);
  renderCalendar();
  recalculatePrice();
};

function updateShiftAvailabilityForDate(dateStr) {
  const select = document.getElementById("shift-select");
  const hint = document.getElementById("shift-availability-hint");
  const status = getDateStatus(dateStr);

  const optDay = select.querySelector('option[value="day"]');
  const optNight = select.querySelector('option[value="night"]');
  const opt22 = select.querySelector('option[value="overnight22"]');

  optDay.disabled = status.hasDay;
  optNight.disabled = status.hasNight;
  opt22.disabled = status.has22;

  if (status.code === "full") {
    hint.textContent = "⚠️ This date is fully booked. Please choose another date.";
  } else if (status.code === "day") {
    hint.textContent = "ℹ️ Day Shift is booked. Night Shift (6:00 PM – 6:00 AM) is still open!";
    if (select.value !== "night") select.value = "night";
  } else if (status.code === "night") {
    hint.textContent = "ℹ️ Night Shift is booked. Day Shift (8:00 AM – 3:00 PM) is still open!";
    if (select.value !== "day") select.value = "day";
  } else {
    hint.textContent = "✓ All shifts (Day, Night, and 22-Hour Overnight) are available on this date.";
  }
}

function recalculatePrice() {
  const shiftId = document.getElementById("shift-select").value;
  const paymentType = document.getElementById("payment-type").value;
  const shift = RESORT_CONFIG.shifts[shiftId];
  if (!shift) return;

  const total = shift.rate;
  const isDP = paymentType === "50% DP";
  const dueNow = isDP ? total * RESORT_CONFIG.downpaymentPercentage : total;
  const balance = total - dueNow;

  const dpPct = Math.round(RESORT_CONFIG.downpaymentPercentage * 100);
  document.getElementById("calc-total").textContent = formatPHP(total);
  document.getElementById("calc-due-label").textContent = isDP
    ? `Amount Due Now (${dpPct}% DP):`
    : "Amount Due Now (100% Full):";
  document.getElementById("calc-due-now").textContent = formatPHP(dueNow);
  document.getElementById("calc-balance").textContent = formatPHP(balance);
}

// =========================================================
// PAYMENT MODAL & CHANNEL SWITCHING
// =========================================================
function handleOpenPaymentModal(e) {
  e.preventDefault();
  const dateStr = document.getElementById("booking-date").value;
  const status = getDateStatus(dateStr);
  const shiftId = document.getElementById("shift-select").value;

  if (
    status.code === "full" ||
    (shiftId === "day" && status.hasDay) ||
    (shiftId === "night" && status.hasNight) ||
    (shiftId === "overnight22" && status.has22)
  ) {
    alert("Sorry, that shift is already booked on the selected date. Please pick another shift or date.");
    return;
  }

  const guestName = document.getElementById("guest-name").value.trim();
  const contactNumber = document.getElementById("guest-phone").value.trim();
  const paymentMethod = document.getElementById("payment-method").value;
  const paymentType = document.getElementById("payment-type").value;
  const shift = RESORT_CONFIG.shifts[shiftId];

  const totalAmount = shift.rate;
  const amountPaid =
    paymentType === "50% DP"
      ? totalAmount * RESORT_CONFIG.downpaymentPercentage
      : totalAmount;
  const balanceDue = totalAmount - amountPaid;

  state.pendingBooking = {
    bookingId: "VC-" + Math.floor(1000 + Math.random() * 9000),
    date: dateStr,
    shift: shiftId,
    shiftName: shift.name,
    guestName,
    contactNumber,
    totalAmount,
    amountPaid,
    balanceDue,
    paymentMethod,
    paymentType
  };

  // Populate Modal Header Summary
  document.getElementById("modal-guest-name").textContent = `${guestName} (${contactNumber})`;
  document.getElementById("modal-booking-details").textContent = `${dateStr} • ${shift.name} (${shift.time})`;
  document.getElementById("modal-total-rate").textContent = formatPHP(totalAmount);
  document.getElementById("modal-due-now").textContent = formatPHP(amountPaid);
  document.getElementById("modal-balance-due").textContent = formatPHP(balanceDue);

  // Reset Modal Steps
  document.getElementById("modal-step-checkout").classList.remove("hidden");
  document.getElementById("modal-step-success").classList.add("hidden");
  document.getElementById("payment-ref-input").value = "";
  document.getElementById("redirect-feedback").classList.add("hidden");

  if (paymentMethod === "Online") {
    document.getElementById("online-channels-wrapper").classList.remove("hidden");
    document.getElementById("onsite-checkout-wrapper").classList.add("hidden");
    renderPaymentChannels();
    selectPaymentChannel("gcash");
  } else {
    document.getElementById("online-channels-wrapper").classList.add("hidden");
    document.getElementById("onsite-checkout-wrapper").classList.remove("hidden");
  }

  document.getElementById("payment-modal").classList.add("open");
}

function renderPaymentChannels() {
  const tabs = document.getElementById("channel-tabs");
  tabs.innerHTML = Object.values(RESORT_CONFIG.paymentChannels)
    .map(
      (ch) => `
      <button type="button" class="channel-tab" data-channel="${ch.id}"
              onclick="selectPaymentChannel('${ch.id}')">
        ${ch.name}
      </button>
    `
    )
    .join("");
}

window.selectPaymentChannel = function (channelId) {
  state.selectedChannel = channelId;
  const ch = RESORT_CONFIG.paymentChannels[channelId];
  if (!ch) return;

  document.querySelectorAll(".channel-tab").forEach((btn) => {
    const active = btn.dataset.channel === channelId;
    btn.style.borderColor = active ? ch.color : "var(--border)";
    btn.style.backgroundColor = active ? ch.bgLight : "#ffffff";
    btn.style.color = active ? ch.color : "var(--text)";
  });

  const panel = document.getElementById("channel-panel");
  panel.style.borderColor = ch.color;
  panel.style.backgroundColor = ch.bgLight;

  document.getElementById("channel-title").textContent = ch.name;
  document.getElementById("channel-title").style.color = ch.color;
  document.getElementById("channel-instructions").textContent = ch.instructions;
  document.getElementById("channel-acc-name").textContent = ch.accountName;
  document.getElementById("channel-acc-num").textContent = ch.accountNumber;
  document.getElementById("mock-qr-box").style.color = ch.color;

  const openAppBtn = document.getElementById("open-app-sim-btn");
  openAppBtn.textContent = `↗ ${ch.deepLinkLabel}`;
  openAppBtn.style.borderColor = ch.color;
  openAppBtn.style.color = ch.color;
  openAppBtn.onclick = () => {
    document.getElementById("redirect-feedback").classList.remove("hidden");
    const refInput = document.getElementById("payment-ref-input");
    if (!refInput.value) {
      refInput.value = "REF" + Math.floor(100000000 + Math.random() * 900000000);
    }
  };

  document.getElementById("copy-acc-btn").onclick = () => {
    navigator.clipboard?.writeText(ch.accountNumber);
    document.getElementById("copy-acc-btn").textContent = "Copied!";
    setTimeout(() => (document.getElementById("copy-acc-btn").textContent = "Copy"), 1500);
  };
};

async function finalizeBooking(isSimulatedDemo) {
  const b = state.pendingBooking;
  if (!b) return;

  let channelName = "Onsite Cash";
  let statusLabel = b.paymentType === "50% DP" ? "50% DP" : "Paid";

  if (b.paymentMethod === "Online") {
    const ch = RESORT_CONFIG.paymentChannels[state.selectedChannel];
    const refInput = document.getElementById("payment-ref-input");
    if (isSimulatedDemo && !refInput.value.trim()) {
      refInput.value = "DEMO-" + Math.floor(10000000 + Math.random() * 90000000);
    }
    if (!refInput.value.trim()) {
      alert("Please enter your transaction Reference Number or click 'Simulate Successful Payment'.");
      return;
    }
    channelName = `${ch.name} (Ref: ${refInput.value.trim()})`;
  } else {
    statusLabel = "Reserved (Onsite)";
  }

  const finalRecord = {
    bookingId: b.bookingId,
    date: b.date,
    shift: b.shift,
    guestName: b.guestName,
    contactNumber: b.contactNumber,
    totalAmount: b.totalAmount,
    amountPaid: b.paymentMethod === "Online" ? b.amountPaid : 0,
    balanceDue: b.paymentMethod === "Online" ? b.balanceDue : b.totalAmount,
    paymentChannel: channelName,
    status: statusLabel
  };

  await saveBookingRecord(finalRecord);

  // Build Messenger Notification Payload
  const msgPayload = [
    `🌴 NEW VILLA CLAIRE RESERVATION (${finalRecord.bookingId})`,
    `📅 Date: ${finalRecord.date}`,
    `⏰ Shift: ${b.shiftName}`,
    `👤 Guest: ${finalRecord.guestName}`,
    `📞 Contact: ${finalRecord.contactNumber}`,
    `💳 Channel: ${finalRecord.paymentChannel}`,
    `✅ Amount Paid: ${formatPHP(finalRecord.amountPaid)}`,
    `💰 Balance Due Onsite: ${formatPHP(finalRecord.balanceDue)}`,
    `📌 Status: ${finalRecord.status}`
  ].join("\n");

  document.getElementById("conf-booking-id").textContent = finalRecord.bookingId;
  document.getElementById("messenger-payload-text").textContent = msgPayload;
  document.getElementById("send-messenger-btn").href =
    `https://m.me/${RESORT_CONFIG.messengerPageUsername}?text=${encodeURIComponent(msgPayload)}`;

  // Switch Modal View & Refresh Calendar
  document.getElementById("modal-step-checkout").classList.add("hidden");
  document.getElementById("modal-step-success").classList.remove("hidden");

  renderCalendar();
  updateShiftAvailabilityForDate(finalRecord.date);
  showMessengerToast(`Alert sent for ${finalRecord.guestName} (${finalRecord.date})`);
}

function closePaymentModal() {
  document.getElementById("payment-modal").classList.remove("open");
}

function showMessengerToast(text) {
  const toast = document.getElementById("messenger-toast");
  document.getElementById("toast-message").textContent = text;
  toast.classList.remove("hidden");
  setTimeout(() => toast.classList.add("hidden"), 5000);
}

// Render Guest Reviews on index.html
function renderReviews() {
  const container = document.getElementById("reviews-container");
  if (!container) return;

  if (!state.feedback.length) {
    container.innerHTML = `<p class="text-center">No reviews yet. Be the first to share your experience!</p>`;
    return;
  }

  container.innerHTML = state.feedback
    .slice(0, 6)
    .map((item) => {
      const stars = "★".repeat(item.overall || 5) + "☆".repeat(5 - (item.overall || 5));
      return `
        <article class="review-card">
          <div class="review-stars">${stars}</div>
          <p>"${item.comments || "Wonderful private resort experience!"}"</p>
          <div class="review-meta">
            <strong>${item.name || "Verified Resort Guest"}</strong>
            <span>${item.date || "Recent Stay"}</span>
          </div>
        </article>
      `;
    })
    .join("");
}

// =========================================================
// GUEST FEEDBACK PAGE INITIALIZATION (feedback.html)
// =========================================================
function initFeedbackPage() {
  const fbForm = document.getElementById("feedback-form");
  if (!fbForm) return;

  // Interactive Star Ratings
  document.querySelectorAll(".rating-group").forEach((group) => {
    const category = group.dataset.category;
    const hiddenInput = document.getElementById(`rate-${category}`);
    const buttons = group.querySelectorAll(".star-btn");

    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = Number(btn.dataset.val);
        hiddenInput.value = val;
        buttons.forEach((b) => {
          b.classList.toggle("active", Number(b.dataset.val) <= val);
        });
      });
    });
  });

  fbForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = document.getElementById("fb-submit-btn");
    submitBtn.disabled = true;
    submitBtn.textContent = "Submitting...";

    const entry = {
      date: new Date().toISOString().split("T")[0],
      name: document.getElementById("fb-name").value.trim() || "Verified Resort Guest",
      cleanliness: Number(document.getElementById("rate-cleanliness").value),
      amenities: Number(document.getElementById("rate-amenities").value),
      caretaker: Number(document.getElementById("rate-caretaker").value),
      overall: Number(document.getElementById("rate-overall").value),
      comments: document.getElementById("fb-comments").value.trim()
    };

    await saveFeedbackRecord(entry);

    fbForm.classList.add("hidden");
    document.getElementById("feedback-thankyou").classList.remove("hidden");
  });
}

// Bootstrap Application
document.addEventListener("DOMContentLoaded", async () => {
  await syncDatabase();
  initBookingPage();
  initFeedbackPage();
});