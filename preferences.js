(async () => {
  await Greenery.ready;
  const member = Greenery.member;
  const planNames = new Map([
    ['Free', 'Seedling'],
    ['Growth', 'Growth'],
    ['Harvest', 'Harvest']
  ]);
  const currentPlan = Greenery.get('plan', 'Free');
  const plan = planNames.has(currentPlan) ? currentPlan : 'Free';

  function setupPricing(grid) {
    const buttons = grid.querySelectorAll('[data-plan]');
    const status = document.getElementById('plan-status');
    document.getElementById('plan-info').textContent = member
      ? 'Compare sample plans. Choosing one saves a preference to your account at no charge.'
      : 'Compare sample plans. Choosing one only saves a preference in this browser. All demo features stay open and there’s no charge.';

    function selectPlan(value) {
      for (const button of buttons) {
        const selected = button.dataset.plan === value;
        button.setAttribute('aria-pressed', String(selected));
        button.textContent = (selected ? 'Selected · ' : 'Choose ') + planNames.get(button.dataset.plan);
        button.classList.toggle('secondary', !selected);
        button.closest('.plan-card').classList.toggle('is-selected', selected);
      }
      status.textContent = (member ? 'Your preferred plan is ' : 'Your demo plan is ') + planNames.get(value) + '.';
    }

    selectPlan(plan);
    for (const button of buttons) {
      button.disabled = false;
      button.addEventListener('click', async () => {
        const value = button.dataset.plan;
        for (const item of buttons) item.disabled = true;
        status.textContent = 'Saving preference…';
        if (await Greenery.set('plan', value)) {
          selectPlan(value);
        } else {
          status.textContent = 'Could not save this plan. Please try again.';
        }
        for (const item of buttons) item.disabled = false;
      });
    }
  }

  function requireText(input) {
    input.setCustomValidity(input.value.trim() ? '' : 'Enter more than spaces.');
    return input.reportValidity();
  }

  function setBusy(form, busy) {
    for (const control of form.elements) control.disabled = busy;
  }

  function setupProfile(form) {
    const name = form.elements.namedItem('name');
    const status = document.getElementById('profile-status');
    document.getElementById('plan-name').textContent = planNames.get(plan);
    document.getElementById('profile-info').textContent = member
      ? 'Update your display name and farm details for your Greenery account.'
      : 'This shared demo stores changes in this browser. Use sample details on shared devices.';
    document.getElementById(member ? 'account-management' : 'demo-management').hidden = false;

    function showSavedProfile() {
      const profile = Greenery.get('profile', {});
      name.value = Greenery.name();
      form.elements.country.value = profile?.country || '';
      form.elements.bio.value = profile?.bio || '';
      name.setCustomValidity('');
    }

    showSavedProfile();
    form.addEventListener('input', () => {
      name.setCustomValidity('');
      status.textContent = '';
    });
    form.addEventListener('reset', event => {
      event.preventDefault();
      showSavedProfile();
      status.textContent = 'Unsaved changes discarded.';
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!requireText(name)) return;
      const profile = {
        ...Greenery.get('profile', {}),
        name: name.value.trim(),
        country: form.elements.country.value,
        bio: form.elements.bio.value.trim()
      };
      setBusy(form, true);
      status.textContent = 'Saving profile…';
      const saved = await Greenery.set('profile', profile);
      setBusy(form, false);
      if (saved) {
        showSavedProfile();
        status.textContent = member ? 'Profile saved to your account.' : 'Profile saved in this browser.';
      } else {
        status.textContent = 'Could not save changes. Please try again.';
      }
    });

    if (member) return;
    document.getElementById('reset-demo').addEventListener('click', async () => {
      if (!confirm('Delete all Greenery demo data in this browser? This cannot be undone.')) return;
      if (await Greenery.reset()) window.location.assign('homepage.html');
    });
  }

  function downloadRequest(draft) {
    const text = [
      'Greenery support request',
      'Topic: ' + draft.topic,
      'Name: ' + (draft.contact || 'Not supplied'),
      'Reply email: ' + (draft.email || 'Not supplied'),
      '',
      draft.message
    ].join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    link.download = 'greenery-support.txt';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }

  function setupSupport(form) {
    if (member) {
      for (const node of document.querySelectorAll('main [data-demo]')) node.remove();
      for (const node of document.querySelectorAll('main [data-account]')) node.hidden = false;
      form.querySelector('[value="draft"]').classList.add('secondary');
      if (member.admin) document.getElementById('history-heading').textContent = 'All support tickets';
      loadTickets();
    } else {
      for (const node of document.querySelectorAll('main [data-account]')) node.remove();
    }
    form.hidden = false;
    const status = document.getElementById('support-status');
    const clear = document.getElementById('clear-draft');
    const message = form.elements.message;
    const saved = Greenery.get('supportDraft', null);
    if (saved) {
      for (const field of form.querySelectorAll('[name]')) {
        field.value = saved[field.name] || '';
      }
      clear.hidden = false;
      status.textContent = member ? 'Private draft restored.' : 'Draft restored from this browser.';
    }
    const refresh = document.getElementById('refresh-tickets');
    if (member) refresh.addEventListener('click', loadTickets);

    form.addEventListener('input', () => {
      message.setCustomValidity('');
      status.textContent = 'Unsaved changes.';
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!requireText(message)) return;
      const draft = { topic: form.elements.topic.value, message: message.value.trim() };
      if (!member) {
        draft.contact = form.elements.contact.value.trim();
        draft.email = form.elements.email.value.trim();
      }

      if (event.submitter?.value === 'download') {
        downloadRequest(draft);
        status.textContent = 'Download requested. The saved draft is unchanged.';
        return;
      }
      setBusy(form, true);
      try {
        if (member && event.submitter?.value === 'create') {
          status.textContent = 'Submitting ticket…';
          await Greenery.api('/tickets', { action: 'create', ...draft });
          form.reset();
          loadTickets();
          const cleared = clear.hidden || await Greenery.set('supportDraft', null);
          clear.hidden = cleared;
          status.textContent = cleared ? 'Ticket submitted. Check your tickets below.'
            : 'Ticket submitted. Your previous draft could not be removed.';
        } else if (await Greenery.set('supportDraft', draft)) {
          clear.hidden = false;
          status.textContent = member ? 'Private draft saved. Submit when ready.'
            : 'Draft saved in this browser. No message was sent.';
        } else {
          status.textContent = member ? 'Could not save your draft. Try again.'
            : 'Could not save the draft. Download it to keep a copy.';
        }
      } catch (error) {
        status.textContent = error.message;
      } finally {
        setBusy(form, false);
      }
    });
    clear.addEventListener('click', async () => {
      if (!confirm('Delete the saved draft and discard any unsaved edits?')) return;
      setBusy(form, true);
      const deleted = await Greenery.set('supportDraft', null);
      setBusy(form, false);
      if (!deleted) {
        status.textContent = 'Could not delete the saved draft.';
        return;
      }
      form.reset();
      message.setCustomValidity('');
      clear.hidden = true;
      message.focus();
      status.textContent = 'Draft deleted.';
    });
  }

  function showResponse(card, reply, closed) {
    const state = card.querySelector('.ticket-state');
    state.textContent = closed ? 'Closed' : reply ? 'Answered' : 'Open';
    state.classList.toggle('closed', closed);
    card.querySelector('.ticket-answer').hidden = !reply;
    card.querySelector('.ticket-answer p').textContent = reply || '';
  }

  function updateCounts() {
    const list = document.getElementById('ticket-list');
    const count = list.childElementCount;
    const closed = list.querySelectorAll('.ticket-state.closed').length;
    document.getElementById('ticket-status').textContent = count
      ? (count - closed) + ' active · ' + closed + ' closed' : 'No support tickets yet.';
  }

  function ticketCard(ticket) {
    const card = document.getElementById('ticket-template').content.firstElementChild.cloneNode(true);
    card.dataset.ticketId = ticket.id;
    card.querySelector('h3').textContent = '#' + ticket.id + ' · ' + ticket.topic;
    const date = new Date(ticket.created < 1e12 ? ticket.created * 1000 : ticket.created);
    card.querySelector('.ticket-meta').textContent = (member.admin ? ticket.username + ' · ' : '')
      + date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
    card.querySelector('.ticket-message').textContent = ticket.message;
    showResponse(card, ticket.reply, ticket.closed);

    const form = card.querySelector('.ticket-reply');
    if (!member.admin) {
      form.remove();
      return card;
    }
    const status = form.querySelector('[role="status"]');
    const reply = form.elements.reply;
    reply.value = ticket.reply || '';
    form.elements.closed.checked = ticket.closed;
    form.addEventListener('input', () => {
      reply.setCustomValidity('');
      form.dataset.dirty = 'yes';
      status.textContent = 'Unsaved changes.';
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!requireText(reply)) return;
      const update = { action: 'reply', id: ticket.id, reply: reply.value.trim(), closed: form.elements.closed.checked };
      setBusy(form, true);
      status.textContent = 'Saving…';
      try {
        await Greenery.api('/tickets', update);
        showResponse(card, update.reply, update.closed);
        updateCounts();
        // Supersede a list request that may have started before this edit.
        if (document.getElementById('refresh-tickets').disabled) loadTickets();
        reply.value = update.reply;
        delete form.dataset.dirty;
        status.textContent = 'Reply saved.';
      } catch (error) {
        status.textContent = error.message;
      } finally {
        setBusy(form, false);
      }
    });
    return card;
  }

  let latestLoad = 0;
  async function loadTickets() {
    const request = ++latestLoad;
    const status = document.getElementById('ticket-status');
    const list = document.getElementById('ticket-list');
    const refresh = document.getElementById('refresh-tickets');
    refresh.disabled = true;
    status.textContent = 'Loading tickets…';
    try {
      const { tickets } = await Greenery.api('/tickets');
      if (request !== latestLoad) return;
      // Keep unfinished administrator replies intact when refreshing the queue.
      const editing = new Map();
      for (const card of list.children) {
        if (card.querySelector('[data-dirty], button:disabled')) editing.set(card.dataset.ticketId, card);
      }
      list.replaceChildren(...tickets.map(ticket => editing.get(String(ticket.id)) || ticketCard(ticket)));
      updateCounts();
    } catch (error) {
      if (request === latestLoad) status.textContent = error.message + ' Use Refresh to try again.';
    } finally {
      if (request === latestLoad) refresh.disabled = false;
    }
  }

  const grid = document.getElementById('plan-grid');
  const profile = document.getElementById('profile-form');
  const support = document.getElementById('support-form');
  if (grid) setupPricing(grid);
  // Enable submits only after local handlers can prevent a default GET with form data.
  for (const [form, setup] of [[profile, setupProfile], [support, setupSupport]]) {
    if (!form) continue;
    setup(form);
    for (const button of form.querySelectorAll('button[type="submit"]')) button.disabled = false;
  }
})();
