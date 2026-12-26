(function () {
  "use strict";

  const Data = window.VGLData;
  const Logic = window.VGLLogic;
  const STORAGE_KEY = "vgl_state_v1";

  const COMPARE_ROWS = [
    {
      feature: { ko: "산출물 형태", en: "Deliverable" },
      free: { ko: "정적 Markdown 문서 초안", en: "Static markdown prose" },
      pro: { ko: "Python 표준 라이브러리 실행 모듈 + 훅 + 테스트 가드", en: "Executable stdlib Python modules + hooks + test guards" }
    },
    {
      feature: { ko: "API 비용 폭주 차단", en: "Hard Cost Stop" },
      free: { ko: "없음 (또는 알림 문구)", en: "None (text notes only)" },
      pro: { ko: "6단계 Fail-Closed cost_guard.py (예약/정산/해제)", en: "6-step fail-closed cost_guard.py (reserve/settle/release)" }
    },
    {
      feature: { ko: "동시 쓰기 · 손상 방지", en: "Atomic State & Locking" },
      free: { ko: "없음", en: "None" },
      pro: { ko: "safe_io.py (PID 생존 잠금 + NTFS 경쟁 보강 + 원자 교체)", en: "safe_io.py (PID-aware lock + NTFS retry + atomic replace)" }
    },
    {
      feature: { ko: "테스트 실호출 차단", en: "No-Net Test Guard" },
      free: { ko: "없음", en: "None" },
      pro: { ko: "no_net_guard.py (socket / Popen 원천 차단)", en: "no_net_guard.py (blocks sockets and subprocesses)" }
    },
    {
      feature: { ko: "자율 운영 승격 기준", en: "Autonomy Promotion" },
      free: { ko: "감에 의존", en: "Guesswork" },
      pro: { ko: "autonomy-ladder (연속 오차 0 · 50/200건 3/n 상한)", en: "autonomy-ladder (zero-error streak 50/200 runs)" }
    },
    {
      feature: { ko: "멀티툴 · 멀티 PC", en: "Multi-Tool / Multi-PC" },
      free: { ko: "단일 도구 위주", en: "Single tool" },
      pro: { ko: "AGENTS.md 단일 원본 + 소유권 분리 + 6항목 최소 인계", en: "Canonical AGENTS.md + ownership split + 6-item handoff" }
    }
  ];

  const TIERS = [
    {
      id: "starter",
      featured: false,
      name: { ko: "Starter (런칭 특가)", en: "Starter (Launch)" },
      price: { ko: "₩15,000 / $15", en: "$15 / ₩15,000" },
      items: {
        ko: ["KO/EN 멀티툴 브리지 (AGENTS/CLAUDE/GEMINI)", "session_check.py 범용 설정판", "미니스펙 3줄 · 인계 6항목 · 교훈 템플릿", "기본 pre-commit 시크릿 훅 (sh/ps1)"],
        en: ["KO/EN bridges (AGENTS/CLAUDE/GEMINI)", "Configurable session_check.py", "Mini-spec, 6-item handoff & learnings templates", "Basic pre-commit secret hook (sh/ps1)"]
      }
    },
    {
      id: "pro",
      featured: true,
      name: { ko: "Pro v1.0 (추천 · 런칭 특가)", en: "Pro v1.0 (Recommended)" },
      price: { ko: "₩39,000 / $39", en: "$39 / ₩39,000" },
      items: {
        ko: ["Starter 전체 포함", "cost_guard · safe_io · checkpoint · release_audit", "secret_redactor · evidence_gate · autonomy_ledger", "spec_lint · batch_caps · token_report · no_net_guard + 훅 4종"],
        en: ["Everything in Starter", "cost_guard · safe_io · checkpoint · release_audit", "secret_redactor · evidence_gate · autonomy_ledger", "spec_lint · batch_caps · token_report · no_net_guard + 4 hooks"]
      }
    },
    {
      id: "team",
      featured: false,
      name: { ko: "Team (런칭 특가)", en: "Team (Launch)" },
      price: { ko: "₩99,000 / $99", en: "$99 / ₩99,000" },
      items: {
        ko: ["Pro 전체 + 최대 10인 팀 라이선스", "ownership_guard.py 멀티툴·멀티 PC 보호 훅", "GitHub Actions guardrail-ci.yml 게이트", "replay_ab_guard.py 재현 A/B 누출 점검 키트"],
        en: ["Everything in Pro + up to 10 seats", "ownership_guard.py multi-tool / multi-PC hook", "GitHub Actions guardrail-ci.yml workflow", "replay_ab_guard.py replay A/B leakage kit"]
      }
    }
  ];

  function detectLang() {
    try {
      const sp = new URLSearchParams(window.location.search);
      const q = sp.get("lang");
      if (q === "en" || q === "ko") return q;
    } catch (_) {
      // ignore URL parsing errors
    }
    return "ko";
  }

  function loadState() {
    const fallback = {
      lang: detectLang(),
      theme: "dark",
      tab: "sim",
      params: {
        modelId: "standard-tier",
        priceIn: 1.0,
        priceOut: 5.0,
        cacheReadMult: 0.1,
        cacheWriteMult: 1.25,
        tasksPerDay: 10,
        turnsPerTask: 8,
        workDays: 22,
        inTokens: 12000,
        outTokens: 1500,
        cacheHitPct: 50,
        retryMult: 1.3,
        respecPct: 30,
        monthlyBudget: 50,
        reservePct: 15,
        batchApi: false
      },
      answers: {}
    };
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return {
        lang: parsed.lang === "en" ? "en" : fallback.lang,
        theme: parsed.theme === "light" ? "light" : "dark",
        tab: parsed.tab === "diag" ? "diag" : "sim",
        params: Object.assign({}, fallback.params, parsed.params || {}),
        answers: parsed.answers && typeof parsed.answers === "object" ? parsed.answers : {}
      };
    } catch (_) {
      return fallback;
    }
  }

  const state = loadState();
  let lastSim = null;
  let lastDiag = null;

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // storage may be unavailable under strict privacy modes
    }
  }

  function el(id) {
    return document.getElementById(id);
  }

  function t(key, vars) {
    const str = (Data.I18N[state.lang] && Data.I18N[state.lang][key]) || Data.I18N.en[key] || key;
    if (!vars) return str;
    return str.replace(/\{(\w+)\}/g, function (_, k) {
      return Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : "";
    });
  }

  function fmtUsd(val) {
    return "$" + Number(val || 0).toFixed(2);
  }

  function triggerDownload(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 500);
  }

  function showToast(id, message) {
    const node = el(id);
    if (!node) return;
    node.textContent = message;
    setTimeout(function () {
      if (node.textContent === message) node.textContent = "";
    }, 3500);
  }

  function renderModelOptions() {
    const sel = el("modelSelect");
    sel.innerHTML = "";
    Object.keys(Data.PRICING_PRESETS).forEach(function (id) {
      const preset = Data.PRICING_PRESETS[id];
      const opt = document.createElement("option");
      opt.value = id;
      opt.textContent = preset.label[state.lang];
      sel.appendChild(opt);
    });
    sel.value = Data.PRICING_PRESETS[state.params.modelId] ? state.params.modelId : "custom";
  }

  function syncInputsFromState() {
    el("priceIn").value = state.params.priceIn;
    el("priceOut").value = state.params.priceOut;
    el("cacheReadMult").value = state.params.cacheReadMult;
    el("cacheWriteMult").value = state.params.cacheWriteMult;
    el("tasksPerDay").value = state.params.tasksPerDay;
    el("turnsPerTask").value = state.params.turnsPerTask;
    el("workDays").value = state.params.workDays;
    el("inTokens").value = state.params.inTokens;
    el("outTokens").value = state.params.outTokens;
    el("cacheHitPct").value = state.params.cacheHitPct;
    el("retryMult").value = state.params.retryMult;
    el("respecPct").value = state.params.respecPct;
    el("monthlyBudget").value = state.params.monthlyBudget;
    el("reservePct").value = state.params.reservePct;
    el("batchApi").checked = Boolean(state.params.batchApi);

    el("tasksVal").textContent = String(state.params.tasksPerDay);
    el("turnsVal").textContent = String(state.params.turnsPerTask);
    el("daysVal").textContent = String(state.params.workDays);
    el("cacheHitVal").textContent = state.params.cacheHitPct + "%";
    el("retryVal").textContent = Number(state.params.retryMult).toFixed(1) + "x";
    el("respecVal").textContent = "+" + state.params.respecPct + "%";
    el("reserveVal").textContent = state.params.reservePct + "%";
  }

  function renderSimulation() {
    lastSim = Logic.simulateCost(state.params);
    el("outNormal").textContent = fmtUsd(lastSim.normalMonthly);
    el("outRealistic").textContent = fmtUsd(lastSim.realisticMonthly);
    el("outSpike").textContent = fmtUsd(lastSim.spikeMonthly);
    el("mobileMiniVal").textContent = fmtUsd(lastSim.realisticMonthly);

    const prog = el("budgetProgress");
    prog.max = Math.max(1, lastSim.monthlyBudget);
    prog.value = Math.min(lastSim.monthlyBudget, lastSim.realisticMonthly);
    prog.className =
      lastSim.budgetStatus === "ok"
        ? "status-ok"
        : lastSim.budgetStatus === "reserve_warning"
          ? "status-warn"
          : "status-exceeded";

    const pill = el("statusPill");
    pill.className = "status-pill " + lastSim.budgetStatus;
    pill.textContent =
      lastSim.budgetStatus === "ok"
        ? t("statusOk")
        : lastSim.budgetStatus === "reserve_warning"
          ? t("statusWarn")
          : t("statusExceeded");

    el("usableText").textContent =
      (state.lang === "ko" ? "가용 예산: " : "Usable: ") +
      fmtUsd(lastSim.usableBudget) +
      " / " +
      fmtUsd(lastSim.monthlyBudget);

    el("depletionText").textContent =
      t("depletionPrefix") +
      " " +
      (lastSim.depletionDay ? t("depletionDay", { day: lastSim.depletionDay }) : t("depletionSafe"));

    const maxLever = Math.max(1, lastSim.realisticMonthly);
    el("leverContextVal").textContent = "-" + fmtUsd(lastSim.levers.context40);
    el("leverContextBar").max = maxLever;
    el("leverContextBar").value = lastSim.levers.context40;

    el("leverCacheVal").textContent = "-" + fmtUsd(lastSim.levers.cache80);
    el("leverCacheBar").max = maxLever;
    el("leverCacheBar").value = lastSim.levers.cache80;

    el("leverRespecVal").textContent = "-" + fmtUsd(lastSim.levers.zeroRespec);
    el("leverRespecBar").max = maxLever;
    el("leverRespecBar").value = lastSim.levers.zeroRespec;

    el("simCtaText").textContent = lastSim.budgetStatus === "ok" ? t("simCtaOk") : t("simCtaRisk");
  }

  function renderDiagnosticQuestions() {
    const container = el("diagQuestionsContainer");
    container.innerHTML = "";
    Data.CATEGORIES.forEach(function (cat) {
      const card = document.createElement("div");
      card.className = "card cat-card";
      const h3 = document.createElement("h3");
      h3.textContent = cat.title[state.lang] + " · " + cat.module;
      card.appendChild(h3);

      Data.DIAGNOSTIC_QUESTIONS.filter(function (q) {
        return q.category === cat.id;
      }).forEach(function (q) {
        const row = document.createElement("div");
        row.className = "q-item";

        const text = document.createElement("div");
        text.className = "q-text";
        text.textContent = q.text[state.lang];
        row.appendChild(text);

        const opts = document.createElement("div");
        opts.className = "q-opts";
        [
          { val: 0, label: t("ansNo") },
          { val: 2, label: t("ansDoc") },
          { val: 5, label: t("ansAuto") }
        ].forEach(function (choice) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "opt-btn";
          btn.textContent = choice.label;
          btn.setAttribute("aria-pressed", state.answers[q.id] === choice.val ? "true" : "false");
          btn.addEventListener("click", function () {
            state.answers[q.id] = choice.val;
            saveState();
            renderDiagnostic();
            renderDiagnosticQuestions();
          });
          opts.appendChild(btn);
        });

        row.appendChild(opts);
        card.appendChild(row);
      });

      container.appendChild(card);
    });
  }

  function renderDiagnostic() {
    lastDiag = Logic.scoreDiagnostic(state.answers, Data.DIAGNOSTIC_QUESTIONS);
    el("diagScoreNum").textContent = String(lastDiag.totalScore);
    el("diagProgressText").textContent =
      t("diagProgressLabel") + ": " + lastDiag.answeredCount + " / " + lastDiag.totalQuestions;

    const lvBadge = el("diagLevelBadge");
    lvBadge.textContent = lastDiag.level.label[state.lang];
    lvBadge.className =
      "status-pill " +
      (lastDiag.totalScore >= 75 ? "ok" : lastDiag.totalScore >= 50 ? "reserve_warning" : "exceeded");

    const bars = el("catBars");
    bars.innerHTML = "";
    lastDiag.categoryScores.forEach(function (c) {
      const row = document.createElement("div");
      row.className = "cat-bar-row";
      const top = document.createElement("div");
      top.className = "cat-bar-top";
      const name = document.createElement("span");
      name.textContent = c.title[state.lang];
      const sc = document.createElement("strong");
      sc.textContent = c.score + " / " + c.maxScore;
      top.appendChild(name);
      top.appendChild(sc);

      const prog = document.createElement("progress");
      prog.max = c.maxScore;
      prog.value = c.score;
      row.appendChild(top);
      row.appendChild(prog);
      bars.appendChild(row);
    });

    const gapList = el("diagGapList");
    gapList.innerHTML = "";
    if (lastDiag.answeredCount === 0) {
      const li = document.createElement("li");
      li.textContent = t("diagEmptyHint");
      gapList.appendChild(li);
    } else if (lastDiag.topGaps.length === 0) {
      const li = document.createElement("li");
      li.textContent = lastDiag.level.summary[state.lang];
      gapList.appendChild(li);
    } else {
      lastDiag.topGaps.forEach(function (g) {
        const li = document.createElement("li");
        const strong = document.createElement("strong");
        strong.textContent = "[" + g.score + "/5] " + g.text[state.lang];
        const br = document.createElement("br");
        const fix = document.createTextNode(g.fix[state.lang] + " (" + g.module + ")");
        li.appendChild(strong);
        li.appendChild(br);
        li.appendChild(fix);
        gapList.appendChild(li);
      });
    }
  }

  function renderCompareAndTiers() {
    const tbody = el("compareBody");
    tbody.innerHTML = "";
    COMPARE_ROWS.forEach(function (r) {
      const tr = document.createElement("tr");
      [r.feature, r.free, r.pro].forEach(function (cell) {
        const td = document.createElement("td");
        td.textContent = cell[state.lang];
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });

    const grid = el("tierGrid");
    grid.innerHTML = "";
    TIERS.forEach(function (tier) {
      const card = document.createElement("div");
      card.className = "card tier-card" + (tier.featured ? " featured" : "");
      const top = document.createElement("div");
      const h3 = document.createElement("h3");
      h3.textContent = tier.name[state.lang];
      const price = document.createElement("div");
      price.className = "tier-price";
      price.textContent = tier.price[state.lang];
      const ul = document.createElement("ul");
      tier.items[state.lang].forEach(function (item) {
        const li = document.createElement("li");
        li.textContent = item;
        ul.appendChild(li);
      });
      top.appendChild(h3);
      top.appendChild(price);
      top.appendChild(ul);

      const cta = document.createElement("button");
      cta.type = "button";
      cta.className = "btn btn-disabled";
      cta.disabled = true;
      cta.textContent = state.lang === "ko" ? t("kmongBtn") : t("gumroadBtn");

      card.appendChild(top);
      card.appendChild(cta);
      grid.appendChild(card);
    });
  }

  function applyStaticText() {
    document.documentElement.lang = state.lang;
    document.documentElement.setAttribute("data-theme", state.theme);

    const map = [
      "brandText", "navSim", "navDiag", "navCompare", "navPricing",
      "heroBadge", "heroTitle", "heroSub", "heroCtaSim", "heroCtaDiag",
      "simInputsTitle", "modelLabel", "priceInLabel", "priceOutLabel",
      "cacheReadLabel", "cacheWriteLabel", "tasksLabel", "turnsLabel",
      "daysLabel", "inTokLabel", "outTokLabel", "cacheHitLabel",
      "retryLabel", "respecLabel", "budgetLabel", "reserveLabel",
      "batchLabel", "normalCard", "realisticCard", "spikeCard",
      "budgetGaugeTitle", "leversTitle", "diagScoreLabel", "diagWeakTitle",
      "diagCopyBtn", "diagDownloadBtn", "diagResetBtn", "compareTitle",
      "colFeature", "colFree", "colPro", "pricingTitle", "pricingSub",
      "mobileMiniLabel", "footerDisclaimer", "footerPrivacy"
    ];
    map.forEach(function (id) {
      const node = el(id);
      if (node) node.textContent = t(id);
    });

    el("brandText").textContent = t("brand");
    el("tabBtnSim").textContent = t("tabSim");
    el("tabBtnDiag").textContent = t("tabDiag");
    el("pricingWarn").textContent = t("pricingWarn", { asOf: Data.PRICING_AS_OF });
    el("leverContextLabel").textContent = t("leverContext");
    el("leverCacheLabel").textContent = t("leverCache");
    el("leverRespecLabel").textContent = t("leverRespec");
    el("downloadPolicyBtn").textContent = t("downloadPolicy");
    el("simViewKitBtn").textContent = t("viewKitBtn");
    el("diagViewKitBtn").textContent = t("viewKitBtn");
    el("diagCtaText").textContent = t("diagCta");
    el("langToggle").textContent = state.lang === "ko" ? "KO | EN" : "EN | KO";
    el("themeToggle").textContent = state.theme === "dark" ? "Light" : "Dark";

    renderModelOptions();
    syncInputsFromState();
    renderSimulation();
    renderDiagnostic();
    renderDiagnosticQuestions();
    renderCompareAndTiers();
  }

  function switchTab(tab) {
    state.tab = tab === "diag" ? "diag" : "sim";
    el("tabBtnSim").setAttribute("aria-selected", state.tab === "sim" ? "true" : "false");
    el("tabBtnDiag").setAttribute("aria-selected", state.tab === "diag" ? "true" : "false");
    el("panelSim").hidden = state.tab !== "sim";
    el("panelDiag").hidden = state.tab !== "diag";
    saveState();
  }

  function bindEvents() {
    el("langToggle").addEventListener("click", function () {
      state.lang = state.lang === "ko" ? "en" : "ko";
      saveState();
      applyStaticText();
    });

    el("themeToggle").addEventListener("click", function () {
      state.theme = state.theme === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", state.theme);
      el("themeToggle").textContent = state.theme === "dark" ? "Light" : "Dark";
      saveState();
    });

    el("tabBtnSim").addEventListener("click", function () { switchTab("sim"); });
    el("tabBtnDiag").addEventListener("click", function () { switchTab("diag"); });
    el("heroCtaSim").addEventListener("click", function () {
      switchTab("sim");
      el("workspace").scrollIntoView({ behavior: "smooth" });
    });
    el("heroCtaDiag").addEventListener("click", function () {
      switchTab("diag");
      el("workspace").scrollIntoView({ behavior: "smooth" });
    });

    document.querySelectorAll("[data-jump-tab]").forEach(function (link) {
      link.addEventListener("click", function () {
        switchTab(link.getAttribute("data-jump-tab"));
      });
    });

    el("modelSelect").addEventListener("change", function (ev) {
      const id = ev.target.value;
      const preset = Data.PRICING_PRESETS[id];
      state.params.modelId = id;
      if (preset && id !== "custom") {
        state.params.priceIn = preset.input_per_mtok;
        state.params.priceOut = preset.output_per_mtok;
        state.params.cacheReadMult = preset.cache_read_mult;
        state.params.cacheWriteMult = preset.cache_write_mult;
      }
      syncInputsFromState();
      renderSimulation();
      saveState();
    });

    const numericFields = [
      "priceIn", "priceOut", "cacheReadMult", "cacheWriteMult",
      "tasksPerDay", "turnsPerTask", "workDays", "inTokens", "outTokens",
      "cacheHitPct", "retryMult", "respecPct", "monthlyBudget", "reservePct"
    ];
    numericFields.forEach(function (key) {
      el(key).addEventListener("input", function (ev) {
        const val = parseFloat(ev.target.value);
        state.params[key] = Number.isFinite(val) ? val : 0;
        if (["priceIn", "priceOut", "cacheReadMult", "cacheWriteMult"].indexOf(key) !== -1) {
          state.params.modelId = "custom";
          el("modelSelect").value = "custom";
        }
        el("tasksVal").textContent = String(state.params.tasksPerDay);
        el("turnsVal").textContent = String(state.params.turnsPerTask);
        el("daysVal").textContent = String(state.params.workDays);
        el("cacheHitVal").textContent = state.params.cacheHitPct + "%";
        el("retryVal").textContent = Number(state.params.retryMult).toFixed(1) + "x";
        el("respecVal").textContent = "+" + state.params.respecPct + "%";
        el("reserveVal").textContent = state.params.reservePct + "%";
        renderSimulation();
        saveState();
      });
    });

    el("batchApi").addEventListener("change", function (ev) {
      state.params.batchApi = Boolean(ev.target.checked);
      renderSimulation();
      saveState();
    });

    el("downloadPolicyBtn").addEventListener("click", function () {
      const policy = Logic.buildBudgetPolicy(state.params);
      triggerDownload(
        "budget_policy.json",
        JSON.stringify(policy, null, 2) + "\n",
        "application/json;charset=utf-8"
      );
      showToast("simToast", t("downloadedToast"));
    });

    el("diagCopyBtn").addEventListener("click", function () {
      const md = Logic.buildAuditMarkdown(lastDiag, lastSim, state.lang);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(md).then(function () {
          showToast("diagToast", t("diagCopied"));
        }).catch(function () {
          triggerDownload("slop-audit-report.md", md, "text/markdown;charset=utf-8");
        });
      } else {
        triggerDownload("slop-audit-report.md", md, "text/markdown;charset=utf-8");
      }
    });

    el("diagDownloadBtn").addEventListener("click", function () {
      const md = Logic.buildAuditMarkdown(lastDiag, lastSim, state.lang);
      triggerDownload("slop-audit-report.md", md, "text/markdown;charset=utf-8");
    });

    el("diagResetBtn").addEventListener("click", function () {
      state.answers = {};
      saveState();
      renderDiagnostic();
      renderDiagnosticQuestions();
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    applyStaticText();
    switchTab(state.tab);
    bindEvents();
  });
})();
