import { generateStructured, generateText } from './lib/ai.js';

const esc = s =>
  String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const norm = s =>
  String(s || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

const isVerbatim = (quote, essay) =>
  norm(quote).length >= 6 && norm(essay).includes(norm(quote));

// ---------------- TAB NAVIGATION ----------------
const tabBtns = document.querySelectorAll('.tab-btn');
const sideBtns = document.querySelectorAll('.side-btn[data-jump]');
const panels = document.querySelectorAll('.tab-panel');

function switchTab(target) {
  tabBtns.forEach(b => {
    const on = b.dataset.tab === target;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  sideBtns.forEach(s => s.classList.toggle('active', s.dataset.jump === target));
  panels.forEach(p => p.classList.toggle('active', p.id === `tab-${target}`));
}

tabBtns.forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));
sideBtns.forEach(s => s.addEventListener('click', () => switchTab(s.dataset.jump)));

// ---------------- TAB 1: LESSON PLANNER ----------------
let lpCopyBuffer = '';

const LESSON_SCHEMA = {
  type: 'object',
  properties: {
    objectives: { type: 'array', items: { type: 'string' } },
    vocab: {
      type: 'array',
      items: {
        type: 'object',
        properties: { term: { type: 'string' }, def: { type: 'string' } },
        required: ['term', 'def']
      }
    },
    misconceptions: {
      type: 'array',
      items: {
        type: 'object',
        properties: { issue: { type: 'string' }, fix: { type: 'string' } },
        required: ['issue', 'fix']
      }
    },
    slides: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          num: { type: 'string' },
          title: { type: 'string' },
          bullets: { type: 'array', items: { type: 'string' } },
          visual: { type: 'string' },
          notes: { type: 'string' }
        },
        required: ['num', 'title', 'bullets', 'visual', 'notes']
      }
    },
    activities: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          instructions: { type: 'string' },
          outcome: { type: 'string' },
          support: { type: 'string' },
          challenge: { type: 'string' }
        },
        required: ['title', 'instructions', 'outcome', 'support', 'challenge']
      }
    },
    retrieval: { type: 'array', items: { type: 'string' } },
    discussion: { type: 'array', items: { type: 'string' } },
    answers: { type: 'array', items: { type: 'string' } },
    aflQuestions: { type: 'array', items: { type: 'string' } },
    aflEvidence: { type: 'string' },
    exitTicket: { type: 'string' }
  },
  required: [
    'objectives', 'vocab', 'misconceptions', 'slides', 'activities',
    'retrieval', 'discussion', 'answers', 'aflQuestions', 'aflEvidence', 'exitTicket'
  ]
};

document.getElementById('lp-form').addEventListener('submit', async e => {
  e.preventDefault();
  const errBox = document.getElementById('lp-error');
  const loadBox = document.getElementById('lp-loading');
  const genBtn = document.getElementById('lp-generate-btn');

  errBox.classList.add('hidden');
  loadBox.classList.remove('hidden');
  genBtn.disabled = true;

  const m = {
    topic: document.getElementById('lp-topic').value.trim(),
    subject: document.getElementById('lp-subject').value,
    yearGroup: document.getElementById('lp-year').value,
    board: document.getElementById('lp-board').value,
    duration: document.getElementById('lp-duration').value,
    instructions: document.getElementById('lp-instructions').value.trim()
  };

  try {
    const p = await generateStructured({
      systemInstruction:
        'You are an expert UK curriculum planner. Write in natural British English and never invent official exam specification codes.',
      prompt: `Topic: ${m.topic}
Subject: ${m.subject}
Year Group: ${m.yearGroup}
Curriculum / Exam Board: ${m.board}
Duration: ${m.duration} minutes
Instructions: ${m.instructions || 'None'}

Produce:
- 3 to 5 measurable learning objectives.
- Essential vocabulary with definitions and common misconceptions with remedies.
- EXACTLY 5 slides (1. Introduction & prior knowledge, 2. Main concept, 3. Detailed explanation & examples, 4. Application & student practice, 5. Summary & consolidation), each with 3 bullets, a visual suggestion, and teacher notes.
- At least 2 practical classroom activities scaled to ${m.duration} minutes with support and challenge differentiation.
- 5 retrieval practice questions, 3 discussion questions, and separate suggested answers.
- At least 3 AfL questions, evidence criteria, and 1 exit ticket.`,
      responseSchema: LESSON_SCHEMA
    });

    document.getElementById('lp-out-heading').textContent = m.topic;
    document.getElementById('lp-out-meta').innerHTML =
      `<span class="badge badge-brand">${esc(m.subject)}</span>` +
      `<span class="badge badge-sage">${esc(m.yearGroup)}</span>` +
      `<span class="badge badge-lavender">${esc(m.board)}</span>` +
      `<span class="badge badge-brand">${esc(m.duration)} mins</span>`;

    document.getElementById('lp-objectives').innerHTML = p.objectives.map(o => `<li>${esc(o)}</li>`).join('');
    document.getElementById('lp-vocab').innerHTML = p.vocab.map(v => `<div class="vocab-item"><strong>${esc(v.term)}:</strong> ${esc(v.def)}</div>`).join('');
    document.getElementById('lp-misconceptions').innerHTML = p.misconceptions.map(x => `<div class="misc-box"><strong>Misconception:</strong> ${esc(x.issue)}<br/><strong>Remedy:</strong> ${esc(x.fix)}</div>`).join('');
    document.getElementById('lp-slides').innerHTML = p.slides.map(s => `
      <div class="slide-card">
        <div class="slide-head"><span class="slide-num">${esc(s.num)}</span><span class="slide-title">${esc(s.title)}</span></div>
        <div class="slide-body">
          <ul class="clean-list">${s.bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>
          <div>
            <div class="slide-visual" style="margin-bottom:7px;"><strong>Visual Suggestion:</strong> ${esc(s.visual)}</div>
            <div class="slide-notes"><strong>Teacher Notes:</strong> ${esc(s.notes)}</div>
          </div>
        </div>
      </div>
    `).join('');

    document.getElementById('lp-activities').innerHTML = p.activities.map(a => `
      <div class="act-card">
        <strong>${esc(a.title)}</strong>
        <p style="font-size:13.5px; margin-top:4px;">${esc(a.instructions)}</p>
        <p style="font-size:13px; margin-top:4px; color:var(--muted);"><strong>Expected Outcome:</strong> ${esc(a.outcome)}</p>
        <div class="grid-2" style="margin-top:8px;">
          <div class="diff-box"><strong>Additional Support:</strong> ${esc(a.support)}</div>
          <div class="diff-box"><strong>Extra Challenge:</strong> ${esc(a.challenge)}</div>
        </div>
      </div>
    `).join('');

    document.getElementById('lp-retrieval').innerHTML = p.retrieval.map((q, i) => `<div class="qa-item"><strong>R${i + 1}.</strong> ${esc(q)}</div>`).join('');
    document.getElementById('lp-discussion').innerHTML = p.discussion.map((q, i) => `<div class="qa-item"><strong>D${i + 1}.</strong> ${esc(q)}</div>`).join('');
    document.getElementById('lp-answers-content').innerHTML = p.answers.map(a => `<p style="margin-bottom:5px;">• ${esc(a)}</p>`).join('');
    document.getElementById('lp-answers-panel').classList.add('hidden');
    document.getElementById('lp-toggle-answers').textContent = 'Show Suggested Answers';
    document.getElementById('lp-afl-questions').innerHTML = p.aflQuestions.map((q, i) => `<div class="qa-item"><strong>AfL ${i + 1}:</strong> ${esc(q)}</div>`).join('');
    document.getElementById('lp-afl-evidence').innerHTML = `<strong>Checking Objective Mastery:</strong> ${esc(p.aflEvidence)}`;
    document.getElementById('lp-exit-ticket').innerHTML = `<strong>Exit Ticket:</strong> ${esc(p.exitTicket)}`;

    lpCopyBuffer = JSON.stringify(p, null, 2);
    document.getElementById('lp-output').classList.remove('hidden');
  } catch (err) {
    errBox.textContent = err.message;
    errBox.classList.remove('hidden');
  } finally {
    loadBox.classList.add('hidden');
    genBtn.disabled = false;
  }
});

document.getElementById('lp-toggle-answers').addEventListener('click', e => {
  const panel = document.getElementById('lp-answers-panel');
  panel.classList.toggle('hidden');
  e.currentTarget.textContent = panel.classList.contains('hidden') ? 'Show Suggested Answers' : 'Hide Suggested Answers';
});

document.getElementById('lp-copy-btn').addEventListener('click', e => {
  navigator.clipboard?.writeText(lpCopyBuffer);
  const b = e.currentTarget;
  const old = b.textContent;
  b.textContent = 'Copied!';
  setTimeout(() => (b.textContent = old), 1500);
});

document.getElementById('lp-reset-btn').addEventListener('click', () => {
  document.getElementById('lp-form').reset();
  document.getElementById('lp-output').classList.add('hidden');
  document.getElementById('lp-error').classList.add('hidden');
});

// ---------------- TAB 2: TEACHER CHATBOT ----------------
const chatMessages = document.getElementById('chat-messages');
const chatKs = document.getElementById('chat-ks');
const chatHistory = [];

[
  'Suggest a 10-minute misconception starter for a mixed-attainment group',
  'How can I scaffold extended writing for EAL pupils?',
  'Give me two active revision ideas that avoid passive re-reading'
].forEach(promptText => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'btn btn-secondary btn-sm';
  b.style.cssText = 'justify-content:flex-start; text-align:left; white-space:normal;';
  b.textContent = promptText;
  b.addEventListener('click', () => {
    document.getElementById('chat-input').value = promptText;
    document.getElementById('chat-form').dispatchEvent(new Event('submit'));
  });
  document.getElementById('chat-prompts').appendChild(b);
});

function addChatMsg(role, text) {
  const wrap = document.createElement('div');
  wrap.className = `msg ${role}`;
  const b = document.createElement('div');
  b.className = 'msg-bubble';
  b.textContent = text;
  wrap.appendChild(b);
  chatMessages.appendChild(wrap);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function clearChat() {
  chatHistory.length = 0;
  chatMessages.innerHTML = '';
  document.getElementById('chat-ks-badge').textContent = chatKs.value;
  addChatMsg('bot', `Ready for ${chatKs.value}. Ask for lesson hooks, SEN/EAL adaptations, or revision drafts.`);
}

chatKs.addEventListener('change', clearChat);
document.getElementById('chat-clear-btn').addEventListener('click', clearChat);
clearChat();

document.getElementById('chat-form').addEventListener('submit', async e => {
  e.preventDefault();
  const errBox = document.getElementById('chat-error');
  const loadBox = document.getElementById('chat-loading');
  const input = document.getElementById('chat-input');
  const sendBtn = document.getElementById('chat-send-btn');
  const text = input.value.trim();
  if (!text) return;

  errBox.classList.add('hidden');
  addChatMsg('user', text);
  chatHistory.push({ role: 'user', content: text });
  input.value = '';
  loadBox.classList.remove('hidden');
  sendBtn.disabled = true;

  try {
    const reply = await generateText({
      systemInstruction: `You are a UK teaching assistant tuned for ${chatKs.value}. Always use British English. Structure practical suggestions with headings and bullet points, treat responses as editable teacher drafts, and distinguish verified DfE/exam-board facts from teaching suggestions without inventing official specifications.`,
      prompt: chatHistory.map(m => `${m.role === 'user' ? 'Teacher' : 'Assistant'}: ${m.content}`).join('\n')
    });
    chatHistory.push({ role: 'assistant', content: reply });
    addChatMsg('bot', reply);
  } catch (err) {
    errBox.textContent = err.message;
    errBox.classList.remove('hidden');
  } finally {
    loadBox.classList.add('hidden');
    sendBtn.disabled = false;
  }
});

// ---------------- TAB 3: ESSAY MARKER ----------------
const emText = document.getElementById('em-text');
const emError = document.getElementById('em-error');
const emLoading = document.getElementById('em-loading');
const emLoadingText = document.getElementById('em-loading-text');
const emEmpty = document.getElementById('em-empty');
const emResults = document.getElementById('em-results');
const emSummaryBox = document.getElementById('em-summary-box');
const emAnalyseBtn = document.getElementById('em-analyse-btn');
const emAnalyseAgainBtn = document.getElementById('em-analyse-again-btn');
const emRegenBtn = document.getElementById('em-regen-btn');

emText.addEventListener('input', () => {
  const raw = emText.value;
  const words = raw.trim() ? raw.trim().split(/\s+/).length : 0;
  document.getElementById('em-counts').textContent = `${words} words · ${raw.length.toLocaleString()} characters`;
});

const ESSAY_SCHEMA = {
  type: 'object',
  properties: {
    criteria: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            enum: [
              'Argument and Content',
              'Structure and Organisation',
              'Fluency and Clarity',
              'Spelling, Punctuation and Grammar (SPaG)'
            ]
          },
          score: { type: 'integer' },
          explanation: { type: 'string' },
          strengths: { type: 'array', items: { type: 'string' } },
          weaknesses: { type: 'array', items: { type: 'string' } },
          quotations: { type: 'array', items: { type: 'string' } },
          improvementSuggestions: { type: 'array', items: { type: 'string' } }
        },
        required: [
          'name', 'score', 'explanation', 'strengths',
          'weaknesses', 'quotations', 'improvementSuggestions'
        ]
      }
    },
    inlineIssues: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          originalSentence: { type: 'string' },
          problem: { type: 'string' },
          whyItIsAProblem: { type: 'string' },
          suggestedImprovement: { type: 'string' },
          explanationOfImprovement: { type: 'string' }
        },
        required: [
          'originalSentence', 'problem', 'whyItIsAProblem',
          'suggestedImprovement', 'explanationOfImprovement'
        ]
      }
    },
    effectiveHighlights: {
      type: 'array',
      items: {
        type: 'object',
        properties: { quote: { type: 'string' }, whyEffective: { type: 'string' } },
        required: ['quote', 'whyEffective']
      }
    },
    studentFeedback: {
      type: 'object',
      properties: {
        whatWentWell: { type: 'string' },
        priorityImprovements: { type: 'array', items: { type: 'string' } },
        practicalNextStep: { type: 'string' }
      },
      required: ['whatWentWell', 'priorityImprovements', 'practicalNextStep']
    }
  },
  required: ['criteria', 'inlineIssues', 'effectiveHighlights', 'studentFeedback']
};

function getEssayPayload() {
  return {
    essayText: emText.value.trim(),
    subject: document.getElementById('em-subject').value,
    yearGroup: document.getElementById('em-year').value,
    examBoard: document.getElementById('em-board').value,
    assignmentQuestion: document.getElementById('em-question').value.trim(),
    markingRubric: document.getElementById('em-rubric').value.trim()
  };
}

async function runEssayAnalysis() {
  emError.classList.add('hidden');
  const p = getEssayPayload();
  if (p.essayText.length < 40) {
    emError.textContent = 'Please paste a full essay or paragraph (at least 40 characters) before analysing.';
    emError.classList.remove('hidden');
    return;
  }

  emLoadingText.textContent = `Evaluating essay for ${p.yearGroup} ${p.subject} (${p.examBoard})...`;
  emLoading.classList.remove('hidden');
  emAnalyseBtn.disabled = true;
  emAnalyseAgainBtn.disabled = true;
  emRegenBtn.disabled = true;

  try {
    const rubricNote = p.markingRubric
      ? `Supplied rubric: "${p.markingRubric}". Inform indicative scores using this rubric while noting this is teacher guidance, not an official examiner mark.`
      : 'No official rubric supplied. Scores MUST be indicative teacher estimates (0-10), not official grades.';

    const parsed = await generateStructured({
      systemInstruction: `You are a UK secondary and sixth-form assessment assistant. Use British English. Pitch expectations strictly to ${p.yearGroup} (${p.subject}, ${p.examBoard}). Every quotation in "quotations", "originalSentence", and "quote" MUST appear verbatim inside the submitted essay—never invent sentences. Score each of the 4 criteria 0-10 separately.`,
      prompt: `Question: ${p.assignmentQuestion || 'Not specified'}\nRubric Note: ${rubricNote}\n\nSubmitted Essay:\n"""\n${p.essayText}\n"""`,
      responseSchema: ESSAY_SCHEMA
    });

    const names = [
      'Argument and Content',
      'Structure and Organisation',
      'Fluency and Clarity',
      'Spelling, Punctuation and Grammar (SPaG)'
    ];
    const map = new Map((parsed.criteria || []).map(c => [c.name, c]));
    const missing = names.filter(n => !map.has(n));
    if (missing.length) {
      throw new Error(`Incomplete assessment received (missing: ${missing.join(', ')}). Please analyse again.`);
    }

    const criteria = names.map(n => {
      const c = map.get(n);
      return {
        name: n,
        score: Math.max(0, Math.min(10, Math.round(Number(c.score) || 0))),
        explanation: c.explanation,
        strengths: c.strengths || [],
        weaknesses: c.weaknesses || [],
        improvementSuggestions: c.improvementSuggestions || [],
        quotations: (c.quotations || []).filter(q => isVerbatim(q, p.essayText))
      };
    });

    const overallScore = criteria.reduce((a, b) => a + b.score, 0);
    const inlineIssues = (parsed.inlineIssues || []).filter(i => isVerbatim(i.originalSentence, p.essayText));
    const effectiveHighlights = (parsed.effectiveHighlights || []).filter(i => isVerbatim(i.quote, p.essayText));
    const sf = parsed.studentFeedback || {};
    const summary =
      `What you did well:\n${sf.whatWentWell || ''}\n\n` +
      `Priority improvements:\n${(sf.priorityImprovements || []).map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\n` +
      `Practical next step:\n${sf.practicalNextStep || ''}`;

    document.getElementById('em-context-tag').textContent = `Madlen Assessment · ${p.yearGroup} ${p.subject}`;
    document.getElementById('em-overall-badge').textContent = `Overall: ${overallScore} / 40`;
    document.getElementById('em-disclaimer').innerHTML = p.markingRubric
      ? `<strong>Rubric-Guided Estimate:</strong> Assessed using your supplied rubric for <strong>${esc(p.yearGroup)} (${esc(p.examBoard)})</strong>. Not an official examiner mark.`
      : `<strong>Indicative Estimate Only:</strong> No official mark scheme supplied. Pitched to <strong>${esc(p.yearGroup)} (${esc(p.examBoard)})</strong> as teacher guidance, not official grades.`;

    document.getElementById('em-criteria-grid').innerHTML = criteria.map(c => `
      <div class="criterion-card">
        <div class="criterion-top">
          <strong style="font-size:13.5px; color:var(--navy);">${esc(c.name)}</strong>
          <span class="criterion-score">${c.score} / 10</span>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${c.score * 10}%"></div></div>
        <div class="criterion-detail"><strong>Explanation:</strong> ${esc(c.explanation)}</div>
        <div class="criterion-detail"><strong>Strengths:</strong> ${esc(c.strengths.join('; '))}</div>
        <div class="criterion-detail"><strong>Weaknesses:</strong> ${esc(c.weaknesses.join('; '))}</div>
        <div class="criterion-detail"><strong>To Improve:</strong> ${esc(c.improvementSuggestions.join('; '))}</div>
        ${c.quotations.map(q => `<div class="quote-inline">“${esc(q)}”</div>`).join('')}
      </div>
    `).join('');

    document.getElementById('em-inline-issues').innerHTML = inlineIssues.length
      ? inlineIssues.map(i => `
          <div class="inline-fb-card">
            <span class="badge badge-rose">Needs Improvement</span>
            <div class="inline-fb-quote">“${esc(i.originalSentence)}”</div>
            <div class="inline-fb-row"><strong>Problem:</strong> ${esc(i.problem)}</div>
            <div class="inline-fb-row"><strong>Why it matters:</strong> ${esc(i.whyItIsAProblem)}</div>
            <div class="inline-fb-row"><strong>Suggested Revision:</strong> ${esc(i.suggestedImprovement)}</div>
            <div class="inline-fb-row"><strong>Why this improves it:</strong> ${esc(i.explanationOfImprovement)}</div>
          </div>
        `).join('')
      : `<p style="font-size:13.5px; color:var(--muted);">No specific sentence-level corrections flagged.</p>`;

    document.getElementById('em-effective-list').innerHTML = effectiveHighlights.length
      ? effectiveHighlights.map(i => `
          <div class="inline-fb-card">
            <span class="badge badge-sage">Effective Writing</span>
            <div class="inline-fb-quote">“${esc(i.quote)}”</div>
            <div class="inline-fb-row"><strong>Why it works well:</strong> ${esc(i.whyEffective)}</div>
          </div>
        `).join('')
      : `<p style="font-size:13.5px; color:var(--muted);">No specific verbatim highlights matched.</p>`;

    emSummaryBox.value = summary;
    emEmpty.classList.add('hidden');
    emResults.classList.remove('hidden');
  } catch (err) {
    emError.textContent = err.message;
    emError.classList.remove('hidden');
  } finally {
    emLoading.classList.add('hidden');
    emAnalyseBtn.disabled = false;
    emAnalyseAgainBtn.disabled = false;
    emRegenBtn.disabled = false;
  }
}

emAnalyseBtn.addEventListener('click', runEssayAnalysis);
emAnalyseAgainBtn.addEventListener('click', runEssayAnalysis);

emRegenBtn.addEventListener('click', async () => {
  emError.classList.add('hidden');
  const p = getEssayPayload();
  if (p.essayText.length < 40) return;

  emLoadingText.textContent = 'Generating a fresh student feedback summary...';
  emLoading.classList.remove('hidden');
  emRegenBtn.disabled = true;

  try {
    const sf = await generateStructured({
      systemInstruction: 'You are a supportive UK teacher writing British English feedback strictly grounded in the submitted essay.',
      prompt: `Write a newly phrased feedback summary for this ${p.yearGroup} ${p.subject} (${p.examBoard}) essay.\nPrevious summary (use fresh wording):\n${emSummaryBox.value}\n\nEssay:\n"""\n${p.essayText}\n"""`,
      responseSchema: {
        type: 'object',
        properties: {
          whatWentWell: { type: 'string' },
          priorityImprovements: { type: 'array', items: { type: 'string' } },
          practicalNextStep: { type: 'string' }
        },
        required: ['whatWentWell', 'priorityImprovements', 'practicalNextStep']
      }
    });

    emSummaryBox.value =
      `What you did well:\n${sf.whatWentWell}\n\n` +
      `Priority improvements:\n${sf.priorityImprovements.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\n` +
      `Practical next step:\n${sf.practicalNextStep}`;
  } catch (err) {
    emError.textContent = err.message;
    emError.classList.remove('hidden');
  } finally {
    emLoading.classList.add('hidden');
    emRegenBtn.disabled = false;
  }
});

document.getElementById('em-copy-btn').addEventListener('click', e => {
  navigator.clipboard?.writeText(emSummaryBox.value);
  const b = e.currentTarget;
  const old = b.textContent;
  b.textContent = 'Copied!';
  setTimeout(() => (b.textContent = old), 1500);
});

document.getElementById('em-clear-btn').addEventListener('click', () => {
  emText.value = '';
  document.getElementById('em-question').value = '';
  document.getElementById('em-rubric').value = '';
  document.getElementById('em-counts').textContent = '0 words · 0 characters';
  emSummaryBox.value = '';
  emResults.classList.add('hidden');
  emError.classList.add('hidden');
  emEmpty.classList.remove('hidden');
  emAnalyseAgainBtn.disabled = true;
});
