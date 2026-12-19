(() => {
  const search = document.querySelector('#searchBar');
  const filter = document.querySelector('#feedFilter');
  const feed = document.querySelector('#discussions');
  const count = document.querySelector('#postCount');
  const postForm = document.querySelector('#postForm');
  const template = document.querySelector('#thread');
  const postsKey = 'forum.posts';
  const drafts = new Map();
  const createId = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  let samples = [];
  let unavailable = false;

  const recommended = [
    ['GreenThumbGuru', 'post1.png', 'What have you changed on your farm to keep the soil healthy between harvests?'],
    ['GreenAgriChampion', 'image2.jpeg', 'Have you tried a new way to save water this season? How did it affect your yield?'],
    ['EarthHarvestPro', 'image3.jpg', 'How do you put crop waste to use after harvest?'],
    ['AgriEcoInnovator', 'image4.jpeg', 'Which tools have helped you track conditions across your fields?'],
    ['EcoFarmEnthusiast', 'image5.png', 'What brings pollinators to your plantation? Share your favourite plants.'],
    ['PlanetFriendlyFarmer', 'post1.png', 'I’d like to hear from growers who combine trees and crops. What worked for you?']
  ].map(([username, picture, content]) => ({
    id: 'featured-' + username, username, picture, content, tags: ['Recommended']
  }));

  function ownPosts() {
    const posts = Greenery.get(postsKey, []);
    return Array.isArray(posts) ? posts.filter(post => post && typeof post.id === 'string'
      && typeof post.username === 'string' && typeof post.content === 'string' && Array.isArray(post.tags)) : [];
  }

  function readMessage(form) {
    const field = form.elements.message;
    const text = field.value.trim();
    if (!text) {
      field.setCustomValidity('Enter a message.');
      field.reportValidity();
      field.oninput = () => field.setCustomValidity('');
    }
    return text;
  }

  function removeButton(label, remove) {
    const button = document.createElement('button');
    button.textContent = label;
    button.className = 'remove';
    button.onclick = () => { if (confirm(label + '?')) remove(); };
    return button;
  }

  function thread(post, mine) {
    const card = template.content.firstElementChild.cloneNode(true);
    const key = 'forum.thread.' + post.id;
    function latest() {
      const state = Greenery.get(key, null);
      const replies = Array.isArray(state?.replies) ? state.replies : [];
      return {
        reaction: state?.reaction ?? null,
        replies: replies.filter(reply => reply && typeof reply.text === 'string')
          .map((reply, index) => ({...reply, id: reply.id ?? 'legacy-' + index}))
      };
    }
    card.querySelector('h2').textContent = post.username;
    card.querySelector('.initial').textContent = post.username.charAt(0).toUpperCase();
    card.querySelector('.topic').textContent = post.tags.join(' · ');
    const message = card.querySelector('.message');
    message.textContent = post.content;
    if (!mine && post.picture) {
      const image = document.createElement('img');
      image.src = 'images/' + post.picture;
      image.alt = '';
      image.loading = 'lazy';
      message.before(image);
    }

    const actions = card.querySelector('.thread-actions');
    const buttons = actions.querySelectorAll('[aria-pressed]');
    const comment = card.querySelector('.comment');
    const panel = card.querySelector('.replies');
    const list = panel.querySelector('.reply-list');
    const form = panel.querySelector('form');
    form.elements.message.value = drafts.get(post.id) || '';
    form.elements.message.addEventListener('input', () => drafts.set(post.id, form.elements.message.value));
    if (form.elements.message.value) {
      panel.hidden = false;
      comment.setAttribute('aria-expanded', 'true');
    }

    function update({reaction, replies}) {
      for (const button of buttons) button.setAttribute('aria-pressed', reaction === button.value);
      comment.textContent = replies.length ? 'Comment (' + replies.length + ')' : 'Comment';
      list.replaceChildren();
      replies.forEach(reply => {
        const row = document.createElement('div');
        const name = document.createElement('strong');
        const text = document.createElement('p');
        name.textContent = reply.username;
        text.textContent = reply.text;
        row.append(name, text, removeButton('Remove reply', () => {
          if (save(state => {
            state.replies = state.replies.filter(item => item.id !== reply.id);
          })) comment.focus();
        }));
        list.append(row);
      });
    }

    function save(change) {
      if (mine && !ownPosts().some(item => item.id === post.id)) {
        display();
        Greenery.notify('This post was removed in another tab.');
        return false;
      }
      const next = latest();
      change(next);
      if (!Greenery.set(key, next)) return false;
      update(next);
      return true;
    }

    for (const button of buttons) {
      button.onclick = () => save(state => {
        state.reaction = button.getAttribute('aria-pressed') === 'true' ? null : button.value;
      });
    }
    comment.onclick = () => {
      panel.hidden = !panel.hidden;
      comment.setAttribute('aria-expanded', !panel.hidden);
      if (!panel.hidden) {
        update(latest());
        form.elements.message.focus();
      }
    };
    form.onsubmit = event => {
      event.preventDefault();
      const text = readMessage(form);
      if (text && save(state => {
        state.replies.push({id: createId(), username: Greenery.name(), text});
      })) {
        drafts.delete(post.id);
        form.reset();
        Greenery.notify('Reply saved.');
      }
    };
    if (mine) {
      actions.append(removeButton('Remove post', () => {
        if (Greenery.set(postsKey, ownPosts().filter(item => item.id !== post.id))) {
          drafts.delete(post.id);
          Greenery.set(key, null);
          display();
          search.focus();
          Greenery.notify('Post removed.');
        }
      }));
    }
    update(latest());
    return card;
  }

  function display() {
    const query = search.value.trim().toLowerCase();
    const own = ownPosts();
    const posts = filter.value === 'mine' ? own : filter.value === 'recommended'
      ? recommended : [...own, ...samples, ...recommended];
    feed.replaceChildren();
    for (const post of posts) {
      const terms = [post.username, post.content, ...post.tags].join(' ').toLowerCase();
      if (terms.includes(query)) feed.append(thread(post, own.includes(post)));
    }
    const total = feed.childElementCount;
    count.textContent = (total ? `${total} post${total === 1 ? '' : 's'}` :
      'No matching posts. Try a different topic or filter.') +
      (unavailable && filter.value === 'all' ? ' Some sample posts could not load. Refresh to try again.' : '');
  }

  postForm.onsubmit = event => {
    event.preventDefault();
    const content = readMessage(postForm);
    if (!content) return;
    const post = {
      id: 'local-' + createId(), username: Greenery.name(), content, tags: [postForm.elements.topic.value]
    };
    if (!Greenery.set(postsKey, [post, ...ownPosts()])) return;
    postForm.reset();
    search.value = '';
    filter.value = 'all';
    display();
    Greenery.notify('Post saved on this device.');
  };
  search.addEventListener('input', display);
  filter.addEventListener('change', display);

  const archive = document.querySelector('#archiveLink');
  const posters = [
    ['news1.jpg', 'Farming news poster, full size'],
    ['news2.jpeg', '2023 Asia Smart Farming and Food Security poster'],
    ['news3.jpeg', 'Smart farming in India poster']
  ];
  let index = 0;
  document.querySelectorAll('.archive-tools button').forEach((button, i) => {
    button.onclick = () => {
      index = (index + (i ? 1 : -1) + posters.length) % posters.length;
      const [image, alt] = posters[index];
      archive.href = 'images/' + image;
      archive.querySelector('img').src = archive.href;
      archive.querySelector('img').alt = alt;
      document.querySelector('.archive-tools span').textContent = (index + 1) + ' of ' + posters.length;
    };
  });

  fetch('discussion.json').then(response => {
    if (!response.ok) throw new Error();
    return response.json();
  }).then(data => {
    const seen = new Set();
    samples = data.map((post, index) => {
      let id = 'sample-' + post.username;
      while (seen.has(id)) id += '-' + index;
      seen.add(id);
      return {...post, id};
    });
  }).catch(() => { unavailable = true; }).finally(display);
})();
