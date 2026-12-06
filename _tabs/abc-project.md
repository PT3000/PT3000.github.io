---
title: ABC 프로젝트
icon: fas fa-folder-open
order: 1
permalink: /abc-project/
---

ABC 프로젝트를 진행하며 정리한 글을 모았다.

<div class="algo-assets"><link rel="stylesheet" href="{{ '/assets/css/algorithm-list.css' | relative_url }}"></div>

{% assign abc_posts = site.categories['ABC 프로젝트'] %}
{%- if abc_posts and abc_posts.size > 0 %}
<div class="algo-list">
<table class="algo-table">
<thead>
<tr><th scope="col">글</th><th scope="col" class="algo-date">날짜</th></tr>
</thead>
<tbody>
{%- for post in abc_posts %}
<tr>
<td class="algo-title"><a class="algo-link" href="{{ post.url | relative_url }}">{{ post.title | split: "] " | last | escape }}</a></td>
<td class="algo-date"><time datetime="{{ post.date | date: '%Y-%m-%d' }}">{{ post.date | date: "%Y.%m.%d" }}</time></td>
</tr>
{%- endfor %}
</tbody>
</table>
</div>
{%- else %}

아직 등록된 ABC 프로젝트 글이 없다.
{%- endif %}
