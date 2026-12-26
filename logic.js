(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory(require("./data.js"));
  } else {
    root.VGLLogic = factory(root.VGLData);
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (Data) {
  "use strict";

  function clamp(num, min, max) {
    const n = Number(num);
    if (!Number.isFinite(n)) return min;
    return Math.min(max, Math.max(min, n));
  }

  function round2(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  function round6(n) {
    return Math.round((Number(n) + Number.EPSILON) * 1e6) / 1e6;
  }

  function calcMonthly(p) {
    const cacheHit = clamp(p.cacheHitPct, 0, 100) / 100;
    const priceIn = Math.max(0, Number(p.priceIn) || 0);
    const priceOut = Math.max(0, Number(p.priceOut) || 0);
    const cacheReadMult = Math.max(0, Number(p.cacheReadMult) || 0);
    const cacheWriteMult = Math.max(0, Number(p.cacheWriteMult) || 0);
    const inTokens = Math.max(0, Number(p.inTokens) || 0);
    const outTokens = Math.max(0, Number(p.outTokens) || 0);
    const tasksPerDay = Math.max(0, Number(p.tasksPerDay) || 0);
    const turnsPerTask = Math.max(0, Number(p.turnsPerTask) || 0);
    const workDays = Math.max(0, Number(p.workDays) || 0);
    const retryMult = clamp(p.retryMult, 1, 10);
    const respecRatio = clamp(p.respecPct, 0, 500) / 100;

    const effInCost =
      (inTokens / 1e6) *
      ((1 - cacheHit) * cacheWriteMult * priceIn + cacheHit * cacheReadMult * priceIn);
    const outCost = (outTokens / 1e6) * priceOut;
    let baseCallCost = effInCost + outCost;
    if (p.batchApi) {
      baseCallCost *= 0.5;
    }
    const callsPerMonth = tasksPerDay * turnsPerTask * workDays;
    const normalMonthly = callsPerMonth * baseCallCost;
    const realisticMonthly = normalMonthly * retryMult * (1 + respecRatio);
    return { baseCallCost, callsPerMonth, normalMonthly, realisticMonthly };
  }

  function simulateCost(rawParams) {
    const p = Object.assign(
      {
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
      rawParams || {}
    );

    const budget = Math.max(1, Number(p.monthlyBudget) || 1);
    const reservePct = clamp(p.reservePct, 0, 90);
    const usableBudget = budget * (1 - reservePct / 100);
    const reserveAmount = budget - usableBudget;

    const base = calcMonthly(p);
    const spikeMonthly = base.realisticMonthly * 2.5;

    let budgetStatus = "ok";
    if (base.realisticMonthly > budget) {
      budgetStatus = "exceeded";
    } else if (base.realisticMonthly > usableBudget) {
      budgetStatus = "reserve_warning";
    }

    const dailyRealistic = p.workDays > 0 ? base.realisticMonthly / p.workDays : 0;
    let depletionDay = null;
    if (dailyRealistic > 0 && base.realisticMonthly > usableBudget) {
      depletionDay = Math.max(1, Math.min(Math.ceil(p.workDays), Math.ceil(usableBudget / dailyRealistic)));
    }

    const ctx40 = calcMonthly(Object.assign({}, p, { inTokens: p.inTokens * 0.6 }));
    const cache80 = calcMonthly(Object.assign({}, p, { cacheHitPct: Math.max(p.cacheHitPct, 80) }));
    const zeroRespec = calcMonthly(Object.assign({}, p, { respecPct: 0 }));

    return {
      callsPerMonth: Math.round(base.callsPerMonth),
      baseCallCost: round6(base.baseCallCost),
      normalMonthly: round2(base.normalMonthly),
      realisticMonthly: round2(base.realisticMonthly),
      spikeMonthly: round2(spikeMonthly),
      monthlyBudget: round2(budget),
      reservePct,
      reserveAmount: round2(reserveAmount),
      usableBudget: round2(usableBudget),
      budgetStatus,
      depletionDay,
      utilizationPct: Math.min(100, Math.round((base.realisticMonthly / Math.max(0.01, budget)) * 100)),
      levers: {
        context40: round2(Math.max(0, base.realisticMonthly - ctx40.realisticMonthly)),
        cache80: round2(Math.max(0, base.realisticMonthly - cache80.realisticMonthly)),
        zeroRespec: round2(Math.max(0, base.realisticMonthly - zeroRespec.realisticMonthly))
      }
    };
  }

  function buildBudgetPolicy(rawParams) {
    const p = rawParams || {};
    const modelId = String(p.modelId || "standard-tier").trim() || "standard-tier";
    const monthlyBudget = Math.max(1, round2(Number(p.monthlyBudget) || 50));
    const reserveRatio = round6(clamp(p.reservePct, 0, 90) / 100);
    const maxRetries = Math.max(1, Math.ceil(clamp(p.retryMult, 1, 10)));

    const pricing = {};
    pricing[modelId] = {
      input_per_mtok: round6(Math.max(0, Number(p.priceIn) || 0)),
      output_per_mtok: round6(Math.max(0, Number(p.priceOut) || 0)),
      cache_read_mult: round6(Math.max(0, Number(p.cacheReadMult) || 0)),
      cache_write_mult: round6(Math.max(0, Number(p.cacheWriteMult) || 0))
    };

    return {
      schema_version: "1.0",
      currency: "USD",
      monthly_budget_usd: monthlyBudget,
      reserve_pct: reserveRatio,
      allow_paid_fallback: false,
      expires_at: null,
      default_max_retries: maxRetries,
      stale_reservation_ttl_sec: 900,
      project_caps_usd: {
        default: monthlyBudget
      },
      pricing_verified: false,
      pricing_note: "Exported from Vibe Guardrail Lab (" + Data.PRICING_AS_OF + "). Verify live provider pricing before enabling production enforcement.",
      pricing
    };
  }

  function scoreDiagnostic(answers, questions) {
    const list = questions || Data.DIAGNOSTIC_QUESTIONS;
    const ans = answers || {};
    const catMap = {};
    Data.CATEGORIES.forEach(function (c) {
      catMap[c.id] = { id: c.id, title: c.title, module: c.module, score: 0, maxScore: 0, answered: 0, gaps: [] };
    });

    let totalScore = 0;
    let answeredCount = 0;
    const maxTotal = list.length * 5;
    const allGaps = [];

    list.forEach(function (q) {
      const cat = catMap[q.category];
      cat.maxScore += 5;
      const hasAns = Object.prototype.hasOwnProperty.call(ans, q.id) && ans[q.id] !== null && ans[q.id] !== undefined;
      const val = hasAns ? clamp(ans[q.id], 0, 5) : 0;
      if (hasAns) {
        answeredCount += 1;
        cat.answered += 1;
      }
      totalScore += val;
      cat.score += val;
      if (val < 5) {
        const gap = {
          id: q.id,
          category: q.category,
          module: q.module,
          score: val,
          deficit: 5 - val,
          text: q.text,
          fix: q.fix
        };
        cat.gaps.push(gap);
        allGaps.push(gap);
      }
    });

    const pct = maxTotal > 0 ? Math.round((totalScore / maxTotal) * 100) : 0;
    const level =
      Data.MATURITY_LEVELS.find(function (lv) {
        return pct >= lv.min && pct <= lv.max;
      }) || Data.MATURITY_LEVELS[0];

    const categoryScores = Data.CATEGORIES.map(function (c) {
      return catMap[c.id];
    });

    const weakCategories = categoryScores
      .slice()
      .sort(function (a, b) {
        return a.score - b.score;
      })
      .slice(0, 3);

    const topGaps = allGaps
      .slice()
      .sort(function (a, b) {
        return b.deficit - a.deficit;
      })
      .slice(0, 3);

    return {
      totalScore: pct,
      rawScore: totalScore,
      maxScore: maxTotal,
      answeredCount,
      totalQuestions: list.length,
      level,
      categoryScores,
      weakCategories,
      topGaps
    };
  }

  function buildAuditMarkdown(diagResult, simResult, lang) {
    const isKo = lang === "ko";
    const lines = [];
    if (isKo) {
      lines.push("# Vibe Guardrail Lab — AI 코드 슬롭 & 비용 자가진단 리포트");
      lines.push("");
      lines.push("- **성숙도 점수**: " + diagResult.totalScore + " / 100 (" + diagResult.level.label.ko + ")");
      lines.push("- **응답 완료**: " + diagResult.answeredCount + " / " + diagResult.totalQuestions + " 문항");
      lines.push("- **요약**: " + diagResult.level.summary.ko);
      lines.push("");
      lines.push("## 1. 영역별 점수");
      lines.push("| 영역 | 점수 | 권장 Pro 모듈 |");
      lines.push("| --- | ---: | --- |");
      diagResult.categoryScores.forEach(function (c) {
        lines.push("| " + c.title.ko + " | " + c.score + " / " + c.maxScore + " | `" + c.module + "` |");
      });
      lines.push("");
      lines.push("## 2. 취약 항목 Top 3 및 기계적 처방");
      if (diagResult.topGaps.length === 0) {
        lines.push("- 모든 문항에서 기계적 자동화가 완료되었습니다.");
      } else {
        diagResult.topGaps.forEach(function (g, i) {
          lines.push((i + 1) + ". **[" + g.score + "/5] " + g.text.ko + "**");
          lines.push("   - 처방: " + g.fix.ko + " (`" + g.module + "`)");
        });
      }
      if (simResult) {
        lines.push("");
        lines.push("## 3. 월간 API 비용 시뮬레이션 요약");
        lines.push("- 정상 월 비용: **$" + simResult.normalMonthly.toFixed(2) + "**");
        lines.push("- 실제 예상 (재시도·재지시 포함): **$" + simResult.realisticMonthly.toFixed(2) + "**");
        lines.push("- 폭주 최악 (2.5x): **$" + simResult.spikeMonthly.toFixed(2) + "**");
        lines.push("- 가용 예산 (예비비 " + simResult.reservePct + "% 제외): **$" + simResult.usableBudget.toFixed(2) + "** / 총 $" + simResult.monthlyBudget.toFixed(2));
        lines.push("- ※ 참고용 가상 단가 기준이며 실시간 공식 청구 금액을 보증하지 않습니다.");
      }
    } else {
      lines.push("# Vibe Guardrail Lab — Code-Slop & API Cost Audit Report");
      lines.push("");
      lines.push("- **Maturity Score**: " + diagResult.totalScore + " / 100 (" + diagResult.level.label.en + ")");
      lines.push("- **Answered**: " + diagResult.answeredCount + " / " + diagResult.totalQuestions + " questions");
      lines.push("- **Summary**: " + diagResult.level.summary.en);
      lines.push("");
      lines.push("## 1. Category Scores");
      lines.push("| Category | Score | Recommended Module |");
      lines.push("| --- | ---: | --- |");
      diagResult.categoryScores.forEach(function (c) {
        lines.push("| " + c.title.en + " | " + c.score + " / " + c.maxScore + " | `" + c.module + "` |");
      });
      lines.push("");
      lines.push("## 2. Top 3 Gaps & Mechanical Fixes");
      if (diagResult.topGaps.length === 0) {
        lines.push("- All 20 controls are marked as mechanically automated.");
      } else {
        diagResult.topGaps.forEach(function (g, i) {
          lines.push((i + 1) + ". **[" + g.score + "/5] " + g.text.en + "**");
          lines.push("   - Fix: " + g.fix.en + " (`" + g.module + "`)");
        });
      }
      if (simResult) {
        lines.push("");
        lines.push("## 3. Monthly API Cost Simulation");
        lines.push("- Baseline monthly: **$" + simResult.normalMonthly.toFixed(2) + "**");
        lines.push("- Realistic (retries + rework): **$" + simResult.realisticMonthly.toFixed(2) + "**");
        lines.push("- Runaway spike (2.5x): **$" + simResult.spikeMonthly.toFixed(2) + "**");
        lines.push("- Usable budget (excl. " + simResult.reservePct + "% reserve): **$" + simResult.usableBudget.toFixed(2) + "** / $" + simResult.monthlyBudget.toFixed(2));
        lines.push("- Note: Uses placeholder rates; does not guarantee provider billing totals.");
      }
    }
    return lines.join("\n") + "\n";
  }

  return {
    simulateCost,
    buildBudgetPolicy,
    scoreDiagnostic,
    buildAuditMarkdown
  };
});
