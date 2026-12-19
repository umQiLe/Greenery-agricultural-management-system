(() => {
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

    function selectPlan(value) {
      for (const button of buttons) {
        const selected = button.dataset.plan === value;
        button.setAttribute('aria-pressed', String(selected));
        button.textContent = (selected ? 'Selected · ' : 'Choose ') + planNames.get(button.dataset.plan);
        button.classList.toggle('secondary', !selected);
        button.closest('.plan-card').classList.toggle('is-selected', selected);
      }
      status.textContent = 'Your demo plan is ' + planNames.get(value) + '.';
    }

    selectPlan(plan);
    for (const button of buttons) {
      button.addEventListener('click', () => {
        const value = button.dataset.plan;
        if (Greenery.set('plan', value)) {
          selectPlan(value);
        } else {
          status.textContent = 'Could not save this plan. Check browser storage and try again.';
        }
      });
    }
  }

  function requireText(input) {
    input.setCustomValidity(input.value.trim() ? '' : 'Enter more than spaces.');
    return input.reportValidity();
  }

  function setupProfile(form) {
    const name = form.elements.namedItem('name');
    const status = document.getElementById('profile-status');
    document.getElementById('plan-name').textContent = planNames.get(plan);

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
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!requireText(name)) return;
      const profile = {
        ...Greenery.get('profile', {}),
        name: name.value.trim(),
        country: form.elements.country.value,
        bio: form.elements.bio.value.trim()
      };
      if (Greenery.set('profile', profile)) {
        showSavedProfile();
        status.textContent = 'Profile saved in this browser.';
      } else {
        status.textContent = 'Could not save changes. Check browser storage and try again.';
      }
    });

    document.getElementById('reset-demo').addEventListener('click', () => {
      if (!confirm('Delete all Greenery demo data in this browser? This cannot be undone.')) return;
      if (Greenery.reset()) window.location.assign('homepage.html');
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
    const status = document.getElementById('support-status');
    const clear = document.getElementById('clear-draft');
    const message = form.elements.message;
    const saved = Greenery.get('supportDraft', null);
    if (saved) {
      for (const field of ['topic', 'contact', 'email', 'message']) {
        form.elements[field].value = saved[field] || '';
      }
      clear.hidden = false;
      status.textContent = 'Draft restored from this browser.';
    }

    form.addEventListener('input', () => {
      message.setCustomValidity('');
      status.textContent = 'Unsaved changes.';
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!requireText(message)) return;
      const draft = Object.fromEntries(new FormData(form));
      draft.message = draft.message.trim();
      draft.contact = draft.contact.trim();

      if (event.submitter?.value === 'download') {
        downloadRequest(draft);
        status.textContent = 'Download requested. The saved draft is unchanged.';
      } else if (Greenery.set('supportDraft', draft)) {
        clear.hidden = false;
        status.textContent = 'Draft saved in this browser. No message was sent.';
      } else {
        status.textContent = 'Could not save the draft. Download it to keep a copy.';
      }
    });
    clear.addEventListener('click', () => {
      if (!confirm('Delete the saved draft and discard any unsaved edits?')) return;
      if (!Greenery.set('supportDraft', null)) {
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
