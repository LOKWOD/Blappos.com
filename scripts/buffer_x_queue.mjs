import fs from 'node:fs';
import vm from 'node:vm';

const API_URL = 'https://api.buffer.com';
const SITE_URL = 'https://blappos.com';
const RAW_ASSET_URL = 'https://raw.githubusercontent.com/LOKWOD/Blappos.com/main';
const MAX_QUEUE = 10;
const MAX_PER_RUN = Number(process.env.BUFFER_POSTS_PER_RUN || 5);
const targetDate = process.env.BUFFER_TARGET_DATE || '';
const forceCurrentEdition = process.env.BUFFER_FORCE_CURRENT_EDITION === 'true';
const shareMode = forceCurrentEdition ? 'shareNow' : (process.env.BUFFER_SHARE_MODE || 'addToQueue');
const sameDaySpacing = process.env.BUFFER_SAME_DAY_SPACING !== 'false';
const sameDayRepairHours = Number(process.env.BUFFER_SAME_DAY_REPAIR_HOURS || 6);
const sameDayInitialDelayMinutes = Number(process.env.BUFFER_SAME_DAY_INITIAL_DELAY_MINUTES || 20);
const sameDaySpacingMinutes = Number(process.env.BUFFER_SAME_DAY_SPACING_MINUTES || 45);
const SAFE_X_WEIGHT = 260;
const token = process.env.BUFFER_API_KEY;

function sameDayDueAt(index) {
  const minutes = sameDayInitialDelayMinutes + (index * sameDaySpacingMinutes);
  return new Date(Date.now() + minutes * 60_000).toISOString();
}

async function graphql(query, variables = {}) {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ query, variables }),
  });
  const body = await response.json();
  if (!response.ok || body.errors?.length) {
    throw new Error(`Buffer API error: ${JSON.stringify(body.errors || body)}`);
  }
  return body.data;
}

function loadStories() {
  const context = { window: {} };
  vm.createContext(context);
  const dailyFiles = fs.readdirSync('.')
    .filter(file => /^daily-data(?:-(?:dec\d{1,2}|\d{4}-\d{2}-\d{2}))?\.js$/.test(file))
    .sort((a, b) => {
      if (a === 'daily-data.js') return -1;
      if (b === 'daily-data.js') return 1;
      const dateKey = file => file.replace(/^daily-data-/, '').replace(/\.js$/, '').replace(/^dec(\d+)$/, (_, day) => '2026-12-' + day.padStart(2, '0'));
    return dateKey(a).localeCompare(dateKey(b));
    });
  for (const file of dailyFiles) {
    const source = fs.readFileSync(file, 'utf8');
    vm.runInContext(source, context, { filename: file });
  }
  return [...(context.window.dailyStories || [])]
    .filter(story => story.id && story.isoDate && story.image && story.title && story.magnetUrl && story.magnetPrice)
    .sort((a, b) => b.isoDate.localeCompare(a.isoDate));
}

function firstSentence(value) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  const match = text.match(/^.*?[.!?](?:\s|$)/);
  return (match?.[0] || text).trim();
}

function sourcePublisher(story) {
  if (story.sourcePublisher) return story.sourcePublisher;
  return String(story.sourceName || 'Original reporting')
    .replace(/^Read (the )?/i, '')
    .replace(/^(September|October) \d+ /i, '')
    .replace(/ report$/i, '')
    .trim();
}

function factualSummary(story) {
  return story.socialSummary || firstSentence(story.facts);
}

function satiricalPunchline(story) {
  if (story.socialPunchline) {
    return String(story.socialPunchline).replace(/^Blappos:\s*/i, '').trim();
  }
  const cleaned = String(story.angle || '')
    .replace(/^Verified facts end above\.\s*/i, '')
    .replace(/^The Blappos (angle|interpretation):\s*/i, '')
    .trim();
  return firstSentence(cleaned) || story.title;
}

function weightedXLength(text) {
  return text.replace(/https?:\/\/\S+/g, 'x'.repeat(23)).length;
}

function xText(story, url) {
  const source = story.source;
  const publisher = story.xSourcePublisher || (story.sourcePublisher === 'North Carolina Education Lottery'
    ? 'NC Lottery'
    : sourcePublisher(story));
  const punchline = satiricalPunchline(story);
  let summary = factualSummary(story);
  const build = () => `${summary}\n\nBlappos: ${punchline}\n\nFull story + magnet: ${url}\nSource (${publisher}): ${source}\nAI art.`;
  let text = build();
  const words = summary.split(/\s+/);
  while (weightedXLength(text) > SAFE_X_WEIGHT && words.length > 8) {
    words.pop();
    summary = `${words.join(' ')}…`;
    text = build();
  }
  if (weightedXLength(text) > SAFE_X_WEIGHT) {
    throw new Error(`X post exceeds the ${SAFE_X_WEIGHT}-character delivery ceiling after trimming: ${story.id}`);
  }
  return text;
}

function postText(story, service) {
  const url = `${SITE_URL}/stories/${story.id}/`;
  const publisher = sourcePublisher(story);
  const summary = factualSummary(story);
  const punchline = satiricalPunchline(story);

  if (service === 'twitter') return xText(story, url);
  if (service === 'instagram') {
    return `${story.title}\n\nWhat happened: ${summary}\n\nBlappos: ${punchline}\n\nFull story + magnet: ${url} (copyable URL; Instagram captions are not clickable)\n\nSource credit: ${publisher}. The exact reporting link is on the Blappos story.\n\nArtwork: AI-generated satirical illustration.\n\n#Blappos #NewsContext #Satire #NewsIllustration`;
  }
  return `${story.title}\n\nWhat happened: ${summary}\n\nBlappos: ${punchline}\n\nFull story + magnet: ${url}\n\nSource: ${publisher}\n${story.source}\n\nArtwork: AI-generated satirical illustration.`;
}

function hasRequiredContext(post, story, service) {
  const text = String(post.text || '');
  const factualContextPresent = service === 'twitter'
    ? text === xText(story, SITE_URL + '/stories/' + story.id + '/')
    : text.includes(factualSummary(story));
  const sourcePresent = service === 'instagram'
    ? text.includes(story.source) || (text.includes(`Source credit: ${sourcePublisher(story)}`) && text.includes('exact reporting link is on the Blappos story'))
    : text.includes(story.source);
  const artDisclosurePresent = service === 'twitter'
    ? text.includes('AI art.')
    : text.includes('Artwork: AI-generated satirical illustration.');
  return text.includes(`/stories/${story.id}/`) &&
    sourcePresent &&
    artDisclosurePresent &&
    factualContextPresent &&
    !/Blappos:\s*Blappos:/i.test(text) &&
    text.includes(`Blappos: ${satiricalPunchline(story)}`);
}

async function main() {
  const account = await graphql(`query { account { organizations { id name } } }`);
  const organizations = account.account.organizations;
  if (!organizations.length) throw new Error('No Buffer organization found');

  const selections = [];
  for (const organization of organizations) {
    const data = await graphql(
      `query Channels($input: ChannelsInput!) {
        channels(input: $input) {
          id name service isDisconnected isLocked isQueuePaused organizationId
        }
      }`,
      { input: { organizationId: organization.id, filter: { isLocked: false } } },
    );
    for (const channel of data.channels.filter(item => item.service === 'twitter' || item.service === 'instagram' || item.service.startsWith('facebook'))) {
      if (channel.isDisconnected) {
        console.log(`Channel unavailable: ${channel.service} ${channel.name} is disconnected in Buffer.`);
        continue;
      }
      selections.push({ organization, channel });
    }
  }
  if (!selections.length) throw new Error('No connected, unlocked Instagram, X/Twitter or Facebook channel found in Buffer');

  for (const selected of selections) {
    if (selected.channel.isQueuePaused) {
      console.log(`Skipping paused ${selected.channel.service} channel ${selected.channel.name}.`);
      continue;
    }

  const scheduled = await graphql(
    `query ScheduledPosts($input: PostsInput!, $first: Int) {
      posts(input: $input, first: $first) {
        edges { node { id text dueAt status channelId } }
      }
    }`,
    {
      input: {
        organizationId: selected.organization.id,
        filter: { channelIds: [selected.channel.id], status: ['scheduled', 'sending', 'sent'] },
        sort: [{ field: 'dueAt', direction: 'desc' }],
      },
      first: 50,
    },
  );

  let knownPosts = scheduled.posts.edges.map(edge => edge.node);
  const allStories = loadStories();
  const editionDate = targetDate || allStories[0]?.isoDate;
  const editionStories = allStories.filter(story => story.isoDate === editionDate);
  const incompleteEdition = editionStories.filter(story => !story.magnetUrl || !story.magnetPrice);
  const unpublishedMagnetLinks = editionStories.filter(story => {
    const storyPage = `stories/${story.id}/index.html`;
    return !fs.existsSync(storyPage) || !fs.readFileSync(storyPage, 'utf8').includes(story.magnetUrl || '__missing_magnet__');
  });

  // A social post is the last publishing step. Hold the entire edition until
  // every story has a real Printify destination so Buffer cannot promote a
  // card whose permanent page is still waiting on its physical product.
  if (incompleteEdition.length || unpublishedMagnetLinks.length) {
    console.log(`Holding ${editionDate} on ${selected.channel.service}: ${incompleteEdition.length} magnet link(s) are incomplete and ${unpublishedMagnetLinks.length} permanent page(s) do not yet contain the exact product URL.`);
    continue;
  }

  // Scheduled legacy captions can be safely replaced before delivery. Sent
  // legacy posts remain untouched; the current run publishes one corrected,
  // context-complete version and then recognizes it on subsequent runs.
  const legacyScheduled = knownPosts.filter(post =>
    post.status === 'scheduled' &&
    editionStories.some(story => post.text.includes(`/stories/${story.id}/`) && !hasRequiredContext(post, story, selected.channel.service)),
  );
  if (legacyScheduled.length) {
    const deletion = `mutation DeletePost($input: DeletePostInput!) {
      deletePost(input: $input) {
        __typename
        ... on DeletePostSuccess { id }
        ... on MutationError { message }
      }
    }`;
    for (const post of legacyScheduled) {
      const result = await graphql(deletion, { input: { id: post.id } });
      if (result.deletePost.__typename !== 'DeletePostSuccess') {
        throw new Error(`Could not replace legacy-caption post ${post.id}: ${result.deletePost.message || result.deletePost.__typename}`);
      }
      console.log(`Removed legacy-caption ${selected.channel.service} post ${post.id}; it will be rebuilt with factual context, source credit and a labeled Blappos punchline.`);
    }
    const removedIds = new Set(legacyScheduled.map(post => post.id));
    knownPosts = knownPosts.filter(post => !removedIds.has(post.id));
  }

  const redundantContextPosts = [];
  for (const story of editionStories) {
    const matches = knownPosts
      .filter(post => hasRequiredContext(post, story, selected.channel.service))
      .sort((a, b) => Date.parse(a.dueAt || 0) - Date.parse(b.dueAt || 0));
    const sentExists = matches.some(post => post.status === 'sent');
    const scheduledMatches = matches.filter(post => post.status === 'scheduled');
    if (sentExists) redundantContextPosts.push(...scheduledMatches);
    else if (scheduledMatches.length > 1) redundantContextPosts.push(...scheduledMatches.slice(1));
  }
  if (redundantContextPosts.length) {
    const deletion = `mutation DeletePost($input: DeletePostInput!) {
      deletePost(input: $input) {
        __typename
        ... on DeletePostSuccess { id }
        ... on MutationError { message }
      }
    }`;
    for (const post of redundantContextPosts) {
      const result = await graphql(deletion, { input: { id: post.id } });
      if (result.deletePost.__typename !== 'DeletePostSuccess') {
        throw new Error(`Could not remove redundant context post ${post.id}: ${result.deletePost.message || result.deletePost.__typename}`);
      }
      console.log(`Removed redundant context-complete ${selected.channel.service} post ${post.id}.`);
    }
    const removedIds = new Set(redundantContextPosts.map(post => post.id));
    knownPosts = knownPosts.filter(post => !removedIds.has(post.id));
  }

  if (sameDaySpacing && !forceCurrentEdition) {
    const editionIds = new Set(editionStories.map(story => story.id));
    const cutoff = Date.now() + sameDayRepairHours * 60 * 60 * 1000;
    const delayedEditionPosts = knownPosts.filter(post =>
      (post.status === 'scheduled' || post.status === 'sending') &&
      post.dueAt &&
      Date.parse(post.dueAt) > cutoff &&
      [...editionIds].some(id => post.text.includes(`/stories/${id}/`)),
    );
    if (delayedEditionPosts.length) {
      const deletion = `mutation DeletePost($input: DeletePostInput!) {
        deletePost(input: $input) {
          __typename
          ... on DeletePostSuccess { id }
          ... on MutationError { message }
        }
      }`;
      for (const post of delayedEditionPosts) {
        const result = await graphql(deletion, { input: { id: post.id } });
        if (result.deletePost.__typename !== 'DeletePostSuccess') {
          throw new Error(`Could not remove delayed queue post ${post.id}: ${result.deletePost.message || result.deletePost.__typename}`);
        }
        console.log(`Removed delayed ${selected.channel.service} queue copy ${post.id} scheduled for ${post.dueAt}; it will be rebuilt into today's delivery window.`);
      }
      const removedIds = new Set(delayedEditionPosts.map(post => post.id));
      knownPosts = knownPosts.filter(post => !removedIds.has(post.id));
    }

    // A caption repair can leave one replacement only a few minutes from an
    // already-scheduled edition post. Re-space the surviving edition in place
    // so retries preserve the same deliberate 45-minute cadence as the initial
    // batch instead of treating Buffer acceptance as the end of delivery QA.
    const scheduledEditionPosts = knownPosts
      .filter(post =>
        post.status === 'scheduled' &&
        post.dueAt &&
        [...editionIds].some(id => post.text.includes(`/stories/${id}/`)),
      )
      .sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt));
    const editMutation = `mutation EditPost($input: EditPostInput!) {
      editPost(input: $input) {
        __typename
        ... on PostActionSuccess { post { id status dueAt } }
        ... on MutationError { message }
      }
    }`;
    let previousDueAt = 0;
    for (const post of scheduledEditionPosts) {
      const currentDueAt = Date.parse(post.dueAt);
      const minimumDueAt = previousDueAt + sameDaySpacingMinutes * 60_000;
      if (previousDueAt && currentDueAt < minimumDueAt) {
        const story = allStories.find(item => post.text.includes(`/stories/${item.id}/`));
        if (!story) continue;
        const dueAt = new Date(minimumDueAt).toISOString();
        const imageUrl = `${RAW_ASSET_URL}/${story.image.replace(/^\//, '')}`;
        const result = await graphql(editMutation, {
          input: {
            id: post.id,
            text: post.text,
            dueAt,
            mode: 'customScheduled',
            schedulingType: 'automatic',
            assets: [{ image: { url: imageUrl, thumbnailUrl: imageUrl, metadata: { altText: story.title } } }],
            metadata: selected.channel.service === 'twitter'
              ? { twitter: { isAiGenerated: true } }
              : selected.channel.service === 'instagram'
                ? { instagram: { type: 'post', shouldShareToFeed: true, isAiGenerated: true } }
                : {},
            aiAssisted: true,
          },
        });
        if (result.editPost.__typename !== 'PostActionSuccess') {
          throw new Error(`Could not re-space ${selected.channel.service} post ${post.id}: ${result.editPost.message || result.editPost.__typename}`);
        }
        post.dueAt = result.editPost.post.dueAt || dueAt;
        if (Math.abs(Date.parse(post.dueAt) - Date.parse(dueAt)) > 1_000) {
          throw new Error(`Buffer kept ${selected.channel.service} post ${post.id} at ${post.dueAt} instead of the requested ${dueAt}.`);
        }
        console.log(`Re-spaced ${selected.channel.service} post ${post.id} to ${post.dueAt}.`);
      }
      previousDueAt = Date.parse(post.dueAt);
    }
  }

  if (forceCurrentEdition) {
    const editionIds = new Set(allStories.filter(story => story.isoDate === editionDate).map(story => story.id));
    const queuedEditionPosts = knownPosts.filter(post =>
      (post.status === 'scheduled' || post.status === 'sending') &&
      [...editionIds].some(id => post.text.includes(`/stories/${id}/`)),
    );
    const deletion = `mutation DeletePost($input: DeletePostInput!) {
      deletePost(input: $input) {
        __typename
        ... on DeletePostSuccess { id }
        ... on MutationError { message }
      }
    }`;
    for (const post of queuedEditionPosts) {
      const result = await graphql(deletion, { input: { id: post.id } });
      if (result.deletePost.__typename !== 'DeletePostSuccess') {
        throw new Error(`Could not remove queued post ${post.id}: ${result.deletePost.message || result.deletePost.__typename}`);
      }
      console.log(`Removed future queue copy ${post.id} before immediate publishing.`);
    }
    const removedIds = new Set(queuedEditionPosts.map(post => post.id));
    knownPosts = knownPosts.filter(post => !removedIds.has(post.id));
  }
  const queued = knownPosts.filter(post => post.status === 'scheduled' || post.status === 'sending');
  const capacity = Math.max(0, MAX_QUEUE - queued.length);
  const candidates = allStories.filter(story =>
    story.isoDate === editionDate &&
    !knownPosts.some(post => hasRequiredContext(post, story, selected.channel.service)) &&
    !knownPosts.some(post => post.status === 'sending' && post.text.includes(`/stories/${story.id}/`)),
  );
  const stories = candidates.slice(0, Math.min(MAX_PER_RUN, capacity));

  if (selected.channel.service === 'instagram') {
    const editionIds = new Set(allStories.filter(story => story.isoDate === editionDate).map(story => story.id));
    const scheduledEditionPosts = knownPosts.filter(post =>
      (post.status === 'scheduled' || post.status === 'sending') &&
      [...editionIds].some(id => post.text.includes(`/stories/${id}/`)),
    );
    const editMutation = `mutation EditPost($input: EditPostInput!) {
      editPost(input: $input) {
        __typename
        ... on PostActionSuccess { post { id status dueAt } }
        ... on MutationError { message }
      }
    }`;
    for (const post of scheduledEditionPosts) {
      const story = allStories.find(item => post.text.includes(`/stories/${item.id}/`));
      if (!story) continue;
      const imageUrl = `${RAW_ASSET_URL}/${story.image.replace(/^\//, '')}`;
      const result = await graphql(editMutation, {
        input: {
          id: post.id,
          text: post.text,
          assets: [{ image: { url: imageUrl, thumbnailUrl: imageUrl, metadata: { altText: story.title } } }],
          metadata: { instagram: { type: 'post', shouldShareToFeed: true, isAiGenerated: true } },
          aiAssisted: true,
        },
      });
      if (result.editPost.__typename !== 'PostActionSuccess') {
        throw new Error(`Could not apply Instagram AI disclosure to ${post.id}: ${result.editPost.message || result.editPost.__typename}`);
      }
      console.log(`Confirmed Instagram AI disclosure on ${post.id}.`);
    }
  }

    if (!stories.length) {
      console.log(`Nothing queued on ${selected.channel.service}: ${queued.length}/${MAX_QUEUE} slots are occupied or all current stories are present.`);
      continue;
    }

  const mutation = `mutation CreatePost($input: CreatePostInput!) {
    createPost(input: $input) {
      __typename
      ... on PostActionSuccess { post { id text dueAt status } }
      ... on InvalidInputError { message }
      ... on LimitReachedError { message }
      ... on NotFoundError { message }
      ... on UnauthorizedError { message }
      ... on UnexpectedError { message }
      ... on RestProxyError { message }
    }
  }`;

  const effectiveMode = shareMode === 'addToQueue' && sameDaySpacing ? 'customScheduled' : shareMode;
  for (const [index, story] of stories.reverse().entries()) {
    // Fetch art from the source commit path instead of the Pages CDN. On a
    // fresh publish, Pages can lag the data push by a minute and Buffer then
    // rejects an otherwise valid image URL.
    const imageUrl = `${RAW_ASSET_URL}/${story.image.replace(/^\//, '')}`;
    const result = await graphql(mutation, {
      input: {
        channelId: selected.channel.id,
        text: postText(story, selected.channel.service),
        assets: [{ image: { url: imageUrl, thumbnailUrl: imageUrl, metadata: { altText: story.title } } }],
        metadata: selected.channel.service === 'twitter'
          ? { twitter: { isAiGenerated: true } }
          : selected.channel.service.startsWith('facebook')
            ? { facebook: { type: 'post' } }
            : selected.channel.service === 'instagram'
              ? { instagram: { type: 'post', shouldShareToFeed: true, isAiGenerated: true } }
              : {},
        mode: effectiveMode,
        ...(effectiveMode === 'customScheduled' ? { dueAt: sameDayDueAt(index) } : {}),
        schedulingType: 'automatic',
        needsApproval: false,
        saveToDraft: false,
        aiAssisted: true,
        source: 'blappos-github-actions',
      },
    });
    const payload = result.createPost;
    if (payload.__typename !== 'PostActionSuccess') {
      const rejection = payload.message || payload.__typename;
      if (/same content is already scheduled or was sent/i.test(rejection)) {
        console.log(`Skipped duplicate ${story.id} on ${selected.channel.service}: ${rejection}`);
        continue;
      }
      throw new Error(`Buffer rejected ${story.id}: ${rejection}`);
    }
    console.log(`Queued ${story.id} on ${selected.channel.service} as Buffer post ${payload.post.id} for ${payload.post.dueAt} using ${effectiveMode}`);
    }
  }
}

if (process.env.BUFFER_CAPTION_PREVIEW === 'true') {
  const allStories = loadStories();
  const editionDate = targetDate || allStories[0]?.isoDate;
  for (const story of allStories.filter(item => item.isoDate === editionDate)) {
    for (const service of ['facebook', 'instagram', 'twitter']) {
      const text = postText(story, service);
      console.log(`\n[${service}] ${story.id}${service === 'twitter' ? ` (${weightedXLength(text)} weighted chars)` : ''}\n${text}`);
    }
  }
} else {
  if (!token) throw new Error('BUFFER_API_KEY is not set');
  await main();
}

// December 1, 2026: release the verified November 30 edition after live Pages QA.
