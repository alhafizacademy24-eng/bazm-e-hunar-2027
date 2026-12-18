/* =========================================
   BAZM-E-HUNAR 2027
   ADMIN DASHBOARD APPLICATION
   ========================================= */

let authToken = '';
let currentRole = '';

const $ = id => document.getElementById(id);

function showMessage(msg) {
  $('loginMessage').textContent = msg;
}

/* ADMIN OTP LOGIN */

async function sendOtp() {
  const email = $('email').value.trim().toLowerCase();

  if (!email) {
    showMessage('Enter your authorised email address.');
    return;
  }

  $('sendOtpBtn').disabled = true;
  showMessage('Sending secure login code…');

  try {
    await callServer('requestAdminOtp', email);

    $('otpArea').classList.remove('hidden');
    showMessage('Code sent. Check your inbox and spam folder.');

  } catch (e) {
    showMessage(e.message);
  } finally {
    $('sendOtpBtn').disabled = false;
  }
}

async function verifyOtp() {
  const email = $('email').value.trim().toLowerCase();
  const otp = $('otp').value.trim();

  if (!/^\d{6}$/.test(otp)) {
    showMessage('Enter the 6-digit code.');
    return;
  }

  try {
    const r = await callServer('verifyAdminOtp', email, otp);

    authToken = r.token;
    currentRole = r.role;

    sessionStorage.setItem('beh_token', authToken);

    await openApp(r.email, r.role);

  } catch (e) {
    showMessage(e.message);
  }
}

/* OPEN DASHBOARD */

async function openApp(email, role) {
  $('loginView').classList.add('hidden');
  $('appView').classList.remove('hidden');

  $('sideEmail').textContent = email;
  $('sideRole').textContent = role.replaceAll('_', ' ');

  $('addAdminPanel').classList.toggle(
    'hidden',
    role !== 'SUPER_ADMIN'
  );

  document.querySelector('[data-page="payments"]')
    .classList.toggle('hidden', role === 'RESULTS_ADMIN');

  document.querySelector('[data-page="events"]')
    .classList.toggle('hidden', role === 'REGISTRATION_ADMIN');

  document.querySelector('[data-page="admins"]')
    .classList.toggle('hidden', role !== 'SUPER_ADMIN');

  await loadBranding();

  await Promise.all([
    refreshDashboard(),
    loadLists()
  ]);
}

/* RESTORE SESSION */

async function restoreSession() {
  const token = sessionStorage.getItem('beh_token');

  if (!token) return;

  try {
    authToken = token;

    const s = await callServer('getAdminSession', authToken);

    currentRole = s.role;

    await openApp(s.email, s.role);

  } catch (e) {
    sessionStorage.removeItem('beh_token');
    authToken = '';
  }
}

/* LOGOUT */

async function logout() {
  try {
    await callServer('logoutAdmin', authToken);
  } catch (e) {}

  sessionStorage.removeItem('beh_token');

  authToken = '';
  currentRole = '';

  $('appView').classList.add('hidden');
  $('loginView').classList.remove('hidden');

  $('otpArea').classList.add('hidden');
  $('otp').value = '';

  showMessage('You have signed out.');
}

/* NAVIGATION */

function showPage(page, btn) {
  document.querySelectorAll('.page')
    .forEach(x => x.classList.add('hidden'));

  $(page + 'Page').classList.remove('hidden');

  document.querySelectorAll('.nav-item')
    .forEach(x => x.classList.remove('active'));

  if (btn) btn.classList.add('active');

  $('pageTitle').textContent = {
    overview: 'Dashboard overview',
    payments: 'Payment verification',
    events: 'Events & configuration',
    admins: 'Administrator access'
  }[page];

  if (page === 'payments') loadPayments();
}

/* BRANDING */

async function loadBranding() {
  try {
    const b = await callServer('getBrandingAssets', authToken);

    if (b.eventLogo) {
      $('loginEventLogo').src = b.eventLogo;
      $('sideEventLogo').src = b.eventLogo;
    }

    if (b.academyLogo) {
      $('footerAcademyLogo').src = b.academyLogo;
    }

  } catch (e) {
    console.warn('Branding unavailable:', e.message);
  }
}

/* DASHBOARD */

async function refreshDashboard(preserveRegistrationControl) {
  try {
    const d = await callServer('getDashboardData', authToken);
    const s = d.stats;

    $('statParticipants').textContent = s.participants;
    $('statApproved').textContent = s.approvedParticipants;
    $('statEntries').textContent = s.competitionEntries;
    $('statPayments').textContent = s.pendingPayments;

    $('activeEventsCount').textContent = s.activeEvents;

    if (!preserveRegistrationControl) {
      $('registrationToggle').checked =
        !!d.settings.registrationOpen;

      $('registrationStatus').textContent =
        d.settings.registrationOpen
          ? 'Open to public'
          : 'Closed';
    }

    $('eventOverview').innerHTML =
      d.events.map(e => `
        <div class="event-row">
          <span class="event-name">${esc(e.name)}</span>
          <span class="event-fee">
            ₹${Number(e.fee).toFixed(0)} per entry
          </span>
        </div>
      `).join('') ||
      '<p class="muted">No active events configured.</p>';

    $('recentTable').innerHTML = table(
      ['Participant', 'Application ID', 'Institution', 'Status'],
      d.recentParticipants.map(p => [
        `<b>${esc(p.name)}</b>`,
        esc(p.applicationId),
        esc(p.institution),
        `<span class="status">${esc(p.status)}</span>`
      ])
    );

  } catch (e) {
    toast(e.message);
  }
}

/* ADMIN LISTS */

async function loadLists() {
  try {
    const d = await callServer('getAdminLists', authToken);

    renderEvents(d.events);
    renderJudges(d.judges);
    renderAdmins(d.admins);

  } catch (e) {
    toast(e.message);
  }
}

/* EVENTS */

function renderEvents(events) {
  $('eventsEditor').innerHTML = events.map(e => `
    <div class="editor-row">

      <div class="editor-label">
        ${esc(e.Event_ID)}
      </div>

      <input id="evname_${safeId(e.Event_ID)}"
             value="${esc(e.Event_Name)}">

      <input id="evfee_${safeId(e.Event_ID)}"
             type="number"
             min="0"
             value="${Number(e.Fee_INR) || 0}">

      <div>
        <label class="role">
          <input id="evactive_${safeId(e.Event_ID)}"
                 type="checkbox"
                 ${truth(e.Active) ? 'checked' : ''}>
          Active
        </label>

        <button class="btn primary mini-btn"
                onclick="saveEvent('${esc(e.Event_ID)}')">
          Save
        </button>
      </div>

    </div>
  `).join('');
}

/* JUDGE CONFIGURATION */

function renderJudges(rows) {
  window.judgeRows = rows;

  $('judgeEditor').innerHTML = rows.map((r, i) => `
    <div class="editor-row">

      <div class="editor-label">
        ${esc(r.Event_ID)} /
        ${esc(r.Category_ID)} /
        ${esc(r.Gender)}
      </div>

      <input id="jc_${i}"
             type="number"
             min="1"
             max="10"
             value="${Number(r.Judge_Count) || 3}">

      <select id="jm_${i}">
        <option value="AVERAGE"
          ${r.Calculation_Method === 'AVERAGE' ? 'selected' : ''}>
          Average
        </option>

        <option value="TOTAL"
          ${r.Calculation_Method === 'TOTAL' ? 'selected' : ''}>
          Total
        </option>

        <option value="TRIMMED_AVERAGE"
          ${r.Calculation_Method === 'TRIMMED_AVERAGE' ? 'selected' : ''}>
          Trimmed average
        </option>
      </select>

      <button class="btn primary mini-btn"
        onclick="saveJudge(${i},
        '${esc(r.Event_ID)}',
        '${esc(r.Category_ID)}',
        '${esc(r.Gender)}')">
        Save
      </button>

    </div>
  `).join('') ||
  '<p class="muted">No judge configurations found.</p>';
}

/* ADMIN USERS */

function renderAdmins(rows) {
  $('adminTable').innerHTML = table(
    ['Email', 'Role', 'Status', 'Action'],

    rows.map(a => [
      `<b>${esc(a.Email)}</b>`,
      esc(String(a.Role).replaceAll('_', ' ')),
      `<span class="status">${truth(a.Active) ? 'ACTIVE' : 'INACTIVE'}</span>`,

      currentRole === 'SUPER_ADMIN'
        ? `<button class="btn mini-btn"
            onclick="changeAdmin('${esc(a.Email)}',${!truth(a.Active)})">
            ${truth(a.Active) ? 'Deactivate' : 'Activate'}
          </button>`
        : '—'
    ])
  );
}

/* TABLE GENERATOR */

function table(headers, rows) {
  return `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr>
        </thead>

        <tbody>
          ${
            rows.length
              ? rows.map(r =>
                  `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`
                ).join('')
              : `<tr><td colspan="${headers.length}">No records yet.</td></tr>`
          }
        </tbody>
      </table>
    </div>
  `;
}

/* SAVE EVENT */

async function saveEvent(id) {
  try {
    const k = safeId(id);

    await callServer(
      'updateEvent',
      id,
      {
        name: $('evname_' + k).value,
        fee: $('evfee_' + k).value,
        active: $('evactive_' + k).checked
      },
      authToken
    );

    toast('Event updated.');

    await refreshDashboard();

  } catch (e) {
    toast(e.message);
  }
}

/* SAVE JUDGE SETTINGS */

async function saveJudge(i, eventId, categoryId, gender) {
  try {
    const count = Number($('jc_' + i).value);

    if (!Number.isInteger(count) || count < 1 || count > 10) {
      throw new Error('Judge count must be between 1 and 10.');
    }

    await callServer(
      'setJudgeCount',
      eventId,
      categoryId,
      gender,
      count,
      $('jm_' + i).value,
      authToken
    );

    toast('Judge configuration saved.');

  } catch (e) {
    toast(e.message);
  }
}

/* REGISTRATION CONTROL */

async function toggleRegistration(el) {
  const requested = el.checked;

  el.disabled = true;

  try {
    const result = await callServer(
      'updateRegistrationSetting',
      requested,
      authToken
    );

    if (!result || result.success !== true) {
      throw new Error('The server did not confirm the setting change.');
    }

    el.checked = !!result.registrationOpen;

    $('registrationStatus').textContent =
      el.checked ? 'Open to public' : 'Closed';

    toast(el.checked
      ? 'Registration is now OPEN.'
      : 'Registration is now CLOSED.');

    await refreshDashboard(true);

  } catch (e) {
    el.checked = !requested;

    $('registrationStatus').textContent =
      el.checked ? 'Open to public' : 'Closed';

    toast(e.message);

  } finally {
    el.disabled = false;
  }
}

/* ADD ADMIN */

async function addAdmin() {
  try {
    await callServer(
      'addAdminUser',
      $('newAdminEmail').value,
      $('newAdminRole').value,
      authToken
    );

    $('newAdminEmail').value = '';

    toast('Administrator added.');

    await loadLists();

  } catch (e) {
    toast(e.message);
  }
}

/* CHANGE ADMIN STATUS */

async function changeAdmin(email, active) {
  if (!confirm((active ? 'Activate ' : 'Deactivate ') + email + '?')) {
    return;
  }

  try {
    await callServer('updateAdminStatus', email, active, authToken);

    toast('Admin status updated.');

    await loadLists();

  } catch (e) {
    toast(e.message);
  }
}

/* PAYMENT VERIFICATION */

async function loadPayments() {
  try {
    const rows = await callServer(
      'getPaymentReviewList',
      authToken,
      $('paymentFilter').value
    );

    window.paymentRows = rows;

    const html = rows.map((r, i) => `
      <tr>
        <td>${esc(r.applicationId)}</td>
        <td>${esc(r.participantName)}</td>
        <td>${esc(r.whatsapp)}</td>
        <td>${esc(r.competitions)}</td>
        <td>₹${Number(r.amount).toFixed(0)}</td>
        <td>${esc(r.paymentStatus)}</td>
        <td>
          <button class="btn small" onclick="openPaymentDetail(${i})">
            Review
          </button>
        </td>
      </tr>
    `).join('');

    $('paymentTable').innerHTML = `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Application ID</th>
              <th>Participant</th>
              <th>WhatsApp</th>
              <th>Competitions</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            ${html || '<tr><td colspan="7">No applications found.</td></tr>'}
          </tbody>
        </table>
      </div>
    `;

  } catch (e) {
    toast(e.message);
  }
}

/* PAYMENT DETAILS */

async function openPaymentDetail(i) {
  const r = window.paymentRows[i];

  window.currentPayment = r;

  $('paymentDetailTitle').textContent =
    r.participantName + ' — ' + r.applicationId;

  $('paymentDetailSubtitle').textContent =
    'Payment status: ' + r.paymentStatus +
    ' | Claimed amount: ₹' + r.amount;

  $('paymentDetail').innerHTML = `
    <div class="detail-grid">

      <p><b>Father / Guardian:</b> ${esc(r.guardian)}</p>
      <p><b>WhatsApp:</b> ${esc(r.whatsapp)}</p>
      <p><b>Date of birth:</b> ${esc(r.dob)}</p>
      <p><b>Gender:</b> ${esc(r.gender)}</p>
      <p><b>Age category:</b> ${esc(r.category)}</p>
      <p><b>Institution:</b> ${esc(r.institution || '—')}</p>
      <p><b>Address:</b> ${esc(r.address)}</p>
      <p><b>Competitions:</b> ${esc(r.competitions)}</p>
      <p><b>Amount:</b> ₹${Number(r.amount).toFixed(0)}</p>
      <p><b>Registration ID:</b> ${esc(r.registrationId || 'Not generated')}</p>

    </div>

    <div style="margin:16px 0">
      <button class="btn" onclick="viewPaymentScreenshot('${esc(r.paymentId)}')">
        View payment screenshot
      </button>
    </div>

    <label for="paymentRemarks">
      Admin remarks (optional; required when requesting correction)
    </label>

    <textarea id="paymentRemarks" rows="3"></textarea>

    <div class="form-inline" style="margin-top:14px">

      <button class="btn primary" onclick="takePaymentAction('APPROVE')">
        Approve payment
      </button>

      <button class="btn" onclick="takePaymentAction('CORRECTION')">
        Request correction
      </button>

      <button class="btn" onclick="takePaymentAction('REJECT')">
        Reject application
      </button>

    </div>
  `;

  $('paymentDetailPanel').classList.remove('hidden');

  $('paymentDetailPanel').scrollIntoView({ behavior: 'smooth' });
}

/* PAYMENT SCREENSHOT */

async function viewPaymentScreenshot(id) {
  try {
    const f = await callServer(
      'getPaymentScreenshot',
      id,
      authToken
    );

    const w = window.open('', '_blank');

    if (!w) {
      toast('Allow pop-ups to view the screenshot.');
      return;
    }

    if (f.mime === 'application/pdf') {
      w.location = 'data:application/pdf;base64,' + f.data;
    } else {
      const img = document.createElement('img');
      img.style.maxWidth = '100%';
      img.style.height = 'auto';
      img.src = 'data:' + f.mime + ';base64,' + f.data;

      w.document.body.appendChild(img);
    }

  } catch (e) {
    toast(e.message);
  }
}

/* PAYMENT ACTION */

async function takePaymentAction(action) {
  const r = window.currentPayment;

  if (!r) return;

  const remarks = $('paymentRemarks').value.trim();

  if (action === 'CORRECTION' && !remarks) {
    toast('Please enter what needs to be corrected.');
    return;
  }

  const messages = {
    APPROVE: 'Confirm that payment is visible in the Academy account and approve?',
    REJECT: 'Reject this application?',
    CORRECTION: 'Send this application for correction?'
  };

  if (!confirm(messages[action])) return;

  try {
    const result = await callServer(
      'reviewPayment',
      r.paymentId,
      action,
      remarks,
      authToken
    );

    toast(result.message);

    closePaymentDetail();

    await loadPayments();
    await refreshDashboard();

  } catch (e) {
    toast(e.message);
  }
}

function closePaymentDetail() {
  $('paymentDetailPanel').classList.add('hidden');
  $('paymentDetail').innerHTML = '';
  window.currentPayment = null;
}

/* HELPERS */

function safeId(s) {
  return String(s).replace(/[^a-zA-Z0-9_-]/g, '_');
}

function truth(v) {
  return v === true || String(v).toUpperCase() === 'TRUE';
}

function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

/* TOAST */

let toastTimer;

function toast(msg) {
  $('toast').textContent = msg;
  $('toast').classList.add('show');

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    $('toast').classList.remove('show');
  }, 3500);
}

/* START SESSION RESTORATION */

window.addEventListener('load', restoreSession);
