---
title: 논문 리뷰
icon: fas fa-book-open
order: 2
permalink: /paper-review/
---

읽은 논문을 정리한 글을 모았다.

{% assign paper_posts = site.categories['논문 리뷰'] %}
{% if paper_posts.size > 0 %}
<ul>
  {% for post in paper_posts %}
  <li><a href="{{ post.url | relative_url }}">{{ post.title | escape }}</a></li>
  {% endfor %}
</ul>
{% else %}
아직 등록된 논문 리뷰 글이 없다.
{% endif %}
