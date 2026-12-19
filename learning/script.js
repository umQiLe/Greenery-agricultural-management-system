(async () => {
  await Greenery.ready;
  const courses = [
    {
      id: 'fundamentals',
      title: 'Fundamentals of Crop Management',
      image: 'crops.jpg',
      description: 'Plan a growing season from the first soil check to harvest day.',
      lessons: [
        {
          title: 'Plan the growing season',
          text: 'A crop plan connects the harvest you want to the growing time you have. For a leafy crop you may harvest before flowering. A fruiting crop needs time to flower and set fruit. Check whether the days to maturity on the packet start at sowing or transplanting.',
          task: 'Choose a harvest date and count back the days to maturity. Mark a sowing date and, if needed, a transplant date.'
        },
        {
          title: 'Read your soil',
          text: 'Texture affects the way water moves through a bed. Sandy patches often dry sooner than clay patches. Check several places after rain to find wet spots that a single sample might miss.',
          task: 'Sketch your bed. Mark where water pools, where it drains quickly and how much sun each spot gets.'
        },
        {
          title: 'Choose a planting method',
          text: 'Direct sowing lets a seedling establish its roots in place. Transplanting gives seedlings a protected start and leaves the bed available for longer. Check the seed packet for the recommended method, depth and final spacing.',
          task: 'Mark out a one-metre row. Use the packet spacing to count how many plants fit, leaving room at both ends.'
        },
        {
          title: 'Track growth',
          text: 'A wilted leaf alone tells you little about the cause. Check moisture around the roots, compare nearby plants and look for changes in new growth. Recording these clues helps you judge whether a change in watering made a difference.',
          task: 'Mark three plants. Record the leaf count and root-zone moisture today, then repeat at the same time next week.'
        },
        {
          title: 'Harvest and storage',
          text: 'Check the harvest cues for your variety, such as colour, size or firmness. Separate damaged produce, use clean containers and label each batch. Storage conditions vary by crop, so look up the recommended conditions before harvest.',
          task: 'Make a batch label with the crop, bed, harvest date and quantity. Add a space to record losses during storage.'
        }
      ]
    },
    {
      id: 'pests',
      title: 'Advanced Pest Control Techniques',
      image: 'pest_management.jpg',
      description: 'Use a scouting log to distinguish isolated damage from a spreading problem.',
      lessons: [
        {
          title: 'Map the damage',
          text: 'Old holes remain visible even after insects leave. Compare young leaves and older leaves, check both sides and note whether damage occurs at the edge of the plot or throughout it.',
          task: 'Walk a diagonal across one bed. At five evenly spaced stops, count plants with fresh damage and take photos.'
        },
        {
          title: 'Identify the likely cause',
          text: 'An insect near a damaged leaf may be a predator of the pest. Compare the feeding pattern, insect shape and affected plant parts with a local crop guide. Ask a local adviser for help if the evidence is unclear.',
          task: 'Pick one observation. Write down a possible cause and one more clue you would need to confirm it.'
        },
        {
          title: 'Check what changed',
          text: 'After addressing a confirmed problem, repeat the same sampling route. Compare fresh damage on a consistent number of plants. A larger sample can produce a larger count even when the fraction affected falls.',
          task: 'Compare 3 damaged plants out of 10 with 4 out of 20. The share fell from 30% to 20%. Record the counts as well as the percentages.'
        }
      ]
    },
    {
      id: 'sustainable',
      title: 'Sustainable Agriculture Practices',
      image: 'sustainable_agriculture.jpg',
      description: 'Map crop families, protect bare soil and compare water use across beds.',
      lessons: [
        {
          title: 'Rotate crop families',
          text: 'Related crops can share pests and diseases. A rotation map helps you spot repeated plant families even when the crop names differ. For example, cabbage and radish are both brassicas.',
          task: 'Label each bed with its previous crop family. Highlight beds where your next crop would repeat the same family.'
        },
        {
          title: 'Observe soil cover',
          text: 'Bare soil can lose moisture quickly and move during heavy rain. Compare an exposed patch with a covered one in the same bed. Similar light and slope make the comparison easier to interpret.',
          task: 'After rain, photograph both patches. Check for moved soil, surface crusts and standing water.'
        },
        {
          title: 'Measure water use',
          text: 'Compare similar crops over the same period. Dividing total water by planted area helps compare beds of different sizes. One litre per square metre is equivalent to one millimetre of water.',
          task: 'A 4 m² bed receives 12 litres. Write down the equivalent depth of 3 mm, then repeat the calculation for your own bed.'
        }
      ]
    },
    {
      id: 'precision',
      title: 'Precision Agriculture',
      image: 'precision_agriculture.jpg',
      description: 'Turn a simple field map into a plan for testing one change at a time.',
      lessons: [
        {
          title: 'Divide the field into zones',
          text: 'A single average can hide a wet corner and a dry ridge. Start with boundaries you can see, such as a change in slope, shade or soil texture. Give each zone a short name so observations remain comparable.',
          task: 'Draw two zones and mark one repeatable observation point in each. Add a landmark so another person can find it.'
        },
        {
          title: 'Check a mapped pattern',
          text: 'An aerial image can reveal a strip of lighter leaves. Light, shadows and crop age can also change the colour. Visit the strip and a nearby comparison point before deciding what to change.',
          task: 'At each point record crop stage, leaf colour and soil moisture. Note one difference the map did not show.'
        },
        {
          title: 'Compare two strips',
          text: 'Choose similar strips within a zone and change only one part of your routine. Record the starting conditions, the change and the outcome. Repeat the comparison to see whether the result holds.',
          task: 'Write a test question, such as whether morning watering changes afternoon soil moisture. Pick the observation time before starting.'
        }
      ]
    },
    {
      id: 'production',
      title: 'Efficient Crop Production Strategies',
      image: 'efficient_crop.jpg',
      description: 'Estimate planting quantities and find where time or produce gets lost.',
      lessons: [
        {
          title: 'Estimate planting needs',
          text: 'Use records from the same crop and growing conditions to estimate how many seedlings establish. Divide your target plant count by the expected fraction that establish, then round up.',
          task: 'For a target of 40 plants and an 80% establishment rate, start with 40 ÷ 0.8 = 50 seedlings. Try your own figures.'
        },
        {
          title: 'Time the routine',
          text: 'Separate setup time from the work itself. A long walk to collect trays can take as much time as planting a short row. Grouping tasks that share tools may cut repeat trips.',
          task: 'Time setup, planting and cleanup for one row. Try staging tools beside the next row and compare total minutes.'
        },
        {
          title: 'Trace harvest losses',
          text: 'Weigh each batch at harvest and after sorting. The difference shows how much was set aside. Group losses by reason so you can choose one handling step to improve.',
          task: 'A 20 kg harvest leaves 18 kg after sorting. Record the 2 kg difference as 10% of the harvest and list the reasons.'
        }
      ]
    },
    {
      id: 'sensors',
      title: 'Crop Sensor Mastery',
      image: 'crop_sensor.jpg',
      description: 'Choose sensor positions, interpret readings and spot unreliable data.',
      lessons: [
        {
          title: 'Choose a location',
          text: 'A probe beside a dripper can show conditions very different from the rest of the bed. Choose a location that represents the roots you want to monitor. Follow the device instructions for installation depth and soil contact.',
          task: 'Mark the probe, plants and nearest dripper on a sketch. Record the depth and location beside the sensor name.'
        },
        {
          title: 'Build a baseline',
          text: 'Some meters report a relative scale while others report a water content percentage. Record the unit with each reading. Observe how the same probe responds before and after normal irrigation.',
          task: 'Create three columns for time, reading with units and recent rain or irrigation. Fill a row before watering and another afterwards.'
        },
        {
          title: 'Investigate an odd reading',
          text: 'A flat line after rain can mean the probe stayed dry, the device stopped reporting or the chart is showing an old sample. Check the timestamp first, then compare with the soil near the probe.',
          task: 'Write down the latest sample time and your field observation. Flag any inconsistency before using the value to change watering.'
        }
      ]
    }
  ];

  const byId = id => document.getElementById(id);
  const progressKey = course => 'learning.' + course.id;

  function completedLessons(course) {
    const saved = Greenery.get(progressKey(course), []);
    const valid = Array.isArray(saved)
      ? saved.filter(i => Number.isInteger(i) && i >= 0 && i < course.lessons.length)
      : [];
    return new Set(valid);
  }

  function showCatalog() {
    const grid = byId('ct1');
    grid.replaceChildren();
    for (const course of courses) {
      const count = completedLessons(course).size;
      const total = course.lessons.length;
      const action = count === total ? 'Review course' : count ? 'Continue course' : 'Start course';
      const card = document.createElement('article');
      card.className = 'card';
      // Template values are fixed course content and a numeric progress count.
      card.innerHTML = `
        <img src="images/${course.image}" alt="" loading="lazy">
        <div class="course-summary">
          <p class="eyebrow">${count ? count + ' of ' + total + ' complete' : total + ' lessons'}</p>
          <h2>${course.title}</h2>
          <p class="muted">${course.description}</p>
          <a class="btn" href="course1.html?course=${course.id}" aria-label="${action} · ${course.title}">${action}</a>
        </div>`;
      grid.append(card);
    }
  }

  function showCourse() {
    const id = new URLSearchParams(location.search).get('course') ?? 'fundamentals';
    const course = courses.find(item => item.id === id);
    if (!course) {
      byId('course-title').textContent = 'Course unavailable';
      byId('course-status').textContent = 'Go back to all courses to choose a topic.';
      return;
    }

    const { lessons } = course;
    let done = completedLessons(course);
    let current = Math.max(0, lessons.findIndex((_, i) => !done.has(i)));
    const toggle = byId('toggle-completion');
    const next = byId('next-lesson');
    const buttons = lessons.map((lesson, i) => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.addEventListener('click', () => openLesson(i));
      item.append(button);
      byId('lesson-list').append(item);
      return button;
    });

    function renderProgress() {
      byId('course-status').textContent = done.size === lessons.length
        ? 'Course complete! You can revisit any lesson.'
        : done.size + ' of ' + lessons.length + ' lessons complete';
      buttons.forEach((button, i) => {
        button.textContent = (i + 1) + '. ' + lessons[i].title + (done.has(i) ? ' ✓' : '');
        button.setAttribute('aria-label', (i + 1) + '. ' + lessons[i].title + (done.has(i) ? ', complete' : ''));
        if (i === current) button.setAttribute('aria-current', 'step');
        else button.removeAttribute('aria-current');
      });
      toggle.textContent = done.has(current) ? 'Mark incomplete' : 'Mark complete';
      next.hidden = current === lessons.length - 1;
      byId('finish-course').hidden = !next.hidden && done.size !== lessons.length;
    }

    function openLesson(index, focus = true) {
      current = index;
      const lesson = lessons[current];
      byId('lesson-number').textContent = 'Lesson ' + (current + 1) + ' of ' + lessons.length;
      byId('lesson-title').textContent = lesson.title;
      byId('lesson-text').textContent = lesson.text;
      byId('lesson-task').textContent = lesson.task;
      renderProgress();
      if (focus) byId('lesson-title').focus();
    }

    toggle.addEventListener('click', async () => {
      if (toggle.disabled) return;
      const updated = new Set(done);
      if (updated.has(current)) updated.delete(current);
      else updated.add(current);
      toggle.disabled = true;
      byId('course-status').textContent = 'Saving progress…';
      let saved = false;
      try {
        saved = await Greenery.set(progressKey(course), [...updated]);
      } catch {
        // Keep the last confirmed account progress on a failed request.
      } finally {
        toggle.disabled = false;
      }
      if (saved || !Greenery.member) done = updated;
      renderProgress();
      if (!saved) Greenery.notify(Greenery.member
        ? 'Could not save your progress. Please try again.'
        : 'Progress changed on this page but could not be saved.');
    });
    next.addEventListener('click', () => openLesson(current + 1));
    function refreshProgress() {
      done = completedLessons(course);
      renderProgress();
    }
    window.addEventListener('pageshow', event => {
      if (event.persisted) refreshProgress();
    });
    window.addEventListener('storage', event => {
      if (!Greenery.member && (!event.key || event.key.endsWith(progressKey(course)))) refreshProgress();
    });
    document.title = course.title + ' · Greenery';
    byId('course-title').textContent = course.title;
    byId('crs').hidden = false;
    openLesson(current, false);
  }

  if (byId('ct1')) {
    byId('progress-storage').textContent = Greenery.member
      ? 'Your progress is saved to your account.'
      : 'Your progress stays in this browser.';
    showCatalog();
    window.addEventListener('pageshow', event => {
      if (event.persisted) showCatalog();
    });
    window.addEventListener('storage', event => {
      if (!Greenery.member && (!event.key || courses.some(course => event.key.endsWith(progressKey(course))))) showCatalog();
    });
  } else {
    showCourse();
  }
})();
