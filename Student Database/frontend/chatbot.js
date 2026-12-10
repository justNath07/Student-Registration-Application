/*registration assistant:floating chat bubble.Uses the same REST API as the portal*/
(() => {
    const API = 'http://localhost:3000/api/students';
    const maskIqama = (iqama) => '******' + iqama.slice(-4);
    //inject the bubble and chat window into the page
    const root = document.createElement('div');
    root.innerHTML = `
        <button type="button" id="chat-fab" class="chat-fab" aria-label="Open registration assistant">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
        </button>
        <section id="chat-panel" class="chat-panel hidden" aria-label="Registration assistant">
            <div class="chat-header">
                <div><strong>Registration Assistant</strong><span>Demo data</span></div>
                <button type="button" id="chat-close" class="chat-close" aria-label="Close chat">&times;</button>
            </div>
            <div id="chat-log" class="chat-log" aria-live="polite"></div>
            <div id="chat-chips" class="chips"></div>
            <form id="chat-form" class="chat-form" autocomplete="off">
                <input type="text" id="chat-input" placeholder="Type your message..." />
                <button type="submit" class="btn btn-primary">Send</button>
            </form>
            <div class="chat-hint">Type <code>cancel</code>, <code>restart</code> or <code>back</code> at any time.</div>
        </section>`;
    document.body.appendChild(root);
    const $ = (id) => document.getElementById(id);
    //API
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
    //field definitions: one question per field,each answer is validated
    const text = (max) => (v) => {
        if (!v) throw new Error('This field is required.');
        if (v.length > max) throw new Error(`Must be at most ${max} characters.`);
        return v;
    };
    const oneOf = (options) => (v) => {
        const match = options.find((o) => o.toLowerCase() === v.toLowerCase());
        if (!match) throw new Error(`Please choose one of: ${options.join(', ')}.`);
        return match;
    };
    const dob = (v) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Error('Use the format YYYY-MM-DD, e.g. 2001-04-12.');
        const d = new Date(`${v}T00:00:00Z`);
        if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) throw new Error('That is not a real date.');
        if (d.getUTCFullYear() < 1900) throw new Error('Date of birth must be 1900 or later.');
        const cutoff = new Date();
        cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 15);
        if (d > cutoff) throw new Error('Student must be at least 15 years old.');
        return v;
    };
    const email = (v) => {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || v.length > 254) throw new Error('Enter a valid email, e.g. name@example.com.');
        return v;
    };
    const mobile = (v) => {
        if (!/^05\d{8}$/.test(v)) throw new Error('Mobile must be 10 digits starting with 05.');
        return v;
    };
    const optionalText = (max) => (v) => {
        if (v.toLowerCase() === 'skip') return '';
        if (v.length > max) throw new Error(`Must be at most ${max} characters.`);
        return v;
    };
    const GENDERS = ['Male', 'Female'];
    const LEVELS = ['Diploma', 'Bachelor', 'Master', 'PhD'];
    const FIELDS = [
        { key: 'firstName', label: 'First name', ask: 'Please enter your first name.', parse: text(50) },
        { key: 'lastName', label: 'Last name', ask: 'What is your last name?', parse: text(50) },
        { key: 'dob', label: 'Date of birth', ask: 'What is your date of birth? (YYYY-MM-DD)', parse: dob },
        { key: 'gender', label: 'Gender', ask: 'What is your gender?', parse: oneOf(GENDERS), chips: GENDERS },
        { key: 'nationality', label: 'Nationality', ask: 'What is your nationality?', parse: text(60) },
        { key: 'email', label: 'Email', ask: 'What is your email address?', parse: email },
        { key: 'mobile', label: 'Mobile', ask: 'What is your mobile number? (05XXXXXXXX)', parse: mobile },
        { key: 'city', label: 'City', ask: 'Which city do you live in?', parse: text(60) },
        { key: 'address', label: 'Address', ask: 'What is your address? (optional, type "skip" to leave it empty)', parse: optionalText(200), chips: ['Skip'] },
        { key: 'university', label: 'University', ask: 'Which university or college do you attend?', parse: text(120) },
        { key: 'specialization', label: 'Specialization', ask: 'What is your specialization?', parse: text(120) },
        { key: 'educationLevel', label: 'Education level', ask: 'What is your education level?', parse: oneOf(LEVELS), chips: LEVELS }
    ];
    const findField = (input) => {
        const q = input.toLowerCase();
        return FIELDS.find((f) => f.label.toLowerCase() === q || f.key.toLowerCase() === q);
    };
    //Conversation state
    const bot = { step: 'iqama', iqama: '', isNew: true, token: '', data: {}, index: 0, editKey: '' };
    //UI helpers
    function addMsg(who, content, cls = '') {
        const div = document.createElement('div');
        div.className = `msg ${who} ${cls}`.trim();
        div.textContent = content;
        $('chat-log').appendChild(div);
        $('chat-log').scrollTop = $('chat-log').scrollHeight;
    }
    const say = (content) => addMsg('bot', content);
    const sayError = (content) => addMsg('bot', content, 'error');
    function setChips(labels = []) {
        $('chat-chips').replaceChildren(...labels.map((label) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'chip';
            b.textContent = label;
            b.addEventListener('click', () => send(label));
            return b;
        }));
    }
    function summaryText() {
        const d = bot.data;
        const lines = [`Iqama number: ${maskIqama(bot.iqama)}`];
        FIELDS.forEach((f) => lines.push(`${f.label}: ${d[f.key] || 'Not provided'}`));
        return lines.join('\n');
    }
    //flow control
    function restart(greeting = 'Welcome! Please enter your 10-digit Iqama number.') {
        Object.assign(bot, { step: 'iqama', iqama: '', isNew: true, token: '', data: {}, index: 0, editKey: '' });
        say(greeting);
        setChips();
    }
    function askField() {
        const f = FIELDS[bot.index];
        say(f.ask);
        setChips(f.chips);
    }
    function showSummary() {
        bot.step = 'confirm';
        say(`Please confirm your details before ${bot.isNew ? 'registration' : 'saving'}:\n\n${summaryText()}`);
        setChips(['Confirm', 'Edit a field', 'Cancel']);
    }
    function askWhichField() {
        bot.step = 'pickField';
        say('Which field would you like to change?');
        setChips(FIELDS.map((f) => f.label));
    }
    //step handlers
    const steps = {
        async iqama(input) {
            if (!/^\d{10}$/.test(input)) return sayError('Iqama number must be exactly 10 digits (numbers only). Please try again.');
            const { exists } = await api('/check', { method: 'POST', body: { iqamaNumber: input } });
            bot.iqama = input;
            bot.isNew = !exists;
            if (exists) {
                bot.step = 'otp';
                say(`A record was found for Iqama ${maskIqama(input)}. Please complete identity verification by entering the 6-digit code (demo code: 123456).`);
            } else {
                bot.step = 'offerRegister';
                say('No registration found. Would you like to register?');
                setChips(['Yes', 'No']);
            }
        },
        offerRegister(input) {
            const answer = input.toLowerCase();
            if (['yes', 'y'].includes(answer)) {
                bot.data = { iqamaNumber: bot.iqama };
                bot.index = 0;
                bot.step = 'collect';
                say('Great! I will ask for your details one at a time.');
                askField();
            } else if (['no', 'n'].includes(answer)) {
                restart('No problem. Enter another Iqama number whenever you are ready.');
            } else {
                sayError('Please answer Yes or No.');
            }
        },
        collect(input) {
            if (input.toLowerCase() === 'back') {
                if (bot.index === 0) return sayError('You are already at the first question.');
                bot.index -= 1;
                return askField();
            }
            const field = FIELDS[bot.index];
            try {
                bot.data[field.key] = field.parse(input);
            } catch (err) {
                return sayError(`${err.message} Please try again.`);
            }
            bot.index += 1;
            if (bot.index < FIELDS.length) askField();
            else showSummary();
        },
        async otp(input) {
            const { token } = await api('/verify', { method: 'POST', body: { iqamaNumber: bot.iqama, otp: input } });
            bot.token = token;
            bot.data = await api('/me', { token });
            bot.step = 'menu';
            say(`Verification completed. Welcome back, ${bot.data.firstName} ${bot.data.lastName}! Would you like to view or update your details?`);
            setChips(['View details', 'Update details', 'Exit']);
        },
        menu(input) {
            const answer = input.toLowerCase();
            if (answer.startsWith('view')) {
                say(summaryText());
                setChips(['View details', 'Update details', 'Exit']);
            } else if (answer.startsWith('update')) {
                askWhichField();
            } else if (answer === 'exit') {
                restart('Goodbye! No changes were made. Enter an Iqama number to start again.');
            } else {
                sayError('Please choose: View details, Update details, or Exit.');
            }
        },
        pickField(input) {
            const field = findField(input);
            if (!field) return sayError('I did not recognise that field. Please pick one from the buttons.');
            bot.editKey = field.key;
            bot.step = 'newValue';
            const current = bot.data[field.key] || 'Not provided';
            say(`Current ${field.label.toLowerCase()}: ${current}\n${field.ask.replace(/^Please enter/, 'Please enter your new')}`);
            setChips(field.chips);
        },
        newValue(input) {
            const field = FIELDS.find((f) => f.key === bot.editKey);
            try {
                bot.data[field.key] = field.parse(input);
            } catch (err) {
                return sayError(`${err.message} Please try again.`);
            }
            showSummary();
        },
        async confirm(input) {
            const answer = input.toLowerCase();
            if (answer === 'edit a field' || answer === 'edit') return askWhichField();
            if (answer !== 'confirm') return sayError('Please choose Confirm, Edit a field, or Cancel.');
            if (bot.isNew) await api('', { method: 'POST', body: bot.data });
            else await api('/me', { method: 'PUT', body: bot.data, token: bot.token });
            const verb = bot.isNew ? 'Registration successful' : 'Profile updated successfully';
            restart(`${verb}! (Iqama ${maskIqama(bot.iqama)})\n\nYou can enter another 10-digit Iqama number to start again.`);
        }
    };
    //main input handler
    async function send(raw) {
        const input = raw.trim();
        if (!input) return;
        addMsg('user', bot.step === 'otp' ? '••••••' : input);
        $('chat-input').value = '';

        const command = input.toLowerCase();
        if (command === 'cancel') return restart('Cancelled. Nothing was saved. Enter your 10-digit Iqama number to start again.');
        if (command === 'restart') return restart('Starting over. Please enter your 10-digit Iqama number.');

        $('chat-input').disabled = true;
        try {
            await steps[bot.step](input);
        } catch (err) {
            sayError(err.message);
            //an expired session cannot be reused: verification must be repeated.
            if (/session expired/i.test(err.message)) restart('Please start again and verify your identity.');
        } finally {
            $('chat-input').disabled = false;
            $('chat-input').focus();
        }
    }
    let started = false;
    function togglePanel(open) {
        $('chat-panel').classList.toggle('hidden', !open);
        if (open) {
            if (!started) { started = true; restart(); } //greet only the first time it opens
            $('chat-input').focus();
        }
    }
    $('chat-fab').addEventListener('click', () => togglePanel($('chat-panel').classList.contains('hidden')));
    $('chat-close').addEventListener('click', () => togglePanel(false));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') togglePanel(false); });

    $('chat-form').addEventListener('submit', (e) => {
        e.preventDefault();
        send($('chat-input').value);
    });
})();