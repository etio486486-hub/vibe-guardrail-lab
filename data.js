(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.VGLData = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const PRICING_AS_OF = "2026-12-26";

  const PRICING_PRESETS = {
    "lite-tier": {
      id: "lite-tier",
      label: { ko: "경량 티어 (예시)", en: "Lite Tier (example)" },
      input_per_mtok: 0.15,
      output_per_mtok: 0.6,
      cache_read_mult: 0.1,
      cache_write_mult: 1.25,
      verified: false
    },
    "standard-tier": {
      id: "standard-tier",
      label: { ko: "표준 티어 (예시)", en: "Standard Tier (example)" },
      input_per_mtok: 1.0,
      output_per_mtok: 5.0,
      cache_read_mult: 0.1,
      cache_write_mult: 1.25,
      verified: false
    },
    "reasoning-tier": {
      id: "reasoning-tier",
      label: { ko: "고성능 티어 (예시)", en: "Reasoning Tier (example)" },
      input_per_mtok: 4.0,
      output_per_mtok: 20.0,
      cache_read_mult: 0.1,
      cache_write_mult: 1.25,
      verified: false
    },
    custom: {
      id: "custom",
      label: { ko: "직접 입력 (Custom)", en: "Custom Rates" },
      input_per_mtok: 2.0,
      output_per_mtok: 10.0,
      cache_read_mult: 0.1,
      cache_write_mult: 1.25,
      verified: false
    }
  };

  const CATEGORIES = [
    {
      id: "structure",
      title: { ko: "A. 구조 · 린트", en: "A. Structure & Lint" },
      module: "bridges/ + pre-commit-guard"
    },
    {
      id: "evidence",
      title: { ko: "B. 검증 · 증거", en: "B. Verification & Evidence" },
      module: "evidence_gate.py + no_net_guard.py"
    },
    {
      id: "spec",
      title: { ko: "C. 스펙 · 범위", en: "C. Spec & Scope" },
      module: "spec_lint.py + replay_ab_checklist"
    },
    {
      id: "safety",
      title: { ko: "D. 비용 · 안전 · 시크릿", en: "D. Cost, Safety & Secrets" },
      module: "cost_guard.py + safe_io.py + secret_redactor.py"
    },
    {
      id: "autonomy",
      title: { ko: "E. 멀티툴 · 인계 · 자율성", en: "E. Multi-Tool, Handoff & Autonomy" },
      module: "autonomy_ledger.py + HANDOFF_6_ITEMS"
    }
  ];

  const DIAGNOSTIC_QUESTIONS = [
    {
      id: "q1", category: "structure", module: "pre-commit-guard",
      text: {
        ko: "포맷터·린터·타입체크가 커밋/CI에서 자동으로 강제되는가?",
        en: "Are formatters, linters, and typechecks automatically enforced in commit/CI?"
      },
      fix: {
        ko: "pre-commit 훅과 CI 필수 체크를 연결해 스타일·타입 오류를 원천 차단하세요.",
        en: "Wire pre-commit hooks and required CI checks instead of repeating style rules in chat."
      }
    },
    {
      id: "q2", category: "structure", module: "pre-commit-guard",
      text: {
        ko: "보호 경로(결제·배포·스키마 등)를 AI가 임의로 수정하지 못하게 경계가 있는가?",
        en: "Are protected paths (billing, prod, migrations) guarded from unintended AI edits?"
      },
      fix: {
        ko: "보호 경로 목록을 guardrail.json과 pre-commit 경로 검사 훅으로 분리하세요.",
        en: "Declare protected paths in guardrail.json and enforce them with a pre-commit hook."
      }
    },
    {
      id: "q3", category: "structure", module: "evidence_gate.py",
      text: {
        ko: "같은 실수가 2회 반복될 때 .md 문구 추가 대신 린트·테스트·검증 코드를 추가하는가?",
        en: "After a repeated mistake, do you add a lint/test/check instead of another .md line?"
      },
      fix: {
        ko: "신뢰 순서(구조 → 정적검사 → 테스트 → 문서 → 리뷰)를 기본 작업 규칙으로 고정하세요.",
        en: "Enforce the trust order: structure -> static check -> test -> docs -> human review."
      }
    },
    {
      id: "q4", category: "structure", module: "bridges/",
      text: {
        ko: "AGENTS.md 등 단일 진실 문서 + 도구별 얇은 심(@AGENTS.md) 구조로 중복을 없앴는가?",
        en: "Do you keep a single source of truth (AGENTS.md) with thin shims across tools?"
      },
      fix: {
        ko: "AGENTS.md 단일 원본 + CLAUDE.md/GEMINI.md 심 구조로 컨텍스트 드리프트를 줄이세요.",
        en: "Use one canonical AGENTS.md with thin CLAUDE.md/GEMINI.md shims to avoid drift."
      }
    },
    {
      id: "q5", category: "evidence", module: "evidence_gate.py",
      text: {
        ko: "'완료' 보고 시 실제 실행 명령·종료코드·로그/출력 파일 증거가 함께 남는가?",
        en: "Does every 'done' report include actual command output, exit codes, or log files?"
      },
      fix: {
        ko: "evidence_gate.py로 주장 대비 파일 해시·종료코드 실존 여부를 자동 대조하세요.",
        en: "Use evidence_gate.py to verify claimed artifacts, hashes, and exit codes."
      }
    },
    {
      id: "q6", category: "evidence", module: "evidence_gate.py",
      text: {
        ko: "서버 ping·접속 200 응답만으로 기능 완료 처리하지 않는가?",
        en: "Do you avoid marking features done based solely on a ping or HTTP 200 check?"
      },
      fix: {
        ko: "실제 사용자 흐름 또는 결과 파일 내용 검증을 완료 기준에 포함하세요.",
        en: "Require functional assertions or output-artifact verification in completion gates."
      }
    },
    {
      id: "q7", category: "evidence", module: "no_net_guard.py",
      text: {
        ko: "단위 테스트 실행 중 의도치 않은 외부 네트워크·서브프로세스 실호출이 차단되는가?",
        en: "Are outbound network sockets and real subprocesses blocked during unit tests?"
      },
      fix: {
        ko: "setUpModule()에 no_net_guard.py 픽스처를 장착해 테스트 폭주/과금을 막으세요.",
        en: "Install no_net_guard.py in setUpModule() to block accidental live API or shell calls."
      }
    },
    {
      id: "q8", category: "evidence", module: "python-worker-bot example",
      text: {
        ko: "외부 발송·결제·저장 스크립트에 상태를 바꾸지 않는 --dry-run / --mock 모드가 있는가?",
        en: "Do side-effecting scripts provide non-destructive --dry-run or --mock modes?"
      },
      fix: {
        ko: "모든 자동화 CLI는 기본 dry-run 또는 격리된 모의 ID로 먼저 검증하게 설계하세요.",
        en: "Support isolated --dry-run / --mock execution that never writes state or calls APIs."
      }
    },
    {
      id: "q9", category: "spec", module: "spec_lint.py",
      text: {
        ko: "작업 시작 전 미니 스펙 3줄(목표 / 제약·금지 / 완료 기준)을 적고 시작하는가?",
        en: "Do you write a 3-line mini-spec (goal / constraints / done criteria) before coding?"
      },
      fix: {
        ko: "spec_lint.py를 PR/작업 템플릿에 붙여 3항목 누락을 사전에 막으세요.",
        en: "Run spec_lint.py to reject empty or ambiguous mini-specs before execution."
      }
    },
    {
      id: "q10", category: "spec", module: "MINI_SPEC_TEMPLATE.md",
      text: {
        ko: "작업 중 빠진 예외 케이스를 발견하면 코드만 고치지 않고 스펙에도 한 줄 추가하는가?",
        en: "When an edge case is found, do you update the mini-spec alongside the code?"
      },
      fix: {
        ko: "스펙을 일회성 문서가 아니라 코드 옆에서 갱신되는 살아 있는 고리로 유지하세요.",
        en: "Treat the mini-spec as a living loop next to the code, not a frozen waterfall doc."
      }
    },
    {
      id: "q11", category: "spec", module: "spec_lint.py",
      text: {
        ko: "보안·개인정보·시크릿 하드코딩 금지 조건이 구현 후가 아니라 스펙 단계에 들어 있는가?",
        en: "Are security, PII, and no-hardcoded-secrets criteria included in the spec itself?"
      },
      fix: {
        ko: "완료 기준 체크박스에 시크릿 스캔 0건·외부 호출 0건을 기본 항목으로 고정하세요.",
        en: "Bake zero-secret-leak and allowed-scope checks into the initial spec criteria."
      }
    },
    {
      id: "q12", category: "spec", module: "replay_ab_checklist.md",
      text: {
        ko: "프롬프트·규칙 A/B 재현 평가 시 정답 유출(누출)과 자기 일관성을 점검하는가?",
        en: "Do A/B rule evaluations check for answer leakage and same-config repeatability?"
      },
      fix: {
        ko: "누적 규칙표에서 정답 줄을 격리하고 동일 정의 2회 실행으로 흔들림을 먼저 재세요.",
        en: "Hold out corrected rows and measure baseline consistency with two identical runs."
      }
    },
    {
      id: "q13", category: "safety", module: "secret_redactor.py",
      text: {
        ko: "오류 로그·프리뷰를 자르기 전에 API 키·토큰이 자동 마스킹되는가?",
        en: "Are API keys and tokens masked before truncating error logs or previews?"
      },
      fix: {
        ko: "secret_redactor.py로 잘림 경계까지 포함해 마스킹한 뒤 슬라이스·출력하세요.",
        en: "Redact over a wider boundary before slicing previews so half-tokens never leak."
      }
    },
    {
      id: "q14", category: "safety", module: "cost_guard.py",
      text: {
        ko: "단순 예산 알림이 아니라 소진·만료·단가 불명 시 호출을 멈추는 하드 차단이 있는가?",
        en: "Do you enforce a hard fail-closed budget stop rather than billing alerts alone?"
      },
      fix: {
        ko: "cost_guard.py와 budget_policy.json으로 재시도 포함 최대비용을 사전 예약하세요.",
        en: "Use cost_guard.py to atomically reserve worst-case cost including retries."
      }
    },
    {
      id: "q15", category: "safety", module: "safe_io.py",
      text: {
        ko: "공유 JSON 상태 파일에 잠금·원자적 교체·깨진 JSON 덮어쓰기 금지가 적용되어 있는가?",
        en: "Are shared JSON state files protected with locking, atomic replace, and corrupt-file errors?"
      },
      fix: {
        ko: "safe_io.py(PID 생존 잠금 + fsync + os.replace)로 동시 손실을 차단하세요.",
        en: "Adopt safe_io.py (PID-aware lock + fsync + os.replace + Windows retry)."
      }
    },
    {
      id: "q16", category: "safety", module: "checkpoint.py + batch_caps.py",
      text: {
        ko: "긴 배치 작업에 체크포인트 재개와 대기 상한(max_wait)·크기 상한·복귀 경로가 있는가?",
        en: "Do long jobs have resumable checkpoints plus max-wait, max-batch, and fallback paths?"
      },
      fix: {
        ko: "checkpoint.py와 batch_caps.py로 무한 대기·중복 재실행을 방지하세요.",
        en: "Combine checkpoint.py with bounded batch_caps.py queues and boundary tests."
      }
    },
    {
      id: "q17", category: "autonomy", module: "05_MULTI_TOOL_SPLIT",
      text: {
        ko: "2개 이상 AI 도구(또는 PC)를 쓸 때 파일 소유권과 실행 역할이 분리되어 있는가?",
        en: "When using multiple AI tools or PCs, are file ownership and runner roles separated?"
      },
      fix: {
        ko: "도구별 독점 쓰기 영역과 단일 허브 실행 원칙을 문서와 경로 훅으로 분리하세요.",
        en: "Define exclusive write ownership per tool and keep daemon workers on one hub."
      }
    },
    {
      id: "q18", category: "autonomy", module: "HANDOFF_6_ITEMS.md",
      text: {
        ko: "세션·도구 인계 시 긴 대화 복붙 대신 6항목 최소 인계 포맷을 사용하는가?",
        en: "Do you hand off across sessions using a compact 6-item contract instead of full logs?"
      },
      fix: {
        ko: "목적·관련파일·오류·완료기준·변경범위·QA 6항목만 전달해 토큰 낭비를 줄이세요.",
        en: "Pass only goal, files, error, criteria, scope, and QA checks to save tokens."
      }
    },
    {
      id: "q19", category: "autonomy", module: "autonomy_ledger.py",
      text: {
        ko: "자율 운영 범위를 감이 아니라 연속 오차 0(50/200건, 3/n 상한) 장부로 승격·강등하는가?",
        en: "Do you promote/demote automation using a zero-error streak ledger (50/200 runs)?"
      },
      fix: {
        ko: "autonomy_ledger.py로 맞음·오차·외부원인을 기록하고 오차 1건 시 즉시 강등하세요.",
        en: "Track pass/error/external outcomes and demote automatically on any single error."
      }
    },
    {
      id: "q20", category: "autonomy", module: "GUARDRAIL_POLICY",
      text: {
        ko: "결제·삭제·배포·외부 발송·개인정보·권한 변경은 항상 사람 승인이 필수인가?",
        en: "Do billing, deletion, deploys, external sends, PII, and permissions require human approval?"
      },
      fix: {
        ko: "고위험 6대 영역은 최고 자율 등급에서도 영구 사람 확인 게이트로 고정하세요.",
        en: "Keep high-risk actions permanently human-gated regardless of automation tier."
      }
    }
  ];

  const MATURITY_LEVELS = [
    {
      id: "L0", min: 0, max: 24,
      label: { ko: "L0 · 무방비", en: "L0 · Unprotected" },
      summary: {
        ko: "운에 맡기는 바이브코딩 단계입니다. 시크릿 유출·과금 폭주·파일 손상 위험이 큽니다.",
        en: "High risk of secret leaks, runaway billing, and state file corruption."
      }
    },
    {
      id: "L1", min: 25, max: 49,
      label: { ko: "L1 · 문서 의존", en: "L1 · Docs-Only" },
      summary: {
        ko: ".md에 주의사항만 쌓이는 단계입니다. 지시문이 길어질수록 AI가 규칙을 무시하기 쉽습니다.",
        en: "Rules live only in markdown prose, which agents increasingly drift from as files grow."
      }
    },
    {
      id: "L2", min: 50, max: 74,
      label: { ko: "L2 · 부분 검증", en: "L2 · Partially Verified" },
      summary: {
        ko: "기본 테스트는 있으나 하드 비용 차단·동시성 보호·멀티툴 인계 구멍이 남아 있습니다.",
        en: "Basic checks exist, but hard cost caps, locking, and handoff boundaries have gaps."
      }
    },
    {
      id: "L3", min: 75, max: 89,
      label: { ko: "L3 · 기계적 가드", en: "L3 · Mechanical Guard" },
      summary: {
        ko: "실행 가능한 훅과 증거 기반 완료가 자리 잡은 탄탄한 운영 수준입니다.",
        en: "Executable hooks and evidence-backed completion keep regressions and spend contained."
      }
    },
    {
      id: "L4", min: 90, max: 100,
      label: { ko: "L4 · 자율사다리", en: "L4 · Autonomy Ladder" },
      summary: {
        ko: "통계 근거(연속 오차 0)로 안전하게 자동화 범위를 넓히는 상위 운영 단계입니다.",
        en: "Mature operations scaling automation safely via measurable zero-error streaks."
      }
    }
  ];

  const I18N = {
    ko: {
      brand: "Vibe Guardrail Lab",
      navSim: "시뮬레이터",
      navDiag: "자가진단",
      navCompare: "차별점 비교",
      navPricing: "스타터 킷",
      heroBadge: "서버 저장 0 · API 키 불필요 · CSP connect-src 'none'",
      heroTitle: "AI가 규칙을 어겨도 돈·파일·프로덕션이 안 터지게.",
      heroSub: "60초 만에 월간 AI API 폭주 비용을 시뮬레이션하고, 20문항으로 코드 슬롭 위험을 진단하세요. 결과 JSON은 스타터 킷 cost_guard.py에 그대로 넣을 수 있습니다.",
      heroCtaSim: "API 비용 시뮬레이션 시작",
      heroCtaDiag: "코드 슬롭 자가진단 (20문항)",
      tabSim: "AI API 비용 · 토큰 시뮬레이터",
      tabDiag: "코드 슬롭 자가진단",
      simInputsTitle: "시뮬레이션 설정",
      modelLabel: "모델 티어 프리셋 (가상 예시 단가)",
      priceInLabel: "입력 단가 ($ / 1M tok)",
      priceOutLabel: "출력 단가 ($ / 1M tok)",
      cacheReadLabel: "캐시 읽기 배수",
      cacheWriteLabel: "캐시 쓰기 배수",
      tasksLabel: "일일 작업 수",
      turnsLabel: "작업당 평균 호출(턴)",
      daysLabel: "월 작업일",
      inTokLabel: "호출당 입력 토큰",
      outTokLabel: "호출당 출력 토큰",
      cacheHitLabel: "프롬프트 캐시 히트율 (%)",
      retryLabel: "오류·재시도 배수 (1.0x~4.0x)",
      respecLabel: "모호 스펙 재지시 비율 (+%)",
      budgetLabel: "월 예산 상한 ($)",
      reserveLabel: "안전 예비비 (%)",
      batchLabel: "배치 API 할인 적용 (50%)",
      pricingWarn: "※ 예시 단가는 기준일({asOf}) 참고용 가상 수치이며 실시간 공식 단가가 아닙니다. 직접 편집할 수 있습니다.",
      normalCard: "월 정상 비용",
      realisticCard: "실제 예상 (재시도·재지시)",
      spikeCard: "폭주 시 최악 (2.5x 루프)",
      budgetGaugeTitle: "가용 예산 대비 예상 소진",
      depletionPrefix: "예산 소진 예상:",
      depletionSafe: "월 내 안전",
      depletionDay: "{day}일차 소진 위험",
      statusOk: "정상 범위 (예비비 보호됨)",
      statusWarn: "예비비 침범 경고",
      statusExceeded: "월 예산 초과 위험",
      leversTitle: "절감 레버 비교 (실제 예상 대비 월 절감액)",
      leverContext: "컨텍스트 40% 축소",
      leverCache: "캐시 히트율 80% 달성",
      leverRespec: "미니스펙으로 재지시 0%",
      downloadPolicy: "budget_policy.json 다운로드",
      downloadedToast: "budget_policy.json 저장 완료 (cost_guard.py 100% 호환)",
      simCtaOk: "예산 범위 내이지만 야간 무한 루프는 알림으로 못 막습니다. budget_policy.json을 실행 차단하는 cost_guard.py를 확인하세요.",
      simCtaRisk: "이 금액은 알림만 켜두면 못 막습니다. 다운로드한 budget_policy.json을 그대로 넣는 Fail-Closed cost_guard.py가 Pro 킷에 포함됩니다.",
      viewKitBtn: "스타터 킷 구성 보기",
      diagScoreLabel: "현재 성숙도 점수",
      diagProgressLabel: "응답 진행률",
      diagWeakTitle: "취약 영역 Top 3 · 당장 .md 대신 붙일 기계적 장치",
      diagCopyBtn: "리포트 Markdown 복사",
      diagDownloadBtn: "slop-audit-report.md 다운로드",
      diagResetBtn: "초기화",
      diagCopied: "리포트를 클립보드에 복사했습니다.",
      diagEmptyHint: "문항에 응답하면 취약 영역 Top 3와 기계적 처방전이 계산됩니다.",
      ansNo: "아니오 (0)",
      ansDoc: "문서만 (2)",
      ansAuto: "기계적 자동화 (5)",
      diagCta: "진단된 취약점을 CLAUDE.md 문구 대신 즉시 차단 훅과 스크립트로 바꾸는 패키지를 확인하세요.",
      compareTitle: "무료 .md 템플릿 vs 실행 가능한 안전장치 킷",
      colFeature: "비교 항목",
      colFree: "무료 /init · .md 템플릿",
      colPro: "Vibe Guardrail Kit (Pro)",
      pricingTitle: "스타터 킷 티어 구성 (런칭 준비 초안)",
      pricingSub: "※ 실제 결제·판매 오픈 전 기획 시뮬레이션 가격표입니다. 최종 가격·라이선스는 게시 전 확정됩니다.",
      kmongBtn: "크몽 리스팅 준비중 (KR)",
      gumroadBtn: "Gumroad 리스팅 준비중 (Global)",
      mobileMiniLabel: "실제 예상 월 비용",
      footerDisclaimer: "법적 면책 안내: 본 시뮬레이터와 cost_guard.py는 로컬 보조 장치이며 공급자 측 최종 청구 금액 0원을 법적·기술적으로 보증하지 않습니다. 공급자 콘솔의 하드 리밋과 결제 수단 관리를 반드시 병행하세요.",
      footerPrivacy: "개인정보 무수집: 입력값과 진단 결과는 브라우저 메모리/localStorage에만 머물며 어떤 서버로도 전송되지 않습니다 (connect-src 'none')."
    },
    en: {
      brand: "Vibe Guardrail Lab",
      navSim: "Simulator",
      navDiag: "Self-Audit",
      navCompare: "Comparison",
      navPricing: "Starter Kit",
      heroBadge: "Zero Server Storage · No API Keys · CSP connect-src 'none'",
      heroTitle: "Even when agents break your rules, keep spend, files, and prod safe.",
      heroSub: "Simulate runaway AI API costs in 60 seconds and score your code-slop risk with 20 questions. Export budget_policy.json directly into cost_guard.py.",
      heroCtaSim: "Start Cost Simulator",
      heroCtaDiag: "Code-Slop Self-Audit (20Q)",
      tabSim: "AI API Cost & Token Simulator",
      tabDiag: "Code-Slop Self-Audit",
      simInputsTitle: "Simulation Inputs",
      modelLabel: "Model Tier Preset (placeholder rates)",
      priceInLabel: "Input Price ($ / 1M tok)",
      priceOutLabel: "Output Price ($ / 1M tok)",
      cacheReadLabel: "Cache Read Multiplier",
      cacheWriteLabel: "Cache Write Multiplier",
      tasksLabel: "Tasks per Day",
      turnsLabel: "Avg Calls (Turns) per Task",
      daysLabel: "Work Days / Month",
      inTokLabel: "Avg Input Tokens / Call",
      outTokLabel: "Avg Output Tokens / Call",
      cacheHitLabel: "Prompt Cache Hit Ratio (%)",
      retryLabel: "Retry Multiplier (1.0x–4.0x)",
      respecLabel: "Ambiguous Spec Rework (+%)",
      budgetLabel: "Monthly Budget Cap ($)",
      reserveLabel: "Safety Reserve (%)",
      batchLabel: "Batch API Discount (50%)",
      pricingWarn: "Note: Placeholder rates as of {asOf} (not live official prices). Edit freely.",
      normalCard: "Baseline Monthly",
      realisticCard: "Realistic (Retries & Rework)",
      spikeCard: "Runaway Spike (2.5x Loop)",
      budgetGaugeTitle: "Projected Spend vs Usable Budget",
      depletionPrefix: "Projected Cap Hit:",
      depletionSafe: "Safe within month",
      depletionDay: "Day {day} depletion risk",
      statusOk: "Within usable budget (reserve intact)",
      statusWarn: "Reserve intrusion warning",
      statusExceeded: "Monthly budget exceeded",
      leversTitle: "Savings Levers (vs Realistic Monthly)",
      leverContext: "Trim context by 40%",
      leverCache: "Raise cache hit to 80%",
      leverRespec: "Zero rework via mini-spec",
      downloadPolicy: "Download budget_policy.json",
      downloadedToast: "Saved budget_policy.json (compatible with cost_guard.py)",
      simCtaOk: "Within budget today—but billing alerts cannot stop a night loop. See cost_guard.py to hard-block runaway spend.",
      simCtaRisk: "Alerts alone will not stop this spend. Drop your exported budget_policy.json into fail-closed cost_guard.py in the Pro kit.",
      viewKitBtn: "View Starter Kit Tiers",
      diagScoreLabel: "Maturity Score",
      diagProgressLabel: "Completion",
      diagWeakTitle: "Top 3 Gaps · Mechanical Guards to Add Instead of .md Lines",
      diagCopyBtn: "Copy Markdown Report",
      diagDownloadBtn: "Download slop-audit-report.md",
      diagResetBtn: "Reset",
      diagCopied: "Markdown report copied to clipboard.",
      diagEmptyHint: "Answer questions to reveal your Top 3 gaps and mechanical fixes.",
      ansNo: "No (0)",
      ansDoc: "Docs only (2)",
      ansAuto: "Automated (5)",
      diagCta: "Turn your top gaps into executable hooks and Python guardrails instead of longer CLAUDE.md prose.",
      compareTitle: "Free .md Templates vs Executable Guardrail Kit",
      colFeature: "Capability",
      colFree: "Free /init · .md Templates",
      colPro: "Vibe Guardrail Kit (Pro)",
      pricingTitle: "Starter Kit Tiers (Pre-Launch Draft)",
      pricingSub: "Note: Draft pricing for planning. Final pricing and license terms are confirmed before public launch.",
      kmongBtn: "Kmong Listing Coming Soon (KR)",
      gumroadBtn: "Gumroad Listing Coming Soon (Global)",
      mobileMiniLabel: "Realistic / mo",
      footerDisclaimer: "Disclaimer: This simulator and cost_guard.py are local assistive tools and cannot legally guarantee $0 provider billing. Always pair with provider-side hard limits.",
      footerPrivacy: "Zero Tracking: All inputs stay in browser memory/localStorage and never leave your device (connect-src 'none')."
    }
  };

  return {
    PRICING_AS_OF,
    PRICING_PRESETS,
    CATEGORIES,
    DIAGNOSTIC_QUESTIONS,
    MATURITY_LEVELS,
    I18N
  };
});
