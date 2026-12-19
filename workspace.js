(async () => {
  await Greenery.ready;
  const byId = id => document.getElementById(id);
  const heading = byId('heading');
  const intro = byId('intro');
  const form = byId('access');
  const member = Greenery.member;
  if (!Greenery.connected) {
    heading.textContent = 'Local demo';
    intro.hidden = true;
    byId('demo-help').hidden = false;
    return;
  }
  async function proceed(button, path, data, destination) {
    button.disabled = true;
    byId('feedback').textContent = '';
    try {
      await Greenery.api(path,data);
      Greenery.identityChanged();
      location.replace(destination);
    } catch (error) {
      byId('feedback').textContent = error.message;
      button.disabled = false;
    }
  }
  if (member) {
    heading.textContent = member.name;
    intro.textContent = '@'+member.handle+(member.admin ? ' · Administrator' : ' · Member');
    byId('member-actions').hidden = false;
    if (member.admin) byId('inbox').textContent = 'Manage support tickets';
    byId('logout').onclick = () => proceed(byId('logout'),'/logout',{},'homepage.html');
    return;
  }
  let creating = location.hash === '#register';
  function showMode() {
    form.reset();
    byId('feedback').textContent = '';
    byId('name-row').hidden = byId('guidance').hidden = !creating;
    form.elements.namedItem('name').required = creating;
    form.elements.password.autocomplete = creating ? 'new-password' : 'current-password';
    heading.textContent = creating ? 'Join Greenery' : 'Welcome back';
    byId('continue').textContent = creating ? 'Create account' : 'Sign in';
    byId('switch').textContent = creating ? 'Sign in instead' : 'Create an account';
    form.hidden = false;
  }
  byId('switch').onclick = () => {
    creating = !creating;
    history.replaceState(null,'',creating ? '#register' : 'workspace.html');
    showMode();
  };
  form.onsubmit = async event => {
    event.preventDefault();
    byId('switch').disabled = true;
    await proceed(byId('continue'),creating ? '/register' : '/login',Object.fromEntries(new FormData(form)),'workspace.html?welcome=1');
    byId('switch').disabled = false;
  };
  showMode();
})();
