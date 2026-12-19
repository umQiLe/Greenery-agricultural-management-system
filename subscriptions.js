(async () => {
  await Greenery.ready;
  if (!Greenery.member || !Greenery.billing) return;
  const container = document.getElementById('plan-actions');
  container.className = 'card';
  const label = document.createElement('h2');
  label.textContent = 'Subscription';
  const status = document.createElement('p');
  status.setAttribute('role','status');
  const actions = document.createElement('div');
  container.append(label,status,actions);
  function button(title,body) {
    const control = document.createElement('button');
    control.type = 'button';
    control.className = 'btn secondary';
    control.textContent = title;
    control.onclick = async () => {
      for (const item of actions.children) item.disabled = true;
      try {
        const {url} = await Greenery.api('/billing',body);
        if (!['https://checkout.stripe.com','https://billing.stripe.com'].includes(new URL(url).origin)) {
          throw new Error('Unexpected checkout destination. Contact support.');
        }
        location.assign(url);
      } catch (error) {
        status.textContent = error.message;
        for (const item of actions.children) item.disabled = false;
      }
    };
    actions.append(control);
  }
  status.textContent = 'Checking your subscription…';
  try {
    const subscription = await Greenery.api('/billing');
    if (subscription.status === 'none') {
      status.textContent = 'No subscription. Review the monthly charge on Stripe before confirming a purchase.';
      button('Growth · RM9.90/month',{action:'checkout',plan:'Growth'});
      button('Harvest · RM15.90/month',{action:'checkout',plan:'Harvest'});
    } else {
      status.textContent = subscription.plan+' · '+subscription.status.replaceAll('_',' ');
    }
    if (subscription.manage) button('Manage billing',{action:'portal'});
  } catch (error) { status.textContent = error.message; }
})();
