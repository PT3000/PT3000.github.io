/*
 * Tag filtering for the post tables on the 알고리즘 tab (_includes/algorithm-posts.html).
 * Each `[data-algo-list]` block filters on its own. Without this script every row stays
 * visible and the filter buttons stay hidden.
 */
(function () {
  'use strict';

  function applyFilter(list, tag) {
    list.querySelectorAll('tbody tr').forEach(function (row) {
      var tags = (row.getAttribute('data-algo-tags') || '').split('|');
      row.hidden = tag !== '' && tags.indexOf(tag) === -1;
    });

    list.querySelectorAll('.algo-chip').forEach(function (chip) {
      var active = chip.getAttribute('data-algo-tag') === tag;
      chip.classList.toggle('is-active', active);
      chip.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    list.querySelectorAll('.algo-tag').forEach(function (pill) {
      pill.classList.toggle(
        'is-active',
        tag !== '' && pill.getAttribute('data-algo-tag') === tag
      );
    });
  }

  document.querySelectorAll('[data-algo-list]').forEach(function (list) {
    var filters = list.querySelector('.algo-filters');
    var current = '';

    if (filters) {
      filters.hidden = false;
    }

    list.addEventListener('click', function (event) {
      var button = event.target.closest('[data-algo-tag]');

      if (!button || !list.contains(button)) {
        return;
      }

      var tag = button.getAttribute('data-algo-tag');

      /* Pressing the active tag again goes back to showing everything. */
      current = tag === current ? '' : tag;
      applyFilter(list, current);
    });
  });
})();
