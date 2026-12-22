(function(){
  var scriptUrl=document.currentScript?document.currentScript.src:new URL('../js/course-shell.js',window.location.href).href;
  var siteRoot=new URL('../',scriptUrl);
  function text(selector,fallback){var node=document.querySelector(selector);return node&&node.textContent.trim()||fallback}
  function element(tag,className,content){var node=document.createElement(tag);if(className)node.className=className;if(content)node.textContent=content;return node}
  function link(href,label,className){var node=element('a',className,label);node.href=href;return node}

  function buildHeader(){
    var oldTop=document.querySelector('body > header.top, body > header.site-header, body > .site-header, .eco-top');
    var oldProgress=document.querySelector('.progbox');
    var oldExit=document.querySelector('header a[href*="dashboard"], header a[href*="courses"]');
    var title=text('#topTitle',text('#courseContext',document.title.replace(/\s*[|—-].*$/,'')));
    var context=text('#courseContext',document.title.replace(/\s*\|\s*The Crew Blueprint\s*$/,''));
    var header=document.createElement('header');header.className='cb-course-shell-header';
    var brand=document.createElement('div');brand.className='cb-course-shell-brand';brand.innerHTML='<a class="cb-course-shell-logo" href="../index.html" aria-label="The Crew Blueprint home"></a><div class="cb-course-shell-context"></div>';brand.querySelector('.cb-course-shell-context').textContent=context||title;
    var progress=document.createElement('div');progress.className='cb-course-shell-progress';if(oldProgress)progress.appendChild(oldProgress);
    var exit=document.createElement('a');exit.className='cb-course-shell-exit';exit.href=oldExit?oldExit.getAttribute('href'):'../lms-dashboard.html';
    exit.textContent=oldTop&&oldTop.classList.contains('eco-top')?'← Exit Course':oldExit?oldExit.textContent.trim():'← Exit Course';
    header.append(brand,progress,exit);document.body.prepend(header);document.body.classList.add('cb-course-shell-ready');
  }

  function buildFooter(){
    // Keep the page's own boundary statement: only the site links around it are replaced.
    var boundaries=[].slice.call(document.querySelectorAll('body > footer .footer-disclaimer, body > .site-footer .footer-disclaimer'));
    document.querySelectorAll('body > footer, body > .site-footer').forEach(function(node){node.remove()});
    var footer=document.createElement('footer');footer.className='cb-course-shell-footer';footer.innerHTML='<div class="cb-course-footer-brand"><span class="cb-course-footer-mark" aria-hidden="true"></span><span>The Crew <span>Blueprint</span></span></div><nav class="cb-course-footer-links" aria-label="Footer"><a href="../about.html">About</a><a href="../courses.html">Courses</a><a href="../terms-and-conditions.html">Terms</a><a href="../privacy-policy.html">Privacy</a><a href="../contact.html">Contact</a></nav><p>&copy; 2026 The Crew Blueprint, a brand of Deadhang Labor LLC. All rights reserved.</p>';
    boundaries.forEach(function(node){footer.insertBefore(node,footer.querySelector('.cb-course-footer-links'))});
    document.body.appendChild(footer);
    return footer;
  }

  // Which library page a learner came from, and what follows this item there. Only released free and reference
  // routes are offered; a withheld course has no route in the projection, so it is never suggested.
  function onward(data,here){
    var open=(data.courses||[]).filter(function(course){
      return course.identity&&course.identity.route_id&&course.placement&&course.placement.public_by_default===true
        &&['free_public','public_reference'].indexOf(course.access&&course.access.delivery_state)>-1;
    });
    var index=open.findIndex(function(course){return course.identity.route_id===here});
    if(index<0)return null;
    var current=open[index];
    var lane=(current.placement.career_lane_ids||[])[0];
    var peers=open.filter(function(course){return course.placement.learner_surface===current.placement.learner_surface&&(course.placement.career_lane_ids||[])[0]===lane});
    return {current:current,next:peers[peers.indexOf(current)+1]||null};
  }

  function addOnward(footer){
    if(document.querySelector('[data-course-lock]')||!window.fetch)return;
    var page=window.location.pathname.split('/').pop();
    if(!/\.html$/.test(page))page+='.html';
    var slug=new URLSearchParams(window.location.search).get('course');
    var here='courses/'+page+(slug?'?course='+slug:'');
    fetch(new URL('data/generated/web-client-projection.json',siteRoot).href)
      .then(function(response){if(!response.ok)throw new Error('projection '+response.status);return response.json()})
      .then(function(data){
        var found=onward(data,here);if(!found)return;
        var libraries={'field.html':'All Field Skills','contexts.html':'All Context Labs','learn.html':'Course library'};
        var parent=found.current.client&&found.current.client.return_route||'learn.html';
        var nav=element('nav','cb-course-onward');nav.setAttribute('aria-label','Continue learning');
        nav.append(element('strong','cb-course-onward-title','Keep going'));
        var links=element('div','cb-course-onward-links');
        if(found.next)links.append(link(new URL(found.next.identity.route_id,siteRoot).href,'Next: '+found.next.identity.title+' →','cb-course-onward-link is-next'));
        links.append(link(new URL(parent,siteRoot).href,libraries[parent]||'Course library','cb-course-onward-link'));
        if(found.current.placement.learner_surface==='departments')links.append(link(new URL('departments.html',siteRoot).href,'Department pathways','cb-course-onward-link'));
        nav.append(links);footer.before(nav);
      })
      .catch(function(){/* The page keeps its own links; only this extra panel is missing. */});
  }

  function start(){
    if(document.querySelector('.cb-course-shell-footer'))return;
    // Pages that already show the full site menu keep it. A second header only repeated the logo.
    if(!document.querySelector('body > nav.site-nav'))buildHeader();
    addOnward(buildFooter());
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
