/**student Registration:3 pages talks to the REST API with fetch().*/
const API = 'http://localhost:3000/api/students';
const state = { iqama: '', isNew: true, token: '' };
const $ = (id) => document.getElementById(id);
const el = (tag, text = '', cls = '') => Object.assign(document.createElement(tag), { textContent: text, className: cls });
const maskIqama = (iqama) => '******' + iqama.slice(-4);
//data service:every call goes to the backend, never to the database
async function api(path, { method = 'GET', body, token } = {}) {
    let res;
    try {
        res = await fetch(API + path, {
            method,
            headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
            body: body && JSON.stringify(body)
        });
    } catch (err) {
        throw new Error('Cannot reach the server. Is the backend running?');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(Object.values(data.details || {})[0] || data.error || 'Something went wrong.');
    return data;
}
const StudentService = {
    async find(iqama) {
        if (!/^\d{10}$/.test(iqama)) throw new Error('Iqama number must be exactly 10 digits.');
        return (await api('/check', { method: 'POST', body: { iqamaNumber: iqama } })).exists;
    },
    async verify(iqama, otp) {
        const { token } = await api('/verify', { method: 'POST', body: { iqamaNumber: iqama, otp } });
        state.token = token;
        return api('/me', { token });
    },
    async save(student, isNew) {
        if (isNew) await api('', { method: 'POST', body: student });
        else await api('/me', { method: 'PUT', body: student, token: state.token });
    }
};
function showAlert(message, type = 'success') {
    $('global-alert').textContent = message;
    $('global-alert').className = `alert ${type}`;
}
function show(viewId) {
    $('global-alert').classList.add('hidden');
    ['view-lookup', 'view-form', 'view-review'].forEach((id) => $(id).classList.toggle('hidden', id !== viewId));
}
const rules = {
    email: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email, e.g. name@example.com.'],
    mobile: [/^05\d{8}$/, 'Enter a 10-digit mobile number starting with 05.']
};
function validate(form) {
    const minDob = new Date();
    minDob.setFullYear(minDob.getFullYear() - 15);
    let valid = true;
    form.querySelectorAll('[name]').forEach((input) => {
        const { name, value: raw } = input;
        const value = raw.trim();
        let message = '';
        if (!value && name !== 'address') message = 'This field is required.';
        else if (rules[name] && !rules[name][0].test(value)) message = rules[name][1];
        else if (name === 'dob' && new Date(value) > minDob) message = 'Student must be at least 15 years old.';
        const label = input.closest('label');
        const error = label.querySelector('.field-error') || label.appendChild(el('small', '', 'field-error'));
        error.textContent = message;
        input.classList.toggle('invalid', Boolean(message));
        if (message) valid = false;
    });
    return valid;
}
//page 1:iqama lookup and OTP 
const iqamaInput = $('iqama-input');
iqamaInput.addEventListener('input', () => {
    const value = iqamaInput.value;
    const digitsOnly = /^\d+$/.test(value);
    const invalid = value.length > 0 && !digitsOnly;
    $('iqama-counter').textContent = `${value.length} / 10`;
    $('rule-digits').classList.toggle('valid', digitsOnly);
    $('rule-length').classList.toggle('valid', digitsOnly && value.length === 10);
    $('iqama-error').textContent = invalid ? 'Only digits (0–9) are allowed.' : '';
    iqamaInput.classList.toggle('invalid', invalid);
});
$('lookup-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const iqama = iqamaInput.value.trim();
    try {
        const found = await StudentService.find(iqama);
        Object.assign(state, { iqama, isNew: !found });
        if (!found) return openForm({ iqamaNumber: iqama });
        $('masked-iqama').textContent = maskIqama(iqama);
        $('lookup-form').classList.add('hidden');
        $('verify-form').classList.remove('hidden');
    } catch (err) {
        $('iqama-error').textContent = err.message;
        iqamaInput.classList.add('invalid');
    }
});
$('verify-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
        openForm(await StudentService.verify(state.iqama, $('otp-input').value.trim()));
    } catch (err) {
        $('otp-error').textContent = err.message;
    }
});
function resetPortal() {
    Object.assign(state, { iqama: '', token: '' }); //isNew is reset on the next lookup
    ['lookup-form', 'verify-form'].forEach((id) => $(id).reset());
    $('otp-error').textContent = '';
    iqamaInput.dispatchEvent(new Event('input')); //refresh counter, rules and error
    $('verify-form').classList.add('hidden');
    $('lookup-form').classList.remove('hidden');
    show('view-lookup');
}
['btn-verify-cancel', 'btn-form-cancel'].forEach((id) => $(id).addEventListener('click', resetPortal));
//page 2:details form(new or existing student)
function openForm(student) {
    const form = $('details-form');
    form.reset();
    form.querySelectorAll('.invalid').forEach((input) => input.classList.remove('invalid'));
    form.querySelectorAll('.field-error').forEach((error) => (error.textContent = ''));
    Object.entries(student).forEach(([name, value]) => (form.elements[name].value = value));
    $('form-title').textContent = state.isNew ? 'New student registration' : `Welcome back, ${student.firstName}`;
    show('view-form');
}
$('details-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!validate(e.target)) return;
    buildReview();
    show('view-review');
});
//page 3:review and submit
function buildReview() {
    $('review-grid').replaceChildren();
    document.querySelectorAll('#details-form .form-section').forEach((section) => {
        const box = el('div', '', 'review-section');
        const list = el('dl', '', 'detail-list');
        section.querySelectorAll('label').forEach((label) => {
            const value = label.querySelector('[name]').value.trim();
            list.appendChild(el('div')).append(el('dt', label.firstChild.textContent.trim()), el('dd', value || 'Not provided'));
        });
        box.append(el('h3', section.querySelector('h3').textContent), list);
        $('review-grid').append(box);
    });
}
$('btn-back').addEventListener('click', () => show('view-form'));
$('btn-submit').addEventListener('click', async () => {
    const data = Object.fromEntries([...new FormData($('details-form'))].map(([key, value]) => [key, value.trim()]));
    try {
        await StudentService.save(data, state.isNew);
        resetPortal();
        showAlert(`${state.isNew ? 'Registered' : 'Updated'} ${data.firstName} ${data.lastName} (Iqama ${maskIqama(data.iqamaNumber)}) successfully.`);
    } catch (err) {
        showAlert(err.message, 'error');
    }
});
