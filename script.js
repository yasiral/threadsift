document.getElementById('siftBtn').addEventListener('click', async () => {
  const urlInput = document.getElementById('urlInput').value.trim();
  const loadingEl = document.getElementById('loading');
  const resultsEl = document.getElementById('results');
  const errorEl = document.getElementById('error');

  // Reset UI
  loadingEl.classList.remove('hidden');
  resultsEl.classList.add('hidden');
  errorEl.classList.add('hidden');
  errorEl.textContent = '';

  if (!urlInput.includes('reddit.com')) {
    errorEl.textContent = 'Please enter a valid Reddit thread URL.';
    errorEl.classList.remove('hidden');
    loadingEl.classList.add('hidden');
    return;
  }

  // Convert to .json URL
  let jsonUrl = urlInput;
  if (!jsonUrl.endsWith('.json')) {
    jsonUrl = jsonUrl.endsWith('/') ? jsonUrl + '.json' : jsonUrl + '/.json';
  }

  // Use corsproxy.io — no wrapping, direct JSON
  const proxyUrl = 'https://corsproxy.io/?' + encodeURIComponent(jsonUrl);

  try {
    const response = await fetch(proxyUrl, {
      headers: {
        'User-Agent': 'ThreadSift MVP v0.1 (Educational)'
      }
    });

    if (!response.ok) throw new Error(`Reddit returned ${response.status}`);

    const redditData = await response.json(); // ✅ Direct JSON, no .contents
    analyzeThread(redditData);

  } catch (err) {
    errorEl.textContent = `Failed: ${err.message}. Try again or check URL.`;
    errorEl.classList.remove('hidden');
    console.error("Error:", err);
  } finally {
    loadingEl.classList.add('hidden');
  }
});

function analyzeThread(data) {
  const resultsEl = document.getElementById('results');
  const summaryEl = document.getElementById('summary');
  const sentimentEl = document.getElementById('sentiment');
  const topicsEl = document.getElementById('topics');
  const topUsersEl = document.getElementById('topUsers');
  const toneEl = document.getElementById('tone');

  // Extract comments
  const comments = data[1]?.data?.children || [];
  const topComments = comments
    .filter(c => c.kind === 't1' && c.data.body && c.data.body.length > 20)
    .slice(0, 10);

  if (topComments.length === 0) {
    throw new Error("No comments found. Thread may be empty or restricted.");
  }

  // 1. TL;DR Summary
  const summaries = topComments.slice(0, 3).map(c => `- ${c.data.body.substring(0, 150)}...`);
  summaryEl.innerHTML = `<h3>TL;DR Summary</h3><ul>${summaries.map(s => `<li>${s}</li>`).join('')}</ul>`;

  // 2. Sentiment Snapshot
  const total = topComments.length;
  const positive = topComments.filter(c => c.data.ups > 5 && /love|great|awesome|brilliant|perfect/i.test(c.data.body)).length;
  const negative = topComments.filter(c => c.data.ups > 5 && /hate|terrible|awful|disappointed|trash/i.test(c.data.body)).length;
  const neutral = total - positive - negative;

  sentimentEl.innerHTML = `<h3>Sentiment Snapshot</h3>
    <p>😊 Positive: ${Math.round((positive/total)*100)}% | 
       😠 Negative: ${Math.round((negative/total)*100)}% | 
       😐 Neutral: ${Math.round((neutral/total)*100)}%</p>`;

  // 3. Hot Topics
  const allText = topComments.map(c => c.data.body).join(' ').toLowerCase();
  const words = allText.match(/\b[a-zA-Z]{4,}\b/g) || [];
  const wordFreq = {};
  words.forEach(w => wordFreq[w] = (wordFreq[w] || 0) + 1);
  const sortedWords = Object.entries(wordFreq).sort((a,b) => b[1] - a[1]).slice(0, 8);
  topicsEl.innerHTML = `<h3>Hot Topics</h3><p>${sortedWords.map(([w, f]) => `<strong>${w}</strong> (${f}x)`).join(', ')}</p>`;

  // 4. Top Commenters
  const topUsers = topComments
    .map(c => ({ author: c.data.author, score: c.data.ups }))
    .sort((a,b) => b.score - a.score)
    .slice(0, 5);
  topUsersEl.innerHTML = `<h3>Top Voices</h3><ul>${topUsers.map(u => `<li>u/${u.author} — ${u.score} upvotes</li>`).join('')}</ul>`;

  // 5. Emotional Tone
  const angry = topComments.filter(c => /angry|mad|furious|sucks|garbage|ridiculous/i.test(c.data.body)).length;
  const excited = topComments.filter(c => /excited|amazing|wow|love this|unreal|mind blown/i.test(c.data.body)).length;
  toneEl.innerHTML = `<h3>Emotional Tone</h3>
    <p>🔥 ${angry} angry | 🎉 ${excited} excited | 💬 ${topComments.length - angry - excited} neutral</p>`;

  resultsEl.classList.remove('hidden');
}