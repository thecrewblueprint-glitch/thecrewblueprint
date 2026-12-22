(()=>{
  'use strict';

  const script=document.currentScript;
  const projectionUrl=script&&script.src
    ? new URL('../data/generated/web-client-projection.json',script.src).href
    : 'data/generated/web-client-projection.json';

  const laneLabels={
    stagehand_generalist:'Stagehand / Generalist',
    lighting:'Lighting',
    audio:'Audio',
    video:'Video / LED',
    staging_scenic:'Staging / Scenic',
    rigging:'Rigging',
    shop_warehouse_logistics:'Shop / Warehouse / Logistics',
    backline:'Backline',
    wardrobe:'Wardrobe',
    production_management:'Production Management',
    stage_management:'Stage Management',
    automation:'Automation',
    production_power:'Production Power / Electrical',
    special_effects:'Special Effects',
    video_led:'Video / LED',
    staging_structures:'Staging / Scenic',
    logistics_shop:'Shop / Warehouse / Logistics',
    backline_props_wardrobe:'Backline / Props / Wardrobe',
    power_electrical:'Production Power / Electrical',
    outdoor_site_context:'Outdoor / Site Context',
    accessibility_public_interface:'Accessibility / Public Interface',
    cross_lane_networked_systems:'Cross-Lane Networked Systems',
    common_foundation:'Shared Foundation',
    context_labs:'Context Labs',
    career_business_rights:'Career / Business / Rights',
    worker_business_rights:'Worker Rights / Business',
    career_resources:'Finding Work / Credentials',
    career_map:'Career Map',
    production_coordination:'Production Coordination'
  };

  const escapeLabel=value=>String(value||'').replace(/[_-]+/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
  const laneLabel=id=>laneLabels[id]||escapeLabel(id)||'Cross-lane';
  const unique=values=>[...new Set(values.filter(Boolean))];
  const byTitle=(a,b)=>(a.identity?.title||'').localeCompare(b.identity?.title||'');

  const setStatus=(node,message,isError=false)=>{
    if(!node)return;
    node.replaceChildren();
    const div=document.createElement('div');
    div.className=`graph-status${isError?' is-error':''}`;
    div.setAttribute('role','status');
    div.textContent=message;
    node.appendChild(div);
  };

  const badge=(text,kind='')=>{
    const span=document.createElement('span');
    span.className=`graph-badge${kind?` ${kind}`:''}`;
    span.textContent=text;
    return span;
  };

  const availabilityState=course=>{
    const access=course.access||{};
    const placement=course.placement||{};
    const identity=course.identity||{};
    const delivery=access.delivery_state||'unclassified_locked';
    if(delivery==='future_paid_locked')return {label:'Advanced · in development',kind:'is-future'};
    if(delivery==='specialist_review_locked')return {label:'Specialist review',kind:'is-review'};
    if(delivery==='split_required_locked')return {label:'Being separated for release',kind:'is-review'};
    if(delivery==='review_locked'||delivery==='unclassified_locked')return {label:'In review',kind:'is-review'};
    if(['noindex_review','review','draft'].includes(identity.publication_state))return {label:'In review',kind:'is-review'};
    if(delivery==='public_reference'){
      if(placement.public_by_default&&identity.route_state==='materialized')return {label:'Reference · available',kind:'is-live'};
      return {label:'Reference · mapped',kind:'is-mapped'};
    }
    if(delivery==='free_public'){
      if(placement.public_by_default&&identity.route_state==='materialized')return {label:'Free · available',kind:'is-live'};
      return {label:'Free · mapped',kind:'is-mapped'};
    }
    return {label:'Locked',kind:'is-review'};
  };

  const plain=value=>String(value||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();

  const hasObjective=course=>{
    const objective=course.learning?.objective;
    return Boolean(objective)&&plain(objective)!==plain(course.identity?.title)&&!/dedicated Crew Blueprint learner route/i.test(objective);
  };

  const courseLink=course=>{
    const state=availabilityState(course);
    const route=course.identity?.route_id;
    if(state.kind==='is-live'&&route){
      const a=document.createElement('a');
      a.className='btn graph-card-action';
      a.href=route;
      const surface=course.placement?.learner_surface;
      const kind=course.access?.delivery_state==='public_reference'?'guide':surface==='field'?'skill':surface==='contexts'?'lab':'course';
      a.textContent=`Open ${kind}`;
      a.setAttribute('aria-label',`Open ${kind}: ${course.identity?.title||route}`);
      return a;
    }
    const span=document.createElement('span');
    span.className='graph-card-note';
    const delivery=course.access?.delivery_state;
    span.textContent=delivery==='future_paid_locked'
      ? 'Advanced learning is in development and is not available here.'
      : delivery==='specialist_review_locked'
        ? 'Specialist material. Still under review and not released.'
        : delivery==='split_required_locked'
          ? 'Being split into free and advanced parts before release.'
          : state.label==='In review'
            ? 'In review. Not released yet.'
            : 'Planned. No page yet.';
    return span;
  };

  const courseCard=(course,{showLane=false}={})=>{
    const article=document.createElement('article');
    article.className='graph-card';
    const top=document.createElement('div');
    top.className='graph-card-top';
    const status=availabilityState(course);
    top.appendChild(badge(status.label,status.kind));
    if(showLane){
      const lane=course.placement?.career_lane_ids?.[0];
      if(lane)top.appendChild(badge(laneLabel(lane),'is-neutral'));
    }
    article.appendChild(top);

    const h=document.createElement('h3');
    h.textContent=course.identity?.title||course.identity?.canonical_course_id||'Untitled learning item';
    article.appendChild(h);

    const objective=course.learning?.objective;
    // Some records hold only the title or a note about the map here. Neither tells the learner anything.
    if(hasObjective(course)){
      const p=document.createElement('p');
      p.textContent=objective;
      article.appendChild(p);
    }

    const meta=document.createElement('div');
    meta.className='graph-meta';
    const responsibility=course.access?.responsibility_state;
    if(responsibility)meta.appendChild(badge(escapeLabel(responsibility),'is-neutral'));
    const safety=course.boundary?.safety_criticality;
    if(safety&&safety!=='unknown')meta.appendChild(badge(`${escapeLabel(safety)} safety sensitivity`,'is-neutral'));
    if(meta.childElementCount)article.appendChild(meta);

    article.appendChild(courseLink(course));
    return article;
  };

  const renderOverview=(node,data)=>{
    const courses=data.courses||[];
    const lanes=unique(courses.flatMap(c=>c.placement?.career_lane_ids||[]).filter(id=>id&&id!=='context_labs'));
    const field=courses.filter(c=>c.placement?.learner_surface==='field');
    const contexts=courses.filter(c=>c.placement?.learner_surface==='contexts');
    const free=courses.filter(c=>c.access?.delivery_state==='free_public');
    const references=courses.filter(c=>c.access?.delivery_state==='public_reference');
    const available=courses.filter(c=>availabilityState(c).kind==='is-live');
    const advanced=courses.filter(c=>c.access?.delivery_state==='future_paid_locked');
    const review=courses.filter(c=>['specialist_review_locked','split_required_locked','review_locked','unclassified_locked'].includes(c.access?.delivery_state));

    node.replaceChildren();
    const grid=document.createElement('div');
    grid.className='graph-stat-grid';
    [
      [available.length,'Open now','Free courses, skills, labs and reference guides you can start today.'],
      [free.length,'Free courses and skills','Orientation and support-level learning at no cost.'],
      [references.length,'Reference guides','Career, credential and worker-rights background.'],
      [field.length,'Field Skills','Practical support skills, kept in their own library.'],
      [contexts.length,'Context Labs','Situations that cut across departments.'],
      [lanes.length,'Work areas mapped','Departments and career directions, including ones still being built.'],
      [advanced.length,'Advanced topics','In development. Not open yet.'],
      [review.length,'Topics in review','Held back until their free and advanced parts are settled.'],
      [courses.length,'Topics in the full map','Everything planned so far. Not every topic becomes its own course.']
    ].forEach(([value,label,help])=>{
      const card=document.createElement('article');
      card.className='graph-stat';
      const strong=document.createElement('strong');strong.textContent=String(value);
      const b=document.createElement('b');b.textContent=label;
      const p=document.createElement('p');p.textContent=help;
      card.append(strong,b,p);grid.appendChild(card);
    });
    node.appendChild(grid);
  };

  const laneRank=lane=>{
    const order=['common_foundation','stagehand_generalist','lighting','audio','video','video_led','staging_scenic','staging_structures','rigging','shop_warehouse_logistics','logistics_shop','backline','backline_props_wardrobe','wardrobe','production_power','power_electrical','automation','special_effects','cross_lane_networked_systems','stage_management','production_management','production_coordination','outdoor_site_context','accessibility_public_interface','context_labs','career_map','career_resources','worker_business_rights'];
    const idx=order.indexOf(lane);
    return idx<0?999:idx;
  };

  const renderLanes=(node,data)=>{
    const courses=data.courses||[];
    const laneMap=new Map();
    courses.forEach(course=>{
      (course.placement?.career_lane_ids||[]).forEach(lane=>{
        if(!lane||lane==='context_labs'||lane==='career_business_rights')return;
        if(!laneMap.has(lane))laneMap.set(lane,[]);
        laneMap.get(lane).push(course);
      });
    });

    node.replaceChildren();
    const grid=document.createElement('div');grid.className='graph-lane-grid';
    [...laneMap.entries()]
      .filter(([,items])=>items.some(c=>['free_public','public_reference'].includes(c.access?.delivery_state)))
      .sort((a,b)=>laneRank(a[0])-laneRank(b[0])||laneLabel(a[0]).localeCompare(laneLabel(b[0])))
      .forEach(([lane,items])=>{
      const card=document.createElement('article');card.className='graph-lane';
      const entries=items.filter(c=>String(c.placement?.node_role||'').includes('lane_entry'));
      const learnerVisible=items.filter(c=>['free_public','public_reference'].includes(c.access?.delivery_state));
      const liveCount=learnerVisible.filter(c=>availabilityState(c).kind==='is-live').length;
      const advancedCount=items.filter(c=>c.access?.delivery_state==='future_paid_locked').length;

      const top=document.createElement('div');top.className='graph-card-top';
      top.appendChild(badge(liveCount?`${liveCount} open now`:'Coming later',liveCount?'is-live':'is-future'));
      if(advancedCount)top.appendChild(badge(`${advancedCount} advanced in development`,'is-neutral'));
      card.appendChild(top);
      const h=document.createElement('h3');h.textContent=laneLabel(lane);card.appendChild(h);
      const p=document.createElement('p');
      const primaryVisible=entries.find(c=>['free_public','public_reference'].includes(c.access?.delivery_state))||learnerVisible[0];
      p.textContent=(primaryVisible&&hasObjective(primaryVisible)&&primaryVisible.learning.objective)||`${liveCount} item${liveCount===1?'':'s'} open in this area.`;
      card.appendChild(p);

      const sample=document.createElement('div');sample.className='graph-lane-sample';
      learnerVisible.slice().sort((a,b)=>{
        const ae=String(a.placement?.node_role||'').includes('lane_entry')?-1:0;
        const be=String(b.placement?.node_role||'').includes('lane_entry')?-1:0;
        return ae-be||byTitle(a,b);
      }).slice(0,5).forEach(c=>{
        const state=availabilityState(c);
        const live=state.kind==='is-live'&&c.identity?.route_id;
        const item=document.createElement(live?'a':'div');
        if(live)item.href=c.identity.route_id;
        const span=document.createElement('span');span.textContent=c.identity?.title||c.identity?.canonical_course_id;
        item.append(span,badge(state.label,state.kind));
        sample.appendChild(item);
      });
      card.appendChild(sample);

      if(learnerVisible.length>5){
        const more=document.createElement('a');more.className='graph-source-link';
        more.href=`learn.html?area=${encodeURIComponent(lane)}#library`;
        more.textContent=`See all ${learnerVisible.length} in ${laneLabel(lane)}`;
        card.appendChild(more);
      }
      grid.appendChild(card);
    });
    node.appendChild(grid);
  };

  const courseGrid=(courses,options)=>{
    const grid=document.createElement('div');grid.className='graph-course-grid';
    courses.slice().sort(byTitle).forEach(course=>grid.appendChild(courseCard(course,options)));
    return grid;
  };

  // Every word typed must appear somewhere in the title, objective or work area.
  const searchBar=(label,total,noun,onChange)=>{
    const bar=document.createElement('div');bar.className='graph-library-controls';
    const input=document.createElement('input');input.type='search';input.placeholder=label;input.setAttribute('aria-label',label);
    const count=document.createElement('span');count.className='graph-source-count';count.setAttribute('role','status');
    const run=()=>{
      const words=plain(input.value).split(' ').filter(Boolean);
      const shown=onChange(course=>{
        const hay=plain([course.identity?.title,course.learning?.objective,...(course.placement?.career_lane_ids||[]).map(laneLabel)].join(' '));
        return words.every(word=>hay.includes(word));
      },words.length>0);
      count.textContent=words.length?`${shown} of ${total} ${noun}`:`${total} ${noun}`;
    };
    input.addEventListener('input',run);
    bar.append(input,count);
    return {bar,run};
  };

  const noMatch=node=>setStatus(node,'Nothing matches that search. Try a shorter word, such as "cable" or "audio".');

  const renderCourseCollection=(node,courses,emptyMessage,options={})=>{
    node.replaceChildren();
    if(!courses.length){setStatus(node,emptyMessage);return;}
    const results=document.createElement('div');
    const {bar,run}=searchBar(options.searchLabel,courses.length,options.noun,matches=>{
      const found=courses.filter(matches);
      if(found.length)results.replaceChildren(courseGrid(found,options));else noMatch(results);
      return found.length;
    });
    node.append(bar,results);run();
  };

  const renderGroupedLibrary=(node,courses,emptyMessage,options)=>{
    node.replaceChildren();
    if(!courses.length){setStatus(node,emptyMessage);return;}
    const laneMap=new Map();
    courses.forEach(course=>{
      const lane=course.placement?.career_lane_ids?.[0]||'common_foundation';
      if(!laneMap.has(lane))laneMap.set(lane,[]);
      laneMap.get(lane).push(course);
    });
    const lanes=[...laneMap.entries()].sort((a,b)=>laneRank(a[0])-laneRank(b[0])||laneLabel(a[0]).localeCompare(laneLabel(b[0])));
    // departments.html links here with ?area=<lane> to open one group.
    const asked=new URLSearchParams(window.location.search).get('area');
    const wrapper=document.createElement('div');wrapper.className='graph-library';
    const {bar,run}=searchBar(options.searchLabel,courses.length,options.noun,(matches,searching)=>{
      let shown=0;
      wrapper.replaceChildren();
      lanes.forEach(([lane,items])=>{
        const found=items.filter(matches);
        if(!found.length)return;
        shown+=found.length;
        const group=document.createElement('details');group.className='graph-group';
        group.open=searching||lane===asked;
        const summary=document.createElement('summary');
        const name=document.createElement('span');name.textContent=laneLabel(lane);
        summary.append(name,badge(`${found.length} item${found.length===1?'':'s'}`,'is-neutral'));
        group.append(summary,courseGrid(found,{showLane:false}));
        wrapper.appendChild(group);
      });
      if(!shown)noMatch(wrapper);
      return shown;
    });
    node.append(bar,wrapper);run();
    if(asked&&laneMap.has(asked))wrapper.querySelector('details[open]')?.scrollIntoView({block:'start'});
  };

  const renderFreeLibrary=(node,data)=>renderGroupedLibrary(
    node,
    (data.courses||[]).filter(c=>c.access?.delivery_state==='free_public'),
    'No free courses are listed right now.',
    {searchLabel:'Search free courses and skills',noun:'free items'}
  );

  const renderReferenceLibrary=(node,data)=>renderGroupedLibrary(
    node,
    (data.courses||[]).filter(c=>c.access?.delivery_state==='public_reference'),
    'No reference guides are listed right now.',
    {searchLabel:'Search reference guides',noun:'guides'}
  );

  const renderField=(node,data)=>renderCourseCollection(
    node,
    (data.courses||[]).filter(c=>c.placement?.learner_surface==='field'&&['free_public','public_reference'].includes(c.access?.delivery_state)),
    'No Field Skills are listed right now.',
    {searchLabel:'Search Field Skills',noun:'skills'}
  );

  const renderContexts=(node,data)=>renderCourseCollection(
    node,
    (data.courses||[]).filter(c=>c.placement?.learner_surface==='contexts'&&['free_public','public_reference'].includes(c.access?.delivery_state)),
    'No Context Labs are listed right now.',
    {showLane:true,searchLabel:'Search Context Labs',noun:'labs'}
  );

  const renderAdvanced=(node)=>{
    setStatus(node,'Advanced training is in development. Protected Advanced lesson delivery is not active.');
  };

  const renderAtlas=(node)=>{
    setStatus(node,'Production Atlas is not available as a learner tool in the current release.');
  };

  const noMatchSources=node=>setStatus(node,'No source matches that search and type.');

  const renderSources=(node,data)=>{
    const sources=(data.sources||[]).slice().sort((a,b)=>(a.source_owner||'').localeCompare(b.source_owner||'')||(a.title||'').localeCompare(b.title||''));
    node.replaceChildren();
    const controls=document.createElement('div');controls.className='graph-source-controls';
    const search=document.createElement('input');search.type='search';search.placeholder='Search sources';search.setAttribute('aria-label','Search sources by owner, title, type or jurisdiction');
    const typeSelect=document.createElement('select');typeSelect.setAttribute('aria-label','Filter sources by evidence type');
    const allOption=document.createElement('option');allOption.value='';allOption.textContent='All evidence types';typeSelect.appendChild(allOption);
    unique(sources.map(s=>s.evidence_type)).sort().forEach(type=>{const o=document.createElement('option');o.value=type;o.textContent=escapeLabel(type);typeSelect.appendChild(o);});
    const count=document.createElement('span');count.className='graph-source-count';count.setAttribute('role','status');
    controls.append(search,typeSelect,count);node.appendChild(controls);
    const grid=document.createElement('div');grid.className='graph-source-grid';node.appendChild(grid);
    // The full list is over 40 phone screens tall, so it opens a page at a time.
    const PAGE=24;let limit=PAGE;
    const more=document.createElement('button');more.type='button';more.className='btn graph-more';node.appendChild(more);

    const draw=()=>{
      const q=search.value.trim().toLowerCase();const type=typeSelect.value;
      const filtered=sources.filter(source=>{
        const hay=[source.source_owner,source.title,source.evidence_type,source.jurisdiction_scope,source.authority_level].filter(Boolean).join(' ').toLowerCase();
        return (!q||hay.includes(q))&&(!type||source.evidence_type===type);
      });
      count.textContent=`${filtered.length} of ${sources.length} public source records`;
      grid.replaceChildren();
      if(!filtered.length)noMatchSources(grid);
      more.hidden=filtered.length<=limit;
      more.textContent=`Show ${Math.min(PAGE,filtered.length-limit)} more`;
      filtered.slice(0,limit).forEach(source=>{
        const card=document.createElement('article');card.className='graph-source-card';
        const top=document.createElement('div');top.className='graph-card-top';
        if(source.authority_level)top.appendChild(badge(escapeLabel(source.authority_level),'is-neutral'));
        if(source.freshness_class)top.appendChild(badge(escapeLabel(source.freshness_class),'is-neutral'));
        card.appendChild(top);
        const h=document.createElement('h3');h.textContent=source.title||source.source_id;card.appendChild(h);
        const owner=document.createElement('p');owner.className='graph-source-owner';owner.textContent=source.source_owner||'Source owner not labeled';card.appendChild(owner);
        if(source.jurisdiction_scope){const p=document.createElement('p');p.textContent=source.jurisdiction_scope;card.appendChild(p);}
        const meta=document.createElement('div');meta.className='graph-meta';
        if(source.evidence_type)meta.appendChild(badge(escapeLabel(source.evidence_type),'is-neutral'));
        if(source.access_date)meta.appendChild(badge(`Accessed ${source.access_date}`,'is-neutral'));
        card.appendChild(meta);
        if(source.url){const a=document.createElement('a');a.className='graph-source-link';a.href=source.url;a.target='_blank';a.rel='noopener';a.textContent='Open source ↗';a.setAttribute('aria-label',`Open source: ${source.title||source.source_id} (new tab)`);card.appendChild(a);}
        grid.appendChild(card);
      });
    };
    const restart=()=>{limit=PAGE;draw();};
    search.addEventListener('input',restart);typeSelect.addEventListener('change',restart);
    more.addEventListener('click',()=>{
      const next=limit;limit+=PAGE;draw();
      // Put keyboard focus on the first newly shown source, not on a button that moved.
      const first=grid.children[next];if(first){first.tabIndex=-1;first.focus({preventScroll:true});}
    });
    draw();
  };

  const renderIntegrity=(node,data)=>{
    node.replaceChildren();
    const list=document.createElement('div');list.className='graph-integrity';
    const items=[
      ['Stagehand is not a universal prerequisite',data.invariants?.stagehand_not_universal_prerequisite===true],
      ['Course completion is not work authorization',data.invariants?.course_completion_not_authorization===true],
      ['Current job and pay information stays out of the lessons',data.invariants?.production_atlas_owns_volatile_work_data===true],
      ['Topics are kept on the map, even before they open',data.invariants?.canonical_ids_retained===true]
    ];
    items.forEach(([label,ok])=>{const row=document.createElement('div');row.appendChild(badge(ok?'Protected':'Check required',ok?'is-live':'is-review'));const span=document.createElement('span');span.textContent=label;row.appendChild(span);list.appendChild(row);});
    node.appendChild(list);
  };

  const renderers={
    'successor-overview':renderOverview,
    'successor-lanes':renderLanes,
    'successor-free-library':renderFreeLibrary,
    'successor-reference-library':renderReferenceLibrary,
    'successor-field-skills':renderField,
    'successor-contexts':renderContexts,
    'successor-advanced':renderAdvanced,
    'successor-atlas-links':renderAtlas,
    'successor-sources':renderSources,
    'successor-integrity':renderIntegrity
  };

  const targets=[...document.querySelectorAll('[data-successor-overview],[data-successor-lanes],[data-successor-free-library],[data-successor-reference-library],[data-successor-field-skills],[data-successor-contexts],[data-successor-advanced],[data-successor-atlas-links],[data-successor-sources],[data-successor-integrity]')];
  if(!targets.length)return;
  const showUnavailable=node=>{
    setStatus(node,'This list did not load. Check your connection and try again. The foundation courses still open from the Courses page.',true);
    const actions=document.createElement('div');actions.className='graph-status-actions';
    const retry=document.createElement('button');retry.type='button';retry.className='btn primary';retry.textContent='Try again';
    retry.addEventListener('click',load);
    const courses=document.createElement('a');courses.className='btn';courses.href='courses-v4/crew-ready.html';courses.textContent='Open Crew Ready';
    actions.append(retry,courses);
    node.firstElementChild.appendChild(actions);
  };

  function load(){
    targets.forEach(node=>setStatus(node,'Loading…'));
    fetch(projectionUrl,{cache:'no-store'})
      .then(response=>{if(!response.ok)throw new Error(`Projection request failed (${response.status})`);return response.json();})
      .then(data=>{
        targets.forEach(node=>{
          const key=Object.keys(renderers).find(name=>node.hasAttribute(`data-${name}`));
          if(key)renderers[key](node,data);
        });
        document.documentElement.dataset.successorProjection='loaded';
      })
      .catch(error=>{
        console.error('Crew Blueprint successor projection:',error);
        targets.forEach(showUnavailable);
        document.documentElement.dataset.successorProjection='unavailable';
      });
  }
  load();
})();
